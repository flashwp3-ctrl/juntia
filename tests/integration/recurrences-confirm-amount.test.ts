// 007 · Recurrentes · Confirmar en Nosotros un gasto compartido con otro importe u otro reparto (defecto de la corrida T079 de
// A2c, 6 dic 2026).
//
// El defecto: `confirm_expense_occurrence` pasa a `create_shared_expense` o `create_expense_with_goal` las `parts` del borrador
// o, si no vienen, las de la versión (`case when p_draft ? 'parts' then … else v.parts end`), y `validate_shared_split` exige que
// sumen el importe y sigan el redondeo de ADR-002 v1. La hoja no mandaba partes, así que todo importe distinto del de la versión
// (Internet que llega más caro, cualquier regla de rango) y todo cambio de modo fallaban con JT110 `invalidSplit`. La base no
// cambia (sin migración): la hoja calcula las partes con `occurrenceDraftParts`, el mismo `splitAmount` de Anotar.
//
// Aquí, por la RPC pública y con las funciones reales, para cada modo de la versión (50/50, porcentaje, partes por importe y
// rango 50/50) y para el gasto con meta compartida:
// - el borrador de antes del arreglo (sin partes) se rechaza con JT110 y no deja nada: es la causa;
// - el borrador que arma la app ahora (con `occurrenceDraftParts`) se confirma y deja las asignaciones del importe nuevo.
// Los clientes son conexiones psql con el JWT de prueba y el rol authenticated, como en recurrences-split-percents.test.ts.
// Datos sintéticos (Sara y Tomás), cifras ficticias; se borran al terminar.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { withEffectiveSplit } from "../../src/features/recurrences/occurrence-split";
import { PsqlClient as Client } from "./support/psql-client";
import { runnerSql } from "./support/sql";

type Json = Record<string, unknown>;
type Version = { splitMode: string | null; splitPercents: number[] | null };

const TIMEOUT = 180_000;
const ids = { sara: randomUUID(), tomas: randomUUID(), group: randomUUID(), goal: randomUUID() };
const actors = () => `('${ids.sara}','${ids.tomas}')`;
const q = (text: string | null) => (text === null ? "null" : `'${text.replaceAll("'", "''")}'`);
const qj = (value: unknown) => (value === null ? "null" : `${q(JSON.stringify(value))}::jsonb`);
const minor = (pesos: number) => String(pesos * 100);
let today = "";
let a: Client;

/** Sara entra primero a la pareja (join_order 1). Son los integrantes que la hoja recibe del detalle. */
const members = () => [{ userId: ids.sara, joinOrder: 1 }, { userId: ids.tomas, joinOrder: 2 }];
const parts = (sara: number, tomas: number) => ({ [ids.sara]: minor(sara), [ids.tomas]: minor(tomas) });
const daysAgo = (n: number) => runnerSql(`select '${today}'::date-${n};`);

const footprint = () => runnerSql(`select jsonb_build_object(
 'occurrences',(select count(*) from juntia_data.recurring_occurrences where created_by in ${actors()}),
 'links',(select count(*) from juntia_data.recurring_occurrence_links where created_by in ${actors()}),
 'movements',(select count(*) from juntia_data.transactions where created_by in ${actors()}),
 'allocations',(select count(*) from juntia_data.transaction_allocations x join juntia_data.transactions t on t.id=x.transaction_id where t.created_by in ${actors()}),
 'entries',(select count(*) from juntia_data.goal_ledger_entries where created_by in ${actors()}),
 'audit',(select count(*) from juntia_data.audit_events where actor_user_id in ${actors()}),
 'keys',(select count(*) from juntia_data.idempotency_records where actor_user_id in ${actors()}))::text;`);

/** Una regla diaria de la pareja desde hace treinta días (tiene posiciones pendientes <= hoy), por la función real. */
async function createShared(version: Json) {
  const sql = `select public.create_recurring_rule(${q(randomUUID())},'expense','us',null,'day',1,${q(daysAgo(30))},null,null,null,${qj({
    name: "Internet", category_id: "services", payer_user_id: ids.sara, ...version })})::text;`;
  return (await a.json(sql)).rule_id as string;
}
const confirmSql = (rule: string, pos: number, draft: unknown) =>
  `select public.confirm_expense_occurrence(${q(randomUUID())},'${rule}',${pos},'${runnerSql(`select start_date+${pos - 1} from juntia_data.recurring_rules where id='${rule}';`)}'::date,1,'${today}',${qj(draft)})::text;`;
const allocations = (tx: string) => JSON.parse(runnerSql(`select jsonb_object_agg(user_id::text,amount_minor::text)::text from juntia_data.transaction_allocations where transaction_id='${tx}';`));

/** El borrador tal como lo manda la hoja tras el arreglo: el de antes con el reparto efectivo de `withEffectiveSplit` (F157-1). */
const appDraft = (before: Json, version: Version, fixedMinor: string | null): Json => withEffectiveSplit(before, version, fixedMinor, members());
const EQUAL: Version = { splitMode: "equal", splitPercents: null };
const PERCENT: Version = { splitMode: "percent", splitPercents: [60, 40] };
const AMOUNT: Version = { splitMode: "amount", splitPercents: null };
const V_EQUAL = { amount_kind: "fixed", amount_minor: minor(95_000), split_mode: "equal", parts: parts(47_500, 47_500) };
const V_PERCENT = { amount_kind: "fixed", amount_minor: minor(95_000), split_mode: "percent", split_percents: [60, 40], parts: parts(57_000, 38_000) };
const V_AMOUNT = { amount_kind: "fixed", amount_minor: minor(95_000), split_mode: "amount", parts: parts(60_000, 35_000) };

type Case = { label: string; version: Json; view: Version; fixedMinor: string | null; before: Json; expected: Record<string, string> };
const CASES = (): Case[] => [
  { label: "50/50 con otro importe (Internet más caro; el peso que sobra, a join_order 1)",
    version: { amount_kind: "fixed", amount_minor: minor(95_000), split_mode: "equal", parts: parts(47_500, 47_500) },
    view: { splitMode: "equal", splitPercents: null }, fixedMinor: minor(95_000), before: { amount_minor: minor(105_001) }, expected: parts(52_501, 52_500) },
  { label: "porcentaje 60/40 con otro importe (mayor residuo)",
    version: { amount_kind: "fixed", amount_minor: minor(95_000), split_mode: "percent", split_percents: [60, 40], parts: parts(57_000, 38_000) },
    view: { splitMode: "percent", splitPercents: [60, 40] }, fixedMinor: minor(95_000), before: { amount_minor: minor(105_001) }, expected: parts(63_001, 42_000) },
  { label: "partes por importe con otro importe (la hoja pide 50/50)",
    version: { amount_kind: "fixed", amount_minor: minor(95_000), split_mode: "amount", parts: parts(60_000, 35_000) },
    view: { splitMode: "amount", splitPercents: null }, fixedMinor: minor(95_000), before: { amount_minor: minor(100_000), split_mode: "equal" }, expected: parts(50_000, 50_000) },
  { label: "rango 50/50 (las partes de la versión son del máximo)",
    version: { amount_kind: "range", amount_min_minor: minor(80_000), amount_max_minor: minor(120_000), split_mode: "equal", parts: parts(60_000, 60_000) },
    view: { splitMode: "equal", splitPercents: null }, fixedMinor: null, before: { amount_minor: minor(97_300) }, expected: parts(48_650, 48_650) },
  // F157-1: el mismo importe con otro porcentaje u otro modo.
  { label: "50/50 → 60/40 con el mismo importe", version: V_EQUAL, view: EQUAL, fixedMinor: minor(95_000),
    before: { split_mode: "percent", split_percents: [60, 40] }, expected: parts(57_000, 38_000) },
  { label: "60/40 → 70/30 con el mismo importe (solo el porcentaje)", version: V_PERCENT, view: PERCENT, fixedMinor: minor(95_000),
    before: { split_mode: "percent", split_percents: [70, 30] }, expected: parts(66_500, 28_500) },
  { label: "60/40 → 50/50 con el mismo importe (quita los porcentajes)", version: V_PERCENT, view: PERCENT, fixedMinor: minor(95_000),
    before: { split_mode: "equal" }, expected: parts(47_500, 47_500) },
  { label: "partes por importe → 60/40 con el mismo importe", version: V_AMOUNT, view: AMOUNT, fixedMinor: minor(95_000),
    before: { split_mode: "percent", split_percents: [60, 40] }, expected: parts(57_000, 38_000) },
  { label: "partes por importe → 50/50 con el mismo importe", version: V_AMOUNT, view: AMOUNT, fixedMinor: minor(95_000),
    before: { split_mode: "equal" }, expected: parts(47_500, 47_500) },
  { label: "60/40 → 70/30 con otro importe", version: V_PERCENT, view: PERCENT, fixedMinor: minor(95_000),
    before: { amount_minor: minor(105_001), split_mode: "percent", split_percents: [70, 30] }, expected: parts(73_501, 31_500) },
];

beforeAll(async () => {
  today = runnerSql("select (now() at time zone 'America/Bogota')::date;");
  runnerSql(`begin; set local timezone to 'America/Bogota';
select tests.create_user('${ids.sara}','${ids.sara}@seed.test');
select tests.create_user('${ids.tomas}','${ids.tomas}@seed.test');
select tests.seed_couple('${ids.group}','${ids.sara}','${ids.tomas}');
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,created_by,created_at) values
 ('${ids.goal}',null,'${ids.group}','Viaje','travel',9000000000,'${ids.sara}',now()-interval '60 days');
insert into juntia_data.goal_ledger_entries(goal_id,kind,member_user_id,amount_minor,entry_date,funding_mode,created_by) values
 ('${ids.goal}','contribution','${ids.sara}',500000000,current_date-50,'reserved','${ids.sara}'),
 ('${ids.goal}','contribution','${ids.tomas}',500000000,current_date-50,'reserved','${ids.tomas}');
commit;`);
  a = await new Client("S").open();
  await a.as(ids.sara);
});

afterAll(async () => {
  await a?.close();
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

/** El borrador de antes se rechaza con JT110 sin dejar nada; el de ahora confirma con las partes esperadas. */
async function expectFixed(label: string, rule: string, before: Json, now: Json, expected: Record<string, string>) {
  const prior = footprint();
  const r = await a.run(confirmSql(rule, 1, before));
  expect(r.error?.code, `${label}: sin partes (antes del arreglo)`).toBe("JT110");
  expect(footprint(), `${label}: el rechazo no deja nada`).toBe(prior);
  expect(now.parts, `${label}: la app calcula partes`).toEqual(expected);
  const ok = await a.run(confirmSql(rule, 2, now));
  expect(ok.error, `${label}: con las partes de la app`).toBeUndefined();
  expect(allocations(JSON.parse(ok.rows[0]).movement.transaction_id), label).toEqual(expected);
}

describe("Confirmar en Nosotros con otro importe u otro reparto (corrida T079 de A2c)", { timeout: TIMEOUT }, () => {
  it("gasto compartido: cada modo de la versión, sin partes JT110 y con las de la app, confirmado", async () => {
    for (const k of CASES()) {
      const rule = await createShared(k.version);
      await expectFixed(k.label, rule, k.before, appDraft(k.before, k.view, k.fixedMinor), k.expected);
    }
  }, TIMEOUT);

  it("gasto con meta compartida: el mismo defecto y el mismo arreglo (create_expense_with_goal)", async () => {
    // Con meta el importe viaja siempre (A2c); el uso de la meta no cambia el reparto del gasto.
    const goal = { goal_id: ids.goal, own_minor: minor(10_000), requested_minor: "0" };
    const cases: [string, Json, Version, Json, Record<string, string>][] = [
      ["con meta, 50/50 con otro importe", V_EQUAL, EQUAL, { amount_minor: minor(30_001) }, parts(15_001, 15_000)],
      ["con meta, 60/40 con otro importe", V_PERCENT, PERCENT, { amount_minor: minor(30_001) }, parts(18_001, 12_000)],
      ["con meta, 60/40 → 70/30 con el mismo importe", V_PERCENT, PERCENT, { amount_minor: minor(95_000), split_mode: "percent", split_percents: [70, 30] }, parts(66_500, 28_500)],
      ["con meta, 60/40 → 50/50 con el mismo importe", V_PERCENT, PERCENT, { amount_minor: minor(95_000), split_mode: "equal" }, parts(47_500, 47_500)],
      ["con meta, partes por importe con otro importe (50/50)", V_AMOUNT, AMOUNT, { amount_minor: minor(30_000), split_mode: "equal" }, parts(15_000, 15_000)],
    ];
    for (const [label, version, view, split, expected] of cases) {
      const rule = await createShared(version);
      const before = { ...split, ...goal };
      await expectFixed(label, rule, before, appDraft(before, view, minor(95_000)), expected);
    }
  }, TIMEOUT);

  it("el mismo importe y el mismo modo siguen sin partes: valen las de la versión", async () => {
    const rule = await createShared({ amount_kind: "fixed", amount_minor: minor(95_000), split_mode: "percent", split_percents: [60, 40], parts: parts(57_000, 38_000) });
    const draft = appDraft({ payer_user_id: ids.tomas }, { splitMode: "percent", splitPercents: [60, 40] }, minor(95_000));
    expect(draft).toEqual({ payer_user_id: ids.tomas });
    const ok = await a.json(confirmSql(rule, 1, draft));
    expect(allocations(ok.movement.transaction_id)).toEqual(parts(57_000, 38_000));
  }, TIMEOUT);
});
