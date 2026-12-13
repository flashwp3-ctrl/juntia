// 011 · T003 · Lo previsto de un mes y lo que falta de un compromiso con fin (FR-013 a FR-018, FR-030, FR-072, FR-073;
// C-3, C-6, C-15; ADR-024 §2 y §4; Plan R3 a R6).
// - Fuente: las instancias SIN RESOLVER (`forecast` o `pending`) de la proyección autorizada de la 007, con el importe de su
//   versión exacta; omitidas, canceladas, consumidas, fuera del calendario y confirmadas no cuentan (ADR-016).
// - Forma b2 (ADR-017 §4): los fijos en una cifra, los rangos en otra (Σ mínimos, Σ máximos), nunca el punto medio; los
//   ingresos condicionales y de importe desconocido se listan, sin sumar, con la condición de SU versión (FR-015).
// - Las cuotas de la tabla del crédito van en su línea y nunca entran en el total de Recurrentes (A1).
// - Los aportes programados, aparte de las salidas; los de metas compartidas, en «tu parte» (ADR-018).
// - «Tu parte» prevista: el reparto de la versión EXACTA de cada instancia (`rule_id + version_no`, la fijada si la tiene;
//   F2b), extremo por extremo, con splitAmount; las cuotas de la tabla con creditShares. Si falta la versión de una
//   instancia, el cálculo FALLA (CoherenceError): nunca se sustituye por otra versión (F188-01).
import { splitAmount, type OrderedMember } from "../allocations";
import { installmentViewerPart, linkedRuleIds, paidRuleWarnings, tableInstallments, type PaidRuleWarning, type TableInstallment } from "./credits";
import type {
  CommitmentSource, FlowAmount, FlowContext, FlowCredit, FlowGoal, FlowOccurrence, FlowRuleVersion, Member, Month,
} from "./types";

import { CoherenceError } from "./coherence";
export { CoherenceError };

export type ForecastItem = Readonly<{
  ruleId: string; name: string; kind: FlowOccurrence["kind"]; position: number; occurrenceCount: number | null;
  plannedDate: string; versionNo: number; amount: FlowAmount; conditionText: string | null;
}>;
/** Forma b2. `null` en un lado es «ninguno», no $0. */
export type B2 = Readonly<{ fixed: bigint | null; range: Readonly<{ min: bigint; max: bigint }> | null }>;
export type Forecast = Readonly<{
  /** Solo Yo. En Nosotros, `null` («sin ingresos compartidos registrados»). */
  income: (B2 & Readonly<{ conditional: readonly ForecastItem[] }>) | null;
  expenses: B2 & Readonly<{ unknown: readonly ForecastItem[] }>;
  /** «Según la tabla del crédito»: su línea, sin total combinado con `expenses`. */
  tableInstallments: Readonly<{ total: bigint | null; items: readonly TableInstallment[] }>;
  /** Solo Yo: aportes programados a metas propias, aparte de las salidas. */
  scheduledContributions: Readonly<{ total: bigint | null; items: readonly ForecastItem[] }> | null;
  items: readonly ForecastItem[];
  paidRule: readonly PaidRuleWarning[];
}>;
export type ForecastShare = Readonly<{
  expenses: B2;
  tableInstallments: bigint | null;
  scheduledContributions: bigint | null;
}>;

export const isUnresolved = (o: FlowOccurrence) => o.state === "forecast" || o.state === "pending";
const inMonth = (o: FlowOccurrence, m: Month) => o.plannedDate.slice(0, 7) === m;
const sum = (xs: readonly bigint[]): bigint | null => (xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0n));

export function versionOf(o: Readonly<{ ruleId: string; versionNo: number }>, versions: readonly FlowRuleVersion[]): FlowRuleVersion {
  const v = versions.find(x => x.ruleId === o.ruleId && x.versionNo === o.versionNo);
  if (!v) throw new CoherenceError(`version ${o.ruleId}#${o.versionNo}`);
  return v;
}

function item(o: FlowOccurrence, versions: readonly FlowRuleVersion[]): ForecastItem {
  return {
    ruleId: o.ruleId, name: o.name, kind: o.kind, position: o.position, occurrenceCount: o.occurrenceCount,
    plannedDate: o.plannedDate, versionNo: o.versionNo, amount: o.amount,
    conditionText: o.certainty === "conditional" ? versionOf(o, versions).conditionText : null,
  };
}

export function b2(amounts: readonly FlowAmount[]): B2 {
  const fixed = amounts.filter((a): a is Extract<FlowAmount, { kind: "fixed" }> => a.kind === "fixed");
  const ranges = amounts.filter((a): a is Extract<FlowAmount, { kind: "range" }> => a.kind === "range");
  return {
    fixed: sum(fixed.map(a => a.amount)),
    range: ranges.length === 0 ? null : { min: ranges.reduce((s, a) => s + a.min, 0n), max: ranges.reduce((s, a) => s + a.max, 0n) },
  };
}

const orderedMembers = (members: readonly Member[]): OrderedMember[] => members.map(m => ({ userId: m.userId, joinOrder: m.joinOrder }));

/** La parte de quien lee de un importe, con el reparto de la versión de la instancia (mayor residuo; ADR-002). */
export function versionViewerPart(amount: bigint, version: FlowRuleVersion, members: readonly Member[], viewer: string): bigint {
  if (version.splitMode === null || members.length === 0) throw new CoherenceError(`split ${version.ruleId}#${version.versionNo}`);
  if (version.splitMode === "amount") {
    if (version.parts === null) throw new CoherenceError(`parts ${version.ruleId}#${version.versionNo}`);
    return version.parts[viewer] ?? 0n;
  }
  if (version.splitMode === "percent" && version.splitPercents === null) throw new CoherenceError(`percents ${version.ruleId}#${version.versionNo}`);
  const values = version.splitMode === "percent" ? { ...version.splitPercents } : {};
  const parts = splitAmount({ amountMinor: amount * 100n, currency: "COP" }, version.splitMode, orderedMembers(members), values);
  return (parts.find(p => p.userId === viewer)?.amount.amountMinor ?? 0n) / 100n;
}

/** «Tu parte» de una instancia compartida: fijo, o cada extremo del rango por separado. */
export function occurrenceViewerPart(o: FlowOccurrence, versions: readonly FlowRuleVersion[], members: readonly Member[], viewer: string): FlowAmount {
  const v = versionOf(o, versions);
  if (o.amount.kind === "fixed") return { kind: "fixed", amount: versionViewerPart(o.amount.amount, v, members, viewer) };
  if (o.amount.kind === "range") {
    return { kind: "range", min: versionViewerPart(o.amount.min, v, members, viewer), max: versionViewerPart(o.amount.max, v, members, viewer) };
  }
  return { kind: "unknown" };
}

export function forecast(input: Readonly<{
  context: FlowContext; month: Month; today: string; occurrences: readonly FlowOccurrence[]; versions: readonly FlowRuleVersion[];
  credits: readonly FlowCredit[]; goals: readonly FlowGoal[];
}>): Forecast {
  // Orden estable: fecha prevista, regla y posición; no depende del orden de lectura.
  const open = input.occurrences.filter(o => o.context === input.context && isUnresolved(o) && inMonth(o, input.month))
    .sort((a, b) => (a.plannedDate !== b.plannedDate ? (a.plannedDate < b.plannedDate ? -1 : 1)
      : a.ruleId !== b.ruleId ? (a.ruleId < b.ruleId ? -1 : 1) : a.position - b.position));
  const pairs = open.map(o => ({ o, i: item(o, input.versions) }));
  const pick = (f: (o: FlowOccurrence) => boolean) => pairs.filter(p => f(p.o)).map(p => p.i);
  const settled = pick(o => o.kind === "income" && o.certainty !== "conditional");
  const conditional = pick(o => o.kind === "income" && o.certainty === "conditional");
  const expenses = pick(o => o.kind === "expense");
  const ownGoals = new Set(input.goals.filter(g => g.context === "me").map(g => g.id));
  const contributions = input.context === "me" ? pick(o => o.kind === "goal_contribution" && o.goalId !== null && ownGoals.has(o.goalId)) : [];
  const items = pairs.filter(p => p.o.kind !== "goal_contribution" || contributions.includes(p.i)).map(p => p.i);
  const table = tableInstallments({ context: input.context, month: input.month, today: input.today, credits: input.credits, occurrences: input.occurrences });
  return {
    income: input.context === "me" ? { ...b2(settled.map(i => i.amount)), conditional } : null,
    expenses: { ...b2(expenses.map(i => i.amount)), unknown: expenses.filter(i => i.amount.kind === "unknown") },
    tableInstallments: { total: sum(table.map(t => t.amount)), items: table },
    scheduledContributions: input.context === "me"
      ? { total: sum(contributions.map(i => (i.amount.kind === "fixed" ? i.amount.amount : 0n))), items: contributions } : null,
    items,
    paidRule: paidRuleWarnings({ context: input.context, credits: input.credits, occurrences: input.occurrences }),
  };
}

/** En Yo: «tu parte» prevista de lo de Nosotros, aparte (FR-072, FR-073). */
export function forecastShare(input: Readonly<{
  month: Month; today: string; viewer: string; members: readonly Member[]; occurrences: readonly FlowOccurrence[];
  versions: readonly FlowRuleVersion[]; credits: readonly FlowCredit[]; goals: readonly FlowGoal[];
}>): ForecastShare {
  const shared = input.occurrences.filter(o => o.context === "us" && o.kind === "expense" && isUnresolved(o) && inMonth(o, input.month));
  const parts = shared.map(o => occurrenceViewerPart(o, input.versions, input.members, input.viewer));
  const table = tableInstallments({ context: "us", month: input.month, today: input.today, credits: input.credits, occurrences: input.occurrences });
  const sharedGoals = new Set(input.goals.filter(g => g.context === "us").map(g => g.id));
  const contributions = input.occurrences.filter(o => o.context === "me" && o.kind === "goal_contribution" && isUnresolved(o)
    && inMonth(o, input.month) && o.goalId !== null && sharedGoals.has(o.goalId));
  return {
    expenses: b2(parts),
    tableInstallments: sum(table.map(t => installmentViewerPart(t, input.credits.find(c => c.id === t.creditId)!, input.viewer))),
    scheduledContributions: sum(contributions.map(o => (o.amount.kind === "fixed" ? o.amount.amount : 0n))),
  };
}

export type CommitmentLine = Readonly<{
  ruleId: string; name: string; context: FlowContext;
  /** Cuotas sin resolver desde el mes en curso hasta la última («desde este mes»). */
  remainingCount: number;
  remaining: B2;
  /** La última instancia que devuelve la proyección de la 007 (FR-018), aunque ya esté resuelta; Flujo no la calcula. */
  last: Readonly<{ position: number; plannedDate: string }> | null;
  occurrenceCount: number | null;
  /** Sin resolver de meses pasados: aparte, sin sumar (F11g). */
  pastUnresolved: readonly Readonly<{ position: number; plannedDate: string }>[];
}>;

/** C-15 · una regla de gasto con fecha final o número de cuotas, no vinculada a un crédito y no `once`. */
export function isCommitmentRule(rule: CommitmentSource["rule"], linked: ReadonlySet<string>): boolean {
  return rule.kind === "expense" && rule.unit !== "once" && (rule.endDate !== null || rule.occurrenceCount !== null) && !linked.has(rule.ruleId);
}

/** C-15 · lo que falta de cada compromiso con fin del contexto, una línea por compromiso y SIN total entre ellos. */
export function commitments(input: Readonly<{
  context: FlowContext; today: string; sources: readonly CommitmentSource[]; credits: readonly FlowCredit[];
}>): CommitmentLine[] {
  const linked = linkedRuleIds(input.credits);
  const current = input.today.slice(0, 7);
  const out: CommitmentLine[] = [];
  for (const s of input.sources) {
    if (s.rule.context !== input.context || !isCommitmentRule(s.rule, linked)) continue;
    const own = s.occurrences.filter(o => o.ruleId === s.rule.ruleId).sort((a, b) => a.position - b.position);
    const open = own.filter(isUnresolved);
    const remaining = open.filter(o => o.plannedDate.slice(0, 7) >= current);
    const past = open.filter(o => o.plannedDate.slice(0, 7) < current);
    if (remaining.length === 0 && past.length === 0) continue;
    const last = own.at(-1);
    out.push({
      ruleId: s.rule.ruleId, name: s.rule.name, context: s.rule.context, remainingCount: remaining.length,
      remaining: b2(remaining.map(o => o.amount)), last: last ? { position: last.position, plannedDate: last.plannedDate } : null,
      occurrenceCount: s.rule.occurrenceCount, pastUnresolved: past.map(o => ({ position: o.position, plannedDate: o.plannedDate })),
    });
  }
  return out.sort((a, b) => (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0));
}
