// 012 · T016 · Restauración de Proyecciones y escenarios (ADR-025; Plan R8; V5). Una copia en el formato de pg_dump
// --column-inserts, en desorden, pasa por el ordenador real y carga en una transacción que termina en rollback, como el
// dueño de las tablas y con TODOS los triggers activos (ninguno se suspende): supuestos de Yo y de Nosotros con fecha
// pasada, una marca quitada (versión 3), y un escenario de Yo y uno de Nosotros con ajustes vencidos que apuntan a cosas
// que ya no existen. Sin protocolo propio: los guardianes exceptúan al dueño, y check-invariants.sql mira lo que ellos
// comprobarían. Cifras ficticias.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { orderRestoreData } from "../../scripts/order-restore-data.mjs";
import { runnerSql } from "./support/sql";

const TIMEOUT = 60_000;
const owner = "90121111-1111-4111-8111-111111111111", member = "90121111-2222-4222-8222-222222222222", group = "90121111-cccc-4ccc-8ccc-000000000001";
const ids = {
  mine: "90121111-aaaa-4aaa-8aaa-000000000001", ours: "90121111-aaaa-4aaa-8aaa-000000000002",
  mineScenario: "90121111-bbbb-4bbb-8bbb-000000000001", oursScenario: "90121111-bbbb-4bbb-8bbb-000000000002",
  mark: "90121111-dddd-4ddd-8ddd-000000000001", gone: "90121111-eeee-4eee-8eee-000000000001",
};
const tables = ["projection_base_assumptions", "projection_asset_payment_marks", "projection_scenarios", "projection_adjustments"];
const triggers = `select count(*) from pg_trigger where not tgisinternal and tgenabled='O'
  and tgrelid in(${tables.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`;
const left = `select (select count(*) from juntia_data.projection_base_assumptions where id in('${ids.mine}','${ids.ours}'))
  +(select count(*) from juntia_data.projection_scenarios where id in('${ids.mineScenario}','${ids.oursScenario}'))
  +(select count(*) from juntia_data.projection_asset_payment_marks where id='${ids.mark}')`;

function dump(o: { oursAssumptionAuthor?: string; mineDeclaredOn?: string } = {}) {
  const assumption = (id: string, context: string, groups: string, share: string, on: string, by: string) =>
    `INSERT INTO juntia_data.projection_base_assumptions (id, owner_user_id, group_id, start_groups, other_expenses_kind, other_expenses_minor, other_expenses_min_minor, other_expenses_max_minor, include_partner_share, default_horizon_months, declared_on, author_user_id, created_at) VALUES ('${id}', ${context}, ${groups}, 'none', NULL, NULL, NULL, ${share}, 24, '${on}', '${by}', '2026-10-01 13:00:00+00');`;
  const scenario = (id: string, context: string, name: string, by: string) =>
    `INSERT INTO juntia_data.projection_scenarios (id, owner_user_id, group_id, name, horizon_months, version, created_by, created_at, updated_by, updated_at) VALUES ('${id}', ${context}, '${name}', 12, 4, '${by}', '2026-10-01 12:00:00+00', '${by}', '2026-10-02 12:00:00+00');`;
  const adjustment = (scenarioId: string, position: number, by: string) =>
    `INSERT INTO juntia_data.projection_adjustments (scenario_id, id, position, kind, label, rule_id, credit_id, goal_id, item_id, amount_minor, amount_min_minor, amount_max_minor, other_expenses_kind, include_partner_share, goal_target_minor, starts_on, ends_on, installments, frequency, credit_mode, rate_ea_millionths, share_first_member_bp, created_by, created_at) VALUES ('${scenarioId}', '${ids.gone}', ${position}, 'expense_monthly', NULL, '${ids.gone}', NULL, NULL, NULL, 0, NULL, NULL, NULL, NULL, NULL, '2026-01-15', NULL, NULL, NULL, NULL, NULL, NULL, '${by}', '2026-10-01 12:00:00+00');`;
  // Al revés del orden de carga, como puede venir del volcado, y con el sufijo de backup.sh (--on-conflict-do-nothing):
  // PostgreSQL no lo admite contra una unicidad diferible.
  return [
    adjustment(ids.oursScenario, 1, member),
    adjustment(ids.mineScenario, 1, owner),
    scenario(ids.oursScenario, `NULL, '${group}'`, "Escenario sintético de los dos", member),
    scenario(ids.mineScenario, `'${owner}', NULL`, "Escenario sintético", owner),
    `INSERT INTO juntia_data.projection_asset_payment_marks (id, rule_id, item_id, owner_user_id, group_id, version, created_by, created_at, updated_by, updated_at) VALUES ('${ids.mark}', '${ids.gone}', NULL, '${owner}', NULL, 3, '${owner}', '2026-10-01 12:00:00+00', '${owner}', '2026-10-03 12:00:00+00');`,
    assumption(ids.ours, `NULL, '${group}'`, "NULL", "NULL", "2026-10-01", o.oursAssumptionAuthor ?? member),
    assumption(ids.mine, `'${owner}', NULL`, "'{on_demand}'", "true", o.mineDeclaredOn ?? "2026-10-01", owner),
  ].map((row) => row.replace(/\);$/, ") ON CONFLICT DO NOTHING;")).join("\n");
}
const load = (ordered: string) => {
  const sql = `select tests.create_user('${owner}','restore-projections-owner@seed.test');select tests.create_user('${member}','restore-projections-member@seed.test');`
    + `select tests.seed_couple('${group}','${owner}','${member}');` + ordered + readFileSync("supabase/restore/check-invariants.sql", "utf8");
  return "do $restore_load$ begin execute '" + sql.replaceAll("'", "''") + "';end $restore_load$;";
};

it("012: el ordenador carga los ajustes tras su escenario y las cuatro tablas antes de la auditoría, sin suspender nada", () => {
  const ordered = orderRestoreData(dump());
  const at = (table: string) => ordered.indexOf(`INSERT INTO juntia_data.${table} `);
  expect(at("projection_scenarios")).toBeLessThan(at("projection_adjustments"));
  for (const table of tables) expect(at(table), table).toBeGreaterThan(-1);
  expect(ordered).not.toMatch(/(?:DISABLE|ENABLE) TRIGGER[^;]*projection_|projection_load/i);
  expect(ordered).not.toMatch(/projection_[a-z_]+[^;\n]*(?:DISABLE|ENABLE) TRIGGER/i);
});

it("012: la copia carga tal cual (fechas pasadas, marca quitada en versión 3 y ajustes vencidos), sin auditoría nueva y con los triggers activos", () => {
  const before = runnerSql(triggers);
  const result = runnerSql(`\\set VERBOSITY terse\nbegin;${load(orderRestoreData(dump()))}set constraints all immediate;
    select coalesce(item_id::text,'-')||':'||version from juntia_data.projection_asset_payment_marks where id='${ids.mark}';
    select string_agg(version::text||':'||horizon_months,',' order by id) from juntia_data.projection_scenarios where id in('${ids.mineScenario}','${ids.oursScenario}');
    select string_agg(starts_on::text,',') from juntia_data.projection_adjustments where scenario_id in('${ids.mineScenario}','${ids.oursScenario}');
    select count(*) from juntia_data.audit_events where entity_id in('${ids.mine}','${ids.ours}','${ids.mineScenario}','${ids.oursScenario}','${ids.mark}');
    ${triggers};
    rollback;`);
  expect(result.split(/\r?\n/).slice(-5)).toEqual(["-:3", "4:12,4:12", "2026-01-15,2026-01-15", "0", before]);
  expect(Number(before)).toBe(8);
  expect(runnerSql(left)).toBe("0");
  expect(runnerSql(triggers)).toBe(before);
}, TIMEOUT);

it("012: un autor ajeno al contexto y unos supuestos con fecha posterior a su registro fallan en los invariantes", () => {
  const stranger = "90121111-9999-4999-8999-999999999999";
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;select tests.create_user('${stranger}','restore-projections-other@seed.test');`
    + `${load(orderRestoreData(dump({ oursAssumptionAuthor: stranger })))}commit;`)).toThrow(/RESTORE_INVARIANTS: projection-actors/);
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${load(orderRestoreData(dump({ mineDeclaredOn: "2026-10-09" })))}commit;`))
    .toThrow(/RESTORE_INVARIANTS: projection-content/);
  expect(runnerSql(left)).toBe("0");
  expect(runnerSql(triggers)).toBe("8");
}, TIMEOUT);
