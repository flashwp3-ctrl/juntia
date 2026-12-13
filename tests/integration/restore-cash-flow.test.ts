// 011 · T016 · Restauración de Flujo y liquidez (ADR-024 §6; plan R9; FR-096; V5). Una copia en el formato de pg_dump
// --column-inserts, en desorden, pasa por el ordenador real y carga en una transacción que termina en rollback, como el
// dueño de las tablas y con TODOS los triggers activos (ninguno se suspende): una meta de Yo con su vínculo quitado
// (cuenta vacía, versión 3), una meta de Nosotros vinculada a la cuenta de Nosotros, y el gasto esencial de Yo (declarado y
// confirmado) y el de Nosotros. Sin protocolo propio: los guardianes exceptúan al dueño, y check-invariants.sql mira lo que
// ellos comprobarían. Cifras ficticias.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { orderRestoreData } from "../../scripts/order-restore-data.mjs";
import { runnerSql } from "./support/sql";

const TIMEOUT = 60_000;
const owner = "90111111-1111-4111-8111-111111111111", member = "90111111-2222-4222-8222-222222222222", group = "90111111-cccc-4ccc-8ccc-000000000001";
const ids = {
  mineGoal: "90111111-aaaa-4aaa-8aaa-000000000001", oursGoal: "90111111-aaaa-4aaa-8aaa-000000000002",
  mineAccount: "90111111-bbbb-4bbb-8bbb-000000000001", oursAccount: "90111111-bbbb-4bbb-8bbb-000000000002",
  first: "90111111-dddd-4ddd-8ddd-000000000001", confirm: "90111111-dddd-4ddd-8ddd-000000000002", ours: "90111111-dddd-4ddd-8ddd-000000000003",
};
const tables = ["goal_account_links", "essential_expense_declarations"];
const triggers = `select count(*) from pg_trigger where not tgisinternal and tgenabled='O'
  and tgrelid in(${tables.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`;
const left = `select (select count(*) from juntia_data.goal_account_links where goal_id in('${ids.mineGoal}','${ids.oursGoal}'))
  +(select count(*) from juntia_data.essential_expense_declarations where id in('${ids.first}','${ids.confirm}','${ids.ours}'))`;

function dump(o: { oursLinkItem?: string; confirmDeclaredOn?: string } = {}) {
  const goal = (id: string, context: string, name: string, by: string) =>
    `INSERT INTO juntia_data.savings_goals (id, owner_user_id, group_id, name, goal_type, target_minor, created_by, created_at) VALUES ('${id}', ${context}, '${name}', 'other', 100000000, '${by}', '2026-10-01 12:00:00+00');`;
  const account = (id: string, context: string, name: string, by: string) =>
    `INSERT INTO juntia_data.net_worth_items (id, owner_user_id, group_id, item_class, item_type, name, note, legal_holder, currency, availability, maturity_date, final_price_minor, acquisition_minor, status, archived_at, version, created_by, created_at, updated_by, updated_at) VALUES ('${id}', ${context}, 'account', 'savings', '${name}', NULL, NULL, 'COP', 'on_demand', NULL, NULL, NULL, 'active', NULL, 1, '${by}', '2026-10-01 12:00:00+00', '${by}', '2026-10-01 12:00:00+00');`;
  const link = (goalId: string, item: string, version: number, by: string, updatedBy: string) =>
    `INSERT INTO juntia_data.goal_account_links (goal_id, item_id, version, created_by, created_at, updated_by, updated_at) VALUES ('${goalId}', ${item}, ${version}, '${by}', '2026-10-02 12:00:00+00', '${updatedBy}', '2026-10-03 12:00:00+00');`;
  const essential = (id: string, context: string, amount: string, on: string, by: string, at: string) =>
    `INSERT INTO juntia_data.essential_expense_declarations (id, owner_user_id, group_id, amount_minor, declared_on, author_user_id, created_at) VALUES ('${id}', ${context}, ${amount}, '${on}', '${by}', '${at}');`;
  // Al revés del orden de carga, como puede venir del volcado.
  return [
    essential(ids.ours, `NULL, '${group}'`, "400000000", "2026-10-05", member, "2026-10-05 13:00:00+00"),
    essential(ids.confirm, `'${owner}', NULL`, "180000000", o.confirmDeclaredOn ?? "2026-10-04", owner, "2026-10-04 13:00:00+00"),
    essential(ids.first, `'${owner}', NULL`, "180000000", "2026-10-01", owner, "2026-10-01 13:00:00+00"),
    link(ids.oursGoal, `'${o.oursLinkItem ?? ids.oursAccount}'`, 1, member, member),
    link(ids.mineGoal, "NULL", 3, owner, owner),
    `INSERT INTO juntia_data.net_worth_item_shares (item_id, user_id, percent) VALUES ('${ids.oursAccount}', '${member}', 50);`,
    `INSERT INTO juntia_data.net_worth_item_shares (item_id, user_id, percent) VALUES ('${ids.oursAccount}', '${owner}', 50);`,
    account(ids.oursAccount, `NULL, '${group}'`, "Cuenta sintética de los dos", member),
    account(ids.mineAccount, `'${owner}', NULL`, "Ahorros sintéticos", owner),
    goal(ids.oursGoal, `NULL, '${group}'`, "Meta sintética de los dos", member),
    goal(ids.mineGoal, `'${owner}', NULL`, "Fondo sintético", owner),
  ].join("\n");
}
const load = (ordered: string) => {
  const sql = `select tests.create_user('${owner}','restore-cash-flow-owner@seed.test');select tests.create_user('${member}','restore-cash-flow-member@seed.test');`
    + `select tests.seed_couple('${group}','${owner}','${member}');` + ordered + readFileSync("supabase/restore/check-invariants.sql", "utf8");
  return "do $restore_load$ begin execute '" + sql.replaceAll("'", "''") + "';end $restore_load$;";
};

it("011: el ordenador carga los vínculos tras las metas y las cuentas, y las declaraciones antes de la auditoría, sin suspender nada", () => {
  const ordered = orderRestoreData(dump());
  const at = (table: string) => ordered.indexOf(`INSERT INTO juntia_data.${table} `);
  expect(at("savings_goals")).toBeLessThan(at("goal_account_links"));
  expect(at("net_worth_items")).toBeLessThan(at("goal_account_links"));
  expect(at("goal_account_links")).toBeLessThan(at("essential_expense_declarations"));
  // Las metas de la copia traen su propio protocolo (anterior a la 011); de Flujo no se suspende nada ni hay protocolo propio.
  expect(ordered).not.toMatch(/(?:DISABLE|ENABLE) TRIGGER[^;]*(?:goal_account_links|essential_expense)|cash_flow_load/i);
  expect(ordered).not.toMatch(/(?:goal_account_links|essential_expense)[^;\n]*(?:DISABLE|ENABLE) TRIGGER/i);
});

it("011: la copia carga tal cual (vínculo quitado en versión 3, el de Nosotros y tres declaraciones), sin auditoría nueva y con los triggers activos", () => {
  const before = runnerSql(triggers);
  const result = runnerSql(`\\set VERBOSITY terse\nbegin;${load(orderRestoreData(dump()))}set constraints all immediate;
    select coalesce(item_id::text,'-')||':'||version from juntia_data.goal_account_links where goal_id='${ids.mineGoal}';
    select item_id||':'||version from juntia_data.goal_account_links where goal_id='${ids.oursGoal}';
    select string_agg(amount_minor::text||'@'||declared_on,',' order by declared_on) from juntia_data.essential_expense_declarations where id in('${ids.first}','${ids.confirm}','${ids.ours}');
    select count(*) from juntia_data.audit_events where entity_id in('${ids.mineGoal}','${ids.oursGoal}','${ids.first}','${ids.confirm}','${ids.ours}');
    ${triggers};
    rollback;`);
  expect(result.split(/\r?\n/).slice(-5)).toEqual(["-:3", `${ids.oursAccount}:1`, "180000000@2026-10-01,180000000@2026-10-04,400000000@2026-10-05", "0", before]);
  expect(Number(before)).toBe(4);
  expect(runnerSql(left)).toBe("0");
  expect(runnerSql(triggers)).toBe(before);
}, TIMEOUT);

it("011: un vínculo con una cuenta de otro contexto y una declaración con fecha futura fallan en los invariantes", () => {
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${load(orderRestoreData(dump({ oursLinkItem: ids.mineAccount })))}commit;`))
    .toThrow(/RESTORE_INVARIANTS: cash-flow-link/);
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${load(orderRestoreData(dump({ confirmDeclaredOn: "2026-10-09" })))}commit;`))
    .toThrow(/RESTORE_INVARIANTS: cash-flow-essential/);
  expect(runnerSql(left)).toBe("0");
  expect(runnerSql(triggers)).toBe("4");
}, TIMEOUT);
