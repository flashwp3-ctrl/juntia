// 007 · Recurrentes · integración de servidor (contracts/ci.md, `recurrences.test.ts`).
//
// Dos secciones, con las funciones reales de 20261203120200_recurring_functions.sql:
// - «confirmar y vincular» (T014): confirmación idempotente, vínculo 1:1 y compatibilidad (SC-007), D1 con la tabla de
//   SC-002 paso a paso (ADR-016 P5), P3 con «Cambiar frecuencia» completo, la equivalencia de F101-2 (ADR-016 P4; ADR-018
//   `[V]` 3) y SC-001.
// - «C2 definitiva» (T015; research R6, puntos 7 a 9): colisión en secuencia y concurrente, con y sin raíz común, con el
//   borrador que elige crear; procedencia por xmin; el importe mostrado del ingreso fijo y el toque único con una
//   sugerencia compatible pendiente (F141-25). Sustituye a la sonda de T002, que usaba exteriores desechables.
// Los clientes son conexiones psql con el JWT de prueba y el rol authenticated, como PostgREST dentro de cada petición:
// así una transacción queda abierta mientras la otra confirma. «Hoy» es el día de Bogotá (R18). Los datos son sintéticos
// (Sara, Tomás y Ana) y se borran al terminar.
import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PsqlClient as Client } from "./support/psql-client";
import { runnerSql } from "./support/sql";

type Inner = "create_transaction" | "create_shared_expense" | "create_expense_with_goal" | "contribute_to_goal";
type Draft = Record<string, unknown>;

const ids = { sara: randomUUID(), tomas: randomUUID(), ana: randomUUID(), group: randomUUID(), goalUs: randomUUID(), goalMe: randomUUID() };
const rules = { priv: randomUUID(), shared: randomUUID(), usGoal: randomUUID(), meGoal: randomUUID(), contrib: randomUUID(), income: randomUUID() };
const nextPosition: Record<string, number> = {};
const position = (rule: string) => (nextPosition[rule] = (nextPosition[rule] ?? 0) + 1);
let today = "";
const actors = () => `('${ids.sara}','${ids.tomas}','${ids.ana}')`;
const q = (text: string | null) => (text === null ? "null" : `'${text.replaceAll("'", "''")}'`);
const qj = (value: unknown) => (value === null ? "null" : `${q(JSON.stringify(value))}::jsonb`);

/** La clave derivada, calculada por el cliente igual que la exterior (research R6). */
function derive(inner: Inner, outer: string) {
  const hex = createHash("md5").update(`juntia:recurring-confirm:v1|${inner}|${outer.toLowerCase()}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
/** Fecha prevista de una posición de una regla diaria de la siembra (la versión es la 1 en todas). */
const planned = (rule: string, pos: number) => runnerSql(`select start_date+${pos - 1} from juntia_data.recurring_rules where id='${rule}';`);
/** El borrador que elige crear, con la lista blanca de cada confirmación (contracts/db-api.md). */
const draftFor = (inner: Inner, kind: "us" | "me" = "us"): Draft => {
  if (inner === "create_transaction") return { amount_minor: "4500000", category_id: "transport", description: null };
  if (inner === "create_shared_expense") return { amount_minor: "9500000", category_id: "services", description: null,
    payer_user_id: ids.sara, split_mode: "equal", parts: { [ids.sara]: "4750000", [ids.tomas]: "4750000" } };
  if (inner === "create_expense_with_goal") return kind === "us"
    ? { amount_minor: "3000000", category_id: "transport", description: null, payer_user_id: ids.sara, split_mode: "equal",
      parts: { [ids.sara]: "1500000", [ids.tomas]: "1500000" }, goal_id: ids.goalUs, own_minor: "1000000", requested_minor: "0" }
    : { amount_minor: "3000000", category_id: "transport", description: null, goal_id: ids.goalMe, own_minor: "1000000", requested_minor: "0" };
  return { funding_mode: "reserved" };
};
const ruleFor = (inner: Inner, kind: "us" | "me" = "us") =>
  inner === "create_transaction" ? rules.priv : inner === "create_shared_expense" ? rules.shared
  : inner === "create_expense_with_goal" ? (kind === "us" ? rules.usGoal : rules.meGoal) : rules.contrib;
/** La confirmación real, por la RPC pública. */
const confirmSql = (inner: Inner, key: string, rule: string, pos: number, draft: Draft | null) =>
  `select public.${inner === "contribute_to_goal" ? "confirm_contribution_occurrence" : "confirm_expense_occurrence"}(${q(key)},'${rule}',${pos},'${planned(rule, pos)}'::date,1,'${today}',${qj(draft)})::text;`;
const movementOf = (result: { movement: { transaction_id?: string; entry_id?: string } }) => result.movement.transaction_id ?? result.movement.entry_id!;

/** La escritura manual del cliente con la misma carga que la interior: la RPC pública de MVP-1. */
function manualSql(inner: Inner, key: string, draft: Draft) {
  const d = draft as Record<string, string | null | Record<string, string>>;
  const parts = d.parts ? qj(d.parts) : "null";
  const payer = d.payer_user_id ? `'${d.payer_user_id}'::uuid` : "null";
  if (inner === "create_transaction") return `select public.create_transaction(${q(key)},'expense',${q(d.amount_minor as string)},${q(d.category_id as string)},${q(today)},null)->>'id';`;
  if (inner === "create_shared_expense") return `select public.create_shared_expense(${q(key)},${q(d.amount_minor as string)},${q(d.category_id as string)},${q(today)},null,${payer},${q(d.split_mode as string)},null,${parts})->>'id';`;
  if (inner === "create_expense_with_goal") return `select public.create_expense_with_goal(${q(key)},${d.goal_id === ids.goalUs ? "'us'" : "'me'"},${q(d.amount_minor as string)},${q(d.category_id as string)},${q(today)},null,${payer},${q((d.split_mode as string | undefined) ?? null)},null,${parts},'${d.goal_id}'::uuid,${q(d.own_minor as string)},${q(d.requested_minor as string)})->>'id';`;
  return `select public.contribute_to_goal(${q(key)},'${ids.goalUs}'::uuid,'30000000',${q(today)},'reserved')->>'id';`;
}

/** Los efectos que una confirmación fallida no puede dejar: movimientos, asientos, hechos, vínculos, auditoría e idempotencia. */
function effects() {
  return JSON.parse(runnerSql(`select jsonb_build_object(
 'movements',(select count(*) from juntia_data.transactions where created_by in ${actors()}),
 'entries',(select count(*) from juntia_data.goal_ledger_entries where created_by in ${actors()}),
 'occurrences',(select count(*) from juntia_data.recurring_occurrences where created_by in ${actors()}),
 'links',(select count(*) from juntia_data.recurring_occurrence_links where created_by in ${actors()}),
 'audit',(select count(*) from juntia_data.audit_events where actor_user_id in ${actors()}),
 'outer_keys',(select count(*) from juntia_data.idempotency_records where actor_user_id in ${actors()} and action like 'confirm\\_%'),
 'inner_keys',(select count(*) from juntia_data.idempotency_records where actor_user_id in ${actors()} and action not like 'confirm\\_%'))::text;`)) as Record<string, number>;
}
const movementState = (inner: Inner, id: string) => runnerSql(inner === "contribute_to_goal"
  ? `select jsonb_build_object('exists',count(*),'linked',(select count(*) from juntia_data.recurring_occurrence_links where goal_entry_id='${id}'),'voided',(select count(*) from juntia_data.goal_ledger_entries where voids_entry_id='${id}')) from juntia_data.goal_ledger_entries where id='${id}';`
  : `select jsonb_build_object('exists',count(*),'status',min(status),'version',min(version),'linked',(select count(*) from juntia_data.recurring_occurrence_links where transaction_id='${id}')) from juntia_data.transactions where id='${id}';`);

/** Espera a que el cliente esté bloqueado y dice en qué: una raíz (pareja o meta) u otra transacción (la clave). */
async function waitBlocked(client: Client, on: "root" | "key") {
  await vi.waitFor(() => {
    const state = JSON.parse(runnerSql(`select jsonb_build_object('event',(select wait_event from pg_stat_activity where pid=${client.pid} and wait_event_type='Lock'),
 'root',exists(select 1 from pg_locks l where l.pid=${client.pid} and l.locktype='tuple' and l.relation in('juntia_data.groups'::regclass,'juntia_data.savings_goals'::regclass)))::text;`));
    expect(state.event, `${client.name} bloqueado`).toBeTruthy();
    if (on === "root") { expect(["transactionid", "tuple"]).toContain(state.event); expect(state.root, `${client.name} espera en la pareja o la meta`).toBe(true); }
    if (on === "key") { expect(state.event).toBe("transactionid"); expect(state.root, `${client.name} no espera en una raíz común`).toBe(false); }
  }, { timeout: 20000, interval: 250 });
}

const INNERS: Inner[] = ["create_transaction", "create_shared_expense", "create_expense_with_goal", "contribute_to_goal"];
const ROOTED: Inner[] = ["create_shared_expense", "create_expense_with_goal", "contribute_to_goal"];
let a: Client, b: Client, gate: Client;

beforeAll(async () => {
  today = runnerSql("select (now() at time zone 'America/Bogota')::date;");
  runnerSql(`begin; set local timezone to 'America/Bogota';
select tests.create_user('${ids.sara}','${ids.sara}@seed.test');
select tests.create_user('${ids.tomas}','${ids.tomas}@seed.test');
select tests.create_user('${ids.ana}','${ids.ana}@seed.test');
select tests.seed_couple('${ids.group}','${ids.sara}','${ids.tomas}');
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,created_by,created_at) values
 ('${ids.goalUs}',null,'${ids.group}','Viaje','travel',9000000000,'${ids.sara}',now()-interval '450 days'),
 ('${ids.goalMe}','${ids.sara}',null,'Fondo propio','emergency',9000000000,'${ids.sara}',now()-interval '450 days');
insert into juntia_data.goal_ledger_entries(goal_id,kind,member_user_id,amount_minor,entry_date,funding_mode,created_by) values
 ('${ids.goalUs}','contribution','${ids.sara}',500000000,current_date-420,'reserved','${ids.sara}'),
 ('${ids.goalUs}','contribution','${ids.tomas}',500000000,current_date-420,'reserved','${ids.tomas}'),
 ('${ids.goalMe}','contribution','${ids.sara}',500000000,current_date-420,'reserved','${ids.sara}');
insert into juntia_data.recurring_rules(id,kind,owner_user_id,group_id,goal_id,goal_ack_version,unit,"interval",origin_period_start,start_date,created_by,updated_by) values
 ('${rules.priv}','expense','${ids.sara}',null,null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.shared}','expense',null,'${ids.group}',null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.usGoal}','expense',null,'${ids.group}',null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.meGoal}','expense','${ids.sara}',null,null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.contrib}','goal_contribution','${ids.sara}',null,'${ids.goalUs}',1,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}'),
 ('${rules.income}','income','${ids.sara}',null,null,null,'day',1,current_date-400,current_date-400,'${ids.sara}','${ids.sara}');
insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,category_id,payer_user_id,split_mode,parts,funding_mode,income_type,certainty,created_by) values
 ('${rules.priv}',1,1,1,'Arriendo','fixed',4500000,'transport',null,null,null,null,null,null,'${ids.sara}'),
 ('${rules.shared}',1,1,1,'Internet','fixed',9500000,'services','${ids.sara}','equal','{"${ids.sara}":"4750000","${ids.tomas}":"4750000"}',null,null,null,'${ids.sara}'),
 ('${rules.usGoal}',1,1,1,'Tiquetes','fixed',3000000,'transport','${ids.sara}','equal','{"${ids.sara}":"1500000","${ids.tomas}":"1500000"}',null,null,null,'${ids.sara}'),
 ('${rules.meGoal}',1,1,1,'Curso','fixed',3000000,'transport',null,null,null,null,null,null,'${ids.sara}'),
 ('${rules.contrib}',1,1,1,'Aporte al viaje','fixed',30000000,null,null,null,null,'reserved',null,null,'${ids.sara}'),
 ('${rules.income}',1,1,1,'Salario','fixed',800000000,null,null,null,null,null,'usual','fixed','${ids.sara}');
commit;`);
  a = await new Client("A").open(); b = await new Client("B").open(); gate = await new Client("G").open();
});

afterAll(async () => {
  await Promise.all([a, b, gate].filter(Boolean).map((c) => c.close()));
  // Limpieza: solo preparación (replica), con los ids sintéticos de este archivo.
  runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.recurring_occurrence_links where occurrence_id in(select o.id from juntia_data.recurring_occurrences o join juntia_data.recurring_rules r on r.id=o.rule_id where r.created_by in ${actors()});
delete from juntia_data.recurring_occurrences where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors()});
delete from juntia_data.recurring_rule_versions where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors()});
delete from juntia_data.recurring_rule_pauses where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors()});
delete from juntia_data.recurring_rules where created_by in ${actors()};
delete from juntia_data.goal_status_events where goal_id in(select id from juntia_data.savings_goals where created_by in ${actors()});
delete from juntia_data.goal_usage_allocations where entry_id in(select id from juntia_data.goal_ledger_entries where goal_id in(select id from juntia_data.savings_goals where created_by in ${actors()}));
delete from juntia_data.goal_usage_confirmations where goal_id in(select id from juntia_data.savings_goals where created_by in ${actors()});
delete from juntia_data.goal_ledger_entries where goal_id in(select id from juntia_data.savings_goals where created_by in ${actors()});
delete from juntia_data.savings_goals where created_by in ${actors()};
delete from juntia_data.budget_versions where budget_id in(select id from juntia_data.budgets where created_by in ${actors()});
delete from juntia_data.budgets where created_by in ${actors()};
delete from juntia_data.transaction_allocations where transaction_id in(select id from juntia_data.transactions where created_by in ${actors()});
delete from juntia_data.transactions where created_by in ${actors()};
delete from juntia_data.audit_events where actor_user_id in ${actors()};
delete from juntia_data.idempotency_records where actor_user_id in ${actors()};
delete from juntia_data.group_invitations where group_id='${ids.group}';
delete from juntia_data.group_members where group_id='${ids.group}';
delete from juntia_data.groups where id='${ids.group}';
delete from auth.users where id in ${actors()};
commit;`);
});

/** Crea una regla con la función real y devuelve su id. */
async function createRule(c: Client, kind: string, context: string, goal: string | null, start: string, version: Draft, opts: { count?: number; unit?: string; day?: Draft | null } = {}) {
  const r = await c.json(`select public.create_recurring_rule(${q(randomUUID())},${q(kind)},${q(context)},${goal ? `'${goal}'::uuid` : "null"},${q(opts.unit ?? "day")},1,${q(start)},${qj(opts.day ?? null)},null,${opts.count ?? "null"},${qj(version)})::text;`);
  return r.rule_id as string;
}
const occOf = (c: Client, rule: string, pos: number) =>
  c.json(`select to_jsonb(x)::text from public.recurring_occurrences_between(null,'infinity'::date,'any','${rule}',${pos}) x;`);
const daysAgo = (n: number) => runnerSql(`select '${today}'::date-${n};`);
const activeAmong = (txs: string[]) => Number(runnerSql(`select count(*) from juntia_data.transactions where id in(${txs.map((t) => `'${t}'`).join(",")}) and status='active';`));

describe("confirmar y vincular (T014)", { timeout: 240_000 }, () => {
  it("confirmación idempotente: repetición idéntica, respuesta perdida después del commit y reintento con la misma clave", async () => {
    for (const inner of ["create_transaction", "contribute_to_goal"] as Inner[]) {
      await a.as(ids.sara);
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule);
      const before = effects();
      // La respuesta se pierde: la transacción ya hizo commit y el cliente no la leyó.
      await a.value(`begin; ${confirmSql(inner, key, rule, pos, draftFor(inner))} commit; select 'ok';`);
      const retry = await a.json(confirmSql(inner, key, rule, pos, draftFor(inner)));
      const again = await a.json(confirmSql(inner, key, rule, pos, draftFor(inner)));
      expect(again, inner).toEqual(retry);
      const after = effects();
      expect(inner === "contribute_to_goal" ? after.entries - before.entries : after.movements - before.movements, `${inner}: un solo movimiento`).toBe(1);
      expect(after.links - before.links).toBe(1);
      expect(after.outer_keys - before.outer_keys).toBe(1);
      // La misma clave con otra intención no escribe nada.
      const other = await a.run(confirmSql(inner, key, rule, pos, inner === "contribute_to_goal" ? { funding_mode: "available" } : { ...draftFor(inner), amount_minor: "4600000" }));
      expect(other.error?.code, `${inner}: otra huella`).toBe("JT008");
      expect(effects()).toEqual(after);
    }
  });

  it("vínculo 1:1 y rechazo de vínculos incompatibles (SC-007)", async () => {
    await a.as(ids.sara);
    const pos = position(rules.priv);
    const confirmed = await a.json(confirmSql("create_transaction", randomUUID(), rules.priv, pos, draftFor("create_transaction")));
    const tx = movementOf(confirmed);
    const next = position(rules.priv);
    const link = (rule: string, p: number, txId: string) =>
      a.run(`select public.link_occurrence(${q(randomUUID())},'${rule}',${p},'${planned(rule, p)}'::date,1,'${txId}'::uuid,null)::text;`);
    expect((await link(rules.priv, next, tx)).error?.code, "un movimiento ya vinculado").toBe("JT405");
    const income = await a.value(`select public.create_transaction(${q(randomUUID())},'income','4500000','income',${q(today)},null)->>'id';`);
    expect((await link(rules.priv, next, income)).error?.code, "gasto con ingreso").toBe("JT405");
    const shared = await a.value(manualSql("create_shared_expense", randomUUID(), draftFor("create_shared_expense")));
    expect((await link(rules.priv, next, shared)).error?.code, "privado con compartido").toBe("JT405");
    expect((await link(rules.shared, position(rules.shared), tx)).error?.code, "compartido con privado").toBe("JT405");
    const manual = await a.value(manualSql("create_transaction", randomUUID(), draftFor("create_transaction")));
    expect((await link(rules.priv, next, manual)).error).toBeUndefined();
    expect((await link(rules.priv, position(rules.priv), manual)).error?.code, "el mismo movimiento en otra instancia").toBe("JT405");
    expect(runnerSql(`select count(*) from juntia_data.recurring_occurrence_links where transaction_id in('${tx}','${manual}');`)).toBe("2");
  });

  it("D1 y la tabla de SC-002 (ADR-016 P5): 1, 1, 1, 1 y 0 movimientos activos; la sustitución técnica no reabre", async () => {
    await a.as(ids.sara); await b.as(ids.tomas);
    const p = position(rules.priv), s = position(rules.shared);
    const states = async () => [(await occOf(a, rules.priv, p)).state, (await occOf(b, rules.shared, s)).state];
    // 1. Confirmar el privado.
    const t1 = movementOf(await a.json(confirmSql("create_transaction", randomUUID(), rules.priv, p, draftFor("create_transaction"))));
    expect(await states()).toEqual(["confirmed", "pending"]);
    expect(activeAmong([t1])).toBe(1);
    // 2. Mover a Pareja (sustitución técnica): la privada sigue confirmada.
    const t2 = await a.value(`select public.reclassify_to_shared(${q(randomUUID())},'${t1}',1,'equal',null,${qj({ [ids.sara]: "2250000", [ids.tomas]: "2250000" })})->'shared'->>'id';`);
    expect(await states()).toEqual(["confirmed", "pending"]);
    expect(activeAmong([t1, t2])).toBe(1);
    // 3. Tomás vincula el reemplazo a la compartida.
    expect((await b.run(`select public.link_occurrence(${q(randomUUID())},'${rules.shared}',${s},'${planned(rules.shared, s)}'::date,1,'${t2}'::uuid,null)::text;`)).error).toBeUndefined();
    expect(await states()).toEqual(["confirmed", "confirmed"]);
    expect(activeAmong([t1, t2])).toBe(1);
    // 4. Deshacer Mover a Pareja: la privada sigue confirmada con T3; la compartida vuelve a pendiente.
    const t3 = await a.value(`select public.undo_reclassify_to_shared(${q(randomUUID())},'${t2}',1)->>'restored_private_id';`);
    expect(await states()).toEqual(["confirmed", "pending"]);
    expect((await occOf(a, rules.priv, p)).effective_transaction_id).toBe(t3);
    expect((await occOf(b, rules.shared, s)).reopened).toBe(true);
    expect(activeAmong([t1, t2, t3])).toBe(1);
    // 5. Anular el privado restaurado (anulación económica): las dos pendientes, cero activos.
    await a.value(`select public.void_transaction(${q(randomUUID())},'${t3}',1,'delete')->>'status';`);
    expect(await states()).toEqual(["pending", "pending"]);
    expect(activeAmong([t1, t2, t3])).toBe(0);
  });

  it("P3: editar no duplica ni pierde instancias en ningún estado; «Cambiar frecuencia» completo, atómico e idempotente", async () => {
    await a.as(ids.sara);
    const rule = await createRule(a, "expense", "me", null, daysAgo(9), { name: "Clases", amount_kind: "fixed", amount_minor: "2000000", category_id: "other" });
    await a.value(`select public.confirm_expense_occurrence(${q(randomUUID())},'${rule}',1,'${daysAgo(9)}'::date,1,'${today}',${qj({ amount_minor: "2000000" })})::text;`);
    await a.value(`select public.skip_occurrence(${q(randomUUID())},'${rule}',2,'${daysAgo(8)}'::date,1)::text;`);
    await a.value(`select public.skip_occurrence(${q(randomUUID())},'${rule}',3,'${daysAgo(7)}'::date,1)::text;`);
    await a.value(`select public.unskip_occurrence(${q(randomUUID())},'${rule}',3,'${daysAgo(7)}'::date,1)::text;`);
    const window = () => a.json(`select jsonb_agg(jsonb_build_array(x.position,x.state,x.version_no) order by x.position)::text from public.recurring_occurrences_between('${daysAgo(9)}'::date,'${today}'::date+5,'me','${rule}') x;`);
    const facts = () => runnerSql(`select count(*)||'/'||count(distinct position) from juntia_data.recurring_occurrences where rule_id='${rule}';`);
    const before = await window(), factsBefore = facts();
    const edited = await a.json(`select public.update_recurring_rule(${q(randomUUID())},'${rule}',1,${qj({ amount_minor: "2500000" })})::text;`);
    const after = await window();
    expect(after.filter((x: unknown[]) => (x[0] as number) <= 10)).toEqual(before.filter((x: unknown[]) => (x[0] as number) <= 10));
    expect(after.filter((x: unknown[]) => (x[0] as number) > 10).every((x: unknown[]) => x[2] === 2)).toBe(true);
    expect(after.map((x: unknown[]) => x[0])).toEqual(before.map((x: unknown[]) => x[0]));
    expect(facts()).toBe(factsBefore);
    // «Cambiar frecuencia»: una lista obsoleta falla sin cambiar nada; la buena finaliza y crea una sola vez.
    const newRule = { unit: "week", interval: 1, start_date: runnerSql(`select '${today}'::date+3;`), day: { weekday: Number(runnerSql(`select extract(isodow from '${today}'::date+3);`)) },
      version: { name: "Clases", amount_kind: "fixed", amount_minor: "6000000", category_id: "other" } };
    const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(newRule)})::text;`);
    const version = edited.version as number;
    const rulesBefore = runnerSql(`select count(*) from juntia_data.recurring_rules where owner_user_id='${ids.sara}';`);
    const stale = await a.run(`select public.change_recurring_frequency(${q(randomUUID())},'${rule}',${version},${qj([...preview.expected].slice(1))},${qj(newRule)})::text;`);
    expect(stale.error?.code, "lista obsoleta").toBe("JT402");
    expect(runnerSql(`select lifecycle||'/'||version from juntia_data.recurring_rules where id='${rule}';`)).toBe(`open/${version}`);
    expect(runnerSql(`select count(*) from juntia_data.recurring_rules where owner_user_id='${ids.sara}';`)).toBe(rulesBefore);
    const key = randomUUID();
    const changed = await a.json(`select public.change_recurring_frequency(${q(key)},'${rule}',${version},${qj(preview.expected)},${qj(newRule)})::text;`);
    const repeated = await a.json(`select public.change_recurring_frequency(${q(key)},'${rule}',${version},${qj(preview.expected)},${qj(newRule)})::text;`);
    expect(repeated).toEqual(changed);
    expect(changed.disposition, "con historia, la anterior se finaliza").toBe("ended");
    expect(Number(runnerSql(`select count(*) from juntia_data.recurring_rules where owner_user_id='${ids.sara}';`))).toBe(Number(rulesBefore) + 1);
    expect((await a.json(`select to_jsonb(o)::text from public.recurring_rules_overview o where o.id='${changed.new_rule_id}';`)).state).toBe("active");
    expect(await a.value(`select count(*) from public.recurring_occurrences_between(null,'${today}'::date,'me','${changed.new_rule_id}') x where x.state='pending';`), "la nueva no nace con pendientes retroactivas").toBe("0");
  });

  it("P3: «Cambiar frecuencia» de un aporte, en los dos escenarios de §3.4", async () => {
    await a.as(ids.sara);
    const goal = await a.json(`select public.create_goal(${q(randomUUID())},'me','Moto','vehicle','900000000',null)::text;`);
    await a.value(`select public.contribute_to_goal(${q(randomUUID())},'${goal.id}','100000',${q(today)},'reserved')::text;`);
    const usage = await a.json(`select public.create_expense_with_goal(${q(randomUUID())},'me','100000','transport',${q(today)},null,null,null,null,null,'${goal.id}','100000','0')::text;`);
    const rule = await createRule(a, "goal_contribution", "me", goal.id, daysAgo(3), { name: "Aporte a la moto", amount_kind: "fixed", amount_minor: "2000000", funding_mode: "reserved" });
    const newRule = { unit: "week", interval: 1, start_date: runnerSql(`select '${today}'::date+2;`), day: { weekday: Number(runnerSql(`select extract(isodow from '${today}'::date+2);`)) },
      version: { name: "Aporte a la moto", amount_kind: "fixed", amount_minor: "5000000", funding_mode: "reserved" } };
    const change = async () => {
      const r = runnerSql(`select version from juntia_data.recurring_rules where id='${rule}';`);
      const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(newRule)})::text;`);
      return a.run(`select public.change_recurring_frequency(${q(randomUUID())},'${rule}',${r},${qj(preview.expected)},${qj(newRule)})::text;`);
    };
    // Con la meta inactiva, el flujo no está disponible y no cambia nada.
    await a.value(`select public.archive_goal(${q(randomUUID())},'${goal.id}',1)::text;`);
    const rulesBefore = runnerSql(`select count(*) from juntia_data.recurring_rules where owner_user_id='${ids.sara}';`);
    const inactive = await change();
    expect(inactive.error?.code, "meta inactiva").toBe("JT202");
    expect(runnerSql(`select lifecycle from juntia_data.recurring_rules where id='${rule}';`)).toBe("open");
    expect(runnerSql(`select count(*) from juntia_data.recurring_rules where owner_user_id='${ids.sara}';`)).toBe(rulesBefore);
    // Con la meta otra vez activa tras la pausa goal_inactive, la dueña puede usarlo y la nueva nace activa.
    await a.value(`select public.remove_goal_usage(${q(randomUUID())},'${usage.id}',${usage.version})::text;`);
    expect((await a.json(`select to_jsonb(o)::text from public.recurring_rules_overview o where o.id='${rule}';`)).state).toBe("paused");
    const active = await change();
    expect(active.error).toBeUndefined();
    const created = JSON.parse(active.rows[0]);
    expect((await a.json(`select to_jsonb(o)::text from public.recurring_rules_overview o where o.id='${created.new_rule_id}';`)).state).toBe("active");
    expect(runnerSql(`select goal_ack_version from juntia_data.recurring_rules where id='${created.new_rule_id}';`)).toBe(runnerSql(`select version from juntia_data.savings_goals where id='${goal.id}';`));
  });

  it("F143-2: con c > 0, «Cambiar frecuencia» rechaza por la RPC un sucesor con alguna posición <= hoy, sin ningún efecto (ADR-016 §3.4)", async () => {
    await a.as(ids.sara);
    const rule = await createRule(a, "expense", "me", null, daysAgo(3), { name: "Parqueadero", amount_kind: "fixed", amount_minor: "500000", category_id: "transport" });
    const footprint = () => runnerSql(`select jsonb_build_object(
 'rules',(select count(*) from juntia_data.recurring_rules where owner_user_id='${ids.sara}'),
 'old',(select lifecycle||':'||version from juntia_data.recurring_rules where id='${rule}'),
 'versions',(select count(*) from juntia_data.recurring_rule_versions v join juntia_data.recurring_rules r on r.id=v.rule_id where r.owner_user_id='${ids.sara}'),
 'occurrences',(select count(*) from juntia_data.recurring_occurrences o join juntia_data.recurring_rules r on r.id=o.rule_id where r.owner_user_id='${ids.sara}'),
 'links',(select count(*) from juntia_data.recurring_occurrence_links where created_by='${ids.sara}'),
 'audit',(select count(*) from juntia_data.audit_events where actor_user_id='${ids.sara}'))::text;`);
    const version = { name: "Parqueadero", amount_kind: "fixed", amount_minor: "500000", category_id: "transport" };
    const weekly = (start: string) => ({ unit: "week", interval: 1, start_date: start, day: { weekday: Number(runnerSql(`select extract(isodow from '${start}'::date);`)) }, version });
    const once = (start: string) => ({ unit: "once", interval: 1, start_date: start, version });
    for (const [label, newRule] of [["semanal desde hace diez días", weekly(daysAgo(10))], ["semanal desde ayer", weekly(daysAgo(1))], ["semanal desde hoy", weekly(today)],
      ["una sola fecha pasada", once(daysAgo(2))]] as const) {
      const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(newRule)})::text;`);
      expect(Number(preview.c), label).toBeGreaterThan(0);
      const before = footprint();
      const r = await a.run(`select public.change_recurring_frequency(${q(randomUUID())},'${rule}',1,${qj(preview.expected)},${qj(newRule)})::text;`);
      expect([r.error?.code, r.error?.message], label).toEqual(["JT407", "recurrenceInvalid"]);
      expect(footprint(), label).toBe(before);
    }
    // El límite: con la primera fecha mañana, sí.
    const tomorrow = runnerSql(`select '${today}'::date+1;`);
    const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(weekly(tomorrow))})::text;`);
    const ok = await a.json(`select public.change_recurring_frequency(${q(randomUUID())},'${rule}',1,${qj(preview.expected)},${qj(weekly(tomorrow))})::text;`);
    expect(ok.past_pending_count).toBe(0);
    // Y la misma forma de una sola fecha, con la fecha mañana, también pasa: el rechazo de arriba es por la fecha.
    const other = await createRule(a, "expense", "me", null, daysAgo(3), version);
    const otherPreview = await a.json(`select public.recurring_end_preview('${other}','change',${qj(once(tomorrow))})::text;`);
    const onceOk = await a.json(`select public.change_recurring_frequency(${q(randomUUID())},'${other}',1,${qj(otherPreview.expected)},${qj(once(tomorrow))})::text;`);
    expect(onceOk.past_pending_count).toBe(0);
  });

  it("F143-2: con c = 0 (R19), «Cambiar frecuencia» es eliminar y crear: arranca por omisión en la fecha de la anterior y admite una inicial pasada con su aviso de C-8", async () => {
    await a.as(ids.sara);
    const version = { name: "Lavandería", amount_kind: "fixed", amount_minor: "300000", category_id: "home" };
    const later = runnerSql(`select '${today}'::date+5;`);
    for (const [start, pending] of [[later, 0], [daysAgo(2), 3]] as const) {
      const rule = await createRule(a, "expense", "me", null, later, version);
      const newRule = { unit: "day", interval: 1, start_date: start, version };
      const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(newRule)})::text;`);
      expect(Number(preview.c)).toBe(0);
      const r = await a.json(`select public.change_recurring_frequency(${q(randomUUID())},'${rule}',1,${qj(preview.expected)},${qj(newRule)})::text;`);
      expect([r.disposition, r.past_pending_count], start).toEqual(["deleted", pending]);
    }
  });

  it("F143-11: de un compromiso con N a una sola fecha, por la RPC: N′ = 0 pide la confirmación, N′ = 1 crea la fecha sin N y N′ >= 2 se rechaza sin efectos", async () => {
    await a.as(ids.sara);
    const version = { name: "Clases de piano", amount_kind: "fixed", amount_minor: "800000", category_id: "other" };
    const tomorrow = runnerSql(`select '${today}'::date+1;`);
    const once = { unit: "once", interval: 1, start_date: tomorrow, version };
    const footprint = () => runnerSql(`select jsonb_build_object(
 'rules',(select count(*) from juntia_data.recurring_rules where owner_user_id='${ids.sara}'),
 'lifecycles',(select string_agg(lifecycle,',' order by id) from juntia_data.recurring_rules where owner_user_id='${ids.sara}'),
 'versions',(select count(*) from juntia_data.recurring_rule_versions v join juntia_data.recurring_rules r on r.id=v.rule_id where r.owner_user_id='${ids.sara}'),
 'occurrences',(select count(*) from juntia_data.recurring_occurrences o join juntia_data.recurring_rules r on r.id=o.rule_id where r.owner_user_id='${ids.sara}'),
 'audit',(select count(*) from juntia_data.audit_events where actor_user_id='${ids.sara}'),
 'keys',(select count(*) from juntia_data.idempotency_records where actor_user_id='${ids.sara}'))::text;`);
    // Diaria desde hace dos días: c = 3 (anteayer, ayer y hoy). Con N = 3, 4 y 5, N′ = 0, 1 y 2.
    const prepare = async (count: number, nPrime: number) => {
      const rule = await createRule(a, "expense", "me", null, daysAgo(2), version, { count });
      const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(once)})::text;`);
      expect([Number(preview.c), Number(preview.n_prime)], `N = ${count}`).toEqual([3, nPrime]);
      return { rule, preview };
    };
    const change = (rule: string, preview: { expected: unknown }, key: string, allow = false) =>
      a.run(`select public.change_recurring_frequency(${q(key)},'${rule}',1,${qj(preview.expected)},${qj(once)},${allow})::text;`);

    // N′ = 0: sin la confirmación, frequencyChangeEmpty y nada cambia; con ella, finaliza (o elimina) sin regla nueva.
    const zero = await prepare(3, 0);
    let before = footprint();
    const empty = await change(zero.rule, zero.preview, randomUUID());
    expect([empty.error?.code, empty.error?.message]).toEqual(["JT408", "frequencyChangeEmpty"]);
    expect(footprint()).toBe(before);
    const ended = JSON.parse((await change(zero.rule, zero.preview, randomUUID(), true)).rows[0]);
    expect(ended.new_rule_id).toBeNull();

    // N′ = 1: la sucesora es una sola fecha, sin N (una regla `once` no lo lleva), con el mismo tipo y contexto; idempotente.
    const one = await prepare(4, 1);
    const key = randomUUID();
    const first = await change(one.rule, one.preview, key);
    expect(first.error).toBeUndefined();
    const created = JSON.parse(first.rows[0]);
    expect(created.past_pending_count).toBe(0);
    expect(runnerSql(`select jsonb_build_array(kind,group_id,unit,occurrence_count,end_date,start_date::text,lifecycle)::text from juntia_data.recurring_rules where id='${created.new_rule_id}';`))
      .toBe(JSON.stringify(["expense", null, "once", null, null, tomorrow, "open"]).replace(/,/g, ", "));
    const positions = await a.json(`select jsonb_agg(jsonb_build_array(x."position",x.planned_date))::text from public.recurring_occurrences_between(null,'infinity'::date,'any','${created.new_rule_id}') x;`);
    expect(positions).toEqual([[1, tomorrow]]);
    before = footprint();
    const replay = await change(one.rule, one.preview, key);
    expect(JSON.parse(replay.rows[0])).toEqual(created);
    expect(footprint()).toBe(before);

    // N′ = 2: una sola fecha no cubre dos obligaciones. Decisión de los fundadores (4 de diciembre de 2026, F143-11):
    // con N′ >= 2, la pantalla no ofrece «una sola fecha» y el servidor la rechaza: JT407 exacto, ningún efecto y la
    // anterior abierta. No cambia el contrato de la RPC.
    const two = await prepare(5, 2);
    before = footprint();
    const rejected = await change(two.rule, two.preview, randomUUID());
    expect([rejected.error?.code, rejected.error?.message]).toEqual(["JT407", "recurrenceInvalid"]);
    expect(footprint()).toBe(before);
    expect(runnerSql(`select lifecycle from juntia_data.recurring_rules where id='${two.rule}';`)).toBe("open");

    // F143-11 A (ronda 3 de GPT): N′ lo calcula el servidor y el cliente no lo sustituye. Un N explícito 0 o negativo, con
    // «Finalizar sin nueva», no elude la decisión: con N′ = 2 sigue siendo JT407 exacto, sin efectos. Tampoco hacia otra
    // frecuencia (un N <= 0 es inválido en cualquier unidad), y un N explícito en una sola fecha es inválido aunque sea 1.
    const changeWith = (rule: string, preview: { expected: unknown }, payload: object, allow: boolean) =>
      a.run(`select public.change_recurring_frequency(${q(randomUUID())},'${rule}',1,${qj(preview.expected)},${qj(payload)},${allow})::text;`);
    const weekly = { unit: "week", interval: 1, start_date: tomorrow, day: { weekday: Number(runnerSql(`select extract(isodow from '${tomorrow}'::date);`)) }, version };
    for (const [label, payload, allow] of [
      ["una sola fecha, N = 0, finalizar sin nueva", { ...once, occurrence_count: 0 }, true],
      ["una sola fecha, N = -1, finalizar sin nueva", { ...once, occurrence_count: -1 }, true],
      ["una sola fecha, N = 0", { ...once, occurrence_count: 0 }, false],
      ["una sola fecha, N = 1", { ...once, occurrence_count: 1 }, false],
      ["una sola fecha, N nulo explícito", { ...once, occurrence_count: null }, false],
      ["una sola fecha, N nulo explícito, finalizar sin nueva", { ...once, occurrence_count: null }, true],
      ["semanal, N = 0, finalizar sin nueva", { ...weekly, occurrence_count: 0 }, true],
      ["semanal, N = -3, finalizar sin nueva", { ...weekly, occurrence_count: -3 }, true],
    ] as const) {
      before = footprint();
      const r = await changeWith(two.rule, two.preview, payload, allow);
      expect([r.error?.code, r.error?.message], label).toEqual(["JT407", "recurrenceInvalid"]);
      expect(footprint(), label).toBe(before);
    }
    expect(runnerSql(`select lifecycle from juntia_data.recurring_rules where id='${two.rule}';`)).toBe("open");

    // El nulo explícito vale como ausente: con N′ = 1, la sucesora es la misma una sola fecha sin N.
    const nullOne = await prepare(4, 1);
    const viaNull = await changeWith(nullOne.rule, nullOne.preview, { ...once, occurrence_count: null }, false);
    expect(viaNull.error).toBeUndefined();
    expect(runnerSql(`select jsonb_build_array(unit,occurrence_count,start_date::text)::text from juntia_data.recurring_rules where id='${JSON.parse(viaNull.rows[0]).new_rule_id}';`))
      .toBe(JSON.stringify(["once", null, tomorrow]).replace(/,/g, ", "));
  });

  it("F143-12: «Cambiar frecuencia» no reduce el compromiso (un N pedido menor que N′ es JT407), sí lo amplía; un N pedido que no es entero es JT407", async () => {
    await a.as(ids.sara);
    const version = { name: "Clases de natación", amount_kind: "fixed", amount_minor: "600000", category_id: "other" };
    const tomorrow = runnerSql(`select '${today}'::date+1;`);
    const weekly = { unit: "week", interval: 1, start_date: tomorrow, day: { weekday: Number(runnerSql(`select extract(isodow from '${tomorrow}'::date);`)) }, version };
    const footprint = () => runnerSql(`select jsonb_build_object(
 'rules',(select count(*) from juntia_data.recurring_rules where owner_user_id='${ids.sara}'),
 'lifecycles',(select string_agg(lifecycle,',' order by id) from juntia_data.recurring_rules where owner_user_id='${ids.sara}'),
 'versions',(select count(*) from juntia_data.recurring_rule_versions v join juntia_data.recurring_rules r on r.id=v.rule_id where r.owner_user_id='${ids.sara}'),
 'occurrences',(select count(*) from juntia_data.recurring_occurrences o join juntia_data.recurring_rules r on r.id=o.rule_id where r.owner_user_id='${ids.sara}'),
 'audit',(select count(*) from juntia_data.audit_events where actor_user_id='${ids.sara}'),
 'keys',(select count(*) from juntia_data.idempotency_records where actor_user_id='${ids.sara}'))::text;`);
    // Diaria desde hace dos días: c = 3. Con N = 7, N′ = 4; con N = 3, N′ = 0.
    const prepare = async (count: number, nPrime: number) => {
      const rule = await createRule(a, "expense", "me", null, daysAgo(2), version, { count });
      const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(weekly)})::text;`);
      expect([Number(preview.c), Number(preview.n_prime)], `N = ${count}`).toEqual([3, nPrime]);
      return { rule, preview };
    };
    const change = (p: { rule: string; preview: { expected: unknown } }, payload: object, allow: boolean) =>
      a.run(`select public.change_recurring_frequency(${q(randomUUID())},'${p.rule}',1,${qj(p.preview.expected)},${qj(payload)},${allow})::text;`);
    // N de la sucesora (desde la tabla) y sus posiciones (por la función pública, con la sesión de Sara).
    const newRuleOf = async (r: { rows: string[] }) => {
      const id = JSON.parse(r.rows[0]).new_rule_id as string;
      const positions = await a.value(`select count(*) from public.recurring_occurrences_between(null,'infinity'::date,'any','${id}');`);
      return [Number(runnerSql(`select occurrence_count from juntia_data.recurring_rules where id='${id}';`)), Number(positions)];
    };

    // N′ = 4 y N pedido = 2: reducir el compromiso es del flujo Editar (§3.4 y §6.1), no de «Cambiar frecuencia»; con
    // o sin «Finalizar sin nueva», JT407 exacto y nada cambia. Lo mismo con un N pedido que no es un entero válido.
    const four = await prepare(7, 4);
    for (const [label, payload, allow] of [
      ["N′ = 4, N pedido = 2", { ...weekly, occurrence_count: 2 }, false],
      ["N′ = 4, N pedido = 2, finalizar sin nueva", { ...weekly, occurrence_count: 2 }, true],
      ["N pedido 2.5", { ...weekly, occurrence_count: 2.5 }, false],
      ["N pedido \"abc\"", { ...weekly, occurrence_count: "abc" }, false],
      ["N pedido fuera de rango", { ...weekly, occurrence_count: 99999999999 }, false],
    ] as const) {
      const before = footprint();
      const r = await change(four, payload, allow);
      expect([r.error?.code, r.error?.message], label).toEqual(["JT407", "recurrenceInvalid"]);
      expect(footprint(), label).toBe(before);
    }
    expect(runnerSql(`select lifecycle from juntia_data.recurring_rules where id='${four.rule}';`)).toBe("open");

    // N′ = 4 y N pedido = 4: la sucesora nace con sus cuatro posiciones.
    const same = await change(four, { ...weekly, occurrence_count: 4 }, false);
    expect(same.error).toBeUndefined();
    expect(await newRuleOf(same)).toEqual([4, 4]);

    // N′ = 0 y N pedido = 2: la ampliación explícita de §3.4 crea la sucesora con dos posiciones.
    const zero = await prepare(3, 0);
    const widened = await change(zero, { ...weekly, occurrence_count: 2 }, false);
    expect(widened.error).toBeUndefined();
    expect(await newRuleOf(widened)).toEqual([2, 2]);
  });

  it("equivalencia de F101-2 (ADR-016 P4; ADR-018 [V] 3): un aporte manual y uno confirmado son indistinguibles para Tomás", async () => {
    await a.as(ids.sara);
    const goals = [] as string[];
    for (const name of ["Viaje manual", "Viaje programado"]) goals.push((await a.json(`select public.create_goal(${q(randomUUID())},'us',${q(name)},'travel','900000000',null)::text;`)).id);
    const manual = await a.json(`select public.contribute_to_goal(${q(randomUUID())},'${goals[0]}','2000000',${q(today)},'reserved')::text;`);
    const rule = await createRule(a, "goal_contribution", "me", goals[1], today, { name: "Aporte", amount_kind: "fixed", amount_minor: "2000000", funding_mode: "reserved" });
    const confirmed = await a.json(`select public.confirm_contribution_occurrence(${q(randomUUID())},'${rule}',1,'${today}'::date,1,'${today}',null)::text;`);
    await b.as(ids.tomas);
    const strip = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).filter(([k]) => !/(^id$|_id$|^name$|created_at|updated_at|_at$)/.test(k)));
    const view = async (name: string, goal: string) => (await b.json(`select coalesce(jsonb_agg(to_jsonb(v) order by to_jsonb(v)::text),'[]')::text from public.${name} v where v.${name === "goals_overview" ? "id" : "goal_id"}='${goal}';`)) as Record<string, unknown>[];
    for (const name of ["goal_entries", "goal_activity", "goal_member_balances", "goals_overview"]) {
      const [m, r] = [await view(name, goals[0]), await view(name, goals[1])];
      expect(r.map(strip), name).toEqual(m.map(strip));
      expect(r.map((x) => Object.keys(x).sort()), `${name}: mismas columnas`).toEqual(m.map((x) => Object.keys(x).sort()));
    }
    // F143-7: las columnas reales de la pila (last_contribution_date y last_contribution_created_at), presentes, con valor
    // y cada una igual a la de su propio aporte.
    const overview = async (goal: string) => (await view("goals_overview", goal))[0];
    for (const [goal, entry] of [[goals[0], manual.id], [goals[1], movementOf(confirmed)]] as const) {
      const row = await overview(goal);
      expect(Object.keys(row)).toEqual(expect.arrayContaining(["last_contribution_date", "last_contribution_created_at"]));
      expect(row.last_contribution_date).toBe(today);
      expect(row.last_contribution_created_at).not.toBeNull();
      const own = JSON.parse(runnerSql(`select jsonb_build_object('date',entry_date,'created_at',created_at)::text from juntia_data.goal_ledger_entries where id='${entry}';`));
      expect(row.last_contribution_date).toBe(own.date);
      expect(Date.parse(String(row.last_contribution_created_at))).toBe(Date.parse(own.created_at));
    }
    // Los errores de Tomás sobre cada aporte: exactamente entryNotVoidable, sin ningún efecto económico.
    const economy = () => runnerSql(`select jsonb_build_object('entries',(select count(*) from juntia_data.goal_ledger_entries where goal_id in('${goals[0]}','${goals[1]}')),
 'goals',(select jsonb_agg(to_jsonb(g) order by g.id) from juntia_data.savings_goals g where g.id in('${goals[0]}','${goals[1]}')))::text;`);
    const economyBefore = economy();
    const voidOf = (entry: string) => b.run(`select public.void_goal_entry(${q(randomUUID())},'${entry}','void')::text;`);
    for (const entry of [movementOf(confirmed), manual.id]) {
      const r = await voidOf(entry);
      expect([r.error?.code, r.error?.message]).toEqual(["JT206", "entryNotVoidable"]);
    }
    expect(economy()).toBe(economyBefore);
    // Ninguna lectura de Tomás nombra la regla privada.
    for (const name of ["recurring_rules_overview", "occurrence_links", "recurring_link_history"])
      expect(await b.value(`select count(*) from public.${name} v where to_jsonb(v)::text like '%${rule}%';`), name).toBe("0");
  });

  it("SC-001: las cifras de Inicio, Actividad, Balance, presupuestos, Análisis, Metas y DEC-G04 no cambian con las recurrencias", async () => {
    const views = ["me_month_summary", "couple_month_summary", "couple_balance", "couple_expenses", "couple_settlements", "my_transactions", "my_transaction_months",
      "couple_transaction_months", "my_shared_parts", "budget_months", "budget_history", "metric_months", "goals_overview", "goals_totals", "goal_entries", "goal_activity",
      "goal_member_balances", "expense_goal_funding"];
    const snapshot = async () => {
      const out: Record<string, string> = {};
      for (const [who, c] of [[ids.sara, a], [ids.tomas, b]] as const) {
        await c.as(who);
        for (const v of views) out[`${who}:${v}`] = await c.value(`select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]')::text from public.${v} x;`);
      }
      return out;
    };
    await a.as(ids.sara);
    await a.value(`select public.create_budget(${q(randomUUID())},'me','transport','50000000')::text;`);
    // F143-8: los movimientos que se vincularán existen ANTES de la foto inicial. Vincularlos después es solo de
    // recurrencias, así que la foto no puede cambiar con la instancia ya confirmada.
    const linkedTx = (await a.json(`select public.create_transaction(${q(randomUUID())},'expense','4000000','home',${q(daysAgo(5))},null)::text;`)) as { id: string; version: number };
    const reopenTx = (await a.json(`select public.create_transaction(${q(randomUUID())},'expense','2500000','home',${q(daysAgo(4))},null)::text;`)) as { id: string; version: number };
    const before = await snapshot();
    // El dataset de recurrencias, con instancias en todos los estados: prevista, pendiente, omitida, omitida y deshecha,
    // cancelada al finalizar, consumida por una pausa, confirmada por un vínculo; en Yo, en Nosotros, de ingreso y de aporte.
    await a.as(ids.sara);
    const r1 = await createRule(a, "expense", "me", null, daysAgo(6), { name: "Mercado", amount_kind: "fixed", amount_minor: "3000000", category_id: "market" });
    await a.value(`select public.skip_occurrence(${q(randomUUID())},'${r1}',1,'${daysAgo(6)}'::date,1)::text;`);
    await a.value(`select public.skip_occurrence(${q(randomUUID())},'${r1}',2,'${daysAgo(5)}'::date,1)::text;`);
    await a.value(`select public.unskip_occurrence(${q(randomUUID())},'${r1}',2,'${daysAgo(5)}'::date,1)::text;`);
    const r2 = await createRule(a, "expense", "us", null, daysAgo(3), { name: "Luz", amount_kind: "range", amount_min_minor: "1000000", amount_max_minor: "2000000", category_id: "services",
      payer_user_id: ids.sara, split_mode: "equal", parts: { [ids.sara]: "1000000", [ids.tomas]: "1000000" } });
    const r3 = await createRule(a, "income", "me", null, daysAgo(2), { name: "Clases dadas", amount_kind: "range", amount_min_minor: "1000000", amount_max_minor: "3000000", income_type: "extraordinary", certainty: "estimated" });
    await a.value(`select public.pause_recurring_rule(${q(randomUUID())},'${r3}',1)::text;`);
    const r4 = await createRule(a, "expense", "me", null, daysAgo(4), { name: "Club", amount_kind: "fixed", amount_minor: "1000000", category_id: "entertainment" });
    const preview = await a.json(`select public.recurring_end_preview('${r4}','end')::text;`);
    await a.value(`select public.end_recurring_rule(${q(randomUUID())},'${r4}',1,${qj(preview.expected)})::text;`);
    const r5 = await createRule(a, "goal_contribution", "me", ids.goalUs, daysAgo(1), { name: "Aporte", amount_kind: "fixed", amount_minor: "1000000", funding_mode: "reserved" });
    const rLinked = await createRule(a, "expense", "me", null, daysAgo(5), { name: "Arriendo", amount_kind: "fixed", amount_minor: "4000000", category_id: "home" });
    await a.value(`select public.link_occurrence(${q(randomUUID())},'${rLinked}',1,'${daysAgo(5)}'::date,1,'${linkedTx.id}'::uuid,null)::text;`);
    const rReopen = await createRule(a, "expense", "me", null, daysAgo(4), { name: "Gas", amount_kind: "fixed", amount_minor: "2500000", category_id: "home" });
    await a.value(`select public.link_occurrence(${q(randomUUID())},'${rReopen}',1,'${daysAgo(4)}'::date,1,'${reopenTx.id}'::uuid,null)::text;`);
    const stateOf = async (rule: string, pos: number) => {
      const o = await occOf(a, rule, pos);
      return `${o.state}${o.reopened ? "+D1" : ""}${o.unskipped_at ? "+deshecha" : ""}`;
    };
    const expected: [string, string, number, string][] = [["omitida", r1, 1, "skipped"], ["omitida y deshecha", r1, 2, "pending+deshecha"], ["pendiente", r1, 3, "pending"],
      ["prevista", r1, 8, "forecast"], ["pendiente compartida", r2, 1, "pending"], ["consumida por la pausa", r3, 4, "consumed"], ["cancelada al finalizar", r4, 1, "cancelled"],
      ["pendiente de aporte", r5, 1, "pending"], ["confirmada por vínculo", rLinked, 1, "confirmed"], ["confirmada, antes de D1", rReopen, 1, "confirmed"]];
    for (const [label, rule, pos, state] of expected) expect(await stateOf(rule, pos), label).toBe(state);
    expect(await snapshot(), "con las instancias ya confirmadas por vínculo").toEqual(before);
    // D1: anular el gasto vinculado es una escritura de MVP-1 (sí cambia las cifras) y reabre la instancia.
    await a.as(ids.sara);
    await a.value(`select public.void_transaction(${q(randomUUID())},'${reopenTx.id}',${reopenTx.version ?? 1},'delete')->>'status';`);
    expect(await stateOf(rReopen, 1), "reabierta por D1").toBe("pending+D1");
    expect(await stateOf(rLinked, 1)).toBe("confirmed");
    // Con la reabierta y todos los demás estados presentes, las cifras son exactamente las de la misma base sin ninguna
    // fila de recurrencias.
    const withRecurrences = await snapshot();
    const mine = [r1, r2, r3, r4, r5, rLinked, rReopen].map((r) => `'${r}'`).join(",");
    runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.recurring_occurrence_links where occurrence_id in(select id from juntia_data.recurring_occurrences where rule_id in(${mine}));
delete from juntia_data.recurring_occurrences where rule_id in(${mine});
delete from juntia_data.recurring_rule_pauses where rule_id in(${mine});
delete from juntia_data.recurring_rule_versions where rule_id in(${mine});
delete from juntia_data.recurring_rules where id in(${mine});
commit;`);
    expect(await snapshot(), "sin ninguna fila de recurrencias").toEqual(withRecurrences);
  });
});

describe("C2 definitiva (T015): clave derivada, colisión y procedencia", { timeout: 240_000 }, () => {
  it("procedencia por xmin: en una confirmación normal la fila interior es de esta transacción, con las cuatro interiores", async () => {
    for (const inner of INNERS) {
      await a.as(ids.sara);
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule);
      const r = await a.run(`begin; select (pg_current_xact_id()::xid)::text; ${confirmSql(inner, key, rule, pos, draftFor(inner))} commit;`);
      expect(r.error, inner).toBeUndefined();
      const [xid, result] = [r.rows[0], JSON.parse(r.rows[1])];
      const movement = movementOf(result);
      expect(runnerSql(`select xmin::text from juntia_data.idempotency_records where action='${inner}' and idempotency_key='${derive(inner, key)}' and actor_user_id='${ids.sara}';`), `${inner}: xmin`).toBe(xid);
      expect(runnerSql(`select xmin::text from juntia_data.${inner === "contribute_to_goal" ? "goal_ledger_entries" : "transactions"} where id='${movement}';`)).toBe(xid);
      expect(runnerSql(`select xmin::text from juntia_data.recurring_occurrence_links where ${inner === "contribute_to_goal" ? "goal_entry_id" : "transaction_id"}='${movement}';`)).toBe(xid);
      expect(runnerSql(`select created_by::text from juntia_data.${inner === "contribute_to_goal" ? "goal_ledger_entries" : "transactions"} where id='${movement}';`), `${inner}: autor`).toBe(ids.sara);
    }
  });

  it("dentro de un SAVEPOINT de la sesión, la confirmación aborta con confirmKeyCollision, sin efectos (fallo cerrado)", async () => {
    for (const inner of INNERS) {
      await a.as(ids.sara);
      const before = effects();
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule), marker = `marca exterior ${randomUUID()}`;
      // La transacción exterior escribe algo propio antes del SAVEPOINT; la confirmación falla dentro de él.
      const r = await a.run(`begin; select public.create_transaction(${q(randomUUID())},'expense','100000','transport',${q(today)},${q(marker)})->>'id'; savepoint c2;
${confirmSql(inner, key, rule, pos, draftFor(inner))}`);
      expect([r.error?.code, r.error?.message], inner).toEqual(["JT412", "confirmKeyCollision"]);
      // ROLLBACK TO SAVEPOINT: la exterior sigue viva, conserva su escritura y no tiene nada parcial de la confirmación.
      const inside = await a.json(`rollback to savepoint c2; reset role; select jsonb_build_object(
 'outer',(select count(*) from juntia_data.transactions where description=${q(marker)}),
 'occurrence',(select count(*) from juntia_data.recurring_occurrences where rule_id='${rule}' and position=${pos}),
 'links',(select count(*) from juntia_data.recurring_occurrence_links l join juntia_data.recurring_occurrences o on o.id=l.occurrence_id where o.rule_id='${rule}' and o.position=${pos}),
 'keys',(select count(*) from juntia_data.idempotency_records where actor_user_id='${ids.sara}' and idempotency_key in('${key}','${derive(inner, key)}')),
 'audit',(select count(*) from juntia_data.audit_events where actor_user_id='${ids.sara}' and entity_type like 'recurring%' and occurred_at>=transaction_timestamp()))::text;`);
      expect(inside, inner).toEqual({ outer: 1, occurrence: 0, links: 0, keys: 0, audit: 0 });
      await a.value("rollback; select 'ok';");
      expect(effects()).toEqual(before);
    }
  });

  it("colisión en secuencia, con el borrador que elige crear: confirmKeyCollision sin ningún efecto; otra clave confirma", async () => {
    for (const inner of INNERS) {
      await a.as(ids.sara);
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule), draft = draftFor(inner);
      const manual = await a.value(manualSql(inner, derive(inner, key), draft));
      const before = effects(), manualBefore = movementState(inner, manual);
      const collided = await a.run(confirmSql(inner, key, rule, pos, draft));
      expect(collided.error?.code, inner).toBe("JT412");
      expect(collided.error?.message).toBe("confirmKeyCollision");
      expect(effects()).toEqual(before);
      expect(movementState(inner, manual)).toBe(manualBefore);
      expect(JSON.parse(manualBefore).linked).toBe(0);
      const other = await a.run(confirmSql(inner, randomUUID(), rule, pos, draft));
      expect(other.error).toBeUndefined();
      expect(movementOf(JSON.parse(other.rows[0]))).not.toBe(manual);
    }
  });

  it("colisión concurrente con raíz común, A primero: B espera antes de la interior; colisión si A confirma, movimiento propio si A revierte", async () => {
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
        expect(result.error?.code, `${inner}: A confirma`).toBe("JT412");
        expect(after.links).toBe(before.links);
        expect(after.outer_keys).toBe(before.outer_keys);
        expect(JSON.parse(movementState(inner, manual)).linked).toBe(0);
      } else {
        expect(result.error, `${inner}: A revierte`).toBeUndefined();
        expect(after.links).toBe(before.links + 1);
      }
    }
  });

  it("colisión concurrente con raíz común, B primero: 40P01, retryable y reintento seguro", async () => {
    for (const inner of ROOTED) for (const victim of ["B, A confirma", "B, A revierte", "A"] as const) {
      // La víctima es quien comprueba antes el interbloqueo (deadlock_timeout por sesión). Las dos esperas que cierran el
      // ciclo empiezan al soltar la barrera, así que la víctima con 2 s y la otra con 30 s no dependen de cuánto tarde.
      await a.as(ids.sara, victim === "A" ? "2s" : "30s");
      await b.as(ids.sara, victim === "A" ? "30s" : "200ms");
      const key = randomUUID(), rule = ruleFor(inner), pos = position(rule), draft = draftFor(inner);
      const before = effects();
      // La barrera toma la pareja; B (la confirmación) llega primero a ella y A (la manual) después, ya con su clave.
      await gate.value(`begin; select id from juntia_data.groups where id='${ids.group}' for update; select 'ok';`);
      const confirming = b.run(confirmSql(inner, key, rule, pos, draft));
      await waitBlocked(b, "root");
      const manual = a.run(`begin; ${manualSql(inner, derive(inner, key), draft)}`);
      await vi.waitFor(() => expect(runnerSql(`select count(*) from pg_stat_activity where pid=${a.pid} and wait_event_type='Lock';`)).toBe("1"), { timeout: 20000, interval: 100 });
      await gate.value("commit; select 'ok';");
      const result = await confirming;
      if (victim === "A") {
        const manualResult = await manual;
        expect(manualResult.error?.code, `${inner}: aborta A`).toBe("40P01");
        await a.value("rollback; select 'ok';");
        expect(result.error, `${inner}: B sigue`).toBeUndefined();
        expect(effects().links).toBe(before.links + 1);
        continue;
      }
      expect(result.error?.code, `${inner}: aborta B`).toBe("40P01");
      const manualResult = await manual;
      expect(manualResult.error).toBeUndefined();
      const afterAbort = effects();
      expect(afterAbort.links).toBe(before.links);
      expect(afterAbort.outer_keys).toBe(before.outer_keys);
      await a.value(`${victim === "B, A confirma" ? "commit" : "rollback"}; select 'ok';`);
      // El reintento con la misma clave exterior es seguro: colisión sin efectos si A confirmó; confirma si A revirtió.
      const retry = await b.run(confirmSql(inner, key, rule, pos, draft));
      if (victim === "B, A confirma") {
        expect(retry.error?.code).toBe("JT412");
        expect(effects().links).toBe(before.links);
      } else {
        expect(retry.error).toBeUndefined();
        expect(effects().links).toBe(before.links + 1);
      }
    }
    await a.as(ids.sara); await b.as(ids.sara);
  });

  it("colisión concurrente sin raíz común (gasto privado y gasto con meta privada): sin interbloqueo; la detecta la comprobación posterior", async () => {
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
        expect(result.error?.code, `${inner}: A confirma`).toBe("JT412");
        expect(effects().links).toBe(before.links);
        expect(JSON.parse(movementState(inner, manual)).linked).toBe(0);
      } else {
        expect(result.error, `${inner}: A revierte`).toBeUndefined();
        expect(effects().links).toBe(before.links + 1);
      }
    }
  });

  it("F141-25: el importe mostrado del ingreso fijo; el toque único se rechaza con una sugerencia compatible pendiente", async () => {
    await a.as(ids.sara);
    const last = Number(runnerSql(`select '${today}'::date-start_date+1 from juntia_data.recurring_rules where id='${rules.income}';`));
    // El importe mostrado viaja como texto (spec 002 FR-008 y su T023; ADR-013 §4.3), igual que en el cliente.
    const income = (pos: number, shown: string) => a.run(`select public.confirm_income_occurrence(${q(randomUUID())},'${rules.income}',${pos},'${planned(rules.income, pos)}'::date,1,'${today}',null,${q(shown)}::text)::text;`);
    // Lejos de hoy, fuera de la ventana de sugerencias (ADR-016 §7.6): solo cuenta el importe mostrado.
    const old = position(rules.income);
    expect((await income(old, "800000001")).error?.code, "ingreso: otro importe mostrado").toBe("JT402");
    expect((await income(old, "800000000")).error, "ingreso: el importe mostrado").toBeUndefined();
    // Un movimiento manual compatible, sin vincular, cerca de la fecha prevista: el toque único no lo ignora.
    await a.value(`select public.create_transaction(${q(randomUUID())},'income','800000000','income',${q(today)},null)->>'id';`);
    expect((await income(last, "800000000")).error?.code, "ingreso con sugerencia").toBe("JT404");
    const lastExpense = Number(runnerSql(`select '${today}'::date-start_date+1 from juntia_data.recurring_rules where id='${rules.priv}';`));
    await a.value(manualSql("create_transaction", randomUUID(), draftFor("create_transaction")));
    expect((await a.run(confirmSql("create_transaction", randomUUID(), rules.priv, lastExpense, null))).error?.code, "gasto con sugerencia").toBe("JT404");
    expect((await a.run(confirmSql("create_transaction", randomUUID(), rules.priv, lastExpense, draftFor("create_transaction")))).error, "gasto con borrador").toBeUndefined();
    const lastContribution = Number(runnerSql(`select '${today}'::date-start_date+1 from juntia_data.recurring_rules where id='${rules.contrib}';`));
    await a.value(manualSql("contribute_to_goal", randomUUID(), draftFor("contribute_to_goal")));
    expect((await a.run(confirmSql("contribute_to_goal", randomUUID(), rules.contrib, lastContribution, null))).error?.code, "aporte con sugerencia").toBe("JT404");
  });

  it("gate de ae6ba82 (spec 002 FR-008 y su T023): el importe mostrado del ingreso es texto; uno inválido es invalidAmount sin efectos, con o sin borrador", async () => {
    await a.as(ids.sara);
    const income = (pos: number, shown: string | null, draft: Draft | null = null) => a.run(`select public.confirm_income_occurrence(${q(randomUUID())},'${rules.income}',${pos},'${planned(rules.income, pos)}'::date,1,'${today}',${qj(draft)},${q(shown)}::text)::text;`);
    // Lejos de hoy (regla diaria desde hace 400 días), fuera de la ventana de sugerencias.
    const pos = position(rules.income);
    const before = effects();
    for (const shown of ["abc", "", "-1", "1.5", "8e8", " 800000000", "99999999999999999999"]) {
      expect((await income(pos, shown)).error, `importe mostrado ${JSON.stringify(shown)}`).toEqual({ code: "JT002", message: "invalidAmount" });
      expect(effects(), `sin efectos con ${JSON.stringify(shown)}`).toEqual(before);
    }
    expect((await income(pos, "abc", { amount_minor: "800000000" })).error, "inválido con borrador").toEqual({ code: "JT002", message: "invalidAmount" });
    // Sin importe mostrado, el toque único sigue siendo occurrenceChanged, como con bigint.
    expect((await income(pos, null)).error, "toque único sin importe mostrado").toEqual({ code: "JT402", message: "occurrenceChanged" });
    expect(effects(), "sin efectos").toEqual(before);
    // El importe en texto confirma, y el movimiento lleva el importe de la versión.
    const ok = await income(pos, "800000000");
    expect(ok.error, "importe mostrado en texto").toBeUndefined();
    const id = (JSON.parse(ok.rows[0]) as { movement: { transaction_id: string } }).movement.transaction_id;
    expect(runnerSql(`select amount_minor::text||'|'||type from juntia_data.transactions where id='${id}';`)).toBe("800000000|income");
  });

  it("F143-14 A: la huella de idempotencia usa el importe mostrado normalizado (ADR-013 §3.1): un reintento equivalente devuelve lo guardado; otro importe es JT008", async () => {
    await a.as(ids.sara);
    const pos = position(rules.income);
    const key = randomUUID();
    const income = (k: string, shown: string | null) => a.run(`select public.confirm_income_occurrence(${q(k)},'${rules.income}',${pos},'${planned(rules.income, pos)}'::date,1,'${today}',null,${q(shown)}::text)::text;`);
    const first = await income(key, "800000000");
    expect(first.error, "primera vez").toBeUndefined();
    const saved = JSON.parse(first.rows[0]);
    const after = effects();
    // Mismo importe con otra escritura: el resultado guardado, sin movimientos, vínculos, auditoría ni claves nuevas.
    for (const shown of ["0800000000", "800000000", "000800000000"]) {
      const again = await income(key, shown);
      expect(again.error, `reintento con ${shown}`).toBeUndefined();
      expect(JSON.parse(again.rows[0]), `resultado guardado con ${shown}`).toEqual(saved);
      expect(effects(), `sin efectos con ${shown}`).toEqual(after);
    }
    expect((await income(key, "800000100")).error, "otro importe con la misma clave").toEqual({ code: "JT008", message: "idempotencyKeyReused" });
    expect(effects(), "sin efectos con otro importe").toEqual(after);
    // Los negativos se conservan: inválido es JT002 y sin importe ni borrador es JT402, sin efectos.
    const other = position(rules.income);
    const bad = (shown: string | null) => a.run(`select public.confirm_income_occurrence(${q(randomUUID())},'${rules.income}',${other},'${planned(rules.income, other)}'::date,1,'${today}',null,${q(shown)}::text)::text;`);
    expect((await bad("08x")).error, "inválido").toEqual({ code: "JT002", message: "invalidAmount" });
    expect((await bad(null)).error, "sin importe ni borrador").toEqual({ code: "JT402", message: "occurrenceChanged" });
    expect(effects(), "sin efectos en los negativos").toEqual(after);
  });
});
