// 009 · T003 · Simulador de un solo crédito (ADR-022 §9; FR-080, FR-081; C-6). Función pura: no guarda nada y no cambia
// sus entradas. Usa el mismo motor que la tabla, así que simular un abono da lo mismo que registrarlo. Supuesto visible:
// el abono reduce el interés desde la cuota siguiente, sin prorrateo por días (35.10), y el banco puede calcular distinto.
import { SIMULATED_AT, buildSchedule, type CreditEvent, type CreditTerms, type InstallmentRow, type PrepaymentMode, type ScheduleResult } from "./schedule";

export type HypotheticalPrepayment =
  | Readonly<{ kind: "single"; date: string; amount: bigint }>
  /** Un abono después de cada cuota con vencimiento desde `from`, recortado al saldo en el último. */
  | Readonly<{ kind: "monthly"; from: string; amount: bigint }>;

export type ScenarioSummary = Readonly<{
  installmentCount: number;
  estimatedEndDate: string | null;
  /** Cuota de capital e interés vigente al final (en «cuota», la recalculada). */
  installmentCi: bigint;
  totalInterest: bigint;
  /** Intereses de las cuotas que vencen después de hoy. */
  remainingInterest: bigint;
  /** Frente a la tabla sin la simulación. */
  interestSaved: bigint;
}>;
export type Scenario = Readonly<{ schedule: ScheduleResult; summary: ScenarioSummary }>;

function summarize(r: ScheduleResult, today: string, baselineInterest: bigint): ScenarioSummary {
  const rows = r.rows.filter((x): x is InstallmentRow => x.kind === "installment");
  const totalInterest = rows.reduce((s, x) => s + x.interest, 0n);
  return {
    installmentCount: rows.length, estimatedEndDate: rows.at(-1)?.dueDate ?? null,
    installmentCi: r.finalInstallment - r.finalInsurance, totalInterest,
    remainingInterest: rows.filter(x => x.dueDate > today).reduce((s, x) => s + x.interest, 0n),
    interestSaved: baselineInterest - totalInterest,
  };
}

export function simulateCredit(terms: CreditTerms, events: readonly CreditEvent[], hypothetical: HypotheticalPrepayment, today: string) {
  const base = buildSchedule(terms, events);
  const baseInterest = base.rows.reduce((s, x) => s + (x.kind === "installment" ? x.interest : 0n), 0n);
  const run = (mode: PrepaymentMode): Scenario => {
    const schedule = hypothetical.kind === "single"
      ? buildSchedule(terms, [...events, { id: "sim-single", createdAt: SIMULATED_AT, kind: "prepayment", date: hypothetical.date, amount: hypothetical.amount, mode }])
      : buildSchedule(terms, events, { monthly: { from: hypothetical.from, amount: hypothetical.amount, mode } });
    return { schedule, summary: summarize(schedule, today, baseInterest) };
  };
  return { baseline: summarize(base, today, baseInterest), term: run("term"), installment: run("installment") };
}
