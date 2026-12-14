// 012 · T003 · Avisos descriptivos, solo dentro de la ruta (C-15; FR-070): códigos y datos, sin copy ni recomendaciones. El
// mes en que una meta llegaría y el saldo pendiente de cada crédito ya van en `goals` y `credits`.
import { isUnresolved } from "../cash-flow/forecast";
import type { FlowContext, FlowOccurrence } from "../cash-flow/types";
import { activeItems } from "./net-worth";
import type { Adjustment, Alert, AssetPaymentMark, MonthProjection, ProjectionItem, StartPoint } from "./types";

export function balanceAlerts(months: readonly MonthProjection[]): Alert[] {
  const out: Alert[] = [];
  for (const edge of ["low", "high"] as const) {
    const first = months.find(m => m.balance !== null && m.balance[edge] < 0n);
    if (first) out.push({ code: "balance_below_zero", edge, month: first.month });
  }
  // Lo apartado que pasa del extremo bajo: el primer mes, sin cifra de «faltante» (FR-051).
  const earmarked = months.find(m => m.balance !== null && m.earmarked !== null && m.earmarked > m.balance.low);
  if (earmarked) out.push({ code: "earmarked_exceeds_balance", month: earmarked.month });
  return out;
}

export function severalOneOffAlerts(months: readonly MonthProjection[], adjustments: readonly Adjustment[]): Alert[] {
  const once = new Set(adjustments.filter(a => a.kind === "expense_once").map(a => a.id));
  return months.filter(m => m.lines.filter(l => once.has(l.ref)).length > 1).map(m => ({ code: "several_one_off_expenses", month: m.month }));
}

export function startPointAlerts(context: FlowContext, start: StartPoint | null): Alert[] {
  if (context !== "me") return [];
  if (start === null) return [{ code: "no_start_point" }];
  return start.staleCount === 0 ? [] : [{ code: "stale_start_point", count: start.staleCount, of: start.accountCount }];
}

/**
 * FR-041: con un inmueble sobre planos en el contexto, las cuotas sin marca (gasto con número de cuotas, sin crédito) no
 * suben el valor de ningún bien; y una marca cuya versión dejó de ser fija no suma.
 */
export function markAlerts(input: Readonly<{
  context: FlowContext; items: readonly ProjectionItem[]; occurrences: readonly FlowOccurrence[];
  marks: readonly AssetPaymentMark[]; linkedRules: ReadonlySet<string>;
}>): Alert[] {
  const marked = new Set(input.marks.filter(m => m.itemId !== null).map(m => m.ruleId));
  const offPlan = activeItems(input.items, input.context).some(i => i.itemType === "off_plan");
  const open = input.occurrences.filter(o => o.context === input.context && o.kind === "expense" && isUnresolved(o));
  const unmarked = new Map<string, number>(), notFixed = new Set<string>();
  for (const o of open) {
    if (marked.has(o.ruleId)) { if (o.amount.kind !== "fixed") notFixed.add(o.ruleId); }
    else if (offPlan && o.occurrenceCount !== null && !input.linkedRules.has(o.ruleId)) unmarked.set(o.ruleId, (unmarked.get(o.ruleId) ?? 0) + 1);
  }
  return [
    ...[...unmarked].sort(([a], [b]) => (a < b ? -1 : 1)).map(([ruleId, count]) => ({ code: "unmarked_installments" as const, ruleId, count })),
    ...[...notFixed].sort().map(ruleId => ({ code: "mark_not_fixed" as const, ruleId })),
  ];
}
