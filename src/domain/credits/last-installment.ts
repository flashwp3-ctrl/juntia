// Verificación por agentes (15 dic 2026, M4): por qué la última cuota de la tabla difiere de las anteriores. Solo describe
// lo que ya calculó buildSchedule; no cambia ninguna cifra del motor ni la versión del algoritmo (ADR-022 §3).
//
// La última cuota paga el saldo que queda más su interés (§3.4). Que eso sea «redondeo» depende de cómo se llegó ahí:
// - La teórica se redondea al peso (≤ $0,5 por cuota) y cada interés también (≤ $0,5 por cuota). Esos residuos se acumulan
//   con el interés del resto del tramo, así que su cota crece con el plazo y la tasa: no hay un importe fijo que separe el
//   redondeo de lo demás. Por eso la causa se decide por la forma de la tabla, no por el tamaño de la diferencia.
// - Es redondeo solo cuando se acredita (F200-01): el último tramo llega a su última cuota sin abonos «plazo» ni cambios de
//   cuota, la cuota_ci es exactamente la teórica del tramo y la diferencia de la última cabe en la cota del redondeo
//   (≤ $1 por cuota, que crece con el interés del resto del tramo). Que no haya aviso de C-5 no basta: su tolerancia
//   admite cuotas que no son la teórica. Ante la duda, la causa es neutral: paga lo que queda.
// - Un abono «plazo» en el último tramo baja el saldo con la misma cuota: la tabla termina antes y la última es lo que queda.
// - En cualquier otro caso (la cuota del banco no cuadra con la tasa y el plazo, o el plazo salió de la cuota), la última
//   paga lo que queda del saldo y su interés, sin que sea redondeo.
import { theoreticalInstallment, type InstallmentRow, type ScheduleResult } from "./schedule";

const E18 = 10n ** 18n;

/** Cota en pesos de lo que el redondeo al peso puede mover la última cuota: Σ (1 + i)^k, k = 0…n−1, más un margen de $2. */
function roundingBound(months: number, rateE18: bigint): bigint {
  const n = BigInt(months);
  if (rateE18 === 0n) return n + 2n;
  const a = (E18 + rateE18) ** n, b = E18 ** n;
  // ((1 + i)^n − 1) / i, en pesos, por arriba.
  const num = (a - b) * E18, den = rateE18 * b;
  return (num + den - 1n) / den + 2n;
}

export type LastInstallmentCause = "same" | "rounding" | "prepayment_term" | "remaining_balance";

export function lastInstallmentCause(result: ScheduleResult): LastInstallmentCause {
  const rows = result.rows;
  let lastIdx = -1, prevIdx = -1;
  for (let j = rows.length - 1; j >= 0; j--) {
    if (rows[j]!.kind !== "installment") continue;
    if (lastIdx < 0) lastIdx = j;
    else { prevIdx = j; break; }
  }
  if (lastIdx < 0 || prevIdx < 0) return "same";
  const last = rows[lastIdx] as InstallmentRow, prev = rows[prevIdx] as InstallmentRow;
  if (last.payment === prev.payment) return "same";

  // El último tramo empieza tras el último ancla o el último abono «cuota» que dejó saldo (los mismos que fijan `tramo`).
  let start = -1;
  for (let j = lastIdx; j >= 0; j--) {
    const r = rows[j]!;
    if (r.kind === "anchor" || (r.kind === "prepayment" && r.installmentCi !== null)) { start = j; break; }
  }
  let count = 0, termPrepayment = false, changed = false;
  for (let j = start + 1; j <= lastIdx; j++) {
    const r = rows[j]!;
    if (r.kind === "installment") count++;
    if (r.kind === "prepayment" && r.mode === "term" && r.balanceAfter > 0n) termPrepayment = true;
    if (r.kind === "installment_change") changed = true;
  }
  if (termPrepayment) return "prepayment_term";
  const { balance, months } = result.tramo;
  const installmentCi = result.finalInstallment - result.finalInsurance;
  const diff = last.payment > prev.payment ? last.payment - prev.payment : prev.payment - last.payment;
  const exact = balance > 0n && installmentCi === theoreticalInstallment(balance, months, result.rateMonthlyE18);
  if (!changed && count === months && exact && diff <= roundingBound(months, result.rateMonthlyE18)) return "rounding";
  return "remaining_balance";
}
