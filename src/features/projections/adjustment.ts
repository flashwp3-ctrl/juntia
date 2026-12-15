// 012 PR B · T023 y T030 (FR-061, FR-066; R11): los ajustes de un escenario, del borrador del cliente al servidor.
// En el cliente los importes son `bigint` (pesos enteros) y nunca pasan por `number`; para cruzar la Server Action se
// codifican como texto, como en la 011, y el servidor los vuelve a `Adjustment` antes de escribir. Aquí no hay React.
import type { Adjustment, AdjustmentKind, Amount, OtherExpenses } from "@/domain/projections";
import type { FlowContext } from "@/domain/cash-flow/types";

export type EncodedAmount = Readonly<{ kind: "fixed"; amount: string }> | Readonly<{ kind: "range"; min: string; max: string }>;
export type EncodedOtherExpenses = Readonly<{ kind: "none" }> | EncodedAmount;

/** El ajuste que viaja a la acción: los importes, en pesos como texto. */
export type EncodedAdjustment =
  | { id: string; position: number; kind: "income_change"; startsOn: string; ruleId: string; amount: string; endsOn: string | null }
  | { id: string; position: number; kind: "income_new"; startsOn: string; label: string; amount: EncodedAmount; frequency: "once" | "monthly"; endsOn: string | null; installments: number | null }
  | { id: string; position: number; kind: "income_include_conditional"; startsOn: string; ruleId: string; amount: string | null; endsOn: string | null }
  | { id: string; position: number; kind: "expense_once"; startsOn: string; label: string; amount: string; installments: number | null; shareFirstMemberBp: number | null }
  | { id: string; position: number; kind: "expense_monthly"; startsOn: string; ruleId: string | null; label: string | null; amount: EncodedAmount; endsOn: string | null; installments: number | null; shareFirstMemberBp: number | null }
  | { id: string; position: number; kind: "credit_extra_payment"; startsOn: string; creditId: string; amount: string; frequency: "once" | "monthly"; creditMode: "term" | "payment" }
  | { id: string; position: number; kind: "credit_hypothetical"; startsOn: string; label: string; amount: string; rateEaMillionths: number; installments: number; shareFirstMemberBp: number | null }
  | { id: string; position: number; kind: "goal_contribution"; startsOn: string; goalId: string | null; label: string | null; goalTarget: string | null; amount: string; frequency: "once" | "monthly"; endsOn: string | null; installments: number | null }
  | { id: string; position: number; kind: "asset_value"; startsOn: string; itemId: string | null; label: string | null; amount: string; rateEaMillionths: number | null }
  | { id: string; position: number; kind: "invest"; startsOn: string; amount: string; rateEaMillionths: number | null }
  | { id: string; position: number; kind: "base_override"; startsOn: string; otherExpenses: EncodedOtherExpenses | null; includePartnerShare: boolean | null };

const amountOut = (a: Amount): EncodedAmount =>
  a.kind === "fixed" ? { kind: "fixed", amount: a.amount.toString() } : { kind: "range", min: a.min.toString(), max: a.max.toString() };
const expensesOut = (a: OtherExpenses): EncodedOtherExpenses => (a.kind === "none" ? { kind: "none" } : amountOut(a));

/** Un ajuste del dominio, con sus importes en texto para cruzar a la acción. */
export function encodeAdjustment(a: Adjustment): EncodedAdjustment {
  const base = { id: a.id, position: a.position, startsOn: a.startsOn };
  switch (a.kind) {
    case "income_change": return { ...base, kind: a.kind, ruleId: a.ruleId, amount: a.amount.toString(), endsOn: a.endsOn };
    case "income_new": return { ...base, kind: a.kind, label: a.label, amount: amountOut(a.amount), frequency: a.frequency, endsOn: a.endsOn, installments: a.installments };
    case "income_include_conditional": return { ...base, kind: a.kind, ruleId: a.ruleId, amount: a.amount === null ? null : a.amount.toString(), endsOn: a.endsOn };
    case "expense_once": return { ...base, kind: a.kind, label: a.label, amount: a.amount.toString(), installments: a.installments, shareFirstMemberBp: a.shareFirstMemberBp };
    case "expense_monthly": return { ...base, kind: a.kind, ruleId: a.ruleId, label: a.label, amount: amountOut(a.amount), endsOn: a.endsOn, installments: a.installments, shareFirstMemberBp: a.shareFirstMemberBp };
    case "credit_extra_payment": return { ...base, kind: a.kind, creditId: a.creditId, amount: a.amount.toString(), frequency: a.frequency, creditMode: a.creditMode };
    case "credit_hypothetical": return { ...base, kind: a.kind, label: a.label, amount: a.amount.toString(), rateEaMillionths: a.rateEaMillionths, installments: a.installments, shareFirstMemberBp: a.shareFirstMemberBp };
    case "goal_contribution": return { ...base, kind: a.kind, goalId: a.goalId, label: a.label, goalTarget: a.goalTarget === null ? null : a.goalTarget.toString(), amount: a.amount.toString(), frequency: a.frequency, endsOn: a.endsOn, installments: a.installments };
    case "asset_value": return { ...base, kind: a.kind, itemId: a.itemId, label: a.label, amount: a.amount.toString(), rateEaMillionths: a.rateEaMillionths };
    case "invest": return { ...base, kind: a.kind, amount: a.amount.toString(), rateEaMillionths: a.rateEaMillionths };
    case "base_override": return { ...base, kind: a.kind, otherExpenses: a.otherExpenses === null ? null : expensesOut(a.otherExpenses), includePartnerShare: a.includePartnerShare };
  }
}

/** Lo contrario, en el servidor: el ajuste tal como lo espera el dominio y `projection_save_scenario`. */
export function decodeAdjustment(e: EncodedAdjustment): Adjustment {
  const base = { id: e.id, position: e.position, startsOn: e.startsOn };
  const amountIn = (a: EncodedAmount): Amount =>
    a.kind === "fixed" ? { kind: "fixed", amount: BigInt(a.amount) } : { kind: "range", min: BigInt(a.min), max: BigInt(a.max) };
  const expensesIn = (a: EncodedOtherExpenses): OtherExpenses => (a.kind === "none" ? { kind: "none" } : amountIn(a));
  switch (e.kind) {
    case "income_change": return { ...base, kind: e.kind, ruleId: e.ruleId, amount: BigInt(e.amount), endsOn: e.endsOn };
    case "income_new": return { ...base, kind: e.kind, label: e.label, amount: amountIn(e.amount), frequency: e.frequency, endsOn: e.endsOn, installments: e.installments };
    case "income_include_conditional": return { ...base, kind: e.kind, ruleId: e.ruleId, amount: e.amount === null ? null : BigInt(e.amount), endsOn: e.endsOn };
    case "expense_once": return { ...base, kind: e.kind, label: e.label, amount: BigInt(e.amount), installments: e.installments, shareFirstMemberBp: e.shareFirstMemberBp };
    case "expense_monthly": return { ...base, kind: e.kind, ruleId: e.ruleId, label: e.label, amount: amountIn(e.amount), endsOn: e.endsOn, installments: e.installments, shareFirstMemberBp: e.shareFirstMemberBp };
    case "credit_extra_payment": return { ...base, kind: e.kind, creditId: e.creditId, amount: BigInt(e.amount), frequency: e.frequency, creditMode: e.creditMode };
    case "credit_hypothetical": return { ...base, kind: e.kind, label: e.label, amount: BigInt(e.amount), rateEaMillionths: e.rateEaMillionths, installments: e.installments, shareFirstMemberBp: e.shareFirstMemberBp };
    case "goal_contribution": return { ...base, kind: e.kind, goalId: e.goalId, label: e.label, goalTarget: e.goalTarget === null ? null : BigInt(e.goalTarget), amount: BigInt(e.amount), frequency: e.frequency, endsOn: e.endsOn, installments: e.installments };
    case "asset_value": return { ...base, kind: e.kind, itemId: e.itemId, label: e.label, amount: BigInt(e.amount), rateEaMillionths: e.rateEaMillionths };
    case "invest": return { ...base, kind: e.kind, amount: BigInt(e.amount), rateEaMillionths: e.rateEaMillionths };
    case "base_override": return { ...base, kind: e.kind, otherExpenses: e.otherExpenses === null ? null : expensesIn(e.otherExpenses), includePartnerShare: e.includePartnerShare };
  }
}

/** Los nombres visibles de los once tipos (12·2h y 12·2i); el orden es el de la lista cerrada de FR-061. */
export const ADJUSTMENT_KINDS: readonly AdjustmentKind[] = [
  "income_change", "income_new", "income_include_conditional", "expense_once", "expense_monthly", "credit_extra_payment",
  "credit_hypothetical", "goal_contribution", "asset_value", "invest", "base_override",
];

/** ¿Este tipo se puede añadir en el contexto? (FR-061, matriz por contexto). */
export function kindAllowed(kind: AdjustmentKind, context: FlowContext): boolean {
  return context === "me" || !(kind === "income_change" || kind === "income_new" || kind === "income_include_conditional" || kind === "invest" || kind === "base_override");
}

/** Lo que apunta el ajuste, para casar los estados «sin efecto» y «ya pasó» con su fila (FR-066, FR-069). */
export const ADJUSTMENT_STATUS = { applied: "applied", noEffect: "no_effect", expired: "expired" } as const;
