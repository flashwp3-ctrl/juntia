// 012 · Proyecciones y escenarios (ADR-025; T016): fixture sintética para el ensayo completo de restauración. Filas no
// vacías en las cuatro tablas, escritas con las RPC reales de la persona sintética: los supuestos de la base de Yo y de
// Nosotros, una marca sobre el inmueble de restore-net-worth.mjs (puesta y quitada: versión 2), un escenario de Yo y uno de
// Nosotros con sus ajustes. Cifras ficticias.
import { randomUUID } from "node:crypto";

export async function projectionsRestoreFixture(client, { home }) {
  const call = async (name, args) => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(`Synthetic restore projections failed (${name})`);
    return data;
  };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  await call("projection_declare_base_assumptions", { p_idempotency_key: randomUUID(), p_context: "me", p_other_expenses_kind: "fixed",
    p_default_horizon_months: 24, p_start_groups: ["on_demand"], p_include_partner_share: true, p_other_expenses_minor: "150000000" });
  await call("projection_declare_base_assumptions", { p_idempotency_key: randomUUID(), p_context: "us", p_other_expenses_kind: "none",
    p_default_horizon_months: 36 });
  const rule = await call("create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "me", p_goal_id: null,
    p_unit: "month", p_interval: 1, p_start_date: today, p_day: { ref_day: Number(today.slice(8, 10)) }, p_end_date: null, p_occurrence_count: null,
    p_version: { name: "Cuota inicial sintética", amount_kind: "fixed", amount_minor: "90000000", category_id: "home" } });
  await call("projection_set_asset_mark", { p_idempotency_key: randomUUID(), p_rule_id: rule.rule_id, p_item_id: home });
  await call("projection_set_asset_mark", { p_idempotency_key: randomUUID(), p_rule_id: rule.rule_id, p_item_id: null, p_expected_version: 1 });
  await call("projection_save_scenario", { p_idempotency_key: randomUUID(), p_context: "me", p_name: "Escenario sintético", p_horizon_months: 12,
    p_adjustments: [
      { id: randomUUID(), position: 1, kind: "expense_monthly", rule_id: rule.rule_id, amount_minor: "0", starts_on: today },
      { id: randomUUID(), position: 2, kind: "invest", amount_minor: "100000000", rate_ea_millionths: 90000, starts_on: today },
    ] });
  await call("projection_save_scenario", { p_idempotency_key: randomUUID(), p_context: "us", p_name: "Escenario sintético de los dos",
    p_horizon_months: 36, p_adjustments: [
      { id: randomUUID(), position: 1, kind: "expense_once", label: "Gasto sintético", amount_minor: "300000000", installments: 3, starts_on: today },
    ] });
}
