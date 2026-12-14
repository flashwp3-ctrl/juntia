// 012 · T003 · Lo previsto de cada mes de la proyección, con las funciones de la 011 (ADR-025 §2; Plan R3): `forecast`,
// `forecastShare`, `tableInstallments`, `b2` y `occurrenceViewerPart`, llamadas mes a mes. No copia ninguna regla; no usa
// `cashFlow` ni `cashFlowMonth`, que solo llegan al mes en curso + 12. También los supuestos por defecto (Plan R6).
import { CoherenceError } from "../cash-flow/coherence";
import { forecast, forecastShare, occurrenceViewerPart, type B2 } from "../cash-flow/forecast";
import { installmentViewerPart, tableInstallments } from "../cash-flow/credits";
import { addMonths, monthBounds } from "../cash-flow/month";
import type { FlowContext, FlowCredit, FlowOccurrence, Month } from "../cash-flow/types";
import { dueDate, type InstallmentRow } from "../credits";
import { proportionalShares } from "./debts";
import type { Amount, BaseAssumptions, Line, MemberPart, OutsideBase, ProjectionInput } from "./types";

export const MAX_HORIZON_MONTHS = 60;
export const DEFAULT_HORIZON_MONTHS = 12;

export function assumptionsOf(input: ProjectionInput, context: FlowContext): BaseAssumptions {
  const declared = input.assumptions[context];
  // Nosotros no tiene saldo, ni «otros gastos», ni «tu parte» (C-7; data-model.md).
  if (context === "us") {
    return { startGroups: null, otherExpenses: { kind: "none" }, includePartnerShare: null, defaultHorizonMonths: declared?.defaultHorizonMonths ?? DEFAULT_HORIZON_MONTHS };
  }
  return declared ?? { startGroups: ["on_demand"], otherExpenses: { kind: "none" }, includePartnerShare: true, defaultHorizonMonths: DEFAULT_HORIZON_MONTHS };
}

/** El mes en curso y los `horizon` siguientes. */
export function monthsOf(today: string, horizon: number): Month[] {
  if (!Number.isInteger(horizon) || horizon < 1 || horizon > MAX_HORIZON_MONTHS) throw new RangeError("invalidHorizon");
  return [...Array(horizon + 1)].map((_, k) => addMonths(today.slice(0, 7), k));
}
export const lastDay = (m: Month) => monthBounds(m).last;
export const inMonth = (date: string, m: Month) => date.slice(0, 7) === m;

/** El día de `startsOn`, `k − 1` meses después; el último día del mes si no existe (ADR-022 §2). */
export function monthlyDate(startsOn: string, k: number): string {
  return dueDate(startsOn, Number(startsOn.slice(8, 10)), k);
}

export const toAmount = (b: B2): Amount | null => {
  if (b.range !== null) return { kind: "range", min: (b.fixed ?? 0n) + b.range.min, max: (b.fixed ?? 0n) + b.range.max };
  return b.fixed === null ? null : { kind: "fixed", amount: b.fixed };
};
export const fixedAmount = (amount: bigint): Amount => ({ kind: "fixed", amount });

export type RecurringMonth = Readonly<{ lines: Line[]; outside: OutsideBase[] }>;

/**
 * La parte de cada persona de una instancia compartida, con el reparto de su versión. Si un ajuste le cambió el importe a
 * un gasto repartido «por importes», en la proporción de los importes de la versión, cada extremo por separado (FR-061).
 */
function occurrenceParts(o: FlowOccurrence, input: ProjectionInput, rescaled: boolean): MemberPart[] | null {
  if (input.members.length === 0) return null;
  const ordered = [...input.members].sort((a, b) => a.joinOrder - b.joinOrder);
  if (!rescaled) {
    return ordered.map(m => ({ userId: m.userId, amount: occurrenceViewerPart(o, input.versions, input.members, m.userId) as Amount }));
  }
  const weights = input.versions.find(v => v.ruleId === o.ruleId && v.versionNo === o.versionNo)?.parts;
  if (!weights || o.amount.kind === "unknown") throw new CoherenceError(`parts ${o.ruleId}#${o.versionNo}`);
  const split = (amount: bigint) => proportionalShares(amount, ordered, weights);
  if (o.amount.kind === "fixed") return split(o.amount.amount).map(p => ({ userId: p.userId, amount: fixedAmount(p.amount) }));
  const max = split(o.amount.max);
  return split(o.amount.min).map((p, k) => ({ userId: p.userId, amount: { kind: "range", min: p.amount, max: max[k]!.amount } }));
}

/**
 * Las líneas de un mes que salen de Recurrentes y de la tabla de los créditos sin recurrencia. `occurrences` ya trae los
 * ajustes del escenario y sin las instancias suprimidas; `credits`, sin los créditos con tabla simulada.
 */
export function recurringMonth(input: ProjectionInput, context: FlowContext, month: Month, occurrences: readonly FlowOccurrence[],
  credits: readonly FlowCredit[], rescaled: ReadonlySet<FlowOccurrence>): RecurringMonth {
  const f = forecast({ context, month, today: input.today, occurrences, versions: input.versions, credits, goals: input.goals });
  const key = (ruleId: string, position: number) => `${ruleId}#${position}`;
  const conditional = new Set((f.income?.conditional ?? []).map(i => key(i.ruleId, i.position)));
  const byKey = new Map(occurrences.filter(o => o.context === context).map(o => [key(o.ruleId, o.position), o]));
  const lines: Line[] = [], outside: OutsideBase[] = [];
  for (const i of f.items) {
    if (i.kind === "goal_contribution") continue;
    const k = key(i.ruleId, i.position);
    if (conditional.has(k) || i.amount.kind === "unknown") {
      outside.push({ ruleId: i.ruleId, date: i.plannedDate, reason: conditional.has(k) ? "conditional" : "unknown", amount: i.amount.kind === "unknown" ? null : i.amount });
      continue;
    }
    // Nosotros no registra ingresos (28.9).
    if (context === "us" && i.kind === "income") continue;
    const o = byKey.get(k)!;
    lines.push({
      direction: i.kind === "income" ? "in" : "out", source: "recurrence", ref: i.ruleId, date: i.plannedDate, amount: i.amount,
      parts: context === "us" ? occurrenceParts(o, input, rescaled.has(o)) : null,
    });
  }
  for (const t of f.tableInstallments.items) {
    lines.push({
      direction: "out", source: "credit_table", ref: t.creditId, date: t.dueDate, amount: fixedAmount(t.amount),
      parts: context === "us" ? tableParts(input, credits, t.creditId, t.amount) : null,
    });
  }
  return { lines, outside };
}

function tableParts(input: ProjectionInput, credits: readonly FlowCredit[], creditId: string, amount: bigint): MemberPart[] | null {
  const credit = credits.find(c => c.id === creditId)!;
  if (credit.shares === null) return null;
  return [...input.members].sort((a, b) => a.joinOrder - b.joinOrder).map(m => ({
    userId: m.userId,
    amount: fixedAmount(installmentViewerPart({ creditId, creditName: credit.name, context: "us", n: 0, dueDate: "", amount, possibleDoubleCount: false }, credit, m.userId)),
  }));
}

/**
 * «Tu parte» de lo de Nosotros de un mes, en una línea propia (FR-082): los gastos compartidos previstos por el reparto de
 * su versión (`forecastShare`) y las cuotas de la tabla por la responsabilidad acordada. `since` deja fuera lo anterior
 * o posterior a lo que un escenario cambia con «tu parte» (FR-068). `simulated` son las cuotas de las tablas simuladas.
 */
export function partnerShare(input: ProjectionInput, month: Month, occurrences: readonly FlowOccurrence[], credits: readonly FlowCredit[],
  simulated: readonly Readonly<{ credit: FlowCredit; row: InstallmentRow }>[], included: (date: string) => boolean): Amount | null {
  const shared = occurrences.filter(o => o.context === "us" && included(o.plannedDate));
  const share = forecastShare({
    month, today: input.today, viewer: input.viewer, members: input.members, occurrences: shared, versions: input.versions,
    credits: [], goals: input.goals,
  });
  const table = tableInstallments({ context: "us", month, today: input.today, credits, occurrences })
    .filter(t => included(t.dueDate))
    .map(t => installmentViewerPart(t, credits.find(c => c.id === t.creditId)!, input.viewer));
  const fromSimulated = simulated.filter(s => inMonth(s.row.dueDate, month) && included(s.row.dueDate)).map(s => {
    const amount = s.row.payment + s.row.insurance;
    return installmentViewerPart({ creditId: s.credit.id, creditName: s.credit.name, context: "us", n: s.row.n, dueDate: s.row.dueDate, amount, possibleDoubleCount: false }, s.credit, input.viewer);
  });
  const extra = [...table, ...fromSimulated];
  const fixed = share.expenses.fixed === null && extra.length === 0 ? null : extra.reduce((s, x) => s + x, share.expenses.fixed ?? 0n);
  return toAmount({ fixed, range: share.expenses.range });
}
