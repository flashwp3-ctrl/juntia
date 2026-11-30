// 006 · F128-3 (revisión del PR #128): fixture sintética de Planes para el ensayo completo de restauración. Filas no
// vacías de outings y outing_transactions, incluido el caso histórico (un gasto anulado en un plan cerrado) y una
// etiqueta privada en un plan compartido cerrado. Cifras hipotéticas. Formato de pg_dump --column-inserts.
import { randomUUID } from "node:crypto";

export function outingsRestoreFixture({ owner, group }) {
  const ids = { voided: randomUUID(), active: randomUUID(), privatePlan: randomUUID(), sharedPlan: randomUUID() };
  const dump = [
    `INSERT INTO juntia_data.transactions (id, type, created_by, owner_user_id, amount_minor, category_id, transaction_date, status, voided_at, voided_by, version) VALUES ('${ids.voided}', 'expense', '${owner}', '${owner}', 8500000, 'market', '2026-10-06', 'voided', '2026-10-07 12:00:00+00', '${owner}', 2);`,
    `INSERT INTO juntia_data.transactions (id, type, created_by, owner_user_id, amount_minor, category_id, transaction_date) VALUES ('${ids.active}', 'expense', '${owner}', '${owner}', 4000000, 'restaurants', '2026-10-06');`,
    `INSERT INTO juntia_data.outings (id, owner_user_id, name, status, version, created_by, updated_by) VALUES ('${ids.privatePlan}', '${owner}', 'Ir al pueblo', 'closed', 2, '${owner}', '${owner}');`,
    `INSERT INTO juntia_data.outings (id, group_id, name, status, version, created_by, updated_by) VALUES ('${ids.sharedPlan}', '${group}', 'Cartagena', 'closed', 2, '${owner}', '${owner}');`,
    `INSERT INTO juntia_data.outing_transactions (transaction_id, outing_id, tagged_by, tagged_at, private_owner_user_id) VALUES ('${ids.voided}', '${ids.privatePlan}', '${owner}', '2026-10-06 12:00:00+00', '${owner}');`,
    `INSERT INTO juntia_data.outing_transactions (transaction_id, outing_id, tagged_by, tagged_at, private_owner_user_id) VALUES ('${ids.active}', '${ids.sharedPlan}', '${owner}', '2026-10-06 12:00:00+00', '${owner}');`,
  ].join("\n");
  return { ids, dump };
}
