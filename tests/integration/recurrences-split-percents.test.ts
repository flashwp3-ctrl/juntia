// 007 · Recurrentes · `split_percents` con valor JSON `null` (F147-2, F149-1, F149-2; migración
// 20261205120000_recurring_split_percents_null.sql).
//
// Defecto de A1: `create_recurring_rule` y `confirm_expense_occurrence` extraían los porcentajes con
// `jsonb_array_elements_text`, que con un `null` de JSON falla con 22023 («cannot extract elements from a scalar») y llega
// al cliente como «unexpected». La clave ausente funcionaba. Y `array_agg` convertía `[]` en null: crear validaba como
// «sin porcentajes» una versión que guardaba un arreglo vacío (F149-1). Aquí se fija, por la RPC pública y con las
// funciones reales:
// - crear y cambiar frecuencia: la clave ausente y el `null` de JSON significan lo mismo, sin porcentajes;
// - confirmar (gasto compartido y gasto con meta compartida, las dos desde una regla por porcentaje): la clave ausente
//   hereda la versión y el `null` de JSON quita los porcentajes, igual que `parts` en la misma función;
// - aceptados: [60,40], las cadenas numéricas ["60","40"] y los extremos [0,100];
// - rechazados sin efectos: los formatos léxicos inválidos con JT407 (escalar, texto, objeto, elementos no enteros,
//   decimales, nulos, booleanos, negativos o de más de tres cifras) y los estructurales con JT110 de
//   validate_shared_split (arreglo vacío, longitud distinta de 2, porcentajes que no suman 100, porcentajes en un reparto
//   a partes iguales y `null` en un reparto por porcentaje).
// La huella de cada rechazo cubre reglas, versiones, instancias, vínculos, movimientos, asignaciones, asientos y
// confirmaciones de uso de metas, auditoría e idempotencia. Los clientes son conexiones psql con el JWT de prueba y el rol
// authenticated, como en recurrences.test.ts. Los datos son sintéticos (Sara y Tomás) y se borran al terminar.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PsqlClient as Client } from "./support/psql-client";
import { runnerSql } from "./support/sql";

type Json = Record<string, unknown>;
type Case = [label: string, value: unknown, code: string];

const TIMEOUT = 180_000;
const ids = { sara: randomUUID(), tomas: randomUUID(), group: randomUUID(), goal: randomUUID() };
const actors = () => `('${ids.sara}','${ids.tomas}')`;
const q = (text: string | null) => (text === null ? "null" : `'${text.replaceAll("'", "''")}'`);
const qj = (value: unknown) => (value === null ? "null" : `${q(JSON.stringify(value))}::jsonb`);
let today = "";
let a: Client;

const daysAgo = (n: number) => runnerSql(`select '${today}'::date-${n};`);
const inDays = (n: number) => runnerSql(`select '${today}'::date+${n};`);
const equalParts = (total: number) => ({ [ids.sara]: String(total / 2), [ids.tomas]: String(total / 2) });
/** Sara entra primero a la pareja (join_order 1): el primer porcentaje es el suyo. */
const percentParts = (total: number, first: number) => ({ [ids.sara]: String((total * first) / 100), [ids.tomas]: String((total * (100 - first)) / 100) });
const sharedVersion = (extra: Json = {}): Json => ({ name: "Internet", amount_kind: "fixed", amount_minor: "9500000", category_id: "services",
  payer_user_id: ids.sara, split_mode: "equal", parts: equalParts(9500000), ...extra });
const percentVersion = (percents: unknown, first = 60, extra: Json = {}): Json =>
  sharedVersion({ split_mode: "percent", split_percents: percents, parts: percentParts(9500000, first), ...extra });

/** Lo que una escritura rechazada no puede dejar. */
const footprint = () => runnerSql(`select jsonb_build_object(
 'rules',(select count(*) from juntia_data.recurring_rules where created_by in ${actors()}),
 'lifecycles',(select string_agg(lifecycle||':'||version,',' order by id) from juntia_data.recurring_rules where created_by in ${actors()}),
 'versions',(select count(*) from juntia_data.recurring_rule_versions where created_by in ${actors()}),
 'occurrences',(select count(*) from juntia_data.recurring_occurrences where created_by in ${actors()}),
 'links',(select count(*) from juntia_data.recurring_occurrence_links where created_by in ${actors()}),
 'movements',(select count(*) from juntia_data.transactions where created_by in ${actors()}),
 'allocations',(select count(*) from juntia_data.transaction_allocations x join juntia_data.transactions t on t.id=x.transaction_id where t.created_by in ${actors()}),
 'entries',(select count(*) from juntia_data.goal_ledger_entries where created_by in ${actors()}),
 'usage_confirmations',(select count(*) from juntia_data.goal_usage_confirmations where goal_id='${ids.goal}'),
 'usage_allocations',(select count(*) from juntia_data.goal_usage_allocations u join juntia_data.goal_ledger_entries e on e.id=u.entry_id where e.goal_id='${ids.goal}'),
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

/** Valores aceptados en un reparto por porcentaje: [valor, primer porcentaje, lo que se guarda]. */
const VALID: [label: string, value: unknown, first: number, stored: string][] = [
  ["porcentajes válidos", [60, 40], 60, "{60,40}"],
  ["cadenas numéricas válidas", ["60", "40"], 60, "{60,40}"],
  ["extremos 0/100", [0, 100], 0, "{0,100}"],
];
/** Rechazos en un reparto por porcentaje, con el error exacto. Los léxicos son JT407; los estructurales, JT110. */
const REJECTED: Case[] = [
  ["escalar", 50, "JT407"],
  ["objeto", { a: 60, b: 40 }, "JT407"],
  ["texto escalar", "60,40", "JT407"],
  ["elementos que no son enteros", ["a", "b"], "JT407"],
  ["elementos decimales", [60.5, 39.5], "JT407"],
  ["elementos nulos", [null, 100], "JT407"],
  ["elementos booleanos", [true, false], "JT407"],
  ["elementos negativos", [-10, 110], "JT407"],
  ["fuera del límite léxico (cuatro cifras)", [1000, 0], "JT407"],
  ["arreglo vacío", [], "JT110"],
  ["longitud 1", [100], "JT110"],
  ["longitud 3", [50, 30, 20], "JT110"],
  ["porcentajes que no suman 100", [60, 30], "JT110"],
  ["null de JSON en un reparto por porcentaje", null, "JT110"],
];
/** Rechazos en un reparto a partes iguales: un reparto sin porcentajes no admite ninguno, ni vacío (F149-1). */
const REJECTED_EQUAL: Case[] = [
  ["porcentajes en un reparto a partes iguales", [50, 50], "JT110"],
  ["arreglo vacío en un reparto a partes iguales", [], "JT110"],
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

/** Ejecuta `sql` y comprueba el error exacto y que la huella no cambió. */
async function expectRejected(label: string, sql: string, code: string) {
  const before = footprint();
  const r = await a.run(sql);
  expect(r.error?.code, label).toBe(code);
  expect(footprint(), label).toBe(before);
}

describe("split_percents con null de JSON (F147-2, F149-1, F149-2)", { timeout: TIMEOUT }, () => {
  it("crear: la clave ausente y el null de JSON se guardan igual, sin porcentajes; los porcentajes válidos se guardan", async () => {
    const tomorrow = inDays(1);
    const absent = await createShared(sharedVersion(), tomorrow);
    expect(storedPercents(absent), "clave ausente").toBe("null");
    const nulled = await a.run(createSql(sharedVersion({ split_percents: null }), tomorrow));
    expect(nulled.error, "null de JSON a partes iguales").toBeUndefined();
    expect(storedPercents(JSON.parse(nulled.rows[0]).rule_id), "null de JSON").toBe("null");
    for (const [label, value, first, stored] of VALID) {
      const r = await a.run(createSql(percentVersion(value, first), tomorrow));
      expect(r.error, label).toBeUndefined();
      expect(storedPercents(JSON.parse(r.rows[0]).rule_id), label).toBe(stored);
    }
    // En un reparto por importe, el null de JSON también vale como ausente.
    const amount = await a.run(createSql(sharedVersion({ split_mode: "amount", split_percents: null, parts: { [ids.sara]: "9000000", [ids.tomas]: "500000" } }), tomorrow));
    expect(amount.error, "null de JSON en un reparto por importe").toBeUndefined();
    expect(storedPercents(JSON.parse(amount.rows[0]).rule_id)).toBe("null");
  }, TIMEOUT);

  it("crear: siguen rechazados los formatos inválidos y los porcentajes que no cuadran, sin ningún efecto", async () => {
    const tomorrow = inDays(1);
    for (const [label, value, code] of REJECTED) await expectRejected(label, createSql(percentVersion(value), tomorrow), code);
    for (const [label, value, code] of REJECTED_EQUAL) await expectRejected(label, createSql(sharedVersion({ split_percents: value }), tomorrow), code);
    await expectRejected("arreglo vacío en un reparto por importe",
      createSql(sharedVersion({ split_mode: "amount", split_percents: [], parts: { [ids.sara]: "9000000", [ids.tomas]: "500000" } }), tomorrow), "JT110");
  }, TIMEOUT);

  it("cambiar frecuencia: la sucesora acepta el null de JSON como la clave ausente y rechaza los formatos inválidos sin efectos", async () => {
    const tomorrow = inDays(1);
    const later = inDays(5);
    const weekly = (version: Json) => ({ unit: "week", interval: 1, start_date: tomorrow,
      day: { weekday: Number(runnerSql(`select extract(isodow from '${tomorrow}'::date);`)) }, version });
    const changeSql = async (version: Json) => {
      const rule = await createShared(sharedVersion(), later);
      const newRule = weekly(version);
      const preview = await a.json(`select public.recurring_end_preview('${rule}','change',${qj(newRule)})::text;`);
      return `select public.change_recurring_frequency(${q(randomUUID())},'${rule}',1,${qj(preview.expected)},${qj(newRule)})::text;`;
    };
    const accepted: [string, Json, string][] = [
      ["clave ausente", sharedVersion(), "null"],
      ["null de JSON", sharedVersion({ split_percents: null }), "null"],
      ...VALID.map(([label, value, first, stored]) => [label, percentVersion(value, first), stored] as [string, Json, string]),
    ];
    for (const [label, version, stored] of accepted) {
      const r = await a.run(await changeSql(version));
      expect(r.error, label).toBeUndefined();
      const result = JSON.parse(r.rows[0]);
      expect(result.disposition, label).toBe("deleted");
      expect(storedPercents(result.new_rule_id), label).toBe(stored);
    }
    for (const [label, value, code] of REJECTED) await expectRejected(label, await changeSql(percentVersion(value)), code);
    for (const [label, value, code] of REJECTED_EQUAL) await expectRejected(label, await changeSql(sharedVersion({ split_percents: value })), code);
  }, TIMEOUT);

  it("confirmar un gasto compartido: la clave ausente hereda, el null de JSON quita los porcentajes y los inválidos se rechazan sin efectos", async () => {
    // Una regla por porcentaje (60/40) desde hace treinta días: tiene posiciones pendientes <= hoy.
    const rule = await createShared(percentVersion([60, 40]), daysAgo(30));
    let pos = 0;
    // Clave ausente: hereda modo y porcentajes de la versión.
    const inherited = await a.json(confirmSql(rule, ++pos, SHARED_DRAFT({ split_mode: undefined, parts: percentParts(9500000, 60) })));
    expect(allocations(inherited.movement.transaction_id), "hereda 60/40").toEqual(percentParts(9500000, 60));
    // null de JSON: quita los porcentajes de la versión, como `parts`. Con modo a partes iguales, pasa (no hereda 60/40).
    const nulled = await a.run(confirmSql(rule, ++pos, SHARED_DRAFT({ split_percents: null })));
    expect(nulled.error, "null de JSON a partes iguales").toBeUndefined();
    expect(allocations(JSON.parse(nulled.rows[0]).movement.transaction_id)).toEqual(equalParts(9500000));
    // Porcentajes explícitos aceptados.
    for (const [label, value, first] of [...VALID, ["porcentajes válidos distintos de la versión", [70, 30], 70, ""]] as [string, unknown, number, string][]) {
      const r = await a.run(confirmSql(rule, ++pos, SHARED_DRAFT({ split_mode: "percent", split_percents: value, parts: percentParts(9500000, first) })));
      expect(r.error, label).toBeUndefined();
      expect(allocations(JSON.parse(r.rows[0]).movement.transaction_id), label).toEqual(percentParts(9500000, first));
    }
    // Rechazos: JT407 o JT110, sin ningún efecto.
    for (const [label, value, code] of REJECTED) {
      await expectRejected(label, confirmSql(rule, pos + 1, SHARED_DRAFT({ split_mode: "percent", split_percents: value, parts: percentParts(9500000, 60) })), code);
    }
    for (const [label, value, code] of REJECTED_EQUAL) await expectRejected(label, confirmSql(rule, pos + 1, SHARED_DRAFT({ split_percents: value })), code);
  }, TIMEOUT);

  it("confirmar un gasto con meta compartida desde una regla por porcentaje: la clave ausente hereda, el null de JSON quita los porcentajes y los inválidos se rechazan sin efectos", async () => {
    const goalVersion = sharedVersion({ name: "Tiquetes", amount_minor: "3000000", category_id: "transport",
      split_mode: "percent", split_percents: [60, 40], parts: percentParts(3000000, 60) });
    const rule = await createShared(goalVersion, daysAgo(30));
    let pos = 0;
    // Clave ausente: hereda modo y porcentajes (60/40) de la versión.
    const inherited = await a.run(confirmSql(rule, ++pos, GOAL_DRAFT({ split_mode: undefined, parts: percentParts(3000000, 60) })));
    expect(inherited.error, "clave ausente").toBeUndefined();
    expect(allocations(JSON.parse(inherited.rows[0]).movement.transaction_id), "hereda 60/40").toEqual(percentParts(3000000, 60));
    // null de JSON: quita los porcentajes; a partes iguales, pasa.
    const nulled = await a.run(confirmSql(rule, ++pos, GOAL_DRAFT({ split_percents: null })));
    expect(nulled.error, "null de JSON").toBeUndefined();
    expect(allocations(JSON.parse(nulled.rows[0]).movement.transaction_id)).toEqual(equalParts(3000000));
    // Porcentajes explícitos aceptados (sin el extremo 0/100: la pagadora aporta su propia parte a la meta).
    for (const [label, value, first] of [["porcentajes válidos", [70, 30], 70], ["cadenas numéricas válidas", ["60", "40"], 60]] as [string, unknown, number][]) {
      const r = await a.run(confirmSql(rule, ++pos, GOAL_DRAFT({ split_mode: "percent", split_percents: value, parts: percentParts(3000000, first) })));
      expect(r.error, label).toBeUndefined();
      expect(allocations(JSON.parse(r.rows[0]).movement.transaction_id), label).toEqual(percentParts(3000000, first));
    }
    for (const [label, value, code] of REJECTED) {
      await expectRejected(label, confirmSql(rule, pos + 1, GOAL_DRAFT({ split_mode: "percent", split_percents: value, parts: percentParts(3000000, 60) })), code);
    }
    for (const [label, value, code] of REJECTED_EQUAL) await expectRejected(label, confirmSql(rule, pos + 1, GOAL_DRAFT({ split_percents: value })), code);
  }, TIMEOUT);

  // F157-3 (revisión de GPT, ronda 1 de #157): el rechazo real por fondos insuficientes por la cadena de confirmación recurrente
  // (confirm_expense_occurrence → create_expense_with_goal), con un borrador con meta y un reparto válido para su importe, de
  // modo que la base llega a la validación de fondos (en T079 · 3a, sin reparto, llegaba antes invalidSplit). Cada integrante
  // tiene 5.000.000 en la meta; el gasto es de 6.000.000 a partes iguales, así que el uso cabe en el gasto y solo fallan los
  // fondos. Ni movimiento, ni vínculo, ni instancia, ni uso de la meta, ni solicitud, ni auditoría, ni clave; sigue por confirmar.
  it("confirmar con meta: fondos propios o pedidos mayores que lo disponible se rechazan con JT204 sin efectos y la instancia sigue por confirmar", async () => {
    const rule = await createShared(sharedVersion({ name: "Muebles", amount_minor: "3000000", category_id: "home", parts: equalParts(3000000) }), daysAgo(3));
    const big = (extra: Json) => GOAL_DRAFT({ amount_minor: "600000000", category_id: "home", parts: equalParts(600000000), ...extra });
    const available = (user: string) => Number(runnerSql(`select juntia_private.goal_member_available('${ids.goal}','${user}');`));
    expect(available(ids.sara), "Sara tiene menos que los fondos propios del borrador").toBeLessThan(550000000);
    expect(available(ids.tomas), "Tomás tiene menos que lo pedido en el borrador").toBeLessThan(550000000);
    for (const [label, draft] of [["fondos propios mayores que lo disponible de Sara", big({ own_minor: "550000000", requested_minor: "0" })],
      ["fondos pedidos mayores que lo disponible de Tomás", big({ own_minor: "0", requested_minor: "550000000" })]] as [string, Json][]) {
      const before = footprint();
      const r = await a.run(confirmSql(rule, 1, draft));
      expect(r.error?.code, label).toBe("JT204");
      expect(r.error?.message, label).toContain("insufficientMemberFunds");
      expect(footprint(), `${label}: nada creado`).toBe(before);
    }
    const state = await a.run(`select x.state from public.recurring_occurrences_between(null,'${today}'::date,'us','${rule}') x where x.position=1;`);
    expect(state.error).toBeUndefined();
    expect(state.rows[0], "la instancia sigue por confirmar").toBe("pending");
  }, TIMEOUT);
});
