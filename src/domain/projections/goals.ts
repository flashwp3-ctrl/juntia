// 012 · T003 · Metas proyectadas (ADR-025 §3; FR-050, FR-051): cada meta por su lado, sin reparto ni prioridad y sin
// rendimiento (DEC-G05). En Yo cuentan los aportes programados propios y los de los ajustes; en Nosotros, solo los de los
// ajustes (los programados de cada uno son privados, ADR-018). Los aportes nunca bajan el saldo.
import { isUnresolved } from "../cash-flow/forecast";
import { flowGoalBalance } from "../cash-flow/liquidity";
import type { FlowContext, FlowOccurrence, Month } from "../cash-flow/types";
import { inMonth, lastDay } from "./base";
import { monthlySeries } from "./scenarios";
import type { Adjustment, GoalProjection, ProjectionGoal } from "./types";

type Contribution = Extract<Adjustment, { kind: "goal_contribution" }>;
type Dated = Readonly<{ date: string; amount: bigint }>;

export function contributionDates(a: Contribution, today: string, until: string): Dated[] {
  const dates = a.frequency === "once"
    ? (a.startsOn >= today ? [a.startsOn] : [])
    : monthlySeries(a.startsOn, { endsOn: a.endsOn, count: a.installments, today, until });
  return dates.map(date => ({ date, amount: a.amount }));
}

export function projectGoals(input: Readonly<{
  context: FlowContext; today: string; months: readonly Month[];
  goals: readonly ProjectionGoal[]; occurrences: readonly FlowOccurrence[]; adjustments: readonly Adjustment[];
}>): { goals: GoalProjection[]; applied: Set<string> } {
  const until = lastDay(input.months.at(-1)!);
  const contributions = input.adjustments.filter((a): a is Contribution => a.kind === "goal_contribution");
  const applied = new Set<string>();
  const project = (id: string, name: string, supposed: boolean, target: bigint, balance: bigint, dated: readonly Dated[]): GoalProjection => {
    const balances = input.months.map(m => dated.filter(d => d.date <= lastDay(m)).reduce((s, d) => s + d.amount, balance));
    const alreadyReached = balance >= target;
    const reached = balances.findIndex(b => b >= target);
    return { id, name, supposed, target, balances, alreadyReached, reachedMonth: alreadyReached || reached < 0 ? null : input.months[reached]! };
  };
  const out: GoalProjection[] = [];
  const goals = input.goals.filter(g => g.context === input.context && g.status !== "archived");
  for (const g of goals) {
    const scheduled = input.context !== "me" ? [] : input.occurrences
      .filter(o => o.context === "me" && o.kind === "goal_contribution" && o.goalId === g.id && isUnresolved(o)
        && input.months.some(m => inMonth(o.plannedDate, m)))
      .map(o => ({ date: o.plannedDate, amount: o.amount.kind === "fixed" ? o.amount.amount : 0n }));
    const added = contributions.filter(a => a.goalId === g.id).flatMap(a => { applied.add(a.id); return contributionDates(a, input.today, until); });
    out.push(project(g.id, g.name, false, g.target, flowGoalBalance(g), [...scheduled, ...added]));
  }
  for (const a of contributions.filter(x => x.goalId === null)) {
    applied.add(a.id);
    out.push(project(a.id, a.label!, true, a.goalTarget!, 0n, contributionDates(a, input.today, until)));
  }
  return { goals: out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)), applied };
}
