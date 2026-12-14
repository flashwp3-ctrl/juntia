// 012 · T003 · Patrimonio proyectado (ADR-025 §3; FR-040, FR-041, FR-062, FR-082): parte de la foto vigente de la 010 y no
// la reimplementa. Los bienes suben con las cuotas marcadas (C-10) o toman un valor supuesto; la valorización y el
// rendimiento, solo con una tasa escrita, truncados al peso al cierre de cada mes posterior al de la fecha.
import { isUnresolved } from "../cash-flow/forecast";
import { groupOf, type GroupKey } from "../cash-flow/liquidity";
import type { FlowContext, FlowOccurrence, Month } from "../cash-flow/types";
import { E18, monthlyRateE18 } from "../credits";
import { currentSnapshot, isSnapshotStale, netWorthShares } from "../net-worth";
import { lastDay } from "./base";
import type { Adjustment, AssetPaymentMark, ProjectionItem, StartPoint } from "./types";

const valueOf = (i: ProjectionItem, today: string) => currentSnapshot(i.snapshots.filter(s => s.asOfDate <= today));
const sum = (xs: readonly bigint[]): bigint | null => (xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0n));
export const activeItems = (items: readonly ProjectionItem[], context: FlowContext) =>
  items.filter(i => i.context === context && i.status === "active").sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** C-3: la suma de los saldos declarados de las cuentas de los grupos elegidos; nulo si ninguna tiene saldo. */
export function startPoint(items: readonly ProjectionItem[], groups: readonly GroupKey[], today: string): StartPoint | null {
  const lines = activeItems(items, "me").filter(i => i.itemClass === "account" && groups.includes(groupOf(i)))
    .flatMap(i => { const s = valueOf(i, today); return s === null ? [] : [{ item: i, snapshot: s }]; });
  if (lines.length === 0) return null;
  return {
    amount: lines.reduce((s, l) => s + l.snapshot.amount, 0n),
    oldestDate: lines.map(l => l.snapshot.asOfDate).sort()[0]!,
    staleCount: lines.filter(l => isSnapshotStale(l.item.itemType, l.snapshot.asOfDate, today)).length,
    accountCount: lines.length,
    groups,
  };
}

/** Las cuentas que no son del punto de partida (en Nosotros, todas) y las otras deudas, con su saldo declarado. */
export function constantLines(items: readonly ProjectionItem[], context: FlowContext, startGroups: readonly GroupKey[] | null, today: string) {
  const active = activeItems(items, context);
  const declared = (xs: ProjectionItem[]) => sum(xs.flatMap(i => { const s = valueOf(i, today); return s === null ? [] : [s.amount]; }));
  return {
    otherAccounts: declared(active.filter(i => i.itemClass === "account" && (startGroups === null || !startGroups.includes(groupOf(i))))),
    otherDebts: declared(active.filter(i => i.itemClass === "liability")),
  };
}

/** `value` más el rendimiento truncado al peso de cada mes entre `from` (sin contarlo) y `month`. */
export function compound(value: bigint, rateEaMillionths: number | null, from: Month, months: readonly Month[], month: Month): bigint {
  if (rateEaMillionths === null) return value;
  const rate = monthlyRateE18(rateEaMillionths);
  let v = value;
  for (const m of months) if (m > from && m <= month) v += (v * rate) / E18;
  return v;
}

type AssetValue = Extract<Adjustment, { kind: "asset_value" }>;

/**
 * El valor de cada bien del contexto al cierre de `month`. `occurrences` son las proyectadas (desde el mes en curso).
 * `months` son los del horizonte, para la valorización.
 */
export function assetValues(input: Readonly<{
  items: readonly ProjectionItem[]; context: FlowContext; today: string; months: readonly Month[]; month: Month;
  occurrences: readonly FlowOccurrence[]; marks: readonly AssetPaymentMark[]; adjustments: readonly Adjustment[];
}>): { itemId: string; value: bigint }[] {
  const end = lastDay(input.month);
  const overrides = input.adjustments.filter((a): a is AssetValue => a.kind === "asset_value")
    .map(a => ({ a, from: a.startsOn > input.today ? a.startsOn : input.today }))
    .filter(o => o.from <= end)
    .sort((x, y) => (x.from !== y.from ? (x.from < y.from ? -1 : 1) : x.a.position - y.a.position));
  const override = (o: (typeof overrides)[number]) => compound(o.a.amount, o.a.rateEaMillionths, o.from.slice(0, 7), input.months, input.month);
  const out: { itemId: string; value: bigint }[] = [];
  for (const item of activeItems(input.items, input.context).filter(i => i.itemClass === "asset")) {
    const latest = overrides.filter(o => o.a.itemId === item.id).at(-1);
    if (latest !== undefined) { out.push({ itemId: item.id, value: override(latest) }); continue; }
    const snapshot = valueOf(item, input.today);
    if (snapshot === null) continue;
    const rules = new Set(input.marks.filter(m => m.itemId === item.id).map(m => m.ruleId));
    const paid = input.occurrences.filter(o => o.context === input.context && rules.has(o.ruleId) && isUnresolved(o) && o.kind === "expense"
      && o.plannedDate > snapshot.asOfDate && o.plannedDate <= end)
      .reduce((s, o) => s + (o.amount.kind === "fixed" ? o.amount.amount : 0n), 0n);
    out.push({ itemId: item.id, value: snapshot.amount + paid });
  }
  // Los bienes supuestos: solo existen en el escenario, desde su fecha.
  for (const o of overrides) if (o.a.itemId === null) out.push({ itemId: o.a.id, value: override(o) });
  return out;
}

/** «Tu parte» de las cuentas por grupo, los bienes y las otras deudas de Nosotros (FR-082), con netWorthShares. */
export function viewerItemShares(items: readonly ProjectionItem[], assets: readonly Readonly<{ itemId: string; value: bigint }>[], viewer: string, today: string) {
  const mine = (amount: bigint, item: ProjectionItem) => netWorthShares(amount, item.shares!).find(p => p.userId === viewer)?.amount ?? 0n;
  const active = activeItems(items, "us").filter(i => i.shares !== null);
  const accounts: Partial<Record<GroupKey, bigint>> = {};
  const assetParts: bigint[] = [], debtParts: bigint[] = [];
  for (const item of active) {
    if (item.itemClass === "asset") {
      const value = assets.find(a => a.itemId === item.id)?.value;
      if (value !== undefined) assetParts.push(mine(value, item));
      continue;
    }
    const snapshot = valueOf(item, today);
    if (snapshot === null) continue;
    if (item.itemClass === "liability") debtParts.push(mine(snapshot.amount, item));
    else accounts[groupOf(item)] = (accounts[groupOf(item)] ?? 0n) + mine(snapshot.amount, item);
  }
  return { accounts, assets: sum(assetParts), otherDebts: sum(debtParts) };
}
