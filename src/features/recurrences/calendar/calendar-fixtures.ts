// 007 PR B2 · Datos ficticios de las pruebas del calendario (07·6), con los importes hipotéticos de contracts/dataset.md
// (D-2, D-6). Solo lo importan las pruebas.
import type { OccurrenceTransport } from "@/lib/db/recurrences";
import type { RuleView } from "../model";
import { minor } from "../occurrence-fixtures";

let seq = 0;
const id = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

export const rule = (over: Partial<RuleView>): RuleView => ({
  id: id(), kind: "expense", context: "me", name: "Regla", state: "active", unit: "month", interval: 1,
  amount: { kind: "fixed", minor: minor(100_000) }, conditional: false, condition: null, categoryId: "home", goalId: null,
  startDate: "2026-01-05", endDate: null, total: null, nextDate: "2026-12-05", nextPosition: null, version: 1,
  day: { ref_day: 5, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-01-01T12:00:00-05:00", currentVersionNo: 1, ...over,
});

export const row = (r: RuleView, over: Partial<OccurrenceTransport> = {}): OccurrenceTransport => ({
  rule_id: r.id, kind: r.kind, context: r.context, position: 1, planned_date: "2026-11-01", version_no: 1, state: "pending", reopened: false,
  occurrence_id: null, occurrence_count: r.total, name: r.name, amount_kind: r.amount.kind,
  amount_minor: r.amount.kind === "fixed" ? r.amount.minor : null, amount_min_minor: r.amount.kind === "range" ? r.amount.min : null,
  amount_max_minor: r.amount.kind === "range" ? r.amount.max : null, income_type: r.incomeType, certainty: r.certainty, category_id: r.categoryId,
  goal_id: r.goalId, link_id: null, link_mode: null, linked_transaction_id: null, linked_goal_entry_id: null, effective_transaction_id: null,
  effective_goal_entry_id: null, effective_voided_at: null, unskipped_at: null, rule_created_at: r.createdAt, ...over,
});

/** El total de ADR-017 §4 como lo devuelve recurring_expense_total. */
export const totalRaw = (t: { fixed?: [number, number]; range?: [number, number, number]; unknown?: number }) => ({
  included_count: (t.fixed?.[0] ?? 0) + (t.range?.[0] ?? 0) + (t.unknown ?? 0),
  fixed_count: t.fixed?.[0] ?? 0, fixed_minor: minor(t.fixed?.[1] ?? 0),
  range_count: t.range?.[0] ?? 0, range_min_minor: minor(t.range?.[1] ?? 0), range_max_minor: minor(t.range?.[2] ?? 0),
  unknown_count: t.unknown ?? 0,
});
