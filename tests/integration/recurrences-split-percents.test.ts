// 007 · Recurrentes · `split_percents` con valor JSON `null` (F147-2; migración 20261205120000_recurring_split_percents_null.sql).
//
// Defecto de A1: `create_recurring_rule` y `confirm_expense_occurrence` extraían los porcentajes con
// `jsonb_array_elements_text`, que con un `null` de JSON falla con 22023 («cannot extract elements from a scalar») y llega
// al cliente como «unexpected». La clave ausente funcionaba. Aquí se fija, por la RPC pública y con las funciones reales:
// - crear y cambiar frecuencia: la clave ausente y el `null` de JSON significan lo mismo, sin porcentajes;
// - confirmar (gasto compartido y gasto con meta compartida): la clave ausente hereda la versión y el `null` de JSON deja
//   el reparto sin porcentajes, igual que `parts` en la misma función;
// - siguen rechazados el escalar, el objeto, los elementos que no son enteros (JT407, sin efectos) y los porcentajes que
//   no suman 100 o que sobran en un reparto a partes iguales (JT110, de validate_shared_split, sin efectos).
// Los clientes son conexiones psql con el JWT de prueba y el rol authenticated, como en recurrences.test.ts. Los datos
// son sintéticos (Sara y Tomás) y se borran al terminar.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PsqlClient as Client } from "./support/psql-client";
import { runnerSql } from "./support/sql";

type Json = Record<string, unknown>;

const TIMEOUT = 120_000;
const ids = { sara: randomUUID(), tomas: randomUUID(), group: randomUUID(), goal: randomUUID() };
const actors = () => `('${ids.sara}','${ids.tomas}')`;
const q = (text: string | null) => (text === null ? "null" : `'${text.replaceAll("'", "''")}'`);
const qj = (value: unknown) => (value === null ? "null" : `${q(JSON.stringify(value))}::jsonb`);
let today = "";
let a: Client;

const daysAgo = (n: number) => runnerSql(`select '${today}'::date-${n};`);
const equalParts = (total: number) => ({ [ids.sara]: String(total / 2), [ids.tomas]: String(total / 2) });
/** Sara entra primero a la pareja (join_order 1): el primer porcentaje es el suyo. */
const percentParts = (total: number, first: number) => ({ [ids.sara]: String((total * first) / 100), [ids.tomas]: String((total * (100 - first)) / 100) });
const sharedVersion = (extra: Json = {}): Json => ({ name: "Internet", amount_kind: "fixed", amount_minor: "9500000", category_id: "services",
  payer_user_id: ids.sara, split_mode: "equal", parts: equalParts(9500000), ...extra });

/** Lo que una escritura rechazada no puede dejar: reglas, versiones, instancias, movimientos, auditoría e idempotencia. */
const footprint = () => runnerSql(`select jsonb_build_object(
 'rules',(select count(*) from juntia_data.recurring_rules where created_by in ${actors()}),
 'lifecycles',(select string_agg(lifecycle||':'||version,',' order by id) from juntia_data.recurring_rules where created_by in ${actors()}),
 'versions',(select count(*) from juntia_data.recurring_rule_versions where created_by in ${actors()}),
 'occurrences',(select count(*) from juntia_data.recurring_occurrences where created_by in ${actors()}),
 'movements',(select count(*) from juntia_data.transactions where created_by in ${actors()}),
 'entries',(select count(*) from juntia_data.goal_ledger_entries where created_by in ${actors()}),
 'audit',(select count(*) from juntia_data.audit_events where actor_user_id in ${actors()}),
 'keys',(select count(*) from juntia_data.idempotency_records where actor_user_id in ${actors()}))::text;`);

const createSql = (version: unknown, start: string) =>
  `select public.create_recurring_rule(${q(randomUUID())},'expense','us',null,'day',1,${q(start)},null,null,null,${qj(version)})::text;`;
/** Crea una regla diaria de la pareja con la función real y devuelve su id. */
async function createShared(version: Json, start: string) {
  return (await a.json(createSql(version, start))).rule_id as string;
}
const storedPercents = (rule: string) =>
  runnerSql(`select coalesce(split_percents::text,'null') from juntia_data.recurring_rule_versions where rule_id='${rule}' order by version_no desc limit 1;`);

/** Confirma la posición `pos` de una regla diaria (fecha prevista = inicio + pos − 1) con un borrador. */
const confirmSql = (rule: string, pos: number, draft: unknown) =>
  `select public.confirm_expense_occurrence(${q(randomUUID())},'${rule}',${pos},'${runnerSql(`select start_date+${pos - 1} from juntia_data.recurring_rules where id='${rule}';`)}'::date,1,'${today}',${qj(draft)})::text;`;
const allocations = (tx: string) => JSON.parse(runnerSql(`select jsonb_object_agg(user_id::text,amount_minor::text)::text from juntia_data.transaction_allocations where transaction_id='${tx}';`));

const SHARED_DRAFT = (extra: Json = {}): Json => ({ amount_minor: "9500000", category_id: "services", description: null, payer_user_id: ids.sara,
  split_mode: "equal", parts: equalParts(9500000), ...extra });
const GOAL_DRAFT = (extra: Json = {}): Json => ({ amount_minor: "3000000", category_id: "transport", description: null, payer_user_id: ids.sara,
  split_mode: "equal", parts: equalParts(3000000), goal_id: ids.goal, own_minor: "1000000", requested_minor: "0", ...extra });

/** Los formatos inválidos de `split_percents` y el error exacto que dan, sin ningún efecto. */
const INVALID: [string, unknown, string][] = [
  ["escalar", 50, "JT407"],
  ["objeto", { a: 60, b: 40 }, "JT407"],
  ["texto escalar", "60,40", "JT407"],
  ["elementos que no son enteros", ["a", "b"], "JT407"],
  ["elementos decimales", [60.5, 39.5], "JT407"],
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

describe("split_percents con null de JSON (F147-2)", { timeout: TIMEOUT }, () => {
  it("crear: la clave ausente y el null de JSON se guardan igual, sin porcentajes; los porcentajes válidos se guardan", async () => {
    const tomorrow = runnerSql(`select '${today}'::date+1;`);
    const absent = await createShared(sharedVersion(), tomorrow);
    expect(storedPercents(absent), "clave ausente").toBe("null");
    const nulled = await a.run(createSql(sharedVersion({ split_percents: null }), tomorrow));
    expect(nulled.error, "null de JSON a partes iguales").toBeUndefined();
    expect(storedPercents(JSON.parse(nulled.rows[0]).rule_id), "null de JSON").toBe("null");
    const percent = await createShared(sharedVersion({ split_mode: "percent", split_percents: [60, 40], parts: percentParts(9500000, 60) }), tomorrow);
    expect(storedPercents(percent), "porcentajes válidos").toBe("{60,40}");
    // En un reparto por importe, el null de JSON también vale como ausente.
    const amount = await a.run(createSql(sharedVersion({ split_mode: "amount", split_percents: null, parts: { [ids.sara]: "9000000", [ids.tomas]: "500000" } }), tomorrow));
    expect(amount.error, "null de JSON en un reparto por importe").toBeUndefined();
  }, TIMEOUT);

  it("crear: siguen rechazados los formatos inválidos y los porcentajes que no cuadran, sin ningún efecto", async () => {
    const tomorrow = runnerSql(`select '${today}'::date+1;`);
    const cases: [string, Json, string][] = [
      ...INVALID.map(([label, value, code]) => [label, sharedVersion({ split_mode: "percent", split_percents: value, parts: percentParts(9500000, 60) }), code] as [string, Json, string]),
      ["porcentajes que no suman 100", sharedVersion({ split_mode: "percent", split_percents: [60, 30], parts: percentParts(9500000, 60) }), "JT110"],
      ["porcentajes en un reparto a partes iguales", sharedVersion({ split_percents: [50, 50] }), "JT110"],
      ["null de JSON en un reparto por porcentaje", sharedVersion({ split_mode: "percent", split_percents: null, parts: percentParts(9500000, 60) }), "JT110"],
    ];
    for (const [label, version, code] of cases) {
      const before = footprint();
      const r = await a.run(createSql(version, tomorrow));
      expect(r.error?.code, label).toBe(code);
      expect(footprint(), label).toBe(before);
    }
  }, TIMEOUT);

  it("cambiar frecuencia: la sucesora acepta el null de JSON como la clave ausente y rechaza los formatos inválidos sin efectos", async () => {
    const tomorrow = runnerSql(`select '${today}'::date+1;`);
    const later = runnerSql(`select '${today}'::date+5;`);
    const change = async (version: Json) => {
      const rule = await createShared(sharedVersion(), later);
      const newRule = { unit: "week", interval: 1, start_date: tomorrow, day: { weekday: Number(runnerSql(`select extract(isodow from '${tomorrow}'::date);`)) }, version };
      const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(newRule)})::text;`);
      return a.run(`select public.change_recurring_frequency(${q(randomUUID())},'${rule}',1,${qj(preview.expected)},${qj(newRule)})::text;`);
    };
    for (const [label, version, percents] of [
      ["clave ausente", sharedVersion(), "null"],
      ["null de JSON", sharedVersion({ split_percents: null }), "null"],
      ["porcentajes válidos", sharedVersion({ split_mode: "percent", split_percents: [60, 40], parts: percentParts(9500000, 60) }), "{60,40}"],
    ] as const) {
      const r = await change(version);
      expect(r.error, label).toBeUndefined();
      const result = JSON.parse(r.rows[0]);
      expect(result.disposition, label).toBe("deleted");
      expect(storedPercents(result.new_rule_id), label).toBe(percents);
    }
    for (const [label, value, code] of [...INVALID, ["porcentajes que no suman 100", [60, 30], "JT110"]] as [string, unknown, string][]) {
      const rule = await createShared(sharedVersion(), later);
      const newRule = { unit: "day", interval: 1, start_date: tomorrow,
        version: sharedVersion({ split_mode: "percent", split_percents: value, parts: percentParts(9500000, 60) }) };
      const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(newRule)})::text;`);
      const before = footprint();
      const r = await a.run(`select public.change_recurring_frequency(${q(randomUUID())},'${rule}',1,${qj(preview.expected)},${qj(newRule)})::text;`);
      expect(r.error?.code, label).toBe(code);
      expect(footprint(), label).toBe(before);
    }
  }, TIMEOUT);

  it("confirmar un gasto compartido: la clave ausente hereda, el null de JSON deja el reparto sin porcentajes y los inválidos se rechazan sin efectos", async () => {
    // Una regla por porcentaje (60/40) desde hace veinte días: tiene posiciones pendientes <= hoy.
    const rule = await createShared(sharedVersion({ split_mode: "percent", split_percents: [60, 40], parts: percentParts(9500000, 60) }), daysAgo(20));
    let pos = 0;
    // Clave ausente: hereda modo y porcentajes de la versión.
    const inherited = await a.json(confirmSql(rule, ++pos, SHARED_DRAFT({ split_mode: undefined, parts: percentParts(9500000, 60) })));
    expect(allocations(inherited.movement.transaction_id), "hereda 60/40").toEqual(percentParts(9500000, 60));
    // null de JSON: sin porcentajes, como `parts` en la misma función. Con modo a partes iguales, pasa (no hereda 60/40).
    const nulled = await a.run(confirmSql(rule, ++pos, SHARED_DRAFT({ split_percents: null })));
    expect(nulled.error, "null de JSON a partes iguales").toBeUndefined();
    expect(allocations(JSON.parse(nulled.rows[0]).movement.transaction_id)).toEqual(equalParts(9500000));
    // Porcentajes válidos explícitos.
    const explicit = await a.json(confirmSql(rule, ++pos, SHARED_DRAFT({ split_mode: "percent", split_percents: [70, 30], parts: percentParts(9500000, 70) })));
    expect(allocations(explicit.movement.transaction_id)).toEqual(percentParts(9500000, 70));
    // Inválidos: JT407 o JT110, sin ningún efecto.
    for (const [label, value, code] of [...INVALID, ["porcentajes que no suman 100", [60, 30], "JT110"],
      ["null de JSON en un reparto por porcentaje", null, "JT110"]] as [string, unknown, string][]) {
      const before = footprint();
      const r = await a.run(confirmSql(rule, pos + 1, SHARED_DRAFT({ split_mode: "percent", split_percents: value, parts: percentParts(9500000, 60) })));
      expect(r.error?.code, label).toBe(code);
      expect(footprint(), label).toBe(before);
    }
    const before = footprint();
    const extra = await a.run(confirmSql(rule, pos + 1, SHARED_DRAFT({ split_percents: [50, 50] })));
    expect(extra.error?.code, "porcentajes en un reparto a partes iguales").toBe("JT110");
    expect(footprint()).toBe(before);
  }, TIMEOUT);

  it("confirmar un gasto con meta compartida: el null de JSON vale sin porcentajes y los inválidos se rechazan sin efectos", async () => {
    const rule = await createShared(sharedVersion({ name: "Tiquetes", amount_minor: "3000000", category_id: "transport", parts: equalParts(3000000) }), daysAgo(20));
    const absent = await a.run(confirmSql(rule, 1, GOAL_DRAFT()));
    expect(absent.error, "clave ausente").toBeUndefined();
    const nulled = await a.run(confirmSql(rule, 2, GOAL_DRAFT({ split_percents: null })));
    expect(nulled.error, "null de JSON").toBeUndefined();
    expect(allocations(JSON.parse(nulled.rows[0]).movement.transaction_id)).toEqual(equalParts(3000000));
    const percent = await a.run(confirmSql(rule, 3, GOAL_DRAFT({ split_mode: "percent", split_percents: [60, 40], parts: percentParts(3000000, 60) })));
    expect(percent.error, "porcentajes válidos").toBeUndefined();
    for (const [label, value, code] of [...INVALID, ["porcentajes que no suman 100", [60, 30], "JT110"]] as [string, unknown, string][]) {
      const before = footprint();
      const r = await a.run(confirmSql(rule, 4, GOAL_DRAFT({ split_mode: "percent", split_percents: value, parts: percentParts(3000000, 60) })));
      expect(r.error?.code, label).toBe(code);
      expect(footprint(), label).toBe(before);
    }
  }, TIMEOUT);
});
