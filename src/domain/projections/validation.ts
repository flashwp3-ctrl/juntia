// 012 · T003 · Las reglas de guardar un escenario (FR-061, FR-066, FR-069; data-model.md). Espejo para la interfaz y para
// el mensaje de la acción: la autoridad de aceptar o rechazar una escritura es la base (PR A, pgTAP). La fecha, las
// referencias y los campos se validan SOLO en los ajustes nuevos o cambiados; uno sin cambios se conserva tal cual.
import type { FlowContext } from "../cash-flow/types";
import { MAX_TERM_MONTHS, MAX_RATE_EA_MILLIONTHS } from "../credits";
import { MAX_COP_PESOS } from "../money";
import { MAX_HORIZON_MONTHS } from "./base";
import type { Adjustment, AdjustmentKind, OtherExpenses, Scenario } from "./types";

export const MAX_ADJUSTMENTS = 30;
export const ADJUSTMENT_KINDS_BY_CONTEXT: Readonly<Record<FlowContext, readonly AdjustmentKind[]>> = {
  me: ["income_change", "income_new", "income_include_conditional", "expense_once", "expense_monthly", "credit_extra_payment",
    "credit_hypothetical", "goal_contribution", "asset_value", "invest", "base_override"],
  us: ["expense_once", "expense_monthly", "credit_extra_payment", "credit_hypothetical", "goal_contribution", "asset_value"],
};

type Ref = Readonly<{ id: string; context: FlowContext }>;
/** Los elementos que quien guarda puede leer. */
export type ReferenceCatalog = Readonly<{ rules: readonly Ref[]; credits: readonly Ref[]; goals: readonly Ref[]; items: readonly Ref[] }>;
export type ViolationCode =
  | "invalid_name" | "invalid_horizon" | "too_many_adjustments" | "kind_not_allowed" | "not_found" | "date_past" | "invalid_date"
  | "invalid_amount" | "invalid_rate" | "invalid_installments" | "invalid_label" | "invalid_override" | "invalid_share"
  | "overlap" | "duplicate_date" | "monthly_prepayment_duplicate";
export type Violation = Readonly<{ code: ViolationCode; adjustmentId: string | null }>;

const canonical = (a: Adjustment) => JSON.stringify(Object.entries(a).filter(([k]) => k !== "position").sort(([x], [y]) => (x < y ? -1 : 1)),
  (_k, v) => (typeof v === "bigint" ? `${v}n` : v));

const money = (x: bigint) => x > 0n && x <= MAX_COP_PESOS;
const amountOk = (a: OtherExpenses, allowZero: boolean) =>
  a.kind === "none" ? true : a.kind === "fixed" ? money(a.amount) || (allowZero && a.amount === 0n) : money(a.min) && money(a.max) && a.min < a.max;
const integer = (x: number, min: number, max: number) => Number.isInteger(x) && x >= min && x <= max;
const label = (x: string | null) => x !== null && x.trim().length >= 1 && x.trim().length <= 60;

function fieldCodes(a: Adjustment, context: FlowContext): ViolationCode[] {
  const out: ViolationCode[] = [];
  const need = (ok: boolean, code: ViolationCode) => { if (!ok && !out.includes(code)) out.push(code); };
  if ("endsOn" in a && a.endsOn !== null) need(a.endsOn >= a.startsOn, "invalid_date");
  if ("shareFirstMemberBp" in a && a.shareFirstMemberBp !== null) need(context === "us" && integer(a.shareFirstMemberBp, 0, 10_000), "invalid_share");
  switch (a.kind) {
    case "income_change": need(a.amount === 0n || money(a.amount), "invalid_amount"); break;
    case "income_new":
      need(label(a.label), "invalid_label");
      need(amountOk(a.amount, false), "invalid_amount");
      if (a.installments !== null) need(integer(a.installments, 1, MAX_TERM_MONTHS), "invalid_installments");
      break;
    case "income_include_conditional": if (a.amount !== null) need(money(a.amount), "invalid_amount"); break;
    case "expense_once":
      need(label(a.label), "invalid_label");
      need(money(a.amount), "invalid_amount");
      if (a.installments !== null) need(integer(a.installments, 2, 60), "invalid_installments");
      break;
    case "expense_monthly":
      if (a.ruleId === null) need(label(a.label), "invalid_label");
      need(amountOk(a.amount, a.ruleId !== null), "invalid_amount");
      // Cambiar o quitar uno registrado va «desde» y «hasta» (FR-061): el número de cuotas no significa nada.
      if (a.installments !== null) need(a.ruleId === null && integer(a.installments, 1, MAX_TERM_MONTHS), "invalid_installments");
      break;
    case "credit_extra_payment": need(money(a.amount), "invalid_amount"); break;
    case "credit_hypothetical":
      need(money(a.amount), "invalid_amount");
      need(integer(a.rateEaMillionths, 0, MAX_RATE_EA_MILLIONTHS), "invalid_rate");
      need(integer(a.installments, 1, MAX_TERM_MONTHS), "invalid_installments");
      break;
    case "goal_contribution":
      need(money(a.amount), "invalid_amount");
      if (a.goalId === null) { need(label(a.label), "invalid_label"); need(a.goalTarget !== null && money(a.goalTarget), "invalid_amount"); }
      else need(a.goalTarget === null, "invalid_amount");
      if (a.installments !== null) need(integer(a.installments, 1, MAX_TERM_MONTHS), "invalid_installments");
      break;
    case "asset_value":
    case "invest":
      // El valor de un bien puede pasar del tope de las metas, como en la 010.
      need(a.kind === "asset_value" ? a.amount > 0n : money(a.amount), "invalid_amount");
      if (a.kind === "asset_value" && a.itemId === null) need(label(a.label), "invalid_label");
      if (a.rateEaMillionths !== null) need(integer(a.rateEaMillionths, 0, MAX_RATE_EA_MILLIONTHS), "invalid_rate");
      break;
    case "base_override":
      need(a.otherExpenses !== null || a.includePartnerShare !== null, "invalid_override");
      if (a.otherExpenses !== null) need(amountOk(a.otherExpenses, false), "invalid_amount");
      break;
  }
  return out;
}

/** ¿Apunta a algo que este escenario puede tocar? El mismo resultado para lo ajeno que para lo inexistente (FR-066). */
function referenceOk(a: Adjustment, context: FlowContext, catalog: ReferenceCatalog): boolean {
  const target = a.kind === "credit_extra_payment" ? { list: catalog.credits, id: a.creditId, shared: true }
    : a.kind === "goal_contribution" ? { list: catalog.goals, id: a.goalId, shared: true }
      : a.kind === "asset_value" ? { list: catalog.items, id: a.itemId, shared: false }
        : a.kind === "income_change" || a.kind === "income_include_conditional" || a.kind === "expense_monthly" ? { list: catalog.rules, id: a.ruleId, shared: false }
          : null;
  if (target === null || target.id === null) return true;
  return target.list.some(r => r.id === target.id && (r.context === context || (context === "me" && target.shared)));
}

const ruleOf = (a: Adjustment) => (a.kind === "income_change" || a.kind === "income_include_conditional" || a.kind === "expense_monthly" ? a.ruleId : null);
const endOf = (a: Adjustment) => ("endsOn" in a && a.endsOn !== null ? a.endsOn : "9999-12-31");

/** Dos ajustes sobre lo mismo (FR-061; E1f). */
function pairCode(a: Adjustment, b: Adjustment): ViolationCode | null {
  if (ruleOf(a) !== null && ruleOf(a) === ruleOf(b)) return a.startsOn <= endOf(b) && b.startsOn <= endOf(a) ? "overlap" : null;
  if (a.kind === "base_override" && b.kind === "base_override") {
    const same = (a.otherExpenses !== null && b.otherExpenses !== null) || (a.includePartnerShare !== null && b.includePartnerShare !== null);
    return same && a.startsOn === b.startsOn ? "duplicate_date" : null;
  }
  if (a.kind === "asset_value" && b.kind === "asset_value") return a.itemId !== null && a.itemId === b.itemId && a.startsOn === b.startsOn ? "duplicate_date" : null;
  if (a.kind === "credit_extra_payment" && b.kind === "credit_extra_payment") {
    return a.creditId === b.creditId && a.frequency === "monthly" && b.frequency === "monthly" ? "monthly_prepayment_duplicate" : null;
  }
  return null;
}

export function validateScenario(input: Readonly<{
  context: FlowContext; today: string; catalog: ReferenceCatalog; previous: Scenario | null; next: Scenario;
}>): Violation[] {
  const { context, today, next } = input;
  const out: Violation[] = [];
  const add = (code: ViolationCode, adjustmentId: string | null = null) => out.push({ code, adjustmentId });
  if (!label(next.name)) add("invalid_name");
  if (!integer(next.horizonMonths, 1, MAX_HORIZON_MONTHS)) add("invalid_horizon");
  if (next.adjustments.length > MAX_ADJUSTMENTS) add("too_many_adjustments");
  const saved = new Map((input.previous?.adjustments ?? []).map(a => [a.id, canonical(a)]));
  const changed = new Set(next.adjustments.filter(a => saved.get(a.id) !== canonical(a)).map(a => a.id));
  for (const a of next.adjustments) {
    if (!ADJUSTMENT_KINDS_BY_CONTEXT[context].includes(a.kind)) add("kind_not_allowed", a.id);
    if (!changed.has(a.id)) continue;
    for (const code of fieldCodes(a, context)) add(code, a.id);
    if (a.startsOn < today) add("date_past", a.id);
    if (!referenceOk(a, context, input.catalog)) add("not_found", a.id);
  }
  next.adjustments.forEach((b, j) => {
    for (const a of next.adjustments.slice(0, j)) {
      if (!changed.has(a.id) && !changed.has(b.id)) continue;
      const code = pairCode(a, b);
      if (code !== null) add(code, b.id);
    }
  });
  return out;
}
