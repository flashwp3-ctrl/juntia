// 007 PR B2 · T086/T087 · El modelo del calendario (07·6), sin React: lo usan el servidor (calendar-load.ts) y la vista. Ninguna
// regla nueva: el estado, la fecha y la versión de cada instancia son los de la proyección autorizada (ADR-016; research R4), y el
// total es el de recurring_expense_total (ADR-017 §4), que aquí solo se lee. Lo real no entra: el calendario no muestra
// movimientos sin instancia (FR-044).
import { shiftMonth } from "@/domain/transactions";
import type { OccurrenceTransport } from "@/lib/db/recurrences";
import { occurrenceView, targetOf, type OccurrenceTarget, type OccurrenceView, type RuleView } from "../model";

/** FR-041: por defecto, el mes actual y el siguiente. `?mes=AAAA-MM` elige el primero de los dos. */
export const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
export function firstMonth(param: string | null | undefined, today: string): string {
  return param && MONTH.test(param) ? param : today.slice(0, 7);
}
export const calendarMonths = (first: string): [string, string] => [first, shiftMonth(first, 1)];
/** El último día civil del mes 'AAAA-MM'. */
export function lastDay(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
export const calendarHref = (month: string) => `/plan/recurrentes?vista=calendario&mes=${month}`;

export type CalendarItem = {
  view: OccurrenceView;
  /** Con qué se abren las hojas de A2b. `null` si la instancia está fijada en otra versión: se resuelve en su detalle (FR-012a). */
  target: OccurrenceTarget | null;
  /**
   * FR-043, con la misma regla que el detalle (instance-list.tsx): se confirma, vincula u omite lo por confirmar y, de lo previsto,
   * solo la siguiente instancia de una regla activa (con FR-012b y FR-017, que comprueban las hojas y el servidor).
   */
  actionable: boolean;
  /** Un aporte cuya meta ya no está activa no se confirma (FR-034a; 07·12f): se vincula u omite. */
  goalClosed: boolean;
};

/**
 * F161-1: el texto de la condición de cada versión que no es la vigente, por regla y número de versión. La vista general de las
 * reglas solo trae el de la vigente; el de una versión anterior sale del detalle autorizado (recurring_rule_detail).
 */
export type VersionConditions = ReadonlyMap<string, ReadonlyMap<number, string | null>>;

/** La condición de la versión EFECTIVA de la instancia, nunca la de la vigente si la instancia pertenece a otra. */
export function conditionOf(o: OccurrenceTransport, rule: RuleView | undefined, history: VersionConditions): string | null {
  if (o.certainty !== "conditional" || !rule) return null;
  if (rule.currentVersionNo === o.version_no) return rule.condition;
  return history.get(o.rule_id)?.get(o.version_no) ?? null;
}

/** Las reglas con alguna instancia condicional de otra versión: solo de esas se lee el detalle (una lectura por regla, no por instancia). */
export function rulesNeedingHistory(rows: readonly OccurrenceTransport[], rules: ReadonlyMap<string, RuleView>): string[] {
  const ids = new Set<string>();
  for (const o of rows) {
    const rule = rules.get(o.rule_id);
    if (o.certainty === "conditional" && rule && rule.currentVersionNo !== o.version_no) ids.add(o.rule_id);
  }
  return [...ids];
}

/** Del detalle de una regla, el texto de la condición de cada versión. */
export function versionConditionsOf(versions: readonly (Record<string, unknown> & { version_no: number })[]): Map<number, string | null> {
  return new Map(versions.map((v) => [v.version_no, typeof v.condition_text === "string" ? v.condition_text : null]));
}

export function calendarItem(o: OccurrenceTransport, rule: RuleView | undefined, goalStatus: string | undefined, history: VersionConditions = new Map()): CalendarItem | null {
  const view = occurrenceView(o, { condition: conditionOf(o, rule, history), archived: rule?.state === "archived", withName: true });
  if (!view) return null;
  const actionable = view.state === "pending" || (view.state === "forecast" && rule?.state === "active" && rule.nextPosition === o.position);
  const target = actionable && rule && rule.currentVersionNo === o.version_no ? targetOf(view, { rule, versions: [] }) : null;
  const goalClosed = o.kind === "goal_contribution" && goalStatus !== undefined && goalStatus !== "active";
  return { view, target, actionable, goalClosed };
}

export const itemKey = (i: Pick<CalendarItem, "view">) => `${i.view.ruleId}:${i.view.position}`;

/** Las instancias por día, en el orden de la proyección (fecha, regla, posición). */
export function byDate(items: readonly CalendarItem[]): { date: string; items: CalendarItem[] }[] {
  const out: { date: string; items: CalendarItem[] }[] = [];
  for (const item of items) {
    const last = out.at(-1);
    if (last && last.date === item.view.plannedDate) last.items.push(item);
    else out.push({ date: item.view.plannedDate, items: [item] });
  }
  return out;
}

/** El total de ADR-017 §4 tal como llega, con los importes en centavos como texto (planningMoney). */
export type ExpenseTotalView = {
  includedCount: number; fixedCount: number; fixedMinor: string;
  rangeCount: number; rangeMinMinor: string; rangeMaxMinor: string; unknownCount: number;
};
export function expenseTotalView(raw: Record<string, unknown>): ExpenseTotalView {
  const n = (k: string) => Number(raw[k] ?? 0);
  const s = (k: string) => String(raw[k] ?? "0");
  return {
    includedCount: n("included_count"), fixedCount: n("fixed_count"), fixedMinor: s("fixed_minor"),
    rangeCount: n("range_count"), rangeMinMinor: s("range_min_minor"), rangeMaxMinor: s("range_max_minor"), unknownCount: n("unknown_count"),
  };
}

export type CalendarMonth = {
  month: string;
  items: CalendarItem[];
  /** `null` si su lectura falló: la tarjeta no se pinta y el calendario sigue completo y usable (Q15 (a), `[V]`). */
  total: ExpenseTotalView | null;
  /** Solo en Yo con la pareja activa: cuántas instancias compartidas tiene el mes, aparte y nunca sumadas (FR-050; P2 (a)). */
  couple: number | null;
};

/** Arma los dos meses a partir de las filas de [primer día, último día del segundo mes]. */
export function calendarMonthsOf(first: string, rows: readonly OccurrenceTransport[], rules: ReadonlyMap<string, RuleView>,
  goals: ReadonlyMap<string, string>, totals: readonly (ExpenseTotalView | null)[], coupleRows: readonly OccurrenceTransport[] | null,
  history: VersionConditions = new Map()): CalendarMonth[] {
  return calendarMonths(first).map((month, i) => {
    const inMonth = (o: OccurrenceTransport) => o.planned_date.slice(0, 7) === month;
    const items = rows.filter(inMonth).map((o) => calendarItem(o, rules.get(o.rule_id), o.goal_id ? goals.get(o.goal_id) : undefined, history))
      .filter((x): x is CalendarItem => x !== null);
    const couple = coupleRows ? coupleRows.filter((o) => inMonth(o) && occurrenceView(o, { condition: null, archived: false, withName: false }) !== null).length : null;
    return { month, items, total: totals[i] ?? null, couple };
  });
}
