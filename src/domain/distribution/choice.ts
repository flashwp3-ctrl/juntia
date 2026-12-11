// 008 · T025 · Vocabulario de `choice` (research R15; M-5; ADR-021 §5.4, §7.2): propio del historial y de la exportación,
// biyectivo con `op` y distinto de sus literales. Es la misma tabla que el `case` de public.distribution_history.
import type { Op } from "./resolve";

export const OPS = ["create", "from_this_month", "only_this_month", "future_adjustment", "clear_adjustment", "review_base"] as const satisfies readonly Op[];
export const CHOICES = ["first_distribution", "from_now_on", "this_month_only", "one_future_month", "adjustment_removed", "base_reviewed"] as const;
export type Choice = (typeof CHOICES)[number];

const BY_OP: Readonly<Record<Op, Choice>> = {
  create: "first_distribution",
  from_this_month: "from_now_on",
  only_this_month: "this_month_only",
  future_adjustment: "one_future_month",
  clear_adjustment: "adjustment_removed",
  review_base: "base_reviewed",
};
const BY_CHOICE = Object.fromEntries(Object.entries(BY_OP).map(([op, choice]) => [choice, op])) as Readonly<Record<Choice, Op>>;

export function choiceFromOp(op: Op): Choice {
  const choice = Object.hasOwn(BY_OP, op) ? BY_OP[op] : undefined;
  if (choice === undefined) throw new RangeError("unknownDistributionOp");
  return choice;
}
export function opFromChoice(choice: Choice): Op {
  const op = Object.hasOwn(BY_CHOICE, choice) ? BY_CHOICE[choice] : undefined;
  if (op === undefined) throw new RangeError("unknownDistributionChoice");
  return op;
}
