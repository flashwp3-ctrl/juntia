// 012 · T003 · Un escenario es una capa de supuestos sobre la base del momento (ADR-025 §4; FR-060 a FR-069): aquí se
// aplican los ajustes sobre las instancias de Recurrentes y se expanden en fechas los que crean algo nuevo. Los ajustes de
// créditos van en ./debts, los de metas en ./goals y los de bienes e inversiones en ./net-worth.
import { isUnresolved } from "../cash-flow/forecast";
import type { FlowContext, FlowOccurrence, FlowRuleVersion } from "../cash-flow/types";
import { monthlyDate } from "./base";
import type { Adjustment, Amount } from "./types";

export type DatedItem = Readonly<{ date: string; amount: Amount }>;

/**
 * Las fechas de una serie desde `startsOn`, con su posición: hasta `endsOn` o `count` si la serie tiene fin y, si no, hasta
 * `until`. Las anteriores a hoy no cuentan, pero sí gastan su posición (FR-069).
 */
export function monthlySeries(startsOn: string, o: Readonly<{ endsOn: string | null; count: number | null; today: string; until: string }>): string[] {
  const out: string[] = [];
  const bounded = o.endsOn !== null || o.count !== null;
  for (let k = 1; o.count === null || k <= o.count; k++) {
    const date = monthlyDate(startsOn, k);
    if (o.endsOn !== null && date > o.endsOn) break;
    if (!bounded && date > o.until) break;
    if (date >= o.today) out.push(date);
  }
  return out;
}

/** Un importe repartido en `n` cuotas: mayor residuo en pesos; el peso de más, a las primeras (ADR-002; FR-095). */
export function splitInstallments(amount: bigint, n: number): bigint[] {
  const count = BigInt(n);
  return [...Array(n)].map((_, k) => amount / count + (BigInt(k) < amount % count ? 1n : 0n));
}

export type NewItems = Readonly<{ direction: "in" | "out"; items: readonly DatedItem[]; bounded: boolean }>;

/** Las partidas de los ajustes que crean dinero que entra o sale; `null` en los demás tipos. */
export function newItems(a: Adjustment, today: string, until: string): NewItems | null {
  const series = (endsOn: string | null, count: number | null) => monthlySeries(a.startsOn, { endsOn, count, today, until });
  const once = (amount: Amount): DatedItem[] => (a.startsOn >= today ? [{ date: a.startsOn, amount }] : []);
  switch (a.kind) {
    case "expense_once": {
      if (a.installments === null) return { direction: "out", items: once({ kind: "fixed", amount: a.amount }), bounded: true };
      const parts = splitInstallments(a.amount, a.installments);
      const items = parts.map((amount, k) => ({ date: monthlyDate(a.startsOn, k + 1), amount: { kind: "fixed", amount } as Amount })).filter(i => i.date >= today);
      return { direction: "out", items, bounded: true };
    }
    case "income_new":
      return a.frequency === "once"
        ? { direction: "in", items: once(a.amount), bounded: true }
        : { direction: "in", items: series(a.endsOn, a.installments).map(date => ({ date, amount: a.amount })), bounded: a.endsOn !== null || a.installments !== null };
    case "expense_monthly":
      if (a.ruleId !== null) return null;
      return { direction: "out", items: series(a.endsOn, a.installments).map(date => ({ date, amount: a.amount })), bounded: a.endsOn !== null || a.installments !== null };
    default:
      return null;
  }
}

/** «Ya pasó, sin efecto»: un ajuste único vencido, o una serie con fin que ya terminó (FR-069). */
export function isExpired(a: Adjustment, today: string): boolean {
  switch (a.kind) {
    case "expense_once":
      return monthlyDate(a.startsOn, a.installments ?? 1) < today;
    case "invest":
      return a.startsOn < today;
    case "income_new":
      if (a.frequency === "once") return a.startsOn < today;
      return (a.endsOn !== null && a.endsOn < today) || (a.installments !== null && monthlyDate(a.startsOn, a.installments) < today);
    case "goal_contribution":
      if (a.frequency === "once") return a.startsOn < today;
      return (a.endsOn !== null && a.endsOn < today) || (a.installments !== null && monthlyDate(a.startsOn, a.installments) < today);
    case "expense_monthly":
      return (a.endsOn !== null && a.endsOn < today) || (a.installments !== null && monthlyDate(a.startsOn, a.installments) < today);
    case "income_change":
    case "income_include_conditional":
      return a.endsOn !== null && a.endsOn < today;
    case "credit_extra_payment":
      return a.frequency === "once" && a.startsOn < today;
    default:
      return false;
  }
}

type RuleAdjustment = Extract<Adjustment, { kind: "income_change" | "income_include_conditional" | "expense_monthly" }>;
const ruleAdjustments = (adjustments: readonly Adjustment[]): RuleAdjustment[] => adjustments.filter((a): a is RuleAdjustment =>
  a.kind === "income_change" || a.kind === "income_include_conditional" || (a.kind === "expense_monthly" && a.ruleId !== null));

export type Adjusted = Readonly<{
  occurrences: FlowOccurrence[];
  /** Los ajustes que cambiaron alguna instancia. */
  applied: ReadonlySet<string>;
  /** Instancias con el importe cambiado cuyo reparto «por importes» ya no suma. */
  rescaled: ReadonlySet<FlowOccurrence>;
}>;

/**
 * Cambia, quita o incluye las instancias SIN RESOLVER del contexto a las que apunta un ajuste, desde hoy y dentro de su
 * periodo. Las vencidas anteriores a hoy conservan su importe.
 */
export function adjustOccurrences(occurrences: readonly FlowOccurrence[], versions: readonly FlowRuleVersion[], adjustments: readonly Adjustment[],
  context: FlowContext, today: string): Adjusted {
  const list = ruleAdjustments(adjustments);
  const applied = new Set<string>(), rescaled = new Set<FlowOccurrence>();
  const out: FlowOccurrence[] = [];
  for (const o of occurrences) {
    const a = o.context === context && isUnresolved(o)
      ? list.find(x => x.ruleId === o.ruleId && o.plannedDate >= (x.startsOn > today ? x.startsOn : today)
        && (x.endsOn === null || o.plannedDate <= x.endsOn)
        && o.kind === (x.kind === "expense_monthly" ? "expense" : "income"))
      : undefined;
    // Incluir un importe desconocido sin escribir uno no cambia nada: el ajuste queda «sin efecto».
    if (a === undefined || (a.kind === "income_include_conditional" && a.amount === null && o.amount.kind === "unknown")) { out.push(o); continue; }
    applied.add(a.id);
    let next: FlowOccurrence;
    if (a.kind === "income_include_conditional") {
      const amount = a.amount === null ? o.amount : { kind: "fixed" as const, amount: a.amount };
      next = { ...o, amount, certainty: amount.kind === "range" ? "estimated" : "fixed" };
    } else {
      const amount = a.kind === "income_change" ? { kind: "fixed" as const, amount: a.amount } : a.amount;
      if (amount.kind === "fixed" && amount.amount === 0n) continue;
      next = { ...o, amount, certainty: o.kind === "income" ? (amount.kind === "range" ? "estimated" : "fixed") : o.certainty };
    }
    if (versions.find(v => v.ruleId === o.ruleId && v.versionNo === o.versionNo)?.splitMode === "amount") rescaled.add(next);
    out.push(next);
  }
  return { occurrences: out, applied, rescaled };
}
