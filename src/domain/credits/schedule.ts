// 009 · T003 · La tabla de un crédito (ADR-022 §3 y §4, versión 1; Plan R1 a R4). Dominio puro: sin React, SDK ni base;
// el día de hoy llega como parámetro. Importes en PESOS ENTEROS (bigint); la frontera con la base multiplica por 100.
// La base hace su propio recálculo con la misma aritmética (juntia_private.credit_validate) y es la autoridad de aceptar
// o rechazar una escritura (ADR-022 §5): este módulo calcula para la interfaz, el simulador y el contrato de salida, y la
// acción del servidor lo usa solo para dar un buen mensaje. Cambiar cualquier regla exige versión nueva EN LOS DOS.
//
// Reglas (en una línea cada una):
// - interés_k = redondeo al peso (empates hacia arriba) de saldo × i / 10^18; es el único redondeo de la tabla (§3.2).
// - cuota_ci = cuota del banco vigente − seguros vigentes; capital = cuota_ci − interés (§3.3).
// - la tabla termina en la primera cuota cuyo saldo + interés no pasa de cuota_ci, o en la última cuota del tramo, que
//   paga el saldo y su interés (R3; §3.4).
// - TODO evento con la fecha de vencimiento de una cuota se aplica DESPUÉS de esa cuota (§4; R4); entre eventos del mismo
//   día: el extracto (ancla o no), luego la cuota del banco y los seguros, y al final el abono; dentro de una clase, por
//   created_at e id. Así una cuota del banco registrada con la fecha de un ancla rige desde la cuota siguiente y lo
//   anterior no se reescribe.
// - abono «cuota»: la cuota_ci pasa a ser la teórica (§3.5) sobre el saldo y las cuotas que le quedan a la tabla VIGENTE
//   (las que la tabla, tal como va, tendría aún antes del abono; no las del plazo original, que tras un abono «plazo» ya
//   no existen; corrección de PR B), y la cuota del banco vigente pasa a ser esa teórica más los seguros vigentes; abre
//   un tramo nuevo para el aviso.
// - ancla: el saldo pasa a ser el del extracto y el tramo termina remaining_months cuotas después; manda la cuota del
//   banco vigente (C-5).
import { E18, monthlyRateE18 } from "./rate";

export const CREDIT_ALGORITHM_VERSION = 1;
export const MAX_TERM_MONTHS = 480;

export type PrepaymentMode = "term" | "installment";
export type CreditTerms = Readonly<{
  startKind: "disbursement" | "anchor";
  /** 'YYYY-MM-DD', fecha del desembolso o del saldo de partida. */
  startDate: string;
  /** Capital o saldo de partida, en pesos. */
  principal: bigint;
  rateEaMillionths: number;
  /** Cuota del banco, total con seguros y cargos, en pesos (C-5). */
  installment: bigint;
  /** Cuotas totales (desembolso) o restantes (punto de partida). */
  termMonths: number;
  firstDueDate: string;
  payDay: number;
  /** Seguros y cargos vigentes desde la cuota 1, en pesos (revisión del PR #180); los eventos insurance son los cambios. */
  insurance?: bigint;
}>;
type EventBase = Readonly<{ id: string; createdAt: string; date: string; voided?: boolean }>;
export type CreditEvent =
  | (EventBase & Readonly<{ kind: "prepayment"; amount: bigint; mode: PrepaymentMode }>)
  | (EventBase & Readonly<{ kind: "installment"; amount: bigint }>)
  | (EventBase & Readonly<{ kind: "insurance"; amount: bigint }>)
  | (EventBase & Readonly<{ kind: "statement"; amount: bigint; isAnchor: boolean; remainingMonths?: number }>);

export type InstallmentRow = Readonly<{
  kind: "installment"; n: number; dueDate: string; interest: bigint; principal: bigint;
  /** Capital más interés (cuota_ci, o la última). */
  payment: bigint; insurance: bigint; balanceAfter: bigint;
  /** F178-03: sale del supuesto de pagos puntuales; nunca es un pago registrado. */
  basis: "assumed_on_time";
}>;
export type PrepaymentRow = Readonly<{
  kind: "prepayment"; eventId: string; date: string; amount: bigint; mode: PrepaymentMode; balanceAfter: bigint;
  /** En «cuota», la cuota_ci recalculada. */
  installmentCi: bigint | null; simulated: boolean;
}>;
export type AnchorRow = Readonly<{
  kind: "anchor"; eventId: string; date: string; amount: bigint; calculatedBefore: bigint;
  /** Extracto − calculado. Nunca es interés ni capital (28.10, condición 4). */
  difference: bigint; remainingMonths: number; balanceAfter: bigint;
}>;
export type StatementRow = Readonly<{ kind: "statement"; eventId: string; date: string; amount: bigint; calculated: bigint; difference: bigint }>;
export type ChangeRow = Readonly<{ kind: "installment_change" | "insurance_change"; eventId: string; date: string; amount: bigint }>;
export type ScheduleRow = InstallmentRow | PrepaymentRow | AnchorRow | StatementRow | ChangeRow;

export type Violation =
  | Readonly<{ code: "prepayment_exceeds_balance"; eventId: string; date: string }>
  | Readonly<{ code: "insurance_exceeds_installment"; n: number }>
  | Readonly<{ code: "installment_below_interest"; n: number }>
  | Readonly<{ code: "future_event"; eventId: string }>
  | Readonly<{ code: "before_anchor"; eventId?: string }>
  | Readonly<{ code: "first_due_mismatch" }>
  | Readonly<{ code: "invalid_terms" }>;

export type ScheduleResult = Readonly<{
  algorithmVersion: number;
  rateMonthlyE18: bigint;
  rows: readonly ScheduleRow[];
  /** Vacía si la tabla es válida; si no, la primera violación detiene el cálculo. */
  violations: readonly Violation[];
  finalBalance: bigint;
  /** El saldo llegó a cero por un abono o un ancla, no por la última cuota. */
  paidByEvent: boolean;
  /** Último tramo (desde el inicio, el último ancla o el último abono por «cuota»): saldo y cuotas (§3.5). */
  tramo: Readonly<{ balance: bigint; months: number }>;
  /** Cuota del banco y seguros vigentes al final de los eventos. */
  finalInstallment: bigint;
  finalInsurance: bigint;
}>;

export type MonthlySimulation = Readonly<{ from: string; amount: bigint; mode: PrepaymentMode }>;

const rateCache = new Map<number, bigint>();
export function cachedMonthlyRate(eaMillionths: number): bigint {
  let r = rateCache.get(eaMillionths);
  if (r === undefined) { r = monthlyRateE18(eaMillionths); rateCache.set(eaMillionths, r); }
  return r;
}

/** Redondeo al entero más cercano, empates hacia arriba, de num / den con num ≥ 0 y den > 0. */
export function roundHalfUp(num: bigint, den: bigint): bigint {
  return (2n * num + den) / (2n * den);
}

/** Cuota teórica (§3.5): C = P·i / (1 − (1+i)^−n), exacta y redondeada al peso; con i = 0, ⌊P / n⌋. */
export function theoreticalInstallment(balance: bigint, months: number, rateE18: bigint): bigint {
  if (months <= 0 || balance <= 0n) return 0n;
  const n = BigInt(months);
  if (rateE18 === 0n) return balance / n;
  const a = (E18 + rateE18) ** n, b = E18 ** n;
  return roundHalfUp(balance * rateE18 * a, E18 * (a - b));
}

const daysInMonth = (y: number, m: number) => [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
const pad = (n: number) => String(n).padStart(2, "0");

/** Vencimiento de la cuota k: el mes de la primera + (k − 1), el día min(pay_day, último día del mes) (§2). */
export function dueDate(firstDueDate: string, payDay: number, k: number): string {
  const m0 = Number(firstDueDate.slice(0, 4)) * 12 + Number(firstDueDate.slice(5, 7)) - 1 + (k - 1);
  const y = Math.floor(m0 / 12), m = (m0 % 12) + 1;
  return `${y}-${pad(m)}-${pad(Math.min(payDay, daysInMonth(y, m)))}`;
}

/** Cuotas que le quedan a la tabla vigente: se proyecta con la cuota_ci vigente desde `balance` hasta saldar, con tope
 * `cap` (la última del tramo paga el saldo). Si la cuota no cubre el interés, el tope: la cuota siguiente lo rechazará. */
export function remainingInstallments(balance: bigint, ci: bigint, rateE18: bigint, cap: number): number {
  let b = balance;
  for (let n = 1; n <= cap; n++) {
    const interest = roundHalfUp(b * rateE18, E18);
    if (n === cap || b + interest <= ci) return n;
    if (ci <= interest) return cap;
    b -= ci - interest;
  }
  return cap;
}

const rank = (e: CreditEvent) => e.kind === "statement" ? 0 : e.kind === "prepayment" ? 2 : 1;
function compareEvents(a: CreditEvent, b: CreditEvent): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
/** created_at de los abonos hipotéticos del simulador: van al final de su día y de su clase. */
export const SIMULATED_AT = String.fromCharCode(0xffff);
const MONTHLY_ID = "sim-m-";

export function buildSchedule(terms: CreditTerms, events: readonly CreditEvent[], options: { monthly?: MonthlySimulation } = {}): ScheduleResult {
  const i = cachedMonthlyRate(terms.rateEaMillionths);
  const queue = events.filter(e => !e.voided).sort(compareEvents);
  const rows: ScheduleRow[] = [];
  let balance = terms.principal, total = terms.installment, insurance = terms.insurance ?? 0n;
  let nEnd = terms.termMonths, k = 1, paidByEvent = false;
  let tramo = { balance: terms.principal, months: terms.termMonths };
  const result = (violations: Violation[]): ScheduleResult => ({
    algorithmVersion: CREDIT_ALGORITHM_VERSION, rateMonthlyE18: i, rows, violations, finalBalance: balance,
    paidByEvent: balance === 0n && paidByEvent, tramo, finalInstallment: total, finalInsurance: insurance,
  });
  const monthly = options.monthly;
  let q = 0;
  for (;;) {
    const next = queue[q];
    const due = balance > 0n && k <= nEnd ? dueDate(terms.firstDueDate, terms.payDay, k) : null;
    if (due !== null && (next === undefined || next.date >= due)) {
      // Cuota k (los eventos del mismo día van después).
      const interest = roundHalfUp(balance * i, E18);
      if (insurance > total) return result([{ code: "insurance_exceeds_installment", n: k }]);
      const ci = total - insurance;
      // FR-025 también en la última cuota del tramo (F180-01): una cuota que no cubre el interés se rechaza antes de que
      // la última absorba el saldo. Si la cuota_ci cubre saldo más interés, la tabla termina aquí y no hay nada que cubrir.
      if (ci <= interest && balance + interest > ci) return result([{ code: "installment_below_interest", n: k }]);
      let principal: bigint, payment: bigint;
      if (k === nEnd || balance + interest <= ci) { principal = balance; payment = balance + interest; }
      else { principal = ci - interest; payment = ci; }
      balance -= principal;
      paidByEvent = false;
      rows.push({ kind: "installment", n: k, dueDate: due, interest, principal, payment, insurance, balanceAfter: balance, basis: "assumed_on_time" });
      if (monthly && monthly.amount > 0n && due >= monthly.from && balance > 0n) {
        const sim: CreditEvent = { id: `${MONTHLY_ID}${k}`, createdAt: SIMULATED_AT, kind: "prepayment", date: due, amount: monthly.amount, mode: monthly.mode };
        let at = q;
        while (at < queue.length && compareEvents(queue[at], sim) <= 0) at++;
        queue.splice(at, 0, sim);
      }
      k++;
      continue;
    }
    if (next === undefined) break;
    q++;
    const simulated = next.createdAt === SIMULATED_AT;
    switch (next.kind) {
      case "prepayment": {
        // El abono mensual simulado se recorta al saldo: es la serie que se podría registrar (simulate.ts).
        const monthlySim = next.id.startsWith(MONTHLY_ID) && simulated;
        if (monthlySim && balance === 0n) break;
        const amount = monthlySim && next.amount > balance ? balance : next.amount;
        if (amount <= 0n || amount > balance) return result([{ code: "prepayment_exceeds_balance", eventId: next.id, date: next.date }]);
        const remaining = next.mode === "installment" ? remainingInstallments(balance, total - insurance, i, nEnd - (k - 1)) : 0;
        balance -= amount;
        let installmentCi: bigint | null = null;
        if (next.mode === "installment" && balance > 0n) {
          installmentCi = theoreticalInstallment(balance, remaining, i);
          total = installmentCi + insurance;
          tramo = { balance, months: remaining };
          // El tramo nuevo termina en su última cuota, que paga el saldo: el redondeo de la teórica nunca añade una cuota.
          nEnd = (k - 1) + remaining;
        }
        if (balance === 0n) paidByEvent = true;
        rows.push({ kind: "prepayment", eventId: next.id, date: next.date, amount, mode: next.mode, balanceAfter: balance, installmentCi, simulated });
        break;
      }
      case "installment":
        total = next.amount;
        rows.push({ kind: "installment_change", eventId: next.id, date: next.date, amount: next.amount });
        break;
      case "insurance":
        insurance = next.amount;
        rows.push({ kind: "insurance_change", eventId: next.id, date: next.date, amount: next.amount });
        break;
      case "statement": {
        if (next.isAnchor) {
          const remainingMonths = next.remainingMonths ?? 0;
          const calculatedBefore = balance;
          balance = next.amount;
          // F180-02: si la tabla ya había terminado, k quedó en una cuota anterior al extracto. El tramo nuevo empieza en el
          // primer vencimiento posterior al ancla (un evento con la fecha de una cuota va después de ella), sin pagos antes.
          while (dueDate(terms.firstDueDate, terms.payDay, k) <= next.date) k++;
          nEnd = (k - 1) + remainingMonths;
          tramo = { balance, months: remainingMonths };
          paidByEvent = balance === 0n;
          rows.push({ kind: "anchor", eventId: next.id, date: next.date, amount: next.amount, calculatedBefore, difference: next.amount - calculatedBefore, remainingMonths, balanceAfter: balance });
        } else {
          rows.push({ kind: "statement", eventId: next.id, date: next.date, amount: next.amount, calculated: balance, difference: next.amount - balance });
        }
        break;
      }
    }
  }
  return result([]);
}

/**
 * Reglas de una escritura sobre la tabla COMPLETA con el cambio aplicado (FR-025, FR-031, FR-034; ADR-022 §4 y §5):
 * espejo de juntia_private.credit_validate, solo para el mensaje de la acción. `newEventDate` es la fecha del evento
 * que se registra, si lo hay: no puede ser anterior al último punto de partida.
 */
export function creditViolations(terms: CreditTerms, events: readonly CreditEvent[], ctx: { today: string; newEventDate?: string }): Violation[] {
  const out: Violation[] = [];
  if (terms.principal <= 0n || terms.installment <= 0n || terms.termMonths < 1 || terms.termMonths > MAX_TERM_MONTHS
    || !Number.isInteger(terms.payDay) || terms.payDay < 1 || terms.payDay > 31) return [{ code: "invalid_terms" }];
  if (terms.firstDueDate <= terms.startDate || dueDate(terms.firstDueDate, terms.payDay, 1) !== terms.firstDueDate) out.push({ code: "first_due_mismatch" });
  const live = events.filter(e => !e.voided);
  let lastAnchor = terms.startDate;
  for (const e of live) {
    if (e.date < terms.startDate) out.push({ code: "before_anchor", eventId: e.id });
    if ((e.kind === "prepayment" || e.kind === "statement") && e.date > ctx.today) out.push({ code: "future_event", eventId: e.id });
    if (e.kind === "statement" && e.isAnchor && e.date > lastAnchor) lastAnchor = e.date;
  }
  if (ctx.newEventDate !== undefined && ctx.newEventDate < lastAnchor) out.push({ code: "before_anchor" });
  out.push(...buildSchedule(terms, live).violations);
  return out;
}

export type DerivedTerm = { ok: true; termMonths: number } | { ok: false; code: "term_exceeds_max" | "installment_below_interest" | "insurance_exceeds_installment" };
/** Plazo desde la cuota (§3.6): se itera la tabla hasta saldar, con tope de 480 cuotas. */
export function deriveTermMonths(principal: bigint, rateE18: bigint, installment: bigint, insurance: bigint): DerivedTerm {
  if (insurance > installment) return { ok: false, code: "insurance_exceeds_installment" };
  const ci = installment - insurance;
  let balance = principal;
  for (let k = 1; k <= MAX_TERM_MONTHS; k++) {
    const interest = roundHalfUp(balance * rateE18, E18);
    if (balance + interest <= ci) return { ok: true, termMonths: k };
    if (ci <= interest) return { ok: false, code: "installment_below_interest" };
    balance -= ci - interest;
  }
  return { ok: false, code: "term_exceeds_max" };
}

export type InstallmentWarning = Readonly<{ warns: boolean; installmentCi: bigint; theoretical: bigint; tolerance: bigint }>;
/** Aviso de C-5 (§3.7): |cuota_ci − teórica del último tramo| > máx($100, 0,05 % de cuota_ci). Nunca bloquea. */
export function installmentWarning(result: ScheduleResult): InstallmentWarning {
  const installmentCi = result.finalInstallment - result.finalInsurance;
  const theoretical = theoreticalInstallment(result.tramo.balance, result.tramo.months, result.rateMonthlyE18);
  const diff = installmentCi > theoretical ? installmentCi - theoretical : theoretical - installmentCi;
  const pct = installmentCi > 0n ? installmentCi * 5n : 0n; // 0,05 % = 5 / 10.000
  const tolerance = pct / 10_000n > 100n ? pct / 10_000n : 100n;
  const warns = result.tramo.balance > 0n && diff > 100n && diff * 10_000n > pct;
  return { warns, installmentCi, theoretical, tolerance };
}
