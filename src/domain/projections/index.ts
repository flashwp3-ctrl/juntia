// 012 · T003 · Dominio de Proyecciones y escenarios (ADR-025; Plan R1, R3, R5, R6 y R7). Capa de simulación calculada al
// leer: no guarda nada y no cambia ninguna métrica de §5.1. Funciones puras: el día de hoy llega como parámetro y ningún
// importe ni tasa pasa por `number`. Reutiliza sin modificarlos los motores de la 009, la 010 y la 011.
//
// Política de DEC-R17 (ADR-025 §5): la respuesta NO tiene «disponible», margen, veredicto ni orden entre escenarios.
import { b2, forecastShare, isUnresolved } from "../cash-flow/forecast";
import { linkedRuleIds } from "../cash-flow/credits";
import { monthBounds } from "../cash-flow/month";
import type { FlowContext, FlowOccurrence } from "../cash-flow/types";
import { creditShares } from "../credits";
import { balanceAlerts, markAlerts, severalOneOffAlerts, startPointAlerts } from "./alerts";
import { addBand, compareLines, flowOf, shiftBand } from "./balance";
import {
  assumptionsOf, fixedAmount, inMonth, lastDay, monthsOf, partnerShare, recurringMonth,
} from "./base";
import {
  balanceAt, basisPointShares, creditSummary, hypotheticalRun, installments, realCreditRun, simulatedPrepayments, type CreditRun,
} from "./debts";
import { contributionDates, projectGoals } from "./goals";
import { activeItems, assetValues, compound, constantLines, startPoint, viewerItemShares } from "./net-worth";
import { adjustOccurrences, isExpired, newItems } from "./scenarios";
import type {
  Adjustment, AfterHorizon, Band, Line, MonthProjection, OtherExpenses, OutsideBase, Projection, ProjectionInput, Scenario,
  YourShareMonth,
} from "./types";

export * from "./types";
export * from "./validation";
export { compare, type Comparison } from "./compare";
export { MAX_HORIZON_MONTHS, DEFAULT_HORIZON_MONTHS } from "./base";

export const PROJECTION_ALGORITHM_VERSION = 1;

const sum = (xs: readonly bigint[]): bigint | null => (xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0n));
const byId = <T>(key: (x: T) => string) => (a: T, b: T) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

export function project(input: ProjectionInput, options: Readonly<{ context: FlowContext; horizonMonths?: number; scenario?: Scenario }>): Projection {
  const { context, scenario } = options;
  // Los escenarios no cruzan contextos (FR-083).
  if (scenario !== undefined && scenario.context !== context) throw new RangeError("scenarioContext");
  const assumptions = assumptionsOf(input, context);
  const horizonMonths = options.horizonMonths ?? scenario?.horizonMonths ?? assumptions.defaultHorizonMonths;
  const months = monthsOf(input.today, horizonMonths);
  const today = input.today;
  const end = lastDay(months.at(-1)!);

  const all = [...(scenario?.adjustments ?? [])].sort((a, b) => a.position - b.position);
  const adjustments = all.filter(a => !isExpired(a, today));
  const applied = new Set<string>();

  // ------------------------------------------------------------------------------------------------------------ Créditos
  const scope = input.credits.filter(c => c.status === "active" && (c.context === context || context === "me")).sort(byId(c => c.id));
  const runs: CreditRun[] = scope.map(c => {
    const extras = adjustments.filter((a): a is Extract<Adjustment, { kind: "credit_extra_payment" }> => a.kind === "credit_extra_payment" && a.creditId === c.id);
    for (const a of extras) applied.add(a.id);
    return realCreditRun(c, extras, today);
  });
  for (const a of adjustments) if (a.kind === "credit_hypothetical") { runs.push(hypotheticalRun(a, context)); applied.add(a.id); }
  const simulated = runs.filter(r => r.credit !== null && r.cut !== null);
  const simulatedIds = new Set(simulated.map(r => r.id));
  const baseCredits = input.credits.filter(c => !simulatedIds.has(c.id));

  // ----------------------------------------------------------------------------------------------- Recurrentes ajustadas
  // Desde el primer abono simulado, las instancias de la recurrencia vinculada se suprimen: manda la tabla (FR-030).
  const suppressedFrom = new Map(simulated.filter(r => r.credit!.recurringRuleId !== null).map(r => [r.credit!.recurringRuleId!, r.cut!]));
  const kept = input.occurrences.filter(o => { const cut = suppressedFrom.get(o.ruleId); return cut === undefined || o.plannedDate < cut; });
  const adjusted = adjustOccurrences(kept, input.versions, adjustments, context, today);
  for (const id of adjusted.applied) applied.add(id);
  const occurrences: FlowOccurrence[] = adjusted.occurrences;

  const added = adjustments.flatMap(a => { const n = newItems(a, today, end); return n === null ? [] : [{ a, ...n }]; });
  for (const n of added) applied.add(n.a.id);
  const investments = adjustments.filter((a): a is Extract<Adjustment, { kind: "invest" }> => a.kind === "invest");
  for (const a of investments) applied.add(a.id);
  const overrides = adjustments.filter((a): a is Extract<Adjustment, { kind: "base_override" }> => a.kind === "base_override")
    .sort((a, b) => (a.startsOn < b.startsOn ? -1 : a.startsOn > b.startsOn ? 1 : 0));
  for (const a of overrides) applied.add(a.id);
  const assetIds = new Set(activeItems(input.items, context).filter(i => i.itemClass === "asset").map(i => i.id));
  for (const a of adjustments) if (a.kind === "asset_value" && (a.itemId === null || assetIds.has(a.itemId))) applied.add(a.id);

  const goals = projectGoals({ context, today, months, goals: input.goals, occurrences: input.occurrences, adjustments });
  for (const id of goals.applied) applied.add(id);
  const sharedGoalIds = new Set(context === "me" ? input.goals.filter(g => g.context === "us" && g.status !== "archived").map(g => g.id) : []);
  const toShared = adjustments.filter((a): a is Extract<Adjustment, { kind: "goal_contribution" }> =>
    a.kind === "goal_contribution" && a.goalId !== null && sharedGoalIds.has(a.goalId));
  for (const a of toShared) applied.add(a.id);

  // --------------------------------------------------------------------------------------------------- Supuestos por fecha
  const override = <K extends "otherExpenses" | "includePartnerShare">(field: K, covers: (startsOn: string) => boolean) =>
    overrides.filter(a => a[field] !== null && covers(a.startsOn)).at(-1);
  const otherExpenses = (index: number): { amount: OtherExpenses; ref: string } => {
    // «Otros gastos» se aplica desde el mes siguiente al de hoy (FR-012) y el del escenario, desde el mes de su fecha.
    const a = override("otherExpenses", startsOn => startsOn.slice(0, 7) <= months[index]!);
    return a === undefined ? { amount: assumptions.otherExpenses, ref: "other_expenses" } : { amount: a.otherExpenses!, ref: a.id };
  };
  const shareIncluded = (date: string) => override("includePartnerShare", startsOn => startsOn <= date)?.includePartnerShare ?? assumptions.includePartnerShare === true;

  const start = context === "me" ? startPoint(input.items, assumptions.startGroups ?? ["on_demand"], today) : null;
  const constants = constantLines(input.items, context, context === "me" ? assumptions.startGroups ?? ["on_demand"] : null, today);
  const couple = context === "me" && input.members.length > 1;

  // ------------------------------------------------------------------------------------------------------------ Mes a mes
  const outsideBase: OutsideBase[] = [];
  let balance: Band | null = start === null ? null : { low: start.amount, high: start.amount };
  const rows: MonthProjection[] = months.map((month, index) => {
    const close = lastDay(month);
    const recurring = recurringMonth(input, context, month, occurrences, baseCredits, adjusted.rescaled);
    outsideBase.push(...recurring.outside);
    const lines: Line[] = [...recurring.lines];
    const parts = (run: CreditRun, amount: bigint) => {
      if (context !== "us") return null;
      const shares = run.credit === null ? basisPointShares(amount, run.shareFirstMemberBp!, input.members)
        : run.credit.shares === null ? null : creditShares(amount, run.credit.shares);
      return shares === null ? null : shares.map(s => ({ userId: s.userId, amount: fixedAmount(s.amount) }));
    };
    let contributed: bigint | null = null;
    for (const run of runs) {
      // Las cuotas de la tabla simulada o supuesta, desde hoy. En Yo, las de Nosotros van en «tu parte».
      if (run.context === context && (run.supposed || run.cut !== null)) {
        const from = run.credit !== null && run.credit.recurringRuleId !== null ? run.cut! : today;
        for (const r of installments(run)) {
          if (!inMonth(r.dueDate, month) || r.dueDate < from || r.dueDate < today) continue;
          const amount = r.payment + r.insurance;
          lines.push({ direction: "out", source: run.supposed ? "hypothetical_credit" : "credit_table", ref: run.id, date: r.dueDate, amount: fixedAmount(amount), parts: parts(run, amount) });
        }
      }
      // Un abono sale entero de quien lo paga, también si es a un crédito de Nosotros (FR-066).
      for (const r of simulatedPrepayments(run)) {
        if (!inMonth(r.date, month)) continue;
        lines.push({ direction: "out", source: "prepayment", ref: run.prepaymentAdjustment(r.eventId), date: r.date, amount: fixedAmount(r.amount), parts: parts(run, r.amount) });
        if (context === "me" && run.context === "us") contributed = (contributed ?? 0n) + r.amount;
      }
    }
    if (context === "me") {
      if (couple) {
        const fromTables = simulated.filter(r => r.context === "us").flatMap(r => installments(r)
          .filter(row => row.dueDate >= (r.credit!.recurringRuleId === null ? today : r.cut!)).map(row => ({ credit: r.credit!, row })));
        const share = partnerShare(input, month, occurrences, baseCredits, fromTables, shareIncluded);
        if (share !== null) lines.push({ direction: "out", source: "partner_share", ref: "partner_share", date: null, amount: share, parts: null });
      }
      const other = otherExpenses(index);
      if (index > 0 && other.amount.kind !== "none") {
        lines.push({ direction: "out", source: "other_expenses", ref: other.ref, date: null, amount: other.amount, parts: null });
      }
    }
    for (const n of added) {
      for (const i of n.items) {
        if (!inMonth(i.date, month)) continue;
        const bp = context === "us" && (n.a.kind === "expense_once" || n.a.kind === "expense_monthly") ? n.a.shareFirstMemberBp ?? 5000 : null;
        const share = (amount: bigint) => basisPointShares(amount, bp!, input.members);
        const itemParts = bp === null ? null : i.amount.kind === "fixed"
          ? share(i.amount.amount).map(s => ({ userId: s.userId, amount: fixedAmount(s.amount) }))
          : share(i.amount.min).map((s, k) => ({ userId: s.userId, amount: { kind: "range" as const, min: s.amount, max: share((i.amount as { max: bigint }).max)[k]!.amount } }));
        lines.push({ direction: n.direction, source: "adjustment", ref: n.a.id, date: i.date, amount: i.amount, parts: itemParts });
      }
    }
    for (const a of investments) {
      if (inMonth(a.startsOn, month)) lines.push({ direction: "out", source: "investment", ref: a.id, date: a.startsOn, amount: fixedAmount(a.amount), parts: null });
    }
    lines.sort(compareLines);

    const flow = flowOf(lines);
    if (balance !== null) balance = addBand(balance, flow);
    const debts = runs.filter(r => r.context === context).flatMap(r => {
      const amount = balanceAt(r, close);
      return amount === null ? [] : [{ creditId: r.id, balance: amount }];
    }).sort(byId(d => d.creditId));
    const debtTotal = sum(debts.map(d => d.balance));
    const assets = assetValues({ items: input.items, context, today, months, month, occurrences, marks: input.marks, adjustments });
    const assetTotal = sum(assets.map(a => a.value));
    const invested = sum(investments.filter(a => a.startsOn <= close)
      .map(a => compound(a.amount, a.rateEaMillionths, a.startsOn.slice(0, 7), months, month)));
    const fixedPart = (constants.otherAccounts ?? 0n) + (assetTotal ?? 0n) + (invested ?? 0n) - (debtTotal ?? 0n) - (constants.otherDebts ?? 0n);
    const anything = [constants.otherAccounts, constants.otherDebts, assetTotal, debtTotal].some(x => x !== null);
    // En Yo, sin punto de partida no hay total (FR-040); en Nosotros, el de la 010 con las cuentas en su saldo declarado.
    const netWorth = context === "me" ? (balance === null ? null : shiftBand(balance, fixedPart))
      : anything ? { low: fixedPart, high: fixedPart } : null;
    const goalContributions = context === "me" ? [
      forecastShare({ month, today, viewer: input.viewer, members: input.members, occurrences: input.occurrences, versions: input.versions, credits: [], goals: input.goals }).scheduledContributions,
      sum(toShared.flatMap(a => contributionDates(a, today, end)).filter(d => inMonth(d.date, month)).map(d => d.amount)),
    ].filter((x): x is bigint => x !== null) : [];

    return {
      month, lines, flow, balance, debts, debtTotal,
      otherDebts: constants.otherDebts, otherAccounts: constants.otherAccounts, assets, assetTotal, investments: invested, netWorth,
      earmarked: sum(goals.goals.map(g => g.balances[index]!)),
      commitments: b2(lines.filter(l => l.direction === "out").map(l => l.amount)),
      contributedToUs: contributed,
      yourShare: couple ? yourShare(input, months, month, runs, sum(goalContributions)) : null,
    };
  });

  // ---------------------------------------------------------------------------------------------- Después del horizonte
  const linked = linkedRuleIds(input.credits);
  const later = adjustOccurrences(input.commitments.filter(c => c.rule.context === context && !linked.has(c.rule.ruleId)).flatMap(c => c.occurrences),
    input.versions, adjustments, context, today).occurrences;
  const afterHorizon: AfterHorizon[] = [];
  for (const ruleId of [...new Set(later.map(o => o.ruleId))].sort()) {
    const rest = later.filter(o => o.ruleId === ruleId && isUnresolved(o) && o.plannedDate > end);
    if (rest.length === 0) continue;
    afterHorizon.push({ ref: ruleId, source: "recurrence", count: rest.length, amount: b2(rest.map(o => o.amount)), lastDate: rest.map(o => o.plannedDate).sort().at(-1)! });
  }
  for (const n of added) {
    const rest = n.bounded ? n.items.filter(i => i.date > end) : [];
    if (rest.length > 0) afterHorizon.push({ ref: n.a.id, source: "adjustment", count: rest.length, amount: b2(rest.map(i => i.amount)), lastDate: rest.at(-1)!.date });
  }

  const summaries = runs.filter(r => r.context === context || r.cut !== null).map(r => creditSummary(r, today, end)).sort(byId(c => c.creditId));
  const clipped = runs.flatMap(r => r.clipped).sort(byId(c => c.adjustmentId));

  return {
    algorithmVersion: PROJECTION_ALGORITHM_VERSION,
    context,
    horizonMonths,
    startPoint: start,
    months: rows,
    goals: goals.goals,
    credits: summaries,
    outsideBase: outsideBase.sort(byId(o => `${o.date}|${o.ruleId}`)),
    afterHorizon,
    adjustments: all.map(a => ({ id: a.id, status: isExpired(a, today) ? "expired" : applied.has(a.id) ? "applied" : "no_effect" })),
    alerts: [
      ...startPointAlerts(context, start),
      ...(context === "me" && assumptions.otherExpenses.kind === "none" ? [{ code: "no_other_expenses" as const }] : []),
      ...balanceAlerts(rows),
      ...severalOneOffAlerts(rows, adjustments),
      ...markAlerts({ context, items: input.items, occurrences: occurrences.filter(o => o.plannedDate <= end && o.plannedDate >= monthBounds(months[0]!).first), marks: input.marks, linkedRules: linked }),
      ...clipped.map(c => ({ code: "prepayment_clipped" as const, ...c })),
    ],
    assumptions: { otherExpenses: assumptions.otherExpenses, includePartnerShare: assumptions.includePartnerShare, startGroups: assumptions.startGroups },
  };
}

/** En Yo, lo de Nosotros en su bloque aparte, que nunca se suma a lo propio (FR-082). Sale de la base de Nosotros. */
function yourShare(input: ProjectionInput, months: readonly string[], month: string, runs: readonly CreditRun[], goalContributions: bigint | null): YourShareMonth {
  const assets = assetValues({ items: input.items, context: "us", today: input.today, months, month, occurrences: input.occurrences, marks: input.marks, adjustments: [] });
  const items = viewerItemShares(input.items, assets, input.viewer, input.today);
  const credits = runs.filter(r => r.context === "us" && r.credit!.shares !== null).flatMap(r => {
    const balance = balanceAt(r, lastDay(month));
    if (balance === null) return [];
    return [{ creditId: r.id, balance, mine: creditShares(balance, r.credit!.shares!).find(s => s.userId === input.viewer)?.amount ?? 0n }];
  });
  return { accounts: items.accounts, assets: items.assets, otherDebts: items.otherDebts, credits, goalContributions };
}
