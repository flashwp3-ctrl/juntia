// 007 PR A2a · Lo que llega a las Server Actions de Recurrentes viene del navegador y no se cree (como shared-payload.ts): se
// comprueba la forma de cada campo y se construye la versión que espera `create_recurring_rule` (importes en unidades menores
// como texto). Las partes de un gasto de la pareja se calculan aquí con `splitAmount` y el orden de ingreso a la pareja, sobre el
// importe o sobre el máximo del rango (como la base, que las vuelve a validar con JT110). La validación definitiva es la de la
// base (JT407, JT202, JT110).
import { splitAmount, type OrderedMember } from "@/domain/allocations";
import { moneyFromPesos } from "@/domain/money";
import { CATEGORY_CATALOG } from "@/domain/transactions";
import type { NewRule } from "@/lib/db/recurrences";
import { CONDITION_MAX, NAME_MAX, type RulePayload } from "./rule-input";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
const PESOS = /^[1-9][0-9]{0,8}$/;
const PART_PESOS = /^(0|[1-9][0-9]{0,8})$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const isKey = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const minor = (pesos: string) => (BigInt(pesos) * 100n).toString();
const isExpenseCategory = (v: unknown) => typeof v === "string" && CATEGORY_CATALOG.some(({ id, kind }) => id === v && kind === "expense");

/** El día según la unidad (contracts/db-api.md): mes → ref_day, semana → weekday, quincena → semimonth_days. */
function dayOf(unit: unknown, day: unknown): Record<string, unknown> | null | undefined {
  if (unit === "day" || unit === "once") return day === null ? null : undefined;
  if (!isObject(day)) return undefined;
  if (unit === "month") return isInt(day.ref_day, 1, 31) ? { ref_day: day.ref_day } : undefined;
  if (unit === "week") return isInt(day.weekday, 1, 7) ? { weekday: day.weekday } : undefined;
  if (unit === "semimonth") {
    const d = day.semimonth_days;
    return Array.isArray(d) && d.length === 2 && isInt(d[0], 1, 15) && isInt(d[1], 16, 31) ? { semimonth_days: [d[0], d[1]] } : undefined;
  }
  return undefined;
}

/** La frecuencia de una regla (crear y «Cambiar frecuencia»). `undefined` si algo no tiene forma. */
export function parseFrequency(raw: Record<string, unknown>) {
  const { unit, interval, startDate, endDate, occurrenceCount } = raw;
  if (!["once", "day", "week", "month", "semimonth"].includes(unit as string)) return undefined;
  if (!isInt(interval, 1, 120) || ((unit === "once" || unit === "semimonth") && interval !== 1)) return undefined;
  if (typeof startDate !== "string" || !DATE.test(startDate)) return undefined;
  if (endDate !== null && (typeof endDate !== "string" || !DATE.test(endDate) || endDate < startDate)) return undefined;
  if (occurrenceCount !== null && !isInt(occurrenceCount, 1, 100_000)) return undefined;
  if (endDate !== null && occurrenceCount !== null) return undefined;
  if (unit === "once" && (endDate !== null || occurrenceCount !== null)) return undefined;
  const day = dayOf(unit, raw.day);
  if (day === undefined) return undefined;
  return { unit: unit as NewRule["unit"], interval, startDate, day, endDate: endDate as string | null, occurrenceCount: occurrenceCount as number | null };
}

/** La versión 1 de una regla nueva: nombre, importe, certeza, categoría, pagador y reparto, responsable y modo del aporte. */
export function parseRulePayload(input: unknown, members: readonly OrderedMember[] | null): ({ idempotencyKey: string } & NewRule) | null {
  if (!isObject(input) || !isKey(input.idempotencyKey)) return null;
  const p = input as Partial<RulePayload> & Record<string, unknown>;
  const kind = p.kind;
  if (kind !== "expense" && kind !== "income" && kind !== "goal_contribution") return null;
  if (p.context !== "me" && p.context !== "us") return null;
  if (p.context === "us" && kind !== "expense") return null;
  if ((kind === "goal_contribution") !== isKey(p.goalId) || (kind !== "goal_contribution" && p.goalId !== null)) return null;
  const frequency = parseFrequency(p);
  if (!frequency) return null;
  if (typeof p.name !== "string") return null;
  const name = p.name.trim();
  if (name === "" || [...name].length > NAME_MAX) return null;

  const a = p.amount as Record<string, unknown> | undefined;
  if (!isObject(a)) return null;
  let amount: Record<string, string | null>;
  if (a.kind === "fixed" && typeof a.pesos === "string" && PESOS.test(a.pesos)) amount = { amount_kind: "fixed", amount_minor: minor(a.pesos), amount_min_minor: null, amount_max_minor: null };
  else if (a.kind === "range" && typeof a.minPesos === "string" && typeof a.maxPesos === "string" && PESOS.test(a.minPesos) && PESOS.test(a.maxPesos)
    && BigInt(a.minPesos) < BigInt(a.maxPesos)) amount = { amount_kind: "range", amount_minor: null, amount_min_minor: minor(a.minPesos), amount_max_minor: minor(a.maxPesos) };
  else if (a.kind === "unknown") amount = { amount_kind: "unknown", amount_minor: null, amount_min_minor: null, amount_max_minor: null };
  else return null;

  const version: Record<string, unknown> = { name, ...amount, income_type: null, certainty: null, condition_text: null, category_id: null,
    payer_user_id: null, split_mode: null, split_percents: null, parts: null, responsible_user_id: null, funding_mode: null };
  if (kind === "expense") {
    if (!isExpenseCategory(p.categoryId) || amount.amount_kind === "unknown") return null;
    version.category_id = p.categoryId;
  } else if (p.categoryId !== null) return null;
  if (kind === "income") {
    if (p.incomeType !== "usual" && p.incomeType !== "extraordinary") return null;
    if (p.certainty !== "fixed" && p.certainty !== "estimated" && p.certainty !== "conditional") return null;
    if ((p.certainty === "fixed" && amount.amount_kind !== "fixed") || (p.certainty === "estimated" && amount.amount_kind !== "range")) return null;
    version.income_type = p.incomeType;
    version.certainty = p.certainty;
    if (p.certainty === "conditional") {
      if (typeof p.condition !== "string" || p.condition.trim() === "" || [...p.condition.trim()].length > CONDITION_MAX) return null;
      version.condition_text = p.condition.trim();
    } else if (p.condition !== null) return null;
  } else if (p.incomeType !== null || p.certainty !== null || p.condition !== null) return null;
  if (kind === "goal_contribution") {
    if (amount.amount_kind !== "fixed" || (p.fundingMode !== "reserved" && p.fundingMode !== "transferred_declared")) return null;
    version.funding_mode = p.fundingMode;
  } else if (p.fundingMode !== null) return null;

  if (p.context === "us") {
    const s = p.shared as Record<string, unknown> | undefined;
    if (!isObject(s) || !members || members.length !== 2) return null;
    const ids = members.map((m) => m.userId);
    if (!ids.includes(s.payerUserId as string)) return null;
    if (s.responsibleUserId !== null && !ids.includes(s.responsibleUserId as string)) return null;
    const base = BigInt((amount.amount_minor ?? amount.amount_max_minor)!) ;
    const total = moneyFromPesos(base / 100n);
    const ordered = [...members].sort((x, y) => x.joinOrder - y.joinOrder);
    let parts;
    try {
      if (s.splitMode === "equal" && s.percentFirst === null && s.partsPesos === null) parts = splitAmount(total, "equal", ordered);
      else if (s.splitMode === "percent" && isInt(s.percentFirst, 0, 100) && s.partsPesos === null) {
        version.split_percents = [s.percentFirst, 100 - s.percentFirst];
        parts = splitAmount(total, "percent", ordered, { [ordered[0]!.userId]: s.percentFirst, [ordered[1]!.userId]: 100 - s.percentFirst });
      } else if (s.splitMode === "amount" && amount.amount_kind === "fixed" && s.percentFirst === null && isObject(s.partsPesos)
        && ids.every((id) => typeof (s.partsPesos as Record<string, unknown>)[id] === "string" && PART_PESOS.test((s.partsPesos as Record<string, string>)[id]!))
        && Object.keys(s.partsPesos).length === 2) {
        const values = Object.fromEntries(ids.map((id) => [id, BigInt((s.partsPesos as Record<string, string>)[id]!) * 100n]));
        parts = splitAmount(total, "amount", ordered, values);
      } else return null;
    } catch {
      return null;
    }
    version.payer_user_id = s.payerUserId;
    version.responsible_user_id = s.responsibleUserId;
    version.split_mode = s.splitMode;
    version.parts = Object.fromEntries(parts.map((x) => [x.userId, x.amount.amountMinor.toString()]));
  } else if (p.shared !== null) return null;

  return { idempotencyKey: input.idempotencyKey as string, kind, context: p.context, goalId: (p.goalId as string | null) ?? null, ...frequency,
    version: withoutNullSplitPercents(version) };
}

/**
 * `create_recurring_rule` (A1) recorre `p_version->'split_percents'` con jsonb_array_elements_text, que falla con un null de
 * JSON (22023). Sin porcentajes, la clave no viaja: la función la lee como nula. Solo se quita el `null` exacto; cualquier otro
 * valor viaja tal cual y lo valida la base (JT407). Lo usan crear y la sucesora de «Cambiar frecuencia» (F147-2).
 */
export function withoutNullSplitPercents<T extends Record<string, unknown>>(version: T): T {
  if (!("split_percents" in version) || version.split_percents !== null) return version;
  const rest: Record<string, unknown> = { ...version };
  delete rest.split_percents;
  return rest as T;
}
