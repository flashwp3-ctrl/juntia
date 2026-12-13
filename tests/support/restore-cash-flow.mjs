// 011 · Flujo y liquidez (ADR-024 §6; T016): fixture sintética para el ensayo completo de restauración. Filas no vacías en
// las dos tablas, escritas con las RPC reales de la persona sintética: una meta de Yo vinculada a la cuenta de Yo de
// restore-net-worth.mjs, cambiada a nada y vuelta a vincular (versión 3); una meta de Nosotros vinculada a la cuenta de
// Nosotros; y el gasto esencial de Yo declarado y confirmado sin cambio, y el de Nosotros. Cifras ficticias.
import { randomUUID } from "node:crypto";

export async function cashFlowRestoreFixture(client, { account, ours }) {
  const call = async (name, args) => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(`Synthetic restore cash flow failed (${name})`);
    return data;
  };
  const goal = async (context, name) => (await call("create_goal", { p_idempotency_key: randomUUID(), p_context: context, p_name: name,
    p_goal_type: "other", p_target_minor: "100000000", p_target_month: null })).id;
  const mine = await goal("me", "Fondo sintético de flujo");
  await call("link_goal_to_account", { p_idempotency_key: randomUUID(), p_goal_id: mine, p_item_id: account, p_expected_version: null });
  await call("unlink_goal_from_account", { p_idempotency_key: randomUUID(), p_goal_id: mine, p_expected_version: 1 });
  await call("link_goal_to_account", { p_idempotency_key: randomUUID(), p_goal_id: mine, p_item_id: account, p_expected_version: 2 });
  const shared = await goal("us", "Meta sintética de flujo de los dos");
  await call("link_goal_to_account", { p_idempotency_key: randomUUID(), p_goal_id: shared, p_item_id: ours, p_expected_version: null });
  const first = await call("declare_essential_expense", { p_idempotency_key: randomUUID(), p_context: "me", p_amount_minor: "180000000", p_expected_current_id: null });
  await call("declare_essential_expense", { p_idempotency_key: randomUUID(), p_context: "me", p_amount_minor: "180000000", p_expected_current_id: first.declaration_id });
  await call("declare_essential_expense", { p_idempotency_key: randomUUID(), p_context: "us", p_amount_minor: "400000000", p_expected_current_id: null });
  return { mine, shared };
}
