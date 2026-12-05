// 007 · F143-6 (revisión del PR #143): fixture sintética de Recurrentes para el ensayo completo de restauración. Filas no
// vacías en las seis tablas, escritas con las RPC reales de la persona sintética (como en el uso normal, sin tocar
// ningún trigger): una regla con una omisión y un vínculo, una pausa cerrada y un aporte programado a una meta que
// después se logra (evento de la historia y ancla histórica: la pausa derivada no tiene fila). Cifras hipotéticas.
import { randomUUID } from "node:crypto";

const bogotaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const daysAgo = (today, n) => new Date(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

export async function recurrencesRestoreFixture(client) {
  const call = async (name, args) => {
    const { data, error } = await client.rpc(name, { p_idempotency_key: randomUUID(), ...args });
    if (error) throw new Error(`Synthetic restore recurrences failed (${name})`);
    return data;
  };
  const today = bogotaToday();
  const rule = async (kind, goal, start, version) => (await call("create_recurring_rule", { p_kind: kind, p_context: "me", p_goal_id: goal, p_unit: "day",
    p_interval: 1, p_start_date: start, p_day: null, p_end_date: null, p_occurrence_count: null, p_version: version })).rule_id;
  // Una regla con su instancia 1 vinculada a un gasto y la 2 omitida.
  const gym = await rule("expense", null, daysAgo(today, 3), { name: "Gimnasio", amount_kind: "fixed", amount_minor: "5000000", category_id: "entertainment" });
  const tx = await call("create_transaction", { p_type: "expense", p_amount_minor: "5000000", p_category_id: "entertainment", p_transaction_date: daysAgo(today, 3), p_description: null });
  await call("link_occurrence", { p_rule_id: gym, p_position: 1, p_planned_date: daysAgo(today, 3), p_version_no: 1, p_transaction_id: tx.id });
  await call("skip_occurrence", { p_rule_id: gym, p_position: 2, p_planned_date: daysAgo(today, 2), p_version_no: 1 });
  // Una pausa cerrada, y una edición (segunda versión).
  const club = await rule("expense", null, daysAgo(today, 2), { name: "Club", amount_kind: "fixed", amount_minor: "1000000", category_id: "entertainment" });
  await call("pause_recurring_rule", { p_rule_id: club, p_expected_version: 1 });
  await call("resume_recurring_rule", { p_rule_id: club, p_expected_version: 2 });
  await call("update_recurring_rule", { p_rule_id: club, p_expected_version: 3, p_changes: { amount_minor: "1200000" } });
  // El ancla histórica: un aporte programado a una meta que después se logra.
  const goal = await call("create_goal", { p_context: "me", p_name: "Moto", p_goal_type: "vehicle", p_target_minor: "900000000", p_target_month: null });
  await call("contribute_to_goal", { p_goal_id: goal.id, p_amount_minor: "100000", p_entry_date: today, p_funding_mode: "reserved" });
  const contribution = await rule("goal_contribution", goal.id, daysAgo(today, 1), { name: "Aporte a la moto", amount_kind: "fixed", amount_minor: "2000000", funding_mode: "reserved" });
  const { data: row, error } = await client.from("goals_overview").select("version").eq("id", goal.id).single();
  if (error) throw new Error("Synthetic restore recurrences failed (goal version)");
  await call("complete_goal", { p_goal_id: goal.id, p_expected_version: row.version });
  return { gym, club, contribution, goal: goal.id };
}
