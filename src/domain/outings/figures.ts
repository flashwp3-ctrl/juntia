// 006 · T032 · Cifras del plan, dominio puro y en bigint (FR-030–FR-033, FR-080; Q24; research R4, R5; F125-8).
// La SQL (outing_detail) entrega los insumos con el filtro de ADR-015 §4; aquí se calcula el reparto. Nada se guarda
// (ADR-015 §4). Importes en unidades menores (pesos × 100); los repartos se hacen en pesos, como splitAmount (ADR-002).
import { budgetState, displayedPercent } from "../budgets";
import { CATEGORY_CATALOG } from "../transactions";

export type PlanMember = Readonly<{ userId: string; joinOrder: number }>;
export type PlanGoalUsage = Readonly<{ goalId: string; goalName: string; usedMinor: bigint }>;
/** Un gasto compartido y activo del plan, con sus asignaciones originales y sus usos de meta vivos. */
export type PlanExpenseInput = Readonly<{
  amountMinor: bigint;
  categoryId: string;
  payerUserId: string;
  allocations: readonly Readonly<{ userId: string; amountMinor: bigint }>[];
  goalUsage: readonly PlanGoalUsage[];
}>;
export type PlanBudget = Readonly<{
  state: "within" | "near" | "over";
  percent: number;
  remainingMinor: bigint | null;
  exceededMinor: bigint | null;
}>;
export type PlanFigures = Readonly<{
  total: bigint;
  /** null sin presupuesto: sin barra, ni restante, ni exceso, ni «$0» (DEC-R01). */
  budget: PlanBudget | null;
  categories: readonly Readonly<{ categoryId: string; amountMinor: bigint; percent: number }>[];
  paid: Readonly<Record<string, bigint>>;
  share: Readonly<Record<string, bigint>>;
  difference: Readonly<Record<string, bigint>>;
  goalLines: readonly Readonly<{ goalId: string; goalName: string; amountMinor: bigint }>[];
}>;

/** Orden de la rejilla de categorías, para desempatar los porcentajes (R5). */
export const CATEGORY_SORT_ORDER: Readonly<Record<string, number>> = Object.fromEntries(CATEGORY_CATALOG.map(({ id }, index) => [id, index + 1]));

/** Mayor residuo sobre pesos enteros: reparte `base` con los pesos dados; desempate por el orden recibido. */
function largestRemainder(base: bigint, weights: readonly bigint[], denominator: bigint): bigint[] {
  if (denominator <= 0n) return weights.map(() => 0n);
  const parts = weights.map((weight, index) => ({ index, value: (base * weight) / denominator, remainder: (base * weight) % denominator }));
  let left = base - parts.reduce((sum, part) => sum + part.value, 0n);
  for (const part of [...parts].sort((a, b) => (a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1))) {
    if (left <= 0n) break;
    part.value += 1n;
    left -= 1n;
  }
  return parts.map((part) => part.value);
}

export function computePlanFigures(input: Readonly<{
  expenses: readonly PlanExpenseInput[];
  budgetMinor: bigint | null;
  members: readonly PlanMember[];
  categorySortOrder?: Readonly<Record<string, number>>;
}>): PlanFigures {
  const order = input.categorySortOrder ?? CATEGORY_SORT_ORDER;
  const members = [...input.members].sort((a, b) => a.joinOrder - b.joinOrder);
  const zero = () => Object.fromEntries(members.map((m) => [m.userId, 0n])) as Record<string, bigint>;
  const paid = zero();
  const share = zero();
  const byCategory = new Map<string, bigint>();
  const goals = new Map<string, { goalId: string; goalName: string; amountMinor: bigint }>();
  let total = 0n;

  for (const expense of input.expenses) {
    const used = expense.goalUsage.reduce((sum, usage) => sum + usage.usedMinor, 0n);
    if (expense.amountMinor <= 0n || used < 0n || used > expense.amountMinor) throw new RangeError("invalidPlanExpense");
    total += expense.amountMinor;
    byCategory.set(expense.categoryId, (byCategory.get(expense.categoryId) ?? 0n) + expense.amountMinor);
    for (const usage of expense.goalUsage) {
      const line = goals.get(usage.goalId) ?? { goalId: usage.goalId, goalName: usage.goalName, amountMinor: 0n };
      line.amountMinor += usage.usedMinor;
      goals.set(usage.goalId, line);
    }
    // plan_paid del pagador += A − U.
    paid[expense.payerUserId] = (paid[expense.payerUserId] ?? 0n) + expense.amountMinor - used;
    // plan_share: A − U con los pesos de las asignaciones originales, en pesos, mayor residuo por orden de ingreso (R4).
    const weightOf = (userId: string) => (expense.allocations.find((a) => a.userId === userId)?.amountMinor ?? 0n) / 100n;
    const parts = largestRemainder((expense.amountMinor - used) / 100n, members.map((m) => weightOf(m.userId)), expense.amountMinor / 100n);
    members.forEach((m, index) => { share[m.userId] += parts[index] * 100n; });
  }

  const difference = Object.fromEntries(members.map((m) => [m.userId, paid[m.userId] - share[m.userId]]));
  return { total, budget: planBudget(total, input.budgetMinor), categories: breakdown(byCategory, total, order), paid, share, difference, goalLines: [...goals.values()] };
}

/** Desglose: de mayor a menor; porcentaje entero con mayor residuo y desempate por la rejilla (R5). */
function breakdown(byCategory: ReadonlyMap<string, bigint>, total: bigint, order: Readonly<Record<string, number>>) {
  const sorted = [...byCategory.entries()].sort(([a, x], [b, y]) => (x === y ? (order[a] ?? 99) - (order[b] ?? 99) : x > y ? -1 : 1));
  const byGrid = [...sorted].sort(([a], [b]) => (order[a] ?? 99) - (order[b] ?? 99));
  const percents = new Map(byGrid.map(([id], index) => [id, index]));
  const grid = total === 0n ? byGrid.map(() => 0n) : largestRemainder(100n, byGrid.map(([, amount]) => amount), total);
  return sorted.map(([categoryId, amountMinor]) => ({ categoryId, amountMinor, percent: Number(grid[percents.get(categoryId)!]) }));
}

/** Presupuesto con las funciones puras de src/domain/budgets (Q8); sin presupuesto, null (DEC-R01). */
function planBudget(total: bigint, budgetMinor: bigint | null): PlanBudget | null {
  const state = budgetState(total, budgetMinor);
  return state === "none" || budgetMinor === null ? null : {
    state,
    percent: displayedPercent(total, budgetMinor)!,
    remainingMinor: state === "over" ? null : budgetMinor - total,
    exceededMinor: state === "over" ? total - budgetMinor : null,
  };
}

/** F128-6 (FR-030–FR-032; data-model §7): un plan privado tiene total, desglose y presupuesto, sin «Quién pagó» (FR-033). */
export type PrivatePlanFigures = Readonly<{ total: bigint; budget: PlanBudget | null; categories: PlanFigures["categories"] }>;
export function computePrivatePlanFigures(input: Readonly<{
  categories: readonly Readonly<{ categoryId: string; amountMinor: bigint }>[];
  budgetMinor: bigint | null;
  categorySortOrder?: Readonly<Record<string, number>>;
}>): PrivatePlanFigures {
  const byCategory = new Map<string, bigint>();
  for (const c of input.categories) {
    if (c.amountMinor <= 0n) throw new RangeError("invalidPlanCategory");
    byCategory.set(c.categoryId, (byCategory.get(c.categoryId) ?? 0n) + c.amountMinor);
  }
  const total = [...byCategory.values()].reduce((sum, amount) => sum + amount, 0n);
  return { total, budget: planBudget(total, input.budgetMinor), categories: breakdown(byCategory, total, input.categorySortOrder ?? CATEGORY_SORT_ORDER) };
}

/** Las tres igualdades que el dominio comprueba y las pruebas afirman (data-model §7). */
export function invariants(f: PlanFigures) {
  const sum = (values: Readonly<Record<string, bigint>>) => Object.values(values).reduce((total, value) => total + value, 0n);
  const goals = f.goalLines.reduce((total, line) => total + line.amountMinor, 0n);
  return {
    paidPlusGoalsEqualsTotal: sum(f.paid) + goals === f.total,
    shareEqualsPaid: sum(f.share) === sum(f.paid),
    differencesSumZero: sum(f.difference) === 0n,
  };
}

/** Forma de `outing_detail` (contracts/db-api.md «Lecturas»): importes como texto. */
export type OutingDetailTransport = Readonly<{
  outing: Readonly<{ budget_minor: string | null; scope?: "me" | "couple" } & Record<string, unknown>>;
  total_minor: string;
  payer_inputs: readonly Readonly<{
    amount_minor: string;
    payer_user_id: string;
    allocations: readonly Readonly<{ user_id: string; amount_minor: string }>[];
    goal_usage: readonly Readonly<{ goal_id: string; goal_name: string; used_minor: string }>[];
    category_id: string;
  }>[];
  categories: readonly Readonly<{ category_id: string; amount_minor: string }>[];
  members: readonly Readonly<{ user_id: string; join_order: number }>[];
}>;

/** Las cifras de un plan compartido a partir de la lectura de la base. Un plan privado va por privatePlanFigures. */
export function planFigures(detail: OutingDetailTransport): PlanFigures {
  if (detail.outing.scope === "me") throw new RangeError("privatePlan");
  return computePlanFigures({
    budgetMinor: detail.outing.budget_minor === null ? null : BigInt(detail.outing.budget_minor),
    members: detail.members.map((m) => ({ userId: m.user_id, joinOrder: m.join_order })),
    expenses: detail.payer_inputs.map((row) => ({
      amountMinor: BigInt(row.amount_minor),
      categoryId: row.category_id,
      payerUserId: row.payer_user_id,
      allocations: row.allocations.map((a) => ({ userId: a.user_id, amountMinor: BigInt(a.amount_minor) })),
      goalUsage: row.goal_usage.map((u) => ({ goalId: u.goal_id, goalName: u.goal_name, usedMinor: BigInt(u.used_minor) })),
    })),
  });
}

/** F128-6: las cifras de un plan privado a partir de los agregados de outing_detail (categories y total_minor). */
export function privatePlanFigures(detail: OutingDetailTransport): PrivatePlanFigures {
  if (detail.outing.scope !== "me") throw new RangeError("sharedPlan");
  const figures = computePrivatePlanFigures({
    budgetMinor: detail.outing.budget_minor === null ? null : BigInt(detail.outing.budget_minor),
    categories: detail.categories.map((c) => ({ categoryId: c.category_id, amountMinor: BigInt(c.amount_minor) })),
  });
  // La suma del desglose tiene que ser el total de la SQL: si no, la lectura es incoherente.
  if (figures.total !== BigInt(detail.total_minor)) throw new RangeError("inconsistentPlanTotal");
  return figures;
}
