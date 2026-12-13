// 010 · Cuentas, activos y patrimonio (ADR-023 §9; T016): fixture sintética para el ensayo completo de restauración.
// Filas no vacías en las cuatro tablas, escritas con las RPC reales de la persona sintética: una cuenta de Yo con su primera
// foto, una foto nueva anulada y un «sin cambio» que confirma la primera (`confirms_snapshot_id`); un inmueble de Yo
// vinculado al crédito de Yo de restore-credits.mjs; y una cuenta de Nosotros con su participación 50/50. Cifras ficticias.
import { randomUUID } from "node:crypto";

export async function netWorthRestoreFixture(client, { credit }) {
  const call = async (name, args) => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(`Synthetic restore net worth failed (${name})`);
    return data;
  };
  const create = (context, itemClass, itemType, name, availability, first) => call("create_net_worth_item", { p_idempotency_key: randomUUID(),
    p_context: context, p_item_class: itemClass, p_item_type: itemType, p_name: name, p_note: null, p_legal_holder: null, p_availability: availability,
    p_maturity_date: null, p_final_price_minor: null, p_acquisition_minor: null, p_first_amount_minor: first?.amount ?? null, p_first_as_of_date: first?.date ?? null });
  const snapshots = (rows) => call("record_net_worth_snapshots", { p_idempotency_key: randomUUID(), p_snapshots: rows });
  const account = await create("me", "account", "savings", "Ahorros sintéticos", "on_demand", { amount: "250000000", date: "2026-10-01" });
  const newer = await snapshots([{ item_id: account.item_id, kind: "new", amount_minor: "260000000", as_of_date: "2026-10-15" }]);
  await call("void_net_worth_snapshot", { p_idempotency_key: randomUUID(), p_snapshot_id: newer.snapshots[0].snapshot_id });
  await snapshots([{ item_id: account.item_id, kind: "confirm", confirms_snapshot_id: account.snapshot_id }]);
  const home = await create("me", "asset", "home", "Inmueble sintético", null, { amount: "30000000000", date: "2026-10-01" });
  await call("link_credit_to_item", { p_idempotency_key: randomUUID(), p_item_id: home.item_id, p_expected_version: 1, p_credit_id: credit });
  const ours = await create("us", "account", "checking", "Cuenta sintética de los dos", "on_demand", { amount: "80000000", date: "2026-10-02" });
  return { account: account.item_id, home: home.item_id, ours: ours.item_id };
}
