// 007 · T034 · Total de gastos por confirmar del mes (ADR-017 §4, P1 (a); research R12). Agrega las instancias tal
// como las entrega la proyección (estado, fecha y versión ya resueltos). Gemela de public.recurring_expense_total.
export type TotalAmount = { kind: "fixed"; amount: bigint } | { kind: "range"; min: bigint; max: bigint } | { kind: "unknown" };
export type TotalInstance = { kind: string; state: string; plannedDate: string; amount: TotalAmount };
export type ExpenseTotal = {
  included_count: number; fixed_count: number; fixed_minor: bigint;
  range_count: number; range_min_minor: bigint; range_max_minor: bigint; unknown_count: number;
};

/** Solo gastos, previstas y pendientes (incluidas las reabiertas), con fecha en el mes 'YYYY-MM'. */
export function expenseTotal(instances: readonly TotalInstance[], month: string): ExpenseTotal {
  const t: ExpenseTotal = { included_count: 0, fixed_count: 0, fixed_minor: 0n, range_count: 0, range_min_minor: 0n, range_max_minor: 0n, unknown_count: 0 };
  for (const i of instances) {
    if (i.kind !== "expense" || (i.state !== "forecast" && i.state !== "pending") || i.plannedDate.slice(0, 7) !== month) continue;
    t.included_count++;
    if (i.amount.kind === "fixed") { t.fixed_count++; t.fixed_minor += i.amount.amount; }
    else if (i.amount.kind === "range") { t.range_count++; t.range_min_minor += i.amount.min; t.range_max_minor += i.amount.max; }
    else t.unknown_count++;
  }
  return t;
}
