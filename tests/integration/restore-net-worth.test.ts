// 010 · T016 · Restauración de Cuentas, activos y patrimonio (ADR-023 §9; plan R8; FR-092). Una copia en el formato de
// pg_dump --column-inserts, en desorden, pasa por el ordenador real y carga en una transacción que termina en rollback, como
// el dueño de las tablas y con TODOS los triggers activos (ninguno se suspende): una cuenta de Yo con una foto anulada y un
// «sin cambio» que confirma otra (`confirms_snapshot_id`), un inmueble de Yo vinculado a un crédito de Yo, y una cuenta de
// Nosotros con su participación 60/40. La foto que confirma viene ANTES que la confirmada (anular mueve la fila en el
// volcado): la clave foránea diferible se difiere al principio de la carga y se comprueba al final. Sin protocolo propio:
// los guardias y los chequeos exceptúan al dueño, y check-invariants.sql mira lo que ellos comprobarían. Cifras ficticias.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { NET_WORTH_DEFER, orderRestoreData } from "../../scripts/order-restore-data.mjs";
import { runnerSql } from "./support/sql";

const TIMEOUT = 60_000;
const owner = "90101111-1111-4111-8111-111111111111", member = "90101111-2222-4222-8222-222222222222", group = "90101111-cccc-4ccc-8ccc-000000000001";
const ids = {
  credit: "90101111-aaaa-4aaa-8aaa-000000000001",
  account: "90101111-bbbb-4bbb-8bbb-000000000001", home: "90101111-bbbb-4bbb-8bbb-000000000002", ours: "90101111-bbbb-4bbb-8bbb-000000000003",
  first: "90101111-dddd-4ddd-8ddd-000000000001", voided: "90101111-dddd-4ddd-8ddd-000000000002", confirm: "90101111-dddd-4ddd-8ddd-000000000003",
  homeSnap: "90101111-dddd-4ddd-8ddd-000000000004", oursSnap: "90101111-dddd-4ddd-8ddd-000000000005",
};
const tables = ["net_worth_items", "net_worth_snapshots", "net_worth_item_shares", "net_worth_credit_links"];
const triggers = `select count(*) from pg_trigger where not tgisinternal and tgenabled='O'
  and tgrelid in(${tables.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`;
const left = `select count(*) from juntia_data.net_worth_items where id in('${ids.account}','${ids.home}','${ids.ours}')`;

function dump(o: { confirmAmount?: string; confirms?: string } = {}) {
  const item = (id: string, context: string, cls: string, type: string, availability: string, version: number, by: string) =>
    `INSERT INTO juntia_data.net_worth_items (id, owner_user_id, group_id, item_class, item_type, name, note, legal_holder, currency, availability, maturity_date, final_price_minor, acquisition_minor, status, archived_at, version, created_by, created_at, updated_by, updated_at) VALUES ('${id}', ${context}, '${cls}', '${type}', 'Elemento restaurado', NULL, NULL, 'COP', ${availability}, NULL, NULL, NULL, 'active', NULL, ${version}, '${by}', '2026-10-01 12:00:00+00', '${by}', '2026-10-02 12:00:00+00');`;
  // `voided`: voided_at y voided_by juntos («NULL, NULL» en una vigente).
  const snap = (id: string, item: string, date: string, amount: string, by: string, confirms: string, voided: string, createdAt: string) =>
    `INSERT INTO juntia_data.net_worth_snapshots (id, item_id, as_of_date, amount_minor, author_user_id, confirms_snapshot_id, voided_at, voided_by, created_at) VALUES ('${id}', '${item}', '${date}', ${amount}, '${by}', ${confirms}, ${voided}, '${createdAt}');`;
  // Al revés del orden de carga, como puede venir del volcado; dentro de las fotos, la que confirma antes que la confirmada.
  return [
    `INSERT INTO juntia_data.net_worth_credit_links (credit_id, item_id, created_by, created_at) VALUES ('${ids.credit}', '${ids.home}', '${owner}', '2026-10-03 12:00:00+00');`,
    `INSERT INTO juntia_data.net_worth_item_shares (item_id, user_id, percent) VALUES ('${ids.ours}', '${member}', 40);`,
    `INSERT INTO juntia_data.net_worth_item_shares (item_id, user_id, percent) VALUES ('${ids.ours}', '${owner}', 60);`,
    snap(ids.confirm, ids.account, "2026-10-20", o.confirmAmount ?? "250000000", owner, `'${o.confirms ?? ids.first}'`, "NULL, NULL", "2026-10-20 13:00:00+00"),
    snap(ids.voided, ids.account, "2026-10-15", "260000000", owner, "NULL", `'2026-10-16 12:00:00+00', '${owner}'`, "2026-10-15 12:00:00+00"),
    snap(ids.oursSnap, ids.ours, "2026-10-02", "80000000", member, "NULL", "NULL, NULL", "2026-10-02 12:00:00+00"),
    snap(ids.homeSnap, ids.home, "2026-10-01", "30000000000", owner, "NULL", "NULL, NULL", "2026-10-01 12:00:00+00"),
    snap(ids.first, ids.account, "2026-10-01", "250000000", owner, "NULL", "NULL, NULL", "2026-10-01 12:00:00+00"),
    item(ids.ours, `NULL, '${group}'`, "account", "checking", "'on_demand'", 2, member),
    item(ids.home, `'${owner}', NULL`, "asset", "home", "NULL", 2, owner),
    item(ids.account, `'${owner}', NULL`, "account", "savings", "'on_demand'", 1, owner),
    `INSERT INTO juntia_data.credits (id, owner_user_id, group_id, name, legal_holder, currency, start_kind, start_date, principal_minor, rate_ea_millionths, installment_minor, insurance_minor, term_months, first_due_date, pay_day, rate_monthly_e18, algorithm_version, status, paid_at, archived_at, recurring_rule_id, version, created_by, created_at, updated_by, updated_at) VALUES ('${ids.credit}', '${owner}', NULL, 'Crédito restaurado', NULL, 'COP', 'disbursement', '2010-01-10', 9500000000, 108000, 103835800, 0, 180, '2010-02-10', 10, 8583006947708344, 1, 'active', NULL, NULL, NULL, 1, '${owner}', '2010-01-10 12:00:00+00', '${owner}', '2010-01-10 12:00:00+00');`,
  ].join("\n");
}
const load = (ordered: string) => {
  const sql = `select tests.create_user('${owner}','restore-net-worth-owner@seed.test');select tests.create_user('${member}','restore-net-worth-member@seed.test');`
    + `select tests.seed_couple('${group}','${owner}','${member}');` + ordered + readFileSync("supabase/restore/check-invariants.sql", "utf8");
  return "do $restore_load$ begin execute '" + sql.replaceAll("'", "''") + "';end $restore_load$;";
};

it("010: el ordenador carga elementos, fotos, participación y vínculos tras los créditos y difiere solo la FK de la foto que confirma", () => {
  const ordered = orderRestoreData(dump());
  const at = (table: string) => ordered.indexOf(`INSERT INTO juntia_data.${table} `);
  expect(at("credits")).toBeLessThan(at("net_worth_items"));
  expect(at("net_worth_items")).toBeLessThan(at("net_worth_snapshots"));
  expect(at("net_worth_snapshots")).toBeLessThan(at("net_worth_item_shares"));
  expect(at("net_worth_item_shares")).toBeLessThan(at("net_worth_credit_links"));
  // El diferimiento va una sola vez, antes de la primera foto; nada se suspende.
  expect(ordered.split(NET_WORTH_DEFER)).toHaveLength(2);
  expect(ordered.indexOf(NET_WORTH_DEFER)).toBeLessThan(at("net_worth_snapshots"));
  expect(ordered).not.toMatch(/(?:DISABLE|ENABLE) TRIGGER|session_replication_role|net_worth_load/i);
  // Dentro de la tabla, el orden del volcado se conserva: la foto que confirma sigue antes que la confirmada.
  expect(ordered.indexOf(`VALUES ('${ids.confirm}'`)).toBeLessThan(ordered.indexOf(`VALUES ('${ids.first}'`));
  // Sin fotos no hay diferimiento.
  expect(orderRestoreData(dump().split("\n").filter((l) => !l.includes("net_worth_snapshots")).join("\n"))).not.toContain(NET_WORTH_DEFER);
});

it("010: la copia carga tal cual (confirmación, anulada, vínculo y 60/40), sin auditoría nueva y con los triggers activos", () => {
  const before = runnerSql(triggers);
  const result = runnerSql(`\\set VERBOSITY terse\nbegin;${load(orderRestoreData(dump()))}set constraints all immediate;
    select confirms_snapshot_id||':'||amount_minor from juntia_data.net_worth_snapshots where id='${ids.confirm}';
    select count(*)||':'||count(voided_at) from juntia_data.net_worth_snapshots where item_id='${ids.account}';
    select string_agg(percent::text,',' order by percent desc) from juntia_data.net_worth_item_shares where item_id='${ids.ours}';
    select item_id from juntia_data.net_worth_credit_links where credit_id='${ids.credit}';
    select count(*) from juntia_data.audit_events where entity_id in('${ids.account}','${ids.home}','${ids.ours}','${ids.first}','${ids.confirm}','${ids.voided}');
    ${triggers};
    rollback;`);
  expect(result.split(/\r?\n/).slice(-6)).toEqual([`${ids.first}:250000000`, "3:1", "60,40", ids.home, "0", before]);
  expect(Number(before)).toBe(11);
  expect(runnerSql(left)).toBe("0");
  expect(runnerSql(triggers)).toBe(before);
}, TIMEOUT);

it("010: sin el diferimiento, la foto que confirma antes que la confirmada se rechaza: el diferimiento es necesario", () => {
  const ordered = orderRestoreData(dump()).replace(NET_WORTH_DEFER, "");
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${load(ordered)}commit;`)).toThrow(/net_worth_snapshots_confirms_snapshot_id_fkey|23503/);
  expect(runnerSql(left)).toBe("0");
}, TIMEOUT);

it("010: una confirmación a una foto inexistente falla al final de la carga; una con otro importe, en los invariantes", () => {
  const missing = "90101111-dddd-4ddd-8ddd-0000000000ff";
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${load(orderRestoreData(dump({ confirms: missing })))}set constraints all immediate;commit;`))
    .toThrow(/net_worth_snapshots_confirms_snapshot_id_fkey|23503/);
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${load(orderRestoreData(dump({ confirmAmount: "250000100" })))}commit;`))
    .toThrow(/RESTORE_INVARIANTS: net-worth-confirms/);
  expect(runnerSql(left)).toBe("0");
  expect(runnerSql(triggers)).toBe("11");
}, TIMEOUT);
