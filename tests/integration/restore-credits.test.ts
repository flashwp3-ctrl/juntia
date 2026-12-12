// 009 · T017 · Restauración de Créditos y deudas (V7; ADR-022 §11; plan R9; FR-092). Una copia en el formato de pg_dump
// --column-inserts, en desorden, pasa por el ordenador real y carga en una transacción que termina en rollback, como el
// dueño de las tablas y con TODOS los triggers activos (ninguno se suspende): un crédito de Yo saldado (versión 3) con un
// evento anulado, y uno de Nosotros con un ancla y su responsabilidad 70/30. Sin protocolo propio de carga: las guardias
// y el trigger diferido exceptúan al dueño, y la tasa exacta y la primera cuota son checks que la fila restaurada cumple
// o rompe igual. Una fila con la tasa adulterada se rechaza. Cifras ficticias.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { orderRestoreData } from "../../scripts/order-restore-data.mjs";
import { runnerSql } from "./support/sql";

const TIMEOUT = 60_000;
const owner = "90091111-1111-4111-8111-111111111111", member = "90091111-2222-4222-8222-222222222222", group = "90091111-cccc-4ccc-8ccc-000000000001";
const ids = {
  mine: "90091111-aaaa-4aaa-8aaa-000000000001", ours: "90091111-aaaa-4aaa-8aaa-000000000002",
  payoff: "90091111-eeee-4eee-8eee-000000000001", voided: "90091111-eeee-4eee-8eee-000000000002", anchor: "90091111-eeee-4eee-8eee-000000000003",
};
const triggers = `select count(*) from pg_trigger where not tgisinternal and tgenabled='O'
  and tgrelid in('juntia_data.credits'::regclass,'juntia_data.credit_events'::regclass,'juntia_data.credit_shares'::regclass)`;
const RATE = "8583006947708344"; // 10,8 % E.A. (S1), truncada a 18 decimales.

function dump(rate = RATE) {
  const credit = (id: string, context: string, status: string, paidAt: string, version: number) =>
    `INSERT INTO juntia_data.credits (id, owner_user_id, group_id, name, legal_holder, currency, start_kind, start_date, principal_minor, rate_ea_millionths, installment_minor, insurance_minor, term_months, first_due_date, pay_day, rate_monthly_e18, algorithm_version, status, paid_at, archived_at, recurring_rule_id, version, created_by, created_at, updated_by, updated_at) VALUES ('${id}', ${context}, 'Crédito restaurado', NULL, 'COP', 'disbursement', '2010-01-10', 9500000000, 108000, 103835800, 0, 180, '2010-02-10', 10, ${rate}, 1, '${status}', ${paidAt}, NULL, NULL, ${version}, '${owner}', '2010-01-10 12:00:00+00', '${owner}', '2012-03-11 12:00:00+00');`;
  // Al revés del orden de carga, como puede venir del volcado.
  return [
    `INSERT INTO juntia_data.credit_shares (credit_id, user_id, percent) VALUES ('${ids.ours}', '${member}', 30);`,
    `INSERT INTO juntia_data.credit_shares (credit_id, user_id, percent) VALUES ('${ids.ours}', '${owner}', 70);`,
    `INSERT INTO juntia_data.credit_events (id, credit_id, kind, effective_date, amount_minor, prepayment_mode, is_anchor, remaining_months, author_user_id, voided_at, voided_by, created_at) VALUES ('${ids.anchor}', '${ids.ours}', 'statement', '2015-01-11', 7000000000, NULL, true, 120, '${member}', NULL, NULL, '2026-12-11 12:00:00+00');`,
    `INSERT INTO juntia_data.credit_events (id, credit_id, kind, effective_date, amount_minor, prepayment_mode, is_anchor, remaining_months, author_user_id, voided_at, voided_by, created_at) VALUES ('${ids.voided}', '${ids.mine}', 'prepayment', '2011-01-11', 100000000, 'term', NULL, NULL, '${owner}', '2026-12-11 13:00:00+00', '${owner}', '2026-12-11 12:00:00+00');`,
    `INSERT INTO juntia_data.credit_events (id, credit_id, kind, effective_date, amount_minor, prepayment_mode, is_anchor, remaining_months, author_user_id, voided_at, voided_by, created_at) VALUES ('${ids.payoff}', '${ids.mine}', 'prepayment', '2012-03-11', 9000000000, 'term', NULL, NULL, '${owner}', NULL, NULL, '2026-12-11 14:00:00+00');`,
    credit(ids.ours, `NULL, '${group}'`, "active", "NULL", 2),
    credit(ids.mine, `'${owner}', NULL`, "paid", "'2026-12-11 14:00:00+00'", 3),
  ].join("\n");
}
const load = (rate?: string) => {
  const sql = `select tests.create_user('${owner}','restore-credits-owner@seed.test');select tests.create_user('${member}','restore-credits-member@seed.test');`
    + `select tests.seed_couple('${group}','${owner}','${member}');` + orderRestoreData(dump(rate)) + readFileSync("supabase/restore/check-invariants.sql", "utf8");
  return "do $restore_load$ begin execute '" + sql.replaceAll("'", "''") + "';end $restore_load$;";
};

it("009: el ordenador carga el crédito antes que sus eventos y su responsabilidad, sin suspender triggers ni protocolo", () => {
  const ordered = orderRestoreData(dump());
  const at = (table: string) => ordered.indexOf(`INSERT INTO juntia_data.${table} `);
  expect(at("credits")).toBeLessThan(at("credit_events"));
  expect(at("credit_events")).toBeLessThan(at("credit_shares"));
  expect(ordered).not.toMatch(/(?:DISABLE|ENABLE) TRIGGER|session_replication_role|credits_restore_load/i);
});

it("009: la copia carga tal cual (saldado v3, evento anulado, ancla y 70/30), sin auditoría nueva y con los nueve triggers activos", () => {
  const result = runnerSql(`\\set VERBOSITY terse\nbegin;${load()}set constraints all immediate;
    select status||':'||version||':'||rate_monthly_e18 from juntia_data.credits where id='${ids.mine}';
    select count(*)||':'||count(voided_at) from juntia_data.credit_events where credit_id='${ids.mine}';
    select string_agg(percent::text,',' order by percent desc) from juntia_data.credit_shares where credit_id='${ids.ours}';
    select count(*) from juntia_data.audit_events where entity_id in('${ids.mine}','${ids.ours}','${ids.payoff}','${ids.voided}','${ids.anchor}');
    ${triggers};
    rollback;`);
  expect(result.split(/\r?\n/).slice(-5)).toEqual([`paid:3:${RATE}`, "2:1", "70,30", "0", "9"]);
  expect(runnerSql(`select count(*) from juntia_data.credits where id in('${ids.mine}','${ids.ours}')`)).toBe("0");
  expect(runnerSql(triggers)).toBe("9");
}, TIMEOUT);

it("009: una tasa adulterada (un e18 de más) se rechaza al cargar; el rollback deja los triggers activos", () => {
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${load((BigInt(RATE) + 1n).toString())}commit;`)).toThrow(/credits_rate_exact|23514/);
  expect(runnerSql(`select count(*) from juntia_data.credits where id in('${ids.mine}','${ids.ours}')`)).toBe("0");
  expect(runnerSql(triggers)).toBe("9");
}, TIMEOUT);
