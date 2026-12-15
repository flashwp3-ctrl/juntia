// Verificación por agentes (15 dic 2026, M4): por qué la última cuota de la tabla difiere de las anteriores. Solo describe
// lo que ya calculó buildSchedule; no cambia ninguna cifra del motor ni la versión del algoritmo (ADR-022 §3).
//
// La última cuota paga el saldo que queda más su interés (§3.4). Que eso sea «redondeo» depende de cómo se llegó ahí:
// - La teórica se redondea al peso (≤ $0,5 por cuota) y cada interés también (≤ $0,5 por cuota). Esos residuos se acumulan
//   con el interés del resto del tramo, así que su cota crece con el plazo y la tasa: no hay un importe fijo que separe el
//   redondeo de lo demás. Por eso la causa se decide por la forma de la tabla, no por el tamaño de la diferencia.
// - Es redondeo cuando el último tramo llega a su última cuota sin abonos «plazo» y la cuota_ci está dentro de la tolerancia
//   de la teórica del tramo (la del aviso de C-5, §3.7): la cuota es, salvo redondeos, la que salda el tramo justo a tiempo.
// - Un abono «plazo» en el último tramo baja el saldo con la misma cuota: la tabla termina antes y la última es lo que queda.
// - En cualquier otro caso (la cuota del banco no cuadra con la tasa y el plazo, o el plazo salió de la cuota), la última
//   paga lo que queda del saldo y su interés, sin que sea redondeo.
import { installmentWarning, type InstallmentRow, type ScheduleResult } from "./schedule";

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
  let count = 0, termPrepayment = false;
  for (let j = start + 1; j <= lastIdx; j++) {
    const r = rows[j]!;
    if (r.kind === "installment") count++;
    if (r.kind === "prepayment" && r.mode === "term" && r.balanceAfter > 0n) termPrepayment = true;
  }
  if (termPrepayment) return "prepayment_term";
  if (count === result.tramo.months && !installmentWarning(result).warns) return "rounding";
  return "remaining_balance";
}
