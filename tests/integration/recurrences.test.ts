// 007 · Recurrentes · integración de servidor (contracts/ci.md, `recurrences.test.ts`).
//
// Sección «sonda C2» (T002, sonda bloqueante; ADR-016 C2; research R6, «Sonda de C2»; D2; F141-19, F141-27, F141-31,
// F141-34). ADR-016 C2:
//   «Una función `security definer` de `juntia_writer` que llama a otra del mismo dueño conserva `current_uid()`, la RLS
//    y la idempotencia de la interior con la clave derivada. Volver a bloquear la pareja o la meta ya bloqueadas no
//    espera, también en un aporte privado a una meta compartida y en un gasto con meta compartida. Un reintento de la
//    exterior no duplica el movimiento. Si falla la inserción del vínculo después de crear el movimiento, **todo
//    revierte**, incluida la idempotencia interior: un reintento posterior con la misma clave vuelve a crear el
//    movimiento una sola vez.»
// Las funciones exteriores de confirmar todavía no existen (T032, T033): la sonda crea, como dueño, el esquema desechable
// c2_probe con una exterior de prueba por cada acción interior, security definer y propiedad de juntia_writer, que sigue
// el orden de nueve pasos de R6 y llama a las CUATRO interiores reales de MVP-1 sin redefinirlas. Los dos clientes son dos
// conexiones con el JWT de prueba y el rol authenticated, como hace PostgREST dentro de cada petición; así la sonda puede
// dejar abierta la transacción de uno mientras el otro confirma (punto 8). Los grant temporales se revocan y el esquema
// se borra al terminar (regla 11). La prueba definitiva, con las funciones reales de confirmar, es T015.
// Códigos de la sonda (los definitivos de research R7 los fija T035): P0C20 confirmKeyCollision, P0C21 recurrenceNotFound,
// P0C22 occurrenceDateInFuture, P0C23 occurrenceAlreadyResolved.
import { createHash, randomUUID } from "node:crypto";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanPgEnv } from "../../scripts/dev-target/guard.mjs";
import { assertTestTarget } from "../support/dev-target";
import { runnerEnv } from "./support/env";
import { runnerSql } from "./support/sql";

type Outcome = { rows: string[]; error?: { code: string; message: string } };
type Inner = "create_transaction" | "create_shared_expense" | "create_expense_with_goal" | "contribute_to_goal";

function psqlEnv(): NodeJS.ProcessEnv {
  runnerEnv();
  const raw = process.env.DB_URL ?? "";
  assertTestTarget(raw, "La sonda C2");
  return cleanPgEnv(process.env, raw) as NodeJS.ProcessEnv;
}

/** Un cliente: una conexión propia, sin ON_ERROR_STOP, con el SQLSTATE de cada error (VERBOSITY=verbose). */
class Client {
  private out = "";
  private err = "";
  private seq = 0;
  private readonly waiters = new Set<() => void>();
  readonly proc: ChildProcessWithoutNullStreams;
  pid = 0;
  constructor(readonly name: string) {
    this.proc = spawn("psql", ["-X", "-qAt", "-v", "VERBOSITY=verbose"], { env: psqlEnv() });
    this.proc.stdout.setEncoding("utf8");
    this.proc.stderr.setEncoding("utf8");
    this.proc.stdout.on("data", (chunk: string) => { this.out += chunk.replace(/\r/g, ""); this.wake(); });
    this.proc.stderr.on("data", (chunk: string) => { this.err += chunk.replace(/\r/g, ""); this.wake(); });
  }
  private wake() { for (const waiter of [...this.waiters]) waiter(); }
  run(sql: string): Promise<Outcome> {
    const id = `${this.name}_${++this.seq}`;
    const start = `__c2_start_${id}__`, end = `__c2_end_${id}__`;
    this.proc.stdin.write(`\\echo ${start}\n\\warn ${start}\n${sql}\n\\echo ${end}\n\\warn ${end}\n`);
    return new Promise((resolve) => {
      const check = () => {
        const between = (text: string) => {
          const a = text.indexOf(`${start}\n`), b = text.indexOf(`${end}\n`);
          return a >= 0 && b > a ? text.slice(a + start.length + 1, b) : null;
        };
        const out = between(this.out), err = between(this.err);
        if (out === null || err === null) return;
        this.waiters.delete(check);
        const match = err.match(/ERROR:\s+([0-9A-Z]{5}): ([^\n]*)/);
        resolve({ rows: out.split("\n").filter(Boolean), ...(match ? { error: { code: match[1], message: match[2].trim() } } : {}) });
      };
      this.waiters.add(check);
      check();
    });
  }
  async value(sql: string) {
    const result = await this.run(sql);
    if (result.error) throw new Error(`${this.name}: ${result.error.code} ${result.error.message}`);
    return result.rows[0] ?? "";
  }
  /** Identidad de la petición, como PostgREST: claims del JWT de prueba y rol authenticated. */
  async as(id: string, deadlockTimeout = "1s") {
    await this.value(`reset role; set deadlock_timeout='${deadlockTimeout}';
select set_config('request.jwt.claims','{"sub":"${id}","role":"authenticated"}',false); set role authenticated; select 'ok';`);
  }
  async close() {
    if (this.proc.exitCode === null) { this.proc.stdin.end("rollback;\n\\q\n"); await new Promise((r) => this.proc.once("close", r)); }
  }
}

const ids = { sara: randomUUID(), tomas: randomUUID(), ana: randomUUID(), group: randomUUID(), goalUs: randomUUID(), goalMe: randomUUID() };
const rules = { priv: randomUUID(), shared: randomUUID(), usGoal: randomUUID(), meGoal: randomUUID(), contrib: randomUUID(), tomasPriv: randomUUID() };
const nextPosition: Record<string, number> = {};
const position = (rule: string) => (nextPosition[rule] = (nextPosition[rule] ?? 0) + 1);
let today = "";

/** La clave derivada, calculada por el cliente igual que la exterior (research R6). */
function derive(inner: Inner, outer: string) {
  const hex = createHash("md5").update(`juntia:recurring-confirm:v1|${inner}|${outer.toLowerCase()}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
const q = (text: string | null) => (text === null ? "null" : `'${text.replaceAll("'", "''")}'`);
const draftFor = (inner: Inner, kind: "us" | "me" = "us") => {
  if (inner === "create_transaction") return { amount_minor: "4500000", category_id: "transport", date: today, description: null };
  if (inner === "create_shared_expense") return { amount_minor: "9500000", category_id: "services", date: today, description: null,
    payer_user_id: ids.sara, split_mode: "equal", parts: { [ids.sara]: "4750000", [ids.tomas]: "4750000" } };
  if (inner === "create_expense_with_goal") return kind === "us"
    ? { context: "us", amount_minor: "3000000", category_id: "transport", date: today, description: null, payer_user_id: ids.sara, split_mode: "equal",
      parts: { [ids.sara]: "1500000", [ids.tomas]: "1500000" }, goal_id: ids.goalUs, own_minor: "1000000", requested_minor: "0" }
    : { context: "me", amount_minor: "3000000", category_id: "transport", date: today, description: null, payer_user_id: null, split_mode: null,
      parts: null, goal_id: ids.goalMe, own_minor: "1000000", requested_minor: "0" };
  return { amount_minor: "30000000", date: today, funding_mode: "reserved" };
};
type Draft = Record<string, unknown>;
const ruleFor = (inner: Inner, kind: "us" | "me" = "us") =>
  inner === "create_transaction" ? rules.priv : inner === "create_shared_expense" ? rules.shared
  : inner === "create_expense_with_goal" ? (kind === "us" ? rules.usGoal : rules.meGoal) : rules.contrib;

/** La llamada exterior de prueba (la confirmación), por su función de c2_probe. */
const confirmSql = (inner: Inner, key: string, rule: string, pos: number, draft: Draft, opts: { failLink?: boolean; pause?: boolean } = {}) =>
  `select c2_probe.confirm_via_${inner}(${q(key)},'${rule}',${pos},${q(JSON.stringify(draft))}::jsonb,${opts.failLink ? "true" : "false"},${opts.pause ? "true" : "false"});`;

/** La escritura manual del cliente con la misma carga: la RPC pública de MVP-1. */
function manualSql(inner: Inner, key: string, draft: Draft) {
  const d = draft as Record<string, unknown>;
  const parts = d.parts ? `${q(JSON.stringify(d.parts))}::jsonb` : "null";
  const payer = d.payer_user_id ? `'${d.payer_user_id}'::uuid` : "null";
  if (inner === "create_transaction") return `select public.create_transaction(${q(key)},'expense',${q(d.amount_minor as string)},${q(d.category_id as string)},${q(today)},null)->>'id';`;
  if (inner === "create_shared_expense") return `select public.create_shared_expense(${q(key)},${q(d.amount_minor as string)},${q(d.category_id as string)},${q(today)},null,${payer},${q(d.split_mode as string)},null,${parts})->>'id';`;
  if (inner === "create_expense_with_goal") return `select public.create_expense_with_goal(${q(key)},${q(d.context as string)},${q(d.amount_minor as string)},${q(d.category_id as string)},${q(today)},null,${payer},${q(d.split_mode as string | null)},null,${parts},'${d.goal_id}'::uuid,${q(d.own_minor as string)},${q(d.requested_minor as string)})->>'id';`;
  return `select public.contribute_to_goal(${q(key)},'${ids.goalUs}'::uuid,${q(d.amount_minor as string)},${q(today)},'reserved')->>'id';`;
}

const actors = () => `('${ids.sara}','${ids.tomas}','${ids.ana}')`;
/** Los efectos que una confirmación fallida no puede dejar: movimientos, asientos, hechos, vínculos, auditoría e idempotencia. */
function effects() {
  return JSON.parse(runnerSql(`select jsonb_build_object(
 'movements',(select count(*) from juntia_data.transactions where created_by in ${actors()}),
 'entries',(select count(*) from juntia_data.goal_ledger_entries where created_by in ${actors()}),
 'occurrences',(select count(*) from juntia_data.recurring_occurrences where created_by in ${actors()}),
 'links',(select count(*) from juntia_data.recurring_occurrence_links where created_by in ${actors()}),
 'audits',(select count(*) from juntia_data.audit_events where actor_user_id in ${actors()}),
 'outer_keys',(select count(*) from juntia_data.idempotency_records where actor_user_id in ${actors()} and action like 'confirm\\_%'),
 'inner_keys',(select count(*) from juntia_data.idempotency_records where actor_user_id in ${actors()} and action not like 'confirm\\_%'))::text;`)) as Record<string, number>;
}
const movementState = (inner: Inner, id: string) => runnerSql(inner === "contribute_to_goal"
  ? `select jsonb_build_object('exists',count(*),'linked',(select count(*) from juntia_data.recurring_occurrence_links where goal_entry_id='${id}'),'voided',(select count(*) from juntia_data.goal_ledger_entries where voids_entry_id='${id}')) from juntia_data.goal_ledger_entries where id='${id}';`
  : `select jsonb_build_object('exists',count(*),'status',min(status),'version',min(version),'linked',(select count(*) from juntia_data.recurring_occurrence_links where transaction_id='${id}')) from juntia_data.transactions where id='${id}';`);

/** Espera a que el cliente esté bloqueado y dice en qué: una raíz (pareja o meta), un aviso de la sonda o otra transacción. */
async function waitBlocked(client: Client, on: "root" | "advisory" | "key") {
  await vi.waitFor(() => {
    const state = JSON.parse(runnerSql(`select jsonb_build_object('event',(select wait_event from pg_stat_activity where pid=${client.pid} and wait_event_type='Lock'),
 'root',exists(select 1 from pg_locks l where l.pid=${client.pid} and l.locktype='tuple' and l.relation in('juntia_data.groups'::regclass,'juntia_data.savings_goals'::regclass)))::text;`));
    expect(state.event, `${client.name} bloqueado`).toBeTruthy();
    if (on === "advisory") expect(state.event).toBe("advisory");
    if (on === "root") { expect(["transactionid", "tuple"]).toContain(state.event); expect(state.root, `${client.name} espera en la pareja o la meta`).toBe(true); }
    if (on === "key") { expect(state.event).toBe("transactionid"); expect(state.root, `${client.name} no espera en una raíz común`).toBe(false); }
  }, { timeout: 20000, interval: 250 });
}

const PROBE = `
create schema c2_probe;
-- Permiso temporal para transferir la propiedad a juntia_writer; se revoca al final de este bloque (regla 11).
grant create on schema c2_probe to juntia_writer;
grant usage on schema c2_probe to authenticated, juntia_writer;

create function c2_probe.derived_key(p_inner text,p_outer text) returns uuid language sql immutable set search_path=''
 return md5('juntia:recurring-confirm:v1|'||p_inner||'|'||p_outer::uuid::text)::uuid;

-- Prototipo de assert_fresh_inner_write (R6), sin efectos: antes, que no exista la fila interior; después, que esté
-- completed y que la escribiera ESTA transacción (xmin = pg_current_xact_id()::xid).
create function c2_probe.assert_fresh_inner_write(p_action text,p_key uuid,p_phase text) returns void
language plpgsql security invoker set search_path='' as $$
declare r record;
begin
 select status,xmin::text as row_xmin into r from juntia_data.idempotency_records
  where actor_user_id=juntia_private.current_uid() and action=p_action and idempotency_key=p_key;
 if p_phase='before' then
  if found then raise exception using errcode='P0C20',message='confirmKeyCollision'; end if;
 elsif not found or r.status<>'completed' or r.row_xmin<>(pg_current_xact_id()::xid)::text then
  raise exception using errcode='P0C20',message='confirmKeyCollision';
 end if;
end $$;

-- El cuerpo común de las cuatro exteriores, en el orden de nueve pasos de R6 (F141-34). Sin ningún bloque EXCEPTION.
create function c2_probe.confirm_core(p_outer text,p_inner text,p_key text,p_rule uuid,p_position integer,p_draft jsonb,p_fail_link boolean,p_pause boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); saved jsonb; r juntia_data.recurring_rules; v juntia_data.recurring_rule_versions;
 derived uuid; inner_result jsonb; occ uuid; tx uuid; entry uuid; d date; result jsonb; inner_xmin text;
begin
 -- 1. Idempotencia exterior.
 saved:=juntia_private.begin_write(p_outer,p_key,jsonb_build_object('inner',p_inner,'rule_id',p_rule,'position',p_position,'draft',p_draft));
 if saved is not null then return saved; end if;
 -- 2. Autorización de la regla, con la RLS de quien llama.
 select * into r from juntia_data.recurring_rules where id=p_rule;
 if not found then raise exception using errcode='P0C21',message='recurrenceNotFound'; end if;
 -- 3. Bloqueos (R16): pareja → meta → regla → instancia. En el gasto con meta privada no se bloquea la meta antes.
 if r.group_id is not null then perform juntia_private.lock_active_couple(); end if;
 if p_inner='contribute_to_goal' then perform juntia_private.lock_planning_goal(r.goal_id);
 elsif p_inner='create_expense_with_goal' and p_draft->>'context'='us' then perform juntia_private.lock_planning_goal((p_draft->>'goal_id')::uuid);
 end if;
 perform 1 from juntia_data.recurring_rules where id=p_rule for update;
 perform 1 from juntia_data.recurring_occurrences where rule_id=p_rule and position=p_position for update;
 -- Instrumentación de la sonda (punto 8, orden inverso): detenerse aquí, con los bloqueos tomados, hasta que se suelte el aviso.
 if p_pause then perform pg_advisory_xact_lock(hashtext('c2_probe_pause:'||p_key)); end if;
 -- 4. Elegibilidad y precondición, con la fecha efectiva ≤ hoy (R18).
 d:=(p_draft->>'date')::date;
 if d>(clock_timestamp() at time zone 'America/Bogota')::date then raise exception using errcode='P0C22',message='occurrenceDateInFuture'; end if;
 if exists(select 1 from juntia_data.recurring_occurrences o join juntia_data.recurring_occurrence_links l on l.occurrence_id=o.id and l.superseded_at is null
   where o.rule_id=p_rule and o.position=p_position) then raise exception using errcode='P0C23',message='occurrenceAlreadyResolved'; end if;
 select * into v from juntia_data.recurring_rule_versions where rule_id=p_rule order by version_no desc limit 1;
 -- 5. Comprobación previa.
 derived:=c2_probe.derived_key(p_inner,p_key);
 perform c2_probe.assert_fresh_inner_write(p_inner,derived,'before');
 -- 6. Escritura interior con la clave derivada: las interiores reales de MVP-1, sin redefinirlas.
 if p_inner='create_transaction' then
  inner_result:=juntia_private.create_transaction(derived::text,'expense',p_draft->>'amount_minor',p_draft->>'category_id',p_draft->>'date',p_draft->>'description');
 elsif p_inner='create_shared_expense' then
  inner_result:=juntia_private.create_shared_expense(derived::text,p_draft->>'amount_minor',p_draft->>'category_id',p_draft->>'date',p_draft->>'description',
   (p_draft->>'payer_user_id')::uuid,p_draft->>'split_mode',null,p_draft->'parts');
 elsif p_inner='create_expense_with_goal' then
  inner_result:=juntia_private.create_expense_with_goal(derived::text,p_draft->>'context',p_draft->>'amount_minor',p_draft->>'category_id',p_draft->>'date',
   p_draft->>'description',(p_draft->>'payer_user_id')::uuid,p_draft->>'split_mode',null,nullif(p_draft->'parts','null'::jsonb),(p_draft->>'goal_id')::uuid,
   p_draft->>'own_minor',p_draft->>'requested_minor');
 else
  inner_result:=juntia_private.contribute_to_goal(derived::text,r.goal_id,p_draft->>'amount_minor',p_draft->>'date',coalesce(p_draft->>'funding_mode',v.funding_mode));
 end if;
 -- 7. Comprobación posterior (xmin).
 perform c2_probe.assert_fresh_inner_write(p_inner,derived,'after');
 select xmin::text into inner_xmin from juntia_data.idempotency_records where actor_user_id=uid and action=p_inner and idempotency_key=derived;
 -- 8. Hecho (operación única de §5), sustitución del vínculo, vínculo y auditoría (privada si la regla lo es).
 insert into juntia_data.recurring_occurrences(rule_id,position,planned_date,rule_version_no,created_by)
  values(p_rule,p_position,d,v.version_no,uid) on conflict(rule_id,position) do nothing;
 select id into occ from juntia_data.recurring_occurrences where rule_id=p_rule and position=p_position;
 update juntia_data.recurring_occurrence_links set superseded_at=clock_timestamp() where occurrence_id=occ and superseded_at is null;
 if p_inner='contribute_to_goal' then entry:=(inner_result->>'id')::uuid; else tx:=(inner_result->>'id')::uuid; end if;
 if p_fail_link then
  -- Fallo forzado al insertar el vínculo (punto 5): un vínculo sin movimiento viola su check.
  insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,goal_entry_id,mode,created_by) values(occ,null,null,'created',uid);
 end if;
 insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,goal_entry_id,mode,created_by) values(occ,tx,entry,'created',uid);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(uid,'recurring_occurrence',occ,'confirm',jsonb_build_object('rule_id',p_rule,'position',p_position,'transaction_id',tx,'goal_entry_id',entry),
   case when r.group_id is null then r.owner_user_id end);
 result:=jsonb_build_object('rule_id',p_rule,'position',p_position,'state','confirmed','transaction_id',tx,'goal_entry_id',entry,
  'inner_key',derived,'inner_xmin',inner_xmin,'xact_id',(pg_current_xact_id()::xid)::text,'uid',uid);
 -- 9. finish_write de la exterior.
 return juntia_private.finish_write(p_outer,p_key,result);
end $$;

create function c2_probe.confirm_via_create_transaction(p_key text,p_rule uuid,p_position integer,p_draft jsonb,p_fail_link boolean,p_pause boolean)
returns jsonb language sql security definer set search_path='' return c2_probe.confirm_core('confirm_expense_occurrence','create_transaction',p_key,p_rule,p_position,p_draft,p_fail_link,p_pause);
create function c2_probe.confirm_via_create_shared_expense(p_key text,p_rule uuid,p_position integer,p_draft jsonb,p_fail_link boolean,p_pause boolean)
returns jsonb language sql security definer set search_path='' return c2_probe.confirm_core('confirm_expense_occurrence','create_shared_expense',p_key,p_rule,p_position,p_draft,p_fail_link,p_pause);
create function c2_probe.confirm_via_create_expense_with_goal(p_key text,p_rule uuid,p_position integer,p_draft jsonb,p_fail_link boolean,p_pause boolean)
returns jsonb language sql security definer set search_path='' return c2_probe.confirm_core('confirm_expense_occurrence','create_expense_with_goal',p_key,p_rule,p_position,p_draft,p_fail_link,p_pause);
create function c2_probe.confirm_via_contribute_to_goal(p_key text,p_rule uuid,p_position integer,p_draft jsonb,p_fail_link boolean,p_pause boolean)
returns jsonb language sql security definer set search_path='' return c2_probe.confirm_core('confirm_contribution_occurrence','contribute_to_goal',p_key,p_rule,p_position,p_draft,p_fail_link,p_pause);

alter function c2_probe.derived_key(text,text) owner to juntia_writer;
alter function c2_probe.assert_fresh_inner_write(text,uuid,text) owner to juntia_writer;
alter function c2_probe.confirm_core(text,text,text,uuid,integer,jsonb,boolean,boolean) owner to juntia_writer;
alter function c2_probe.confirm_via_create_transaction(text,uuid,integer,jsonb,boolean,boolean) owner to juntia_writer;
alter function c2_probe.confirm_via_create_shared_expense(text,uuid,integer,jsonb,boolean,boolean) owner to juntia_writer;
alter function c2_probe.confirm_via_create_expense_with_goal(text,uuid,integer,jsonb,boolean,boolean) owner to juntia_writer;
alter function c2_probe.confirm_via_contribute_to_goal(text,uuid,integer,jsonb,boolean,boolean) owner to juntia_writer;
revoke all on all functions in schema c2_probe from public,anon,authenticated;
grant execute on function c2_probe.confirm_via_create_transaction(text,uuid,integer,jsonb,boolean,boolean),
 c2_probe.confirm_via_create_shared_expense(text,uuid,integer,jsonb,boolean,boolean),
 c2_probe.confirm_via_create_expense_with_goal(text,uuid,integer,jsonb,boolean,boolean),
 c2_probe.confirm_via_contribute_to_goal(text,uuid,integer,jsonb,boolean,boolean) to authenticated;
revoke create on schema c2_probe from juntia_writer;
`;

const INNERS: Inner[] = ["create_transaction", "create_shared_expense", "create_expense_with_goal", "contribute_to_goal"];
const ROOTED: Inner[] = ["create_shared_expense", "create_expense_with_goal", "contribute_to_goal"];

describe("sonda C2 (T002): llamada anidada, clave derivada y colisión", { timeout: 240_000 }, () => {
  let a: Client, b: Client, gate: Client;
  const results: { punto: string; caso: string; resultado: string; sqlstate: string }[] = [];
  const record = (punto: string, caso: string, resultado: string, sqlstate: string) => results.push({ punto, caso, resultado, sqlstate });

  beforeAll(async () => {
    today = runnerSql("select (now() at time zone 'America/Bogota')::date;");
    runnerSql(`begin;
select tests.create_user('${ids.sara}','${ids.sara}@seed.test');
select tests.create_user('${ids.tomas}','${ids.tomas}@seed.test');
select tests.create_user('${ids.ana}','${ids.ana}@seed.test');
select tests.seed_couple('${ids.group}','${ids.sara}','${ids.tomas}');
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,created_by,created_at) values
 ('${ids.goalUs}',null,'${ids.group}','Viaje','travel',9000000000,'${ids.sara}',now()-interval '30 days'),
 ('${ids.goalMe}','${ids.sara}',null,'Fondo propio','emergency',9000000000,'${ids.sara}',now()-interval '30 days');
insert into juntia_data.goal_ledger_entries(goal_id,kind,member_user_id,amount_minor,entry_date,funding_mode,created_by) values
 ('${ids.goalUs}','contribution','${ids.sara}',500000000,current_date-1,'reserved','${ids.sara}'),
 ('${ids.goalUs}','contribution','${ids.tomas}',500000000,current_date-1,'reserved','${ids.tomas}'),
 ('${ids.goalMe}','contribution','${ids.sara}',500000000,current_date-1,'reserved','${ids.sara}');
insert into juntia_data.recurring_rules(id,kind,owner_user_id,group_id,goal_id,goal_ack_version,unit,"interval",origin_period_start,start_date,created_by,updated_by) values
 ('${rules.priv}','expense','${ids.sara}',null,null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.shared}','expense',null,'${ids.group}',null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.usGoal}','expense',null,'${ids.group}',null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.meGoal}','expense','${ids.sara}',null,null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.contrib}','goal_contribution','${ids.sara}',null,'${ids.goalUs}',1,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.tomasPriv}','expense','${ids.tomas}',null,null,null,'day',1,current_date-400,current_date-400,'${ids.tomas}','${ids.tomas}');
insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,category_id,payer_user_id,split_mode,funding_mode,created_by) values
 ('${rules.priv}',1,1,1,'Arriendo','fixed',4500000,'transport',null,null,null,'${ids.sara}'),
 ('${rules.shared}',1,1,1,'Internet','fixed',9500000,'services','${ids.sara}','equal',null,'${ids.sara}'),
 ('${rules.usGoal}',1,1,1,'Tiquetes','fixed',3000000,'transport','${ids.sara}','equal',null,'${ids.sara}'),
 ('${rules.meGoal}',1,1,1,'Curso','fixed',3000000,'transport',null,null,null,'${ids.sara}'),
 ('${rules.contrib}',1,1,1,'Aporte al viaje','fixed',30000000,null,null,null,'reserved','${ids.sara}'),
 ('${rules.tomasPriv}',1,1,1,'Gimnasio','fixed',3000000,'transport',null,null,null,'${ids.tomas}');
commit;`);
    runnerSql(PROBE);
    a = new Client("A"); b = new Client("B"); gate = new Client("G");
    for (const c of [a, b, gate]) c.pid = Number(await c.value("select pg_backend_pid();"));
  });

  afterAll(async () => {
    await Promise.all([a, b, gate].filter(Boolean).map((c) => c.close()));
    // Limpieza (regla 11): el esquema desechable y sus permisos desaparecen; y los datos sintéticos de esta sonda.
    runnerSql("drop schema if exists c2_probe cascade;");
    expect(runnerSql("select to_regnamespace('c2_probe') is null and not exists(select 1 from pg_proc where proname ~ '^confirm_via_' or proname in('confirm_core','assert_fresh_inner_write'));")).toBe("t");
    runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.recurring_occurrence_links where created_by in ${actors()};
delete from juntia_data.recurring_occurrences where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors()});
delete from juntia_data.recurring_rule_versions where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors()});
delete from juntia_data.recurring_rule_pauses where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors()});
delete from juntia_data.recurring_rules where created_by in ${actors()};
delete from juntia_data.goal_usage_allocations where entry_id in(select id from juntia_data.goal_ledger_entries where goal_id in('${ids.goalUs}','${ids.goalMe}'));
delete from juntia_data.goal_usage_confirmations where goal_id in('${ids.goalUs}','${ids.goalMe}');
delete from juntia_data.goal_ledger_entries where goal_id in('${ids.goalUs}','${ids.goalMe}');
delete from juntia_data.savings_goals where id in('${ids.goalUs}','${ids.goalMe}');
delete from juntia_data.transaction_allocations where transaction_id in(select id from juntia_data.transactions where created_by in ${actors()});
delete from juntia_data.transactions where created_by in ${actors()};
delete from juntia_data.audit_events where actor_user_id in ${actors()};
delete from juntia_data.idempotency_records where actor_user_id in ${actors()};
delete from juntia_data.group_invitations where group_id='${ids.group}';
delete from juntia_data.group_members where group_id='${ids.group}';
delete from juntia_data.groups where id='${ids.group}';
delete from auth.users where id in ${actors()};
commit;`);
    console.info(`[C2] tabla de salida\n${results.map((r) => `${r.punto} | ${r.caso} | ${r.resultado} | ${r.sqlstate}`).join("\n")}`);
  });

  it("montaje: cuatro exteriores security definer de juntia_writer, sin EXCEPTION, y sin CREATE temporal", () => {
    const rows = runnerSql(`select string_agg(proname||':'||pg_get_userbyid(proowner)||':'||prosecdef,',' order by proname) from pg_proc where pronamespace='c2_probe'::regnamespace and proname like 'confirm_via_%';`);
    expect(rows).toBe(INNERS.map((i) => `confirm_via_${i}:juntia_writer:true`).sort().join(","));
    expect(runnerSql("select pg_get_functiondef('c2_probe.confirm_core(text,text,text,uuid,integer,jsonb,boolean,boolean)'::regprocedure) ~* '\\mexception\\s+when\\M';")).toBe("f");
    expect(runnerSql("select has_schema_privilege('juntia_writer','c2_probe','create');")).toBe("f");
  });

  it("punto 6: la clave derivada es estable, un uuid válido, distinta por acción y distinta de la exterior", () => {
    const outer = randomUUID();
    const sql = (o: string) => runnerSql(`select string_agg(c2_probe.derived_key(i,'${o}')::text,',' order by i) from unnest(array['${INNERS.join("','")}']) i;`);
    const lower = sql(outer), upper = sql(outer.toUpperCase());
    expect(upper).toBe(lower);
    const keys = lower.split(",");
    expect(new Set(keys).size).toBe(4);
    expect(keys).not.toContain(outer);
    expect([...INNERS].sort().map((i) => derive(i, outer))).toEqual(keys);
    for (const k of keys) expect(runnerSql(`select '${k}'::uuid::text;`)).toBe(k);
    record("6", "clave derivada (4 interiores, mayúsculas)", "estable, uuid válido, distinta", "00000");
  });

  it("puntos 1, 4 y 9: confirmación normal con las cuatro interiores; reintento sin duplicar; xmin propio", async () => {
    for (const inner of INNERS) {
      const who = inner === "create_shared_expense" ? ids.tomas : ids.sara;
      await a.as(who);
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule);
      const first = await a.run(confirmSql(inner, key, rule, pos, draftFor(inner)));
      expect(first.error, inner).toBeUndefined();
      const result = JSON.parse(first.rows[0]);
      // Punto 9: la fila interior la escribió la transacción principal, también con esta interior.
      expect(result.inner_xmin, `${inner}: xmin = pg_current_xact_id()::xid`).toBe(result.xact_id);
      // Punto 1: current_uid() dentro de la interior es el de quien llama (actor y autor del movimiento).
      const movement = result.transaction_id ?? result.goal_entry_id;
      const author = runnerSql(inner === "contribute_to_goal"
        ? `select created_by||':'||member_user_id from juntia_data.goal_ledger_entries where id='${movement}';`
        : `select created_by::text from juntia_data.transactions where id='${movement}';`);
      expect(author.split(":")[0], `${inner}: autor`).toBe(who);
      expect(runnerSql(`select actor_user_id::text from juntia_data.idempotency_records where action='${inner}' and idempotency_key='${derive(inner, key)}';`)).toBe(who);
      // Punto 4: un reintento de la exterior no duplica.
      const before = effects();
      const retry = await a.run(confirmSql(inner, key, rule, pos, draftFor(inner)));
      expect(retry.error).toBeUndefined();
      expect(JSON.parse(retry.rows[0])).toEqual(result);
      expect(effects()).toEqual(before);
      record("1·4·9", inner, "permitido; reintento sin duplicar; xmin propio", "00000");
    }
    await a.value("reset role; select 'ok';");
  });

  it("punto 2: la exterior y la interior ven lo que la RLS deja", async () => {
    // La exterior: Ana no ve la regla privada de Sara (mismo error que una inexistente).
    await a.as(ids.ana);
    const hidden = await a.run(confirmSql("create_transaction", randomUUID(), rules.priv, position(rules.priv), draftFor("create_transaction")));
    expect(hidden.error?.code).toBe("P0C21");
    record("2", "exterior: Ana sobre la regla privada de Sara", "rechazado (recurrenceNotFound)", hidden.error!.code);
    // La interior: Tomás, con su propia regla, no ve la meta privada de Sara (JT201), y sí la compartida.
    await a.as(ids.tomas);
    const before = effects();
    const foreign = await a.run(confirmSql("create_expense_with_goal", randomUUID(), rules.tomasPriv, position(rules.tomasPriv), draftFor("create_expense_with_goal", "me")));
    expect(foreign.error?.code).toBe("JT201");
    expect(effects()).toEqual(before);
    record("2", "interior: Tomás con la meta privada de Sara", "rechazado (goalNotFound), sin efectos", foreign.error!.code);
    const own = await a.run(confirmSql("create_expense_with_goal", randomUUID(), rules.usGoal, position(rules.usGoal),
      { ...draftFor("create_expense_with_goal", "us"), payer_user_id: ids.tomas }));
    expect(own.error).toBeUndefined();
    record("2", "interior: Tomás con la meta compartida", "permitido", "00000");
    await a.value("reset role; select 'ok';");
  });

  it("punto 3: volver a bloquear pareja o meta ya bloqueadas no espera (aporte privado a meta compartida; gasto con meta compartida)", async () => {
    for (const inner of ["contribute_to_goal", "create_expense_with_goal"] as Inner[]) {
      await a.as(ids.sara);
      const started = Date.now();
      const r = await a.run(`set lock_timeout='2s'; ${confirmSql(inner, randomUUID(), ruleFor(inner), position(ruleFor(inner)), draftFor(inner))} reset lock_timeout;`);
      expect(r.error, inner).toBeUndefined();
      record("3", inner, `permitido con lock_timeout=2s (${Date.now() - started} ms)`, "00000");
    }
    await a.value("reset role; select 'ok';");
  });

  it("punto 5: un fallo al insertar el vínculo revierte el movimiento y las dos idempotencias; el reintento crea una sola vez", async () => {
    for (const inner of INNERS) {
      await a.as(ids.sara);
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule);
      const before = effects();
      const failed = await a.run(confirmSql(inner, key, rule, pos, draftFor(inner), { failLink: true }));
      expect(failed.error?.code, inner).toBe("23514");
      expect(effects()).toEqual(before);
      expect(runnerSql(`select count(*) from juntia_data.idempotency_records where idempotency_key in('${key}','${derive(inner, key)}');`)).toBe("0");
      const retry = await a.run(confirmSql(inner, key, rule, pos, draftFor(inner)));
      expect(retry.error).toBeUndefined();
      const after = effects();
      expect(after.links).toBe(before.links + 1);
      expect(after.outer_keys).toBe(before.outer_keys + 1);
      expect(after.inner_keys).toBe(before.inner_keys + 1);
      expect(inner === "contribute_to_goal" ? after.entries - before.entries : after.movements - before.movements).toBe(1);
      record("5", inner, "revertido; reintento con la misma clave crea una vez", failed.error!.code);
    }
    await a.value("reset role; select 'ok';");
  });

  it("punto 7: colisión en secuencia, con borrador que elige crear: confirmKeyCollision sin ningún efecto", async () => {
    for (const inner of INNERS) {
      await a.as(ids.sara);
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule), draft = draftFor(inner);
      const manual = await a.value(manualSql(inner, derive(inner, key), draft));
      const before = effects(), manualBefore = movementState(inner, manual);
      const collided = await a.run(confirmSql(inner, key, rule, pos, draft));
      expect(collided.error?.code, inner).toBe("P0C20");
      expect(collided.error?.message).toBe("confirmKeyCollision");
      expect(effects()).toEqual(before);
      expect(movementState(inner, manual)).toBe(manualBefore);
      expect(JSON.parse(manualBefore).linked).toBe(0);
      const other = await a.run(confirmSql(inner, randomUUID(), rule, pos, draft));
      expect(other.error).toBeUndefined();
      expect(JSON.parse(other.rows[0]).transaction_id ?? JSON.parse(other.rows[0]).goal_entry_id).not.toBe(manual);
      record("7", inner, "rechazado (confirmKeyCollision) sin efectos; otra clave confirma", collided.error!.code);
    }
    await a.value("reset role; select 'ok';");
  });

  it("punto 8, con raíz común, A primero: B espera antes de la interior; colisión si A confirma, movimiento propio si A revierte", async () => {
    for (const inner of ROOTED) for (const ending of ["commit", "rollback"] as const) {
      await a.as(ids.sara); await b.as(ids.sara);
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule), draft = draftFor(inner);
      const before = effects();
      const manual = await a.value(`begin; ${manualSql(inner, derive(inner, key), draft)}`);
      const pending = b.run(confirmSql(inner, key, rule, pos, draft));
      await waitBlocked(b, "root");
      await a.value(`${ending}; select 'ok';`);
      const result = await pending;
      const after = effects();
      if (ending === "commit") {
        expect(result.error?.code, `${inner} A confirma`).toBe("P0C20");
        expect(after.links).toBe(before.links);
        expect(after.outer_keys).toBe(before.outer_keys);
        expect(JSON.parse(movementState(inner, manual)).linked).toBe(0);
        record("8 raíz común · A primero", `${inner}, A confirma`, "rechazado (confirmKeyCollision) sin efectos", result.error!.code);
      } else {
        expect(result.error, `${inner} A revierte`).toBeUndefined();
        const own = JSON.parse(result.rows[0]);
        expect(own.inner_xmin).toBe(own.xact_id);
        expect(after.links).toBe(before.links + 1);
        record("8 raíz común · A primero", `${inner}, A revierte`, "permitido (movimiento propio, xmin propio)", "00000");
      }
    }
  });

  it("punto 8, con raíz común, B primero: interbloqueo 40P01; si aborta B, nada queda y el reintento es seguro; si aborta A, B confirma", async () => {
    for (const inner of ROOTED) for (const victim of ["B, A confirma", "B, A revierte", "A"] as const) {
      // La víctima la decide quién comprueba antes el interbloqueo (deadlock_timeout por sesión).
      await a.as(ids.sara, victim === "A" ? "8s" : "60s");
      await b.as(ids.sara, victim === "A" ? "60s" : "100ms");
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule), draft = draftFor(inner);
      const before = effects();
      await gate.value(`begin; select pg_advisory_xact_lock(hashtext('c2_probe_pause:${key}')); select 'ok';`);
      const confirming = b.run(confirmSql(inner, key, rule, pos, draft, { pause: true }));
      await waitBlocked(b, "advisory");
      const manual = a.run(`begin; ${manualSql(inner, derive(inner, key), draft)}`);
      await waitBlocked(a, "root");
      await gate.value("commit; select 'ok';");
      const result = await confirming;
      if (victim === "A") {
        const manualResult = await manual;
        expect(manualResult.error?.code, `${inner}: aborta A`).toBe("40P01");
        await a.value("rollback; select 'ok';");
        expect(result.error, `${inner}: B sigue`).toBeUndefined();
        const own = JSON.parse(result.rows[0]);
        expect(own.inner_xmin).toBe(own.xact_id);
        expect(effects().links).toBe(before.links + 1);
        record("8 raíz común · B primero", `${inner}, aborta A`, "B permitido (xmin propio); A revertido", manualResult.error!.code);
        continue;
      }
      expect(result.error?.code, `${inner}: aborta B`).toBe("40P01");
      const manualResult = await manual;
      expect(manualResult.error).toBeUndefined();
      const afterAbort = effects();
      expect(afterAbort.links).toBe(before.links);
      expect(afterAbort.outer_keys).toBe(before.outer_keys);
      await a.value(`${victim === "B, A confirma" ? "commit" : "rollback"}; select 'ok';`);
      // El reintento con la misma clave exterior es seguro.
      const retry = await b.run(confirmSql(inner, key, rule, pos, draft));
      if (victim === "B, A confirma") {
        expect(retry.error?.code).toBe("P0C20");
        expect(effects().links).toBe(before.links);
        record("8 raíz común · B primero", `${inner}, aborta B; A confirma; reintento`, "B revertido; reintento rechazado (confirmKeyCollision)", "40P01 → P0C20");
      } else {
        expect(retry.error).toBeUndefined();
        expect(effects().links).toBe(before.links + 1);
        record("8 raíz común · B primero", `${inner}, aborta B; A revierte; reintento`, "B revertido; reintento permitido", "40P01 → 00000");
      }
    }
    await a.value("reset role; select 'ok';"); await b.value("reset role; select 'ok';");
  });

  it("punto 8, sin raíz común (gasto privado y gasto con meta privada): sin interbloqueo; B espera en la clave", async () => {
    for (const kind of [["create_transaction", "me"], ["create_expense_with_goal", "me"]] as const) for (const ending of ["commit", "rollback"] as const) {
      const inner = kind[0] as Inner;
      await a.as(ids.sara); await b.as(ids.sara);
      const key = randomUUID(), rule = ruleFor(inner, kind[1]), pos = position(rule), draft = draftFor(inner, kind[1]);
      const before = effects();
      const manual = await a.value(`begin; ${manualSql(inner, derive(inner, key), draft)}`);
      const pending = b.run(confirmSql(inner, key, rule, pos, draft));
      await waitBlocked(b, "key");
      await a.value(`${ending}; select 'ok';`);
      const result = await pending;
      if (ending === "commit") {
        expect(result.error?.code, `${inner}: A confirma`).toBe("P0C20");
        expect(effects().links).toBe(before.links);
        expect(JSON.parse(movementState(inner, manual)).linked).toBe(0);
        record("8 sin raíz común", `${inner} (${kind[1]}), A confirma`, "rechazado por la comprobación posterior (confirmKeyCollision)", result.error!.code);
      } else {
        expect(result.error, `${inner}: A revierte`).toBeUndefined();
        const own = JSON.parse(result.rows[0]);
        expect(own.inner_xmin).toBe(own.xact_id);
        record("8 sin raíz común", `${inner} (${kind[1]}), A revierte`, "permitido (movimiento propio)", "00000");
      }
    }
    await a.value("reset role; select 'ok';"); await b.value("reset role; select 'ok';");
  });

  it("punto 9: dentro de un SAVEPOINT de la sesión, la confirmación aborta con confirmKeyCollision, sin efectos (fallo cerrado)", async () => {
    for (const inner of INNERS) {
      await a.as(inner === "create_shared_expense" ? ids.tomas : ids.sara);
      const before = effects();
      const r = await a.run(`begin; savepoint c2; ${confirmSql(inner, randomUUID(), ruleFor(inner), position(ruleFor(inner)), draftFor(inner))}`);
      expect(r.error?.code, inner).toBe("P0C20");
      await a.value("rollback; select 'ok';");
      expect(effects()).toEqual(before);
      record("9", `${inner} dentro de SAVEPOINT`, "rechazado (confirmKeyCollision) sin efectos", r.error!.code);
    }
    await a.value("reset role; select 'ok';");
  });
});
