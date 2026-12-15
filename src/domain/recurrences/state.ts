// 007 · T034 · Estado derivado de una instancia y de su regla (ADR-016 §5, §6.1, §6.4, §8; research R5, R11). Gemela de
// la precedencia escrita una sola vez en public.recurring_occurrences_between. «Hoy» siempre como parámetro.
import { isConsumed, type Pause } from "./calendar";

export type { Pause } from "./calendar";
export type OccurrenceState = "cancelled" | "skipped" | "confirmed" | "pending" | "consumed" | "outside" | "forecast";
export type OccurrenceInput = {
  /** La fecha fijada si la instancia tiene fila; si no, la calculada. */
  plannedDate: string;
  /** La posición pertenece al calendario vigente (N, end_date y regla abierta). */
  inCalendar: boolean;
  /** El historial efectivo de pausas: manuales y goal_inactive derivadas (ADR-018 §3.2). */
  pauses: readonly Pause[];
  facts: { skipped: boolean; cancelled: boolean; link: null | { effectiveActive: boolean } };
};

/** §5: cancelada > omitida > confirmada > pendiente D1 > consumida > fuera > pendiente > prevista. */
export function deriveOccurrenceState(o: OccurrenceInput, today: string): { state: OccurrenceState; reopened: boolean } {
  const f = o.facts;
  if (f.cancelled) return { state: "cancelled", reopened: false };
  if (f.skipped) return { state: "skipped", reopened: false };
  if (f.link?.effectiveActive) return { state: "confirmed", reopened: false };
  if (f.link) return { state: "pending", reopened: true };
  if (isConsumed(o.plannedDate, o.pauses)) return { state: "consumed", reopened: false };
  if (!o.inCalendar) return { state: "outside", reopened: false };
  return { state: o.plannedDate <= today ? "pending" : "forecast", reopened: false };
}

/** Los estados con rótulo propio (GLOSSARY): los que se ven en una lista de instancias. */
export type VisibleState = "forecast" | "pending" | "confirmed" | "skipped" | "cancelled";
export type StateCounts = Record<VisibleState, number>;
/**
 * 007 · M1b (verificación por agentes, 15 dic 2026): cuántas instancias hay en cada estado visible, para el resumen del mes del
 * calendario (07·6a). Solo cuenta: no suma importes. `consumed` y `outside` no tienen rótulo y no se cuentan.
 */
export function countByState(states: Iterable<string>): StateCounts {
  const n: StateCounts = { forecast: 0, pending: 0, confirmed: 0, skipped: 0, cancelled: 0 };
  for (const s of states) if (Object.hasOwn(n, s)) n[s as VisibleState]++;
  return n;
}

export type RuleState = "active" | "paused" | "ended_auto" | "ended_manual" | "archived";
/** §6.1. lastPositionDate: la fecha de la posición N (la fijada si la tiene) o la de una sola fecha. */
export function ruleState(r: { lifecycle: "open" | "ended_manual" | "archived"; hasOpenPause: boolean; lastPositionDate: string | null; endDate: string | null }, today: string): RuleState {
  if (r.lifecycle === "archived") return "archived";
  if (r.lifecycle === "ended_manual") return "ended_manual";
  if ((r.lastPositionDate !== null && r.lastPositionDate <= today) || (r.endDate !== null && today > r.endDate)) return "ended_auto";
  return r.hasOpenPause ? "paused" : "active";
}

/** §6.4: no disponible con la regla finalizada a mano o archivada, ni si la fecha fijada cae en cualquier pausa. */
export function unskipAvailable(o: { lifecycle: "open" | "ended_manual" | "archived"; plannedDate: string; pauses: readonly Pause[] }): boolean {
  return o.lifecycle === "open" && !isConsumed(o.plannedDate, o.pauses);
}

export const CHAIN_LIMIT = 64;
export class ChainTooLongError extends Error {
  readonly code = "occurrenceChainTooLong";
  constructor() { super("occurrenceChainTooLong"); }
}
export type ChainNode = { id: string; active: boolean; movedTo: string | null; restoredBy: string | null };
/**
 * §8: un vínculo a un gasto privado sigue la cadena (moved_to → el compartido; restored_from → el privado restaurado);
 * cualquier otro vínculo es su propio movimiento. Más de 64 pasos: error, nunca truncado (F141-2).
 */
export function effectiveMovement(link: { kind: "private_expense" | "shared_expense" | "income" | "contribution"; id: string }, at: (id: string) => ChainNode): { id: string; active: boolean } {
  let node = at(link.id);
  if (link.kind !== "private_expense") return { id: node.id, active: node.active };
  for (let steps = 1; ; steps++) {
    const next = node.movedTo ?? node.restoredBy;
    if (next === null) return { id: node.id, active: node.active };
    if (steps >= CHAIN_LIMIT) throw new ChainTooLongError();
    node = at(next);
  }
}

/**
 * R11: el último momento ya ocurrido en que la instancia entró a «Por confirmar». Base: el voided_at de la reapertura
 * (D1 o P6) o, si llegó su fecha, el mayor entre el inicio de su día en Bogotá y la creación de la regla; una omisión
 * deshecha posterior la reemplaza. Nunca es una fecha que todavía no llegó.
 */
export function enteredAt(o: { plannedDate: string; ruleCreatedAt: string; reopenedVoidedAt?: string; unskippedAt?: string }, today: string): string | null {
  const iso = (s: string) => new Date(s).toISOString();
  let base: string | null;
  if (o.reopenedVoidedAt) base = iso(o.reopenedVoidedAt);
  else if (o.plannedDate <= today) {
    const dayStart = iso(`${o.plannedDate}T00:00:00-05:00`);
    const created = iso(o.ruleCreatedAt);
    base = dayStart > created ? dayStart : created;
  } else base = null;
  if (o.unskippedAt && (base === null || iso(o.unskippedAt) > base)) return iso(o.unskippedAt);
  return base;
}
