// 006 · T041 · Restauración sintética de Planes en una transacción que termina en rollback (research R15; protocolo
// autorizado por los fundadores el 30 nov 2026, «autoriza»; AGENTS §17). Criterio del gestor: «la restauración carga las
// etiquetas tal cual, incluidas las de gastos anulados y planes cerrados, sin pasar por la excepción del relevo ni crear
// eventos nuevos», con la suspensión solo dentro de la transacción de carga y los triggers activos al final, también si
// falla. Cifras hipotéticas.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { orderRestoreData } from "../../scripts/order-restore-data.mjs";
import { runnerSql } from "./support/sql";

const owner = "89898989-1111-4111-8111-111111111111";
const ids = { voided: "89898989-aaaa-4aaa-8aaa-000000000001", active: "89898989-aaaa-4aaa-8aaa-000000000002", plan: "89898989-bbbb-4bbb-8bbb-000000000001" };
const flags = `select count(*) from pg_trigger where tgrelid='juntia_data.outing_transactions'::regclass and not tgisinternal and tgenabled='O'
  and tgname in('outing_tags_compatible','outing_tags_closed_guard')`;

function dump(privateOwnerOfVoided: string | null) {
  const owned = privateOwnerOfVoided === null ? "NULL" : `'${privateOwnerOfVoided}'`;
  return [
    `INSERT INTO juntia_data.outing_transactions (transaction_id, outing_id, tagged_by, tagged_at, private_owner_user_id) VALUES ('${ids.voided}', '${ids.plan}', '${owner}', '2026-12-06 12:00:00+00', ${owned});`,
    `INSERT INTO juntia_data.outing_transactions (transaction_id, outing_id, tagged_by, tagged_at, private_owner_user_id) VALUES ('${ids.active}', '${ids.plan}', '${owner}', '2026-12-06 12:00:00+00', '${owner}');`,
    `INSERT INTO juntia_data.outings (id, owner_user_id, name, status, version, created_by, updated_by) VALUES ('${ids.plan}', '${owner}', 'Ir al pueblo', 'closed', 2, '${owner}', '${owner}');`,
    `INSERT INTO juntia_data.transactions (id, type, created_by, owner_user_id, amount_minor, category_id, transaction_date, status, voided_at, voided_by, version) VALUES ('${ids.voided}', 'expense', '${owner}', '${owner}', 8500000, 'market', '2026-12-06', 'voided', '2026-12-07 12:00:00+00', '${owner}', 2);`,
    `INSERT INTO juntia_data.transactions (id, type, created_by, owner_user_id, amount_minor, category_id, transaction_date) VALUES ('${ids.active}', 'expense', '${owner}', '${owner}', 4000000, 'restaurants', '2026-12-06');`,
  ].join("\n");
}
const load = (privateOwnerOfVoided: string | null) => {
  const sql = `select tests.create_user('${owner}','restore-outings-owner@seed.test');` + orderRestoreData(dump(privateOwnerOfVoided))
    + readFileSync("supabase/restore/check-invariants.sql", "utf8");
  return "do $restore_load$ begin execute '" + sql.replaceAll("'", "''") + "';end $restore_load$;";
};

it("006: carga tal cual la etiqueta de un gasto anulado en un plan cerrado, sin eventos, y deja los triggers activos", () => {
  const result = runnerSql(`\\set VERBOSITY terse\nbegin;${load(owner)}set constraints all immediate;
    select count(*) from juntia_data.outing_transactions where outing_id='${ids.plan}';
    select count(*) from juntia_data.audit_events where entity_id in('${ids.voided}','${ids.active}','${ids.plan}');
    ${flags};
    rollback;`);
  expect(result.split(/\r?\n/).slice(-3)).toEqual(["2", "0", "2"]);
  expect(runnerSql(`select count(*) from juntia_data.outings where id='${ids.plan}'`)).toBe("0");
  expect(runnerSql(flags)).toBe("2");
});

it("006: una etiqueta incoherente con su gasto se rechaza por invariante; el rollback deja los triggers activos", () => {
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${load(null)}set constraints all immediate;commit;`)).toThrow(/RESTORE_INVARIANTS: outing-tag/);
  expect(runnerSql(`select count(*) from juntia_data.outings where id='${ids.plan}'`)).toBe("0");
  expect(runnerSql(flags)).toBe("2");
});

// F128-3: la misma fixture que siembra el ensayo completo (tests/support/restore-user.mjs) carga con el protocolo real.
it("006: la fixture de Planes del ensayo carga entera (plan privado y compartido cerrados, gasto anulado) y deja los triggers activos", async () => {
  const { outingsRestoreFixture } = await import("../support/restore-outings.mjs");
  const member = "89898989-2222-4222-8222-222222222222", group = "89898989-cccc-4ccc-8ccc-000000000001";
  const f = outingsRestoreFixture({ owner, group });
  const sql = `select tests.create_user('${owner}','restore-outings-owner@seed.test');select tests.create_user('${member}','restore-outings-member@seed.test');`
    + `select tests.seed_couple('${group}','${owner}','${member}');` + orderRestoreData(f.dump) + readFileSync("supabase/restore/check-invariants.sql", "utf8");
  const result = runnerSql(`\\set VERBOSITY terse\nbegin;do $restore_load$ begin execute '${sql.replaceAll("'", "''")}';end $restore_load$;set constraints all immediate;
    select count(*) from juntia_data.outing_transactions where outing_id in('${f.ids.privatePlan}','${f.ids.sharedPlan}');
    ${flags};
    rollback;`);
  expect(result.split(/\r?\n/).slice(-2)).toEqual(["2", "2"]);
  expect(runnerSql(flags)).toBe("2");
});
