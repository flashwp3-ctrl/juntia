// 012 PR B · T021 a T029 (FR-020 a FR-103): el modelo de pantalla de Proyecciones. Se arma en el servidor con lo que ya
// calculó el dominio (R6) y solo traduce: ids a nombres, líneas y meses a filas. No calcula ninguna cifra. Las funciones
// puras viven aparte de `load.ts` para que los componentes se prueben con los casos sintéticos sin base.
import type { B2, FlowContext } from "@/domain/cash-flow";
import type {
  Adjustment, AdjustmentKind, AdjustmentStatus, Alert, Amount, Band, Comparison, CreditSummary, GoalProjection,
  MonthProjection, OtherExpenses, Projection, StartPoint,
} from "@/domain/projections";
import type { ProjectionInput } from "@/domain/projections";
import type { ProjectionSnapshot } from "./preview";
import { copy } from "@/lib/copy/es";
import { cop } from "@/features/credits/format";

const c = copy.projections;

export type Names = Readonly<Record<string, string>>;
export type Reference = Readonly<{
  id: string; name: string; context: FlowContext;
  /** Solo en recurrencias: para ofrecer cada ajuste sobre las que admite. */
  kind?: "expense" | "income" | "goal_contribution"; open?: boolean;
}>;

export type LineView = Readonly<{
  key: string;
  direction: "in" | "out";
  source: string;
  ref: string;
  name: string;
  date: string | null;
  amount: Amount;
  /** Solo en Nosotros: la parte de cada uno. Nunca se suma aparte. */
  parts: readonly Readonly<{ name: string; amount: Amount }>[] | null;
}>;

export type YourShareView = Readonly<{
  accounts: readonly Readonly<{ group: string; amount: bigint }>[];
  assets: bigint | null;
  otherDebts: bigint | null;
  credits: readonly Readonly<{ name: string; balance: bigint; mine: bigint }>[];
  goalContributions: bigint | null;
  total: bigint | null;
}>;

export type MonthView = Readonly<{
  month: string;
  balance: Band | null;
  debtTotal: bigint | null;
  otherDebts: bigint | null;
  otherAccounts: bigint | null;
  assetTotal: bigint | null;
  investments: bigint | null;
  netWorth: Band | null;
  earmarked: bigint | null;
  flow: Band;
  lines: readonly LineView[];
  commitments: B2;
  contributedToUs: bigint | null;
  yourShare: YourShareView | null;
}>;

export type GoalView = Readonly<{
  id: string;
  name: string;
  supposed: boolean;
  target: bigint;
  balances: readonly bigint[];
  alreadyReached: boolean;
  reachedMonth: string | null;
}>;

export type CreditView = Readonly<{
  creditId: string;
  name: string;
  supposed: boolean;
  balanceAtEnd: bigint;
  horizonInterest: bigint;
  estimatedEnd: string | null;
  origin: "calculated" | "anchored";
  simulatedFrom: string | null;
}>;

export type AdjustmentView = Readonly<{
  id: string;
  kind: AdjustmentKind;
  startsOn: string;
  status: AdjustmentStatus["status"];
  description: string;
  /** La tasa E.A. escrita, en millonésimas (inversión, bien o crédito supuesto); `null` si el tipo no la lleva o no se escribió. */
  rateEaMillionths: number | null;
  /** El importe escrito cuando es uno solo (no un rango), y si es único o mensual: para decir lo que sale del saldo. */
  amount: bigint | null;
  frequency: "once" | "monthly" | null;
}>;

export type ProjectionView = Readonly<{
  context: FlowContext;
  horizonMonths: number;
  startPoint: StartPoint | null;
  startMonth: string | null;
  months: readonly MonthView[];
  last: MonthView;
  goals: readonly GoalView[];
  credits: readonly CreditView[];
  outsideBase: readonly Readonly<{ name: string; date: string; reason: "conditional" | "unknown"; amount: Amount | null }>[];
  afterHorizon: readonly Readonly<{ name: string; source: "recurrence" | "adjustment"; count: number; amount: B2; lastDate: string }>[];
  adjustments: readonly AdjustmentView[];
  alerts: readonly Alert[];
  assumptions: Projection["assumptions"];
}>;

export type ScenarioOpen = Readonly<{
  id: string;
  name: string;
  horizonMonths: number;
  version: number;
  adjustments: readonly Adjustment[];
  /** El resultado del escenario con su propio horizonte (12·2c). */
  result: ProjectionView;
}>;

export type ProjectionScreen = Readonly<{
  context: FlowContext;
  today: string;
  section: "base" | "scenarios";
  horizonMonths: number;
  defaultHorizonMonths: number;
  scenarios: readonly Readonly<{ id: string; name: string; horizonMonths: number; version: number }>[];
  base: ProjectionView;
  compareIds: readonly string[];
  compare: Comparison | null;
  compared: readonly Readonly<{ id: string; name: string; projection: ProjectionView; difference: Comparison["scenarios"][number]["difference"] }>[];
  open: ScenarioOpen | null;
  catalog: Readonly<{ rules: readonly Reference[]; credits: readonly Reference[]; goals: readonly Reference[]; items: readonly Reference[] }>;
  assumptions: Readonly<{ id: string; declaredOn: string; author: "me" | "partner"; defaultHorizonMonths: number }> | null;
  marks: readonly Readonly<{ ruleId: string; itemId: string | null; version: number }>[];
  /** Solo para la marca de C-10: las recurrencias de gasto fijas y los bienes que admite. */
  markOptions: readonly Readonly<{ ruleId: string; ruleName: string; items: readonly Reference[] }>[];
  /** T025: el abono que llega del simulador de Créditos para empezar un escenario (C-16). */
  prefill: Readonly<{ creditId: string; creditName: string; amount: string; date: string; mode: "term" | "payment"; frequency: "once" | "monthly" }> | null;
  names: Readonly<{ me: string; partner: string; viewerId: string; first: string }>;
  empty: boolean;
  /** La entrada del cálculo, solo con el editor abierto (preview.ts). */
  snapshot: ProjectionSnapshot | null;
}>;

/** Lo que un ajuste puede señalar, con su nombre: sale de la entrada del cálculo, en el servidor y en la vista previa. */
export function referencesOf(input: ProjectionInput): ProjectionScreen["catalog"] {
  const rules = new Map<string, Reference>(), credits = new Map<string, Reference>(), goals = new Map<string, Reference>(), items = new Map<string, Reference>();
  const add = (map: Map<string, Reference>, id: string, name: string, context: "me" | "us") => { if (!map.has(id)) map.set(id, { id, name, context }); };
  for (const o of input.occurrences) {
    const open = o.certainty === "conditional" || o.amount.kind === "unknown";
    const seen = rules.get(o.ruleId);
    if (!seen) rules.set(o.ruleId, { id: o.ruleId, name: o.name, context: o.context, kind: o.kind, open });
    else if (open && !seen.open) rules.set(o.ruleId, { ...seen, open });
  }
  for (const c of input.commitments) add(rules, c.rule.ruleId, c.rule.name, c.rule.context);
  for (const c of input.credits) add(credits, c.id, c.name, c.context);
  for (const g of input.goals) add(goals, g.id, g.name, g.context);
  for (const i of input.items) add(items, i.id, i.name, i.context);
  return {
    rules: [...rules.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
    credits: [...credits.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
    goals: [...goals.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
    items: [...items.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
  };
}

/** Un importe de un ajuste en pesos, como se lee en la lista. */
const show = (a: Amount) => (a.kind === "fixed" ? cop(a.amount) : `${cop(a.min)}–${cop(a.max)}`);
const showOther = (a: OtherExpenses | null) => a === null || a.kind === "none" ? null : a.kind === "fixed" ? cop(a.amount) : `${cop(a.min)}–${cop(a.max)}`;

/** El nombre visible de una línea; si el elemento ya no está, un texto por tipo (FR-066, sin decir por qué). */
export function lineName(source: string, ref: string, names: Readonly<{ rules: Names; credits: Names; adjustments: Names }>): string {
  switch (source) {
    case "recurrence": return names.rules[ref] ?? c.line.fallbackRule;
    case "credit_table":
    case "hypothetical_credit": return names.credits[ref] ?? c.line.fallbackCredit;
    case "adjustment":
    case "prepayment": return names.adjustments[ref] ?? c.line.fallbackAdjustment;
    case "investment": return c.line.investment;
    default: return "";
  }
}

function yourShareOf(m: MonthProjection, names: Readonly<{ credits: Names }>): YourShareView | null {
  if (m.yourShare === null) return null;
  const accounts = Object.entries(m.yourShare.accounts).map(([group, amount]) => ({ group, amount }));
  const credits = m.yourShare.credits.map((x) => ({ name: names.credits[x.creditId] ?? c.line.fallbackCredit, balance: x.balance, mine: x.mine }));
  const total = (m.yourShare.assets ?? 0n) + accounts.reduce((s, a) => s + a.amount, 0n) - (m.yourShare.otherDebts ?? 0n);
  const any = m.yourShare.assets !== null || m.yourShare.otherDebts !== null || accounts.length > 0;
  return {
    accounts, assets: m.yourShare.assets, otherDebts: m.yourShare.otherDebts, credits,
    goalContributions: m.yourShare.goalContributions, total: any ? total : null,
  };
}

function monthOf(m: MonthProjection, names: Readonly<{ rules: Names; credits: Names; adjustments: Names; members: Names }>): MonthView {
  return {
    month: m.month,
    balance: m.balance, debtTotal: m.debtTotal, otherDebts: m.otherDebts, otherAccounts: m.otherAccounts,
    assetTotal: m.assetTotal, investments: m.investments, netWorth: m.netWorth, earmarked: m.earmarked, flow: m.flow,
    lines: m.lines.map((l, index) => ({
      key: `${m.month}|${index}|${l.source}|${l.ref}`,
      direction: l.direction,
      source: l.source,
      ref: l.ref,
      name: l.source === "partner_share" ? c.yourShare.label : l.source === "other_expenses" ? c.base.otherExpenses : lineName(l.source, l.ref, names),
      date: l.date,
      amount: l.amount,
      parts: l.parts === null ? null : l.parts.map((p) => ({ name: names.members[p.userId] ?? "", amount: p.amount })),
    })),
    commitments: m.commitments,
    contributedToUs: m.contributedToUs,
    yourShare: yourShareOf(m, names),
  };
}

function goalOf(g: GoalProjection, names: Names): GoalView {
  return { id: g.id, name: names[g.id] ?? "", supposed: g.supposed, target: g.target, balances: g.balances, alreadyReached: g.alreadyReached, reachedMonth: g.reachedMonth };
}

function creditOf(x: CreditSummary, names: Names): CreditView {
  return { creditId: x.creditId, name: names[x.creditId] ?? "", supposed: x.supposed, balanceAtEnd: x.balanceAtEnd, horizonInterest: x.horizonInterest, estimatedEnd: x.estimatedEnd, origin: x.origin, simulatedFrom: x.simulatedFrom };
}

export type AdjustmentNames = Readonly<{ rules: Names; credits: Names; goals: Names; items: Names; adjustments: Names; members: Names }>;

/**
 * El texto de un ajuste en la lista y en la hoja (12·2c): qué cambia y desde cuándo. No lleva cifras calculadas por
 * Juntia, solo las que la persona escribió.
 */
export function describeAdjustment(a: Adjustment, names: AdjustmentNames): string {
  const rule = a.kind === "income_change" || a.kind === "income_include_conditional" || a.kind === "expense_monthly" ? names.rules[a.ruleId ?? ""] ?? c.line.fallbackRule : "";
  switch (a.kind) {
    case "income_change": return c.adjustmentText.income_change(rule, cop(a.amount));
    case "income_new": return c.adjustmentText.income_new(a.label, show(a.amount));
    case "income_include_conditional": return c.adjustmentText.income_include_conditional(rule);
    case "expense_once": return c.adjustmentText.expense_once(a.label, cop(a.amount));
    case "expense_monthly": return a.ruleId === null ? c.adjustmentText.expense_monthly_new(a.label ?? "", show(a.amount)) : c.adjustmentText.expense_monthly_change(rule, show(a.amount));
    case "credit_extra_payment": return c.adjustmentText.credit_extra_payment(names.credits[a.creditId] ?? c.line.fallbackCredit, cop(a.amount), a.frequency);
    case "credit_hypothetical": return c.adjustmentText.credit_hypothetical(a.label, cop(a.amount));
    case "goal_contribution": return c.adjustmentText.goal_contribution(a.goalId === null ? a.label ?? "" : names.goals[a.goalId] ?? "", cop(a.amount), a.frequency);
    case "asset_value": return c.adjustmentText.asset_value(a.itemId === null ? a.label ?? "" : names.items[a.itemId] ?? "", cop(a.amount));
    case "invest": return c.adjustmentText.invest(cop(a.amount));
    case "base_override": return c.adjustmentText.base_override(showOther(a.otherExpenses), a.includePartnerShare);
  }
}

/** Los nombres de los ajustes para sus líneas: la descripción corta de cada uno. */
export function adjustmentNames(list: readonly Adjustment[], names: AdjustmentNames): Names {
  return Object.fromEntries(list.map((a) => [a.id, describeAdjustment(a, names)]));
}

export function projectionView(p: Projection, names: AdjustmentNames, adjustments: readonly Adjustment[] = []): ProjectionView {
  const months = p.months.map((m) => monthOf(m, names));
  const status = new Map(p.adjustments.map((a) => [a.id, a.status]));
  return {
    context: p.context,
    horizonMonths: p.horizonMonths,
    startPoint: p.startPoint,
    startMonth: p.months[0]?.month ?? null,
    months,
    last: months.at(-1)!,
    goals: p.goals.map((g) => goalOf(g, names.goals)),
    credits: p.credits.map((x) => creditOf(x, names.credits)),
    outsideBase: p.outsideBase.map((o) => ({ name: names.rules[o.ruleId] ?? c.line.fallbackRule, date: o.date, reason: o.reason, amount: o.amount })),
    afterHorizon: p.afterHorizon.map((a) => ({
      name: a.source === "recurrence" ? names.rules[a.ref] ?? c.line.fallbackRule : names.adjustments[a.ref] ?? c.line.fallbackAdjustment,
      source: a.source, count: a.count, amount: a.amount, lastDate: a.lastDate,
    })),
    adjustments: adjustments.map((a) => ({
      id: a.id, kind: a.kind, startsOn: a.startsOn,
      status: status.get(a.id) ?? "no_effect",
      description: describeAdjustment(a, names),
      rateEaMillionths: "rateEaMillionths" in a ? a.rateEaMillionths : null,
      amount: "amount" in a && typeof a.amount === "bigint" ? a.amount : null,
      frequency: "frequency" in a ? a.frequency : a.kind === "invest" ? "once" : null,
    })),
    alerts: p.alerts,
    assumptions: p.assumptions,
  };
}
