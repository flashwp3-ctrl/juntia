// 009 · Créditos y deudas (ADR-022 §11; revisión del PR #180): fixture sintética para el ensayo completo de restauración.
// Filas no vacías en las tres tablas, escritas con las RPC reales de la persona sintética: un crédito de Yo con seguro
// inicial, un abono y un cambio de seguros anulado (un evento con voided_at y voided_by), y uno de Nosotros con su
// responsabilidad 50/50. Las cifras son las de S1 (src/domain/golden/credits.ts), hipotéticas.
import { randomUUID } from "node:crypto";

export async function creditsRestoreFixture(client) {
  const call = async (name, args) => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(`Synthetic restore credits failed (${name})`);
    return data;
  };
  const create = (context, name, insurance) => call("create_credit", { p_idempotency_key: randomUUID(), p_context: context, p_name: name,
    p_legal_holder: null, p_start_kind: "disbursement", p_start_date: "2010-01-10", p_principal_minor: "9500000000", p_rate_ea_millionths: 108000,
    p_rate_monthly_e18: "8583006947708344", p_installment_minor: "103835800", p_term_months: 180, p_first_due_date: "2010-02-10", p_pay_day: 10,
    p_insurance_minor: insurance, p_recurring_rule_id: null });
  const record = (credit, version, kind, date, amount, mode) => call("credit_record_event", { p_idempotency_key: randomUUID(), p_credit_id: credit,
    p_expected_version: version, p_kind: kind, p_effective_date: date, p_amount_minor: amount, p_prepayment_mode: mode, p_is_anchor: null,
    p_remaining_months: null });
  const mine = await create("me", "Hipoteca sintética", "8500000");
  await record(mine.credit_id, 1, "prepayment", "2012-01-11", "400000000", "term");
  const insurance = await record(mine.credit_id, 2, "insurance", "2012-02-11", "9200000", null);
  await call("void_credit_event", { p_idempotency_key: randomUUID(), p_credit_id: mine.credit_id, p_expected_version: 3, p_event_id: insurance.event_id });
  const ours = await create("us", "Crédito sintético de los dos", null);
  return { mine: mine.credit_id, ours: ours.credit_id };
}
