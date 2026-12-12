// 009 · T003 · Contrato de salida (ADR-022 §10): saldo a una fecha, cuotas de un rango y lo pagado según la tabla. Todo
// sale de buildSchedule y lleva la versión del algoritmo. Las cuotas de la tabla son SUPUESTAS (pagos puntuales,
// F178-03): las registradas salen aparte, de las instancias confirmadas de la recurrencia vinculada (ADR-022 §6).
import { CREDIT_ALGORITHM_VERSION, buildSchedule, type CreditEvent, type CreditTerms, type InstallmentRow, type ScheduleRow } from "./schedule";

const rowDate = (r: ScheduleRow) => r.kind === "installment" ? r.dueDate : r.date;

export type CreditBalance = Readonly<{
  balance: bigint;
  /** «anchored» si el tramo vigente parte de un saldo declarado (un ancla o el punto de partida del alta). */
  origin: "calculated" | "anchored";
  lastStatementDate: string | null;
  lastStatement: Readonly<{ date: string; amount: bigint; difference: bigint }> | null;
  algorithmVersion: number;
}>;

export function creditBalanceAt(terms: CreditTerms, events: readonly CreditEvent[], date: string): CreditBalance {
  const { rows } = buildSchedule(terms, events);
  let balance = terms.principal, anchored = terms.startKind === "anchor";
  let lastStatement: CreditBalance["lastStatement"] = null;
  for (const r of rows) {
    if (rowDate(r) > date) break;
    if (r.kind === "anchor") { anchored = true; lastStatement = { date: r.date, amount: r.amount, difference: r.difference }; }
    if (r.kind === "statement") lastStatement = { date: r.date, amount: r.amount, difference: r.difference };
    if ("balanceAfter" in r) balance = r.balanceAfter;
  }
  return { balance, origin: anchored ? "anchored" : "calculated", lastStatementDate: lastStatement?.date ?? null, lastStatement, algorithmVersion: CREDIT_ALGORITHM_VERSION };
}

/** Cuotas con vencimiento entre `from` y `to` (inclusive), cada una con basis 'assumed_on_time'. */
export function creditSchedule(terms: CreditTerms, events: readonly CreditEvent[], from: string, to: string): InstallmentRow[] {
  return buildSchedule(terms, events).rows.filter((r): r is InstallmentRow => r.kind === "installment" && r.dueDate >= from && r.dueDate <= to);
}

export type PaidToDate = Readonly<{ since: string; principal: bigint; interest: bigint; insurance: bigint; basis: "assumed_on_time" }>;
/** Lo pagado por componente «según la tabla, con pagos puntuales» desde el último punto de partida; lo anterior es «sin desglosar» (FR-041). */
export function paidToDate(terms: CreditTerms, events: readonly CreditEvent[], today: string): PaidToDate {
  let since = terms.startDate, principal = 0n, interest = 0n, insurance = 0n;
  for (const r of buildSchedule(terms, events).rows) {
    if (rowDate(r) > today) break;
    if (r.kind === "anchor") { since = r.date; principal = 0n; interest = 0n; insurance = 0n; }
    if (r.kind === "installment") { principal += r.principal; interest += r.interest; insurance += r.insurance; }
  }
  return { since, principal, interest, insurance, basis: "assumed_on_time" };
}
