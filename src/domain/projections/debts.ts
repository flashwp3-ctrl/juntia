// 012 · T003 · Deudas proyectadas (ADR-025 §3.4; FR-030 a FR-032; Plan R5 y R7). El motor de la 009 sin cambios: los abonos
// de un escenario son eventos simulados de `buildSchedule` (varios únicos y como mucho uno mensual) y un crédito supuesto es
// una entrada del motor sin fila en la base. La tabla se arma UNA vez por crédito y escenario, y de sus filas salen las
// cuotas, los abonos y el saldo al cierre de cada mes (la misma lectura que `creditBalanceAt`).
import { CoherenceError } from "../cash-flow/coherence";
import { isUnresolved } from "../cash-flow/forecast";
import type { FlowContext, FlowCredit, FlowOccurrence, Month } from "../cash-flow/types";
import {
  SIMULATED_AT, buildSchedule, creditBalanceAt, dueDate, monthlyRateE18, theoreticalInstallment,
  type CreditEvent, type CreditTerms, type InstallmentRow, type MonthlySimulation, type PrepaymentMode, type ScheduleRow,
} from "../credits";
import type { Adjustment, ClippedPrepayment, CreditSummary } from "./types";

export type CreditRun = Readonly<{
  id: string;
  name: string;
  context: FlowContext;
  supposed: boolean;
  /** El crédito real; nulo en uno supuesto. */
  credit: FlowCredit | null;
  /** La responsabilidad de cada uno, en un crédito supuesto de Nosotros, en puntos básicos de quien entró primero. */
  shareFirstMemberBp: number | null;
  terms: CreditTerms;
  rows: readonly ScheduleRow[];
  /** La fecha del primer abono del escenario sobre este crédito; nula sin abonos. */
  cut: string | null;
  /** El primer mes en que la cuota sale de la tabla simulada (FR-030); nulo si no queda ninguna cuota que cambiar. */
  sourceFrom: Month | null;
  /** El ajuste del que sale cada abono simulado, por `eventId`. */
  prepaymentAdjustment: (eventId: string) => string;
  clipped: readonly ClippedPrepayment[];
  origin: "calculated" | "anchored";
}>;

type Extra = Extract<Adjustment, { kind: "credit_extra_payment" }>;
type Hypothetical = Extract<Adjustment, { kind: "credit_hypothetical" }>;
const MONTHLY_PREFIX = "sim-m-";

/** «Reducir plazo» o «reducir cuota», en los términos del motor de la 009. */
const modeOf = (a: Extra): PrepaymentMode => (a.creditMode === "payment" ? "installment" : "term");

/** La tabla de un crédito real activo, con los abonos del escenario que no han pasado. */
export function realCreditRun(credit: FlowCredit, extras: readonly Extra[], today: string): CreditRun {
  const monthly = extras.find(a => a.frequency === "monthly");
  const from = monthly === undefined ? null : monthly.startsOn > today ? monthly.startsOn : today;
  const options: { monthly?: MonthlySimulation } = monthly === undefined ? {} : { monthly: { from: from!, amount: monthly.amount, mode: modeOf(monthly) } };
  let sims = extras.filter(a => a.frequency === "once" && a.startsOn >= today);
  const amounts = new Map(sims.map(a => [a.id, a.amount]));
  const events = (): CreditEvent[] => [
    ...credit.events,
    ...sims.map((a): CreditEvent => ({ id: a.id, createdAt: SIMULATED_AT, kind: "prepayment", date: a.startsOn, amount: amounts.get(a.id)!, mode: modeOf(a) })),
  ];
  const clipped = new Map<string, ClippedPrepayment>();
  let result = buildSchedule(credit.terms, events(), options);
  while (result.violations.length > 0) {
    const violation = result.violations[0]!;
    const sim = violation.code === "prepayment_exceeds_balance" ? sims.find(a => a.id === violation.eventId) : undefined;
    if (sim === undefined) throw new CoherenceError(`schedule ${credit.id} ${violation.code}`);
    // `finalBalance` es el saldo que el motor tenía justo antes del abono que no cupo (E5e).
    const applied = result.finalBalance;
    clipped.set(sim.id, { adjustmentId: sim.id, creditId: credit.id, requested: sim.amount, applied, paysOff: true });
    if (applied === 0n) sims = sims.filter(a => a.id !== sim.id);
    else amounts.set(sim.id, applied);
    result = buildSchedule(credit.terms, events(), options);
  }
  const cuts = [...extras.filter(a => a.frequency === "once" && a.startsOn >= today).map(a => a.startsOn), ...(from === null ? [] : [from])].sort();
  // D1: la primera cuota PROGRAMADA (la tabla sin los abonos del escenario) después del abono; la del mismo día va antes
  // que él (ADR-022). Aunque la simulación la elimine porque el crédito quede saldado, su mes ya cambia de fuente.
  const cut = cuts[0] ?? null;
  const scheduled = cut === null ? undefined : buildSchedule(credit.terms, credit.events).rows.find(r => r.kind === "installment" && r.dueDate > cut);
  const sourceFrom = scheduled?.kind === "installment" ? scheduled.dueDate.slice(0, 7) : null;
  return {
    id: credit.id, name: credit.name, context: credit.context, supposed: false, credit, shareFirstMemberBp: null, terms: credit.terms,
    rows: result.rows, cut, sourceFrom,
    prepaymentAdjustment: eventId => (eventId.startsWith(MONTHLY_PREFIX) && monthly !== undefined ? monthly.id : eventId),
    clipped: [...clipped.values()], origin: creditBalanceAt(credit.terms, credit.events, today).origin,
  };
}

/** El día del mes anterior a la primera cuota, o el último si no existe (FR-061 ajuste 7). */
export function disbursementDate(firstDueDate: string): string {
  const day = Number(firstDueDate.slice(8, 10));
  const y = Number(firstDueDate.slice(0, 4)), m = Number(firstDueDate.slice(5, 7));
  const previous = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
  return dueDate(previous, day, 1);
}

/** Un crédito supuesto: la cuota teórica de ADR-022 §3.5; la última absorbe el residuo. */
export function hypotheticalRun(a: Hypothetical, context: FlowContext): CreditRun {
  const terms: CreditTerms = {
    startKind: "disbursement", startDate: disbursementDate(a.startsOn), principal: a.amount, rateEaMillionths: a.rateEaMillionths,
    installment: theoreticalInstallment(a.amount, a.installments, monthlyRateE18(a.rateEaMillionths)), termMonths: a.installments,
    firstDueDate: a.startsOn, payDay: Number(a.startsOn.slice(8, 10)), insurance: 0n,
  };
  const result = buildSchedule(terms, []);
  if (result.violations.length > 0) throw new RangeError("invalidHypotheticalCredit");
  return {
    id: a.id, name: a.label, context, supposed: true, credit: null, shareFirstMemberBp: context === "us" ? a.shareFirstMemberBp ?? 5000 : null,
    terms, rows: result.rows, cut: null, sourceFrom: null, prepaymentAdjustment: id => id, clipped: [], origin: "calculated",
  };
}

const rowDate = (r: ScheduleRow) => (r.kind === "installment" ? r.dueDate : r.date);
export const installments = (run: CreditRun) => run.rows.filter((r): r is InstallmentRow => r.kind === "installment");
export const simulatedPrepayments = (run: CreditRun) => run.rows.filter(r => r.kind === "prepayment" && r.simulated) as Extract<ScheduleRow, { kind: "prepayment" }>[];

/**
 * Las cuotas de la tabla simulada o supuesta que la proyección resta. Un crédito sin recurrencia (o supuesto), desde hoy.
 * Uno vinculado, desde el mes en que cambia de fuente y sin repetir un mes cuya instancia ya está resuelta.
 */
export function tableRows(run: CreditRun, today: string, occurrences: readonly FlowOccurrence[]): InstallmentRow[] {
  const rule = run.credit?.recurringRuleId ?? null;
  const rows = installments(run).filter(r => r.dueDate >= today);
  if (rule === null) return rows;
  if (run.sourceFrom === null) return [];
  const resolved = new Set(occurrences.filter(o => o.ruleId === rule && !isUnresolved(o)).map(o => o.plannedDate.slice(0, 7)));
  return rows.filter(r => r.dueDate.slice(0, 7) >= run.sourceFrom! && !resolved.has(r.dueDate.slice(0, 7)));
}

/** El saldo de capital al cierre de `date`; nulo antes del desembolso o del punto de partida (F186-01). */
export function balanceAt(run: CreditRun, date: string): bigint | null {
  if (run.terms.startDate > date) return null;
  let balance = run.terms.principal;
  for (const r of run.rows) {
    if (rowDate(r) > date) break;
    if ("balanceAfter" in r) balance = r.balanceAfter;
  }
  return balance;
}

/** El saldo pendiente al final del horizonte, los intereses dentro de él y la fecha estimada de terminación (FR-032). */
export function creditSummary(run: CreditRun, today: string, end: string): CreditSummary {
  const table = installments(run);
  const paidOff = run.rows.find(r => "balanceAfter" in r && r.balanceAfter === 0n);
  return {
    creditId: run.id, name: run.name, supposed: run.supposed,
    balanceAtEnd: balanceAt(run, end) ?? 0n,
    horizonInterest: table.filter(r => r.dueDate >= today && r.dueDate <= end).reduce((s, r) => s + r.interest, 0n),
    estimatedEnd: paidOff === undefined ? null : rowDate(paidOff),
    estimatedInstallments: paidOff === undefined ? null : table.at(-1)?.n ?? null,
    origin: run.origin, simulatedFrom: run.cut,
  };
}

type Shareholder = Readonly<{ userId: string; joinOrder: number }>;

/** Reparte un importe en la proporción exacta de los pesos: mayor residuo en pesos; el empate, a quien entró primero. */
export function proportionalShares(amount: bigint, members: readonly Shareholder[], weights: Readonly<Record<string, bigint>>): { userId: string; amount: bigint }[] {
  const ordered = [...members].sort((a, b) => a.joinOrder - b.joinOrder);
  const total = ordered.reduce((s, m) => s + (weights[m.userId] ?? 0n), 0n);
  if (total <= 0n || amount < 0n) throw new RangeError("invalidShares");
  const parts = ordered.map(m => {
    const numerator = amount * (weights[m.userId] ?? 0n);
    return { userId: m.userId, joinOrder: m.joinOrder, amount: numerator / total, remainder: numerator % total };
  });
  let left = amount - parts.reduce((s, p) => s + p.amount, 0n);
  for (const p of [...parts].sort((a, b) => (a.remainder === b.remainder ? a.joinOrder - b.joinOrder : a.remainder > b.remainder ? -1 : 1))) {
    if (left === 0n) break;
    p.amount++; left--;
  }
  return parts.map(p => ({ userId: p.userId, amount: p.amount }));
}

/** Las partes de un importe de Nosotros por puntos básicos de quien entró primero. */
export function basisPointShares(amount: bigint, firstMemberBp: number, members: readonly Shareholder[]): { userId: string; amount: bigint }[] {
  const [first, second] = [...members].sort((a, b) => a.joinOrder - b.joinOrder);
  if (first === undefined || second === undefined) return members.map(m => ({ userId: m.userId, amount }));
  return proportionalShares(amount, members, { [first.userId]: BigInt(firstMemberBp), [second.userId]: BigInt(10_000 - firstMemberBp) });
}
