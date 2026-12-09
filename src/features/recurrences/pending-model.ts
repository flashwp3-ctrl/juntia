// 007 PR B1 · T089 · El modelo de «Por confirmar» (07·7a), sin React: lo usan el servidor (pending-load.ts), su Server Action y la
// lista. Ninguna regla nueva: el estado, el orden y el cursor son los de recurring_pending (research R10); aquí solo se arma cada
// fila con su regla para abrir las hojas de A2b.
import type { OccurrenceTransport } from "@/lib/db/recurrences";
import { conditionOf, occurrenceView, targetOf, type OccurrenceTarget, type OccurrenceView, type RuleView, type VersionConditions } from "./model";

/** R10: páginas de 30 por cursor (planned_date, rule_id, position). */
export const PENDING_PAGE = 30;

export type PendingCursor = { plannedDate: string; ruleId: string; position: number };
export type PendingItem = {
  view: OccurrenceView;
  /**
   * Lo que la hoja de confirmar necesita. Solo con los datos de la regla cuando la instancia está fijada en su versión vigente; si
   * no, `null`, y la fila lleva al detalle, que lee todas las versiones (FR-012a).
   */
  target: OccurrenceTarget | null;
  ruleState: RuleView["state"] | null;
  /** Un aporte cuya meta ya no está activa no se confirma (FR-034a; 07·12f): se vincula. */
  goalClosed: boolean;
};
export type PendingPage = { items: PendingItem[]; next: PendingCursor | null };
/** El recuento autorizado de recurring_pending_counts: `own` solo en Yo (FR-050). */
export type PendingCounts = { own?: number; couple: number };

/**
 * `goalStatus`: el estado de la meta del aporte, o `undefined` si no hay meta o no se sabe (como en el detalle). `history`: la
 * condición de cada versión anterior de las reglas que la necesitan (F161-1); una instancia de otra versión muestra la de SU
 * versión, nunca la de la vigente (condición histórica, corregida en el PR de la solución de T093).
 */
export function pendingItem(o: OccurrenceTransport, rule: RuleView | undefined, goalStatus: string | null | undefined, history: VersionConditions = new Map()): PendingItem | null {
  const view = occurrenceView(o, { condition: conditionOf(o, rule, history), archived: rule?.state === "archived", withName: true });
  if (!view || view.state !== "pending") return null;
  const target = rule && rule.currentVersionNo === o.version_no ? targetOf(view, { rule, versions: [] }) : null;
  const goalClosed = o.kind === "goal_contribution" && goalStatus !== undefined && goalStatus !== "active";
  return { view, target, ruleState: rule?.state ?? null, goalClosed };
}

/**
 * Una página a partir de las filas leídas con `PENDING_PAGE + 1` de límite: la fila de más solo dice que hay otra página. El
 * cursor es la última fila mostrada, en el orden del servidor.
 */
export function pendingPageOf(rows: readonly OccurrenceTransport[], rules: ReadonlyMap<string, RuleView>, goals: ReadonlyMap<string, string>,
  history: VersionConditions = new Map()): PendingPage {
  const shown = rows.slice(0, PENDING_PAGE);
  const last = shown.at(-1);
  const items = shown.map((o) => pendingItem(o, rules.get(o.rule_id), o.goal_id ? goals.get(o.goal_id) : undefined, history)).filter((x): x is PendingItem => x !== null);
  return { items, next: rows.length > PENDING_PAGE && last ? { plannedDate: last.planned_date, ruleId: last.rule_id, position: last.position } : null };
}

/** Las filas por día, en el orden en que llegan (la más antigua primero). */
export function byDay(items: readonly PendingItem[]): { date: string; items: PendingItem[] }[] {
  const out: { date: string; items: PendingItem[] }[] = [];
  for (const item of items) {
    const last = out.at(-1);
    if (last && last.date === item.view.plannedDate) last.items.push(item);
    else out.push({ date: item.view.plannedDate, items: [item] });
  }
  return out;
}
