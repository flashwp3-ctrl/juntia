// 007 PR A2a · El borrador de una regla, sin React: de los campos de la hoja (07·2, 07·5) a la frecuencia del servidor, la
// validación de cada campo (con el copy de 07·2f), la vista previa (próximas fechas y el aviso de C-8) y lo que viaja a la
// Server Action. La validación definitiva es la de la base (JT407, JT202, JT110); esta solo evita enviar lo que no puede pasar.
// «Hoy» llega como parámetro (research R18): la hoja lo fija al abrirse.
import { firstPositionAfter, originFor, pendingPreview, plannedDateOf, type Calendar, type DaySpec, type Unit } from "@/domain/recurrences/calendar";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import type { RecurrenceKind } from "@/lib/db/recurrences";

export const NAME_MAX = 60;
export const CONDITION_MAX = 140;
const MAX_PESOS = 999_999_999;

/** FR-009: las frecuencias de la hoja. Trimestral, semestral y anual son mensuales con intervalo 3, 6 y 12. */
export type FrequencyChoice = "month" | "week" | "semimonth" | "quarter" | "half" | "year" | "custom" | "once";
export const FREQUENCIES: readonly FrequencyChoice[] = ["month", "week", "semimonth", "quarter", "half", "year", "custom", "once"];
export type EndMode = "none" | "date" | "count";
export type AmountMode = "fixed" | "range" | "unknown";
export type SplitChoice = "equal" | "percent" | "amount";

export type FrequencyDraft = {
  frequency: FrequencyChoice;
  customUnit: "day" | "week" | "month";
  customInterval: number | null;
  /** Día del mes (mensual, trimestral, semestral, anual y personalizada por meses). */
  day: number | null;
  /** 1 = lunes … 7 = domingo. */
  weekday: number;
  first: number | null;
  /** 31 es «último día». */
  second: number | null;
  start: string;
  endMode: EndMode;
  endDate: string;
  count: number | null;
};

export type RuleDraft = FrequencyDraft & {
  kind: RecurrenceKind;
  context: "me" | "us";
  name: string;
  amountMode: AmountMode;
  amount: number | null;
  min: number | null;
  max: number | null;
  categoryId: string;
  incomeType: "usual" | "extraordinary";
  certainty: "fixed" | "estimated" | "conditional";
  condition: string;
  goalId: string;
  fundingMode: "reserved" | "transferred_declared";
  payerId: string;
  responsibleId: string;
  splitMode: SplitChoice;
  /** El porcentaje de quien entró primero a la pareja (el orden de `couple_members`). */
  percentFirst: number | null;
  parts: Record<string, number | null>;
};

const weekdayOf = (iso: string) => ((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** La hoja vacía de 07·2: «Solo yo» marcado, cada mes el día de hoy, sin fin. */
export function emptyDraft(today: string, context: "me" | "us"): RuleDraft {
  const day = Number(today.slice(8, 10));
  return {
    kind: "expense", context, name: "", amountMode: "fixed", amount: null, min: null, max: null, categoryId: "services",
    incomeType: "usual", certainty: "fixed", condition: "", goalId: "", fundingMode: "reserved", payerId: "", responsibleId: "",
    splitMode: "equal", percentFirst: 50, parts: {},
    frequency: "month", customUnit: "month", customInterval: 2, day, weekday: weekdayOf(today), first: 15, second: 31,
    start: today, endMode: "none", endDate: "", count: null,
  };
}

/** La unidad, el intervalo y el día que guarda el servidor. */
export function frequencyOf(d: FrequencyDraft): { unit: Unit; interval: number; day: DaySpec } {
  switch (d.frequency) {
    case "month": return { unit: "month", interval: 1, day: { ref_day: d.day ?? 1 } };
    case "quarter": return { unit: "month", interval: 3, day: { ref_day: d.day ?? 1 } };
    case "half": return { unit: "month", interval: 6, day: { ref_day: d.day ?? 1 } };
    case "year": return { unit: "month", interval: 12, day: { ref_day: d.day ?? 1 } };
    case "week": return { unit: "week", interval: 1, day: { weekday: d.weekday } };
    case "semimonth": return { unit: "semimonth", interval: 1, day: { semimonth_days: [d.first ?? 1, d.second ?? 31] } };
    case "once": return { unit: "once", interval: 1, day: { once_date: d.start } };
    case "custom": {
      const interval = d.customInterval ?? 1;
      if (d.customUnit === "week") return { unit: "week", interval, day: { weekday: d.weekday } };
      if (d.customUnit === "month") return { unit: "month", interval, day: { ref_day: d.day ?? 1 } };
      return { unit: "day", interval, day: {} };
    }
  }
}

export type FrequencyErrors = Partial<Record<"day" | "interval" | "firstDay" | "secondDay" | "start" | "endDate" | "count", string>>;

export function frequencyErrors(d: FrequencyDraft): FrequencyErrors {
  const e = copy.recurrences.form.errors;
  const out: FrequencyErrors = {};
  const { unit } = frequencyOf(d);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.start)) out.start = e.start;
  if (unit === "month" && (d.day === null || d.day < 1 || d.day > 31)) out.day = e.day;
  if (d.frequency === "custom" && (d.customInterval === null || d.customInterval < 1)) out.interval = e.interval;
  if (unit === "semimonth") {
    if (d.first === null || d.first < 1 || d.first > 15) out.firstDay = e.firstDay;
    if (d.second === null || d.second < 16 || d.second > 31) out.secondDay = e.secondDay;
  }
  if (unit !== "once" && d.endMode === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(d.endDate) || (!out.start && d.endDate < d.start))) out.endDate = e.endDate;
  if (unit !== "once" && d.endMode === "count" && (d.count === null || d.count < 1)) out.count = e.count;
  return out;
}

/** El calendario de la regla todavía sin crear, para la vista previa (el mismo origen que calcula el servidor, §3.1). */
export function calendarOf(d: FrequencyDraft): Calendar | null {
  if (Object.keys(frequencyErrors(d)).length > 0) return null;
  const { unit, interval, day } = frequencyOf(d);
  return {
    unit, interval, origin: originFor(unit, d.start, day), days: [{ ...day, from: 1 }],
    end_date: unit !== "once" && d.endMode === "date" ? d.endDate : null,
    count: unit === "once" ? 1 : d.endMode === "count" ? d.count : null,
  };
}

/**
 * Las próximas `n` posiciones posteriores a hoy (07·2, «Próximas fechas»), dentro de N y de la fecha final. El punto de inicio
 * sale de una búsqueda sobre el calendario (firstPositionAfter), sin recorrer desde el origen ni un tope silencioso (F147-4).
 * `fixed` son las fechas fijadas por posición (P7): mandan sobre la calculada.
 */
export function nextPositions(cal: Calendar, today: string, n = 3, fixed: ReadonlyMap<number, string> = new Map()): { position: number; date: string }[] {
  const out: { position: number; date: string }[] = [];
  const last = cal.unit === "once" ? 1 : cal.count ?? Number.POSITIVE_INFINITY;
  for (let k = firstPositionAfter(cal, today); k <= last && out.length < n; k++) {
    const calculated = plannedDateOf(cal, k);
    if (cal.end_date && calculated > cal.end_date) break;
    out.push({ position: k, date: fixed.get(k) ?? calculated });
  }
  return out;
}
export const nextDates = (cal: Calendar, today: string, n = 3) => nextPositions(cal, today, n).map((x) => x.date);

/** C-8 (research R10): el aviso previo con el número exacto; hasta seis fechas, y con más, la primera y la última. */
export function pastNotice(cal: Calendar, today: string): string | null {
  const p = pendingPreview(cal, today);
  if (p.count === 0) return null;
  const f = copy.recurrences.form;
  return p.dates ? f.past(p.count, p.dates.map(shortDate).join(", ")) : f.pastMany(p.count, shortDate(p.first!), shortDate(p.last!));
}

export type FieldErrors = FrequencyErrors & Partial<Record<"name" | "amount" | "min" | "condition" | "goal" | "percent" | "split", string>>;

export function draftErrors(d: RuleDraft, members: readonly { userId: string }[] | null): FieldErrors {
  const e = copy.recurrences.form.errors;
  const out: FieldErrors = { ...frequencyErrors(d) };
  const name = d.name.trim();
  if (name === "" || [...name].length > NAME_MAX) out.name = e.name;
  const mode = amountModeOf(d);
  const valid = (v: number | null) => v !== null && Number.isInteger(v) && v >= 1 && v <= MAX_PESOS;
  if (mode === "fixed" && !valid(d.amount)) out.amount = e.amount;
  if (mode === "range") {
    if (!valid(d.min) || !valid(d.max)) out.amount = e.amount;
    else if (d.min! >= d.max!) out.min = e.rangeOrder;
  }
  if (d.kind === "income" && d.certainty === "conditional" && (d.condition.trim() === "" || [...d.condition.trim()].length > CONDITION_MAX)) out.condition = e.condition;
  if (d.kind === "goal_contribution" && !d.goalId) out.goal = e.goal;
  if (d.context === "us" && members) {
    if (d.splitMode === "percent" && (d.percentFirst === null || !Number.isInteger(d.percentFirst) || d.percentFirst < 0 || d.percentFirst > 100)) out.percent = e.percent;
    if (d.splitMode === "amount") {
      const total = members.reduce((s, m) => s + (d.parts[m.userId] ?? 0), 0);
      if (mode !== "fixed" || members.some((m) => d.parts[m.userId] === null || d.parts[m.userId] === undefined) || total !== d.amount) out.split = e.split;
    }
  }
  return out;
}

/** ADR-017 §1: gasto fijo o rango; ingreso según su certeza (fijo → fijo, estimado → rango, condicional → cualquiera); aporte fijo. */
export function amountModeOf(d: Pick<RuleDraft, "kind" | "amountMode" | "certainty">): AmountMode {
  if (d.kind === "goal_contribution") return "fixed";
  if (d.kind === "expense") return d.amountMode === "unknown" ? "fixed" : d.amountMode;
  if (d.certainty === "fixed") return "fixed";
  if (d.certainty === "estimated") return "range";
  return d.amountMode;
}

/** Lo que viaja a la Server Action: importes en pesos como texto, nunca un `number` (FR-007). */
export type RulePayload = {
  idempotencyKey: string; kind: RecurrenceKind; context: "me" | "us"; goalId: string | null;
  unit: Unit; interval: number; startDate: string; day: DaySpec | null; endDate: string | null; occurrenceCount: number | null;
  name: string;
  amount: { kind: "fixed"; pesos: string } | { kind: "range"; minPesos: string; maxPesos: string } | { kind: "unknown" };
  categoryId: string | null; incomeType: "usual" | "extraordinary" | null; certainty: "fixed" | "estimated" | "conditional" | null;
  condition: string | null; fundingMode: "reserved" | "transferred_declared" | null;
  shared: { payerUserId: string; responsibleUserId: string | null; splitMode: SplitChoice; percentFirst: number | null; partsPesos: Record<string, string> | null } | null;
};

export function payloadOf(d: RuleDraft, idempotencyKey: string): RulePayload {
  const { unit, interval, day } = frequencyOf(d);
  const mode = amountModeOf(d);
  const amount: RulePayload["amount"] = mode === "fixed" ? { kind: "fixed", pesos: String(d.amount) }
    : mode === "range" ? { kind: "range", minPesos: String(d.min), maxPesos: String(d.max) } : { kind: "unknown" };
  const income = d.kind === "income";
  return {
    idempotencyKey, kind: d.kind, context: d.context, goalId: d.kind === "goal_contribution" ? d.goalId : null,
    unit, interval, startDate: d.start, day: unit === "day" || unit === "once" ? null : day,
    endDate: unit !== "once" && d.endMode === "date" ? d.endDate : null,
    occurrenceCount: unit !== "once" && d.endMode === "count" ? d.count : null,
    name: d.name.trim(), amount, categoryId: d.kind === "expense" ? d.categoryId : null,
    incomeType: income ? d.incomeType : null, certainty: income ? d.certainty : null,
    condition: income && d.certainty === "conditional" ? d.condition.trim() : null,
    fundingMode: d.kind === "goal_contribution" ? d.fundingMode : null,
    shared: d.context === "us" ? {
      payerUserId: d.payerId, responsibleUserId: d.responsibleId || null, splitMode: d.splitMode,
      percentFirst: d.splitMode === "percent" ? d.percentFirst : null,
      partsPesos: d.splitMode === "amount" ? Object.fromEntries(Object.entries(d.parts).map(([id, v]) => [id, String(v ?? 0)])) : null,
    } : null,
  };
}
