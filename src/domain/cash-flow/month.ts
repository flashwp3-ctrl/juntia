// 011 · T003 · Lo real de un mes (FR-010, FR-011, FR-016, FR-021 a FR-024, FR-032; C-1, C-5, C-7; ADR-024 §1 y §2).
// - Límites de mes en America/Bogota sobre `transaction_date`, `entry_date` y `effective_date` (las fechas ya llegan
//   civiles); en el mes en curso, lo real cuenta hasta HOY incluido, y un movimiento con fecha posterior se lista aparte y
//   no suma (FR-011; F1c).
// - «Salió» son solo GASTOS: los abonos van en su fila (FR-032) y lo apartado para metas en la suya (FR-016).
// - La diferencia es de Yo, solo en lo real y solo si los dos lados tienen algo (C-5): entró − salió.
// - Nosotros no tiene entradas: «sin ingresos compartidos registrados», nunca $0 (C-11; FR-080).
// - En Yo, «tu parte de lo de Nosotros» va aparte y nunca se suma a lo propio (C-2; FR-072).
// Ningún campo combina lo real con lo previsto (FR-020): este módulo no lee instancias, salvo para contar las que quedan
// sin resolver en un mes pasado (FR-023).
import { civilDays } from "../distribution/staleness";
import type { FlowContext, FlowGoal, FlowMovement, FlowOccurrence, Month } from "./types";

export type MonthKind = "past" | "current" | "future";
export const HORIZON_MONTHS = 12;

const pad = (n: number) => String(n).padStart(2, "0");
const monthIndex = (m: Month) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1;
const fromIndex = (i: number): Month => `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;

export function isMonth(m: string): boolean {
  return /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(m);
}
export function addMonths(m: Month, k: number): Month {
  return fromIndex(monthIndex(m) + k);
}
export function monthBounds(m: Month): Readonly<{ first: string; last: string }> {
  const y = Number(m.slice(0, 4)), mo = Number(m.slice(5, 7));
  const days = civilDays(`${fromIndex(monthIndex(m) + 1)}-01`) - civilDays(`${m}-01`);
  return { first: `${y}-${pad(mo)}-01`, last: `${y}-${pad(mo)}-${pad(days)}` };
}
export function monthKind(m: Month, today: string): MonthKind {
  const current = today.slice(0, 7);
  return m === current ? "current" : m < current ? "past" : "future";
}
/** C-7: los pasados, el en curso y los 12 siguientes; el + 13 no se abre. */
export function inHorizon(m: Month, today: string): boolean {
  return isMonth(m) && m <= addMonths(today.slice(0, 7), HORIZON_MONTHS);
}

const inMonth = (date: string, m: Month) => date.slice(0, 7) === m;
const sum = (xs: readonly bigint[]): bigint | null => (xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0n));

export type MovementLine = Readonly<{
  id: string; type: "income" | "expense"; date: string; amount: bigint;
  /** «cuota n de N» cuando el movimiento está vinculado a su instancia (FR-018). */
  installment: Readonly<{ position: number; count: number | null }> | null;
}>;
export type GoalMovementLine = Readonly<{ entryId: string; goalId: string; date: string; amount: bigint; author: string }>;
export type Difference = Readonly<{ direction: "incomeOver" | "expensesOver" | "even"; amount: bigint }>;

export type RealFlow = Readonly<{
  /** Yo: Σ ingresos; `null` es «ninguno registrado», no $0. En Nosotros siempre `null`, con `noSharedIncome`. */
  income: bigint | null;
  noSharedIncome: boolean;
  /** Σ GASTOS (sin abonos); `null` es «ninguno registrado». */
  expenses: bigint | null;
  /** Solo Yo, solo si los dos lados tienen algo; rótulo de alcance «en lo tuyo (sin tu parte de Nosotros)». */
  difference: Difference | null;
  movements: readonly MovementLine[];
  /** «Apartado para metas» y «retirado de metas», sin anulados ni usos (FR-016). */
  contributions: Readonly<{ total: bigint | null; items: readonly GoalMovementLine[] }>;
  withdrawals: Readonly<{ total: bigint | null; items: readonly GoalMovementLine[] }>;
}>;
export type RealShare = Readonly<{
  /** Σ asignaciones guardadas de quien lee en los gastos compartidos del mes. */
  expenses: bigint | null;
  /** Sus aportes confirmados a metas compartidas del mes. */
  contributions: bigint | null;
}>;

const line = (m: FlowMovement): MovementLine => ({
  id: m.id, type: m.type, date: m.date, amount: m.amount,
  installment: m.occurrence === null ? null : { position: m.occurrence.position, count: m.occurrence.occurrenceCount },
});
const byDate = <T extends { date: string; id?: string; entryId?: string }>(a: T, b: T) => {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const x = String(a.id ?? a.entryId), y = String(b.id ?? b.entryId);
  return x < y ? -1 : x > y ? 1 : 0;
};

/** Lo que cuenta como real: con fecha en el mes y, en el mes en curso, hasta hoy incluido. */
export function countsAsReal(date: string, m: Month, today: string): boolean {
  return inMonth(date, m) && date <= today;
}

/** Aportes o retiros vivos (sin un `void` que los anule) de las metas dadas, con fecha real en el mes. */
export function goalMovements(goals: readonly FlowGoal[], kind: "contribution" | "withdrawal", m: Month, today: string, member?: string): GoalMovementLine[] {
  const out: GoalMovementLine[] = [];
  for (const g of goals) {
    const voided = new Set(g.entries.filter(e => e.kind === "void").map(e => e.voidsEntryId));
    for (const e of g.entries) {
      if (e.kind !== kind || voided.has(e.id) || e.entryDate === null || !countsAsReal(e.entryDate, m, today)) continue;
      if (member !== undefined && e.memberUserId !== member) continue;
      out.push({ entryId: e.id, goalId: g.id, date: e.entryDate, amount: e.amount!, author: e.memberUserId! });
    }
  }
  return out.sort(byDate);
}

export function realFlow(input: Readonly<{
  context: FlowContext; month: Month; today: string; movements: readonly FlowMovement[]; goals: readonly FlowGoal[];
}>): RealFlow {
  const own = input.movements.filter(m => m.context === input.context && countsAsReal(m.date, input.month, input.today));
  const income = input.context === "me" ? sum(own.filter(m => m.type === "income").map(m => m.amount)) : null;
  const expenses = sum(own.filter(m => m.type === "expense").map(m => m.amount));
  let difference: Difference | null = null;
  if (input.context === "me" && income !== null && expenses !== null) {
    const d = income - expenses;
    difference = { direction: d > 0n ? "incomeOver" : d < 0n ? "expensesOver" : "even", amount: d < 0n ? -d : d };
  }
  const goals = input.goals.filter(g => g.context === input.context);
  const contributions = goalMovements(goals, "contribution", input.month, input.today);
  const withdrawals = goalMovements(goals, "withdrawal", input.month, input.today);
  return {
    income, noSharedIncome: input.context === "us", expenses, difference,
    movements: own.map(line).sort(byDate),
    contributions: { total: sum(contributions.map(c => c.amount)), items: contributions },
    withdrawals: { total: sum(withdrawals.map(c => c.amount)), items: withdrawals },
  };
}

/** En Yo: «tu parte» real de lo de Nosotros, aparte (FR-072). */
export function realShare(input: Readonly<{
  month: Month; today: string; viewer: string; movements: readonly FlowMovement[]; goals: readonly FlowGoal[];
}>): RealShare {
  const shared = input.movements.filter(m => m.context === "us" && m.type === "expense" && countsAsReal(m.date, input.month, input.today));
  const contributions = goalMovements(input.goals.filter(g => g.context === "us"), "contribution", input.month, input.today, input.viewer);
  return {
    expenses: sum(shared.map(m => m.viewerShare ?? 0n)),
    contributions: sum(contributions.map(c => c.amount)),
  };
}

/** FR-011 · registrado con fecha posterior a hoy, en el mes: lista sin suma. */
export function futureDated(input: Readonly<{ context: FlowContext; month: Month; today: string; movements: readonly FlowMovement[] }>): MovementLine[] {
  return input.movements.filter(m => m.context === input.context && inMonth(m.date, input.month) && m.date > input.today).map(line).sort(byDate);
}

/** FR-023 · un mes pasado: cuántas instancias del contexto siguen sin resolver, sin importes. */
export function unresolvedCount(input: Readonly<{ context: FlowContext; month: Month; occurrences: readonly FlowOccurrence[] }>): number {
  return input.occurrences.filter(o => o.context === input.context && inMonth(o.plannedDate, input.month)
    && (o.state === "forecast" || o.state === "pending")).length;
}
