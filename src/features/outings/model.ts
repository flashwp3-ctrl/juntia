// 006 PR B · lógica de pantalla de Planes, sin maqueta (FR-040, FR-041, FR-050, FR-051, FR-015; Q12, Q18; D1(b);
// contracts/ui.md). Las pantallas (06·1–06·9) la consumen cuando se construyan con su comp.
import { outingFitsContext, pickSuggestedOuting } from "@/domain/outings/suggest";
import { copy } from "@/lib/copy/es";
import type { OutingTransport } from "@/lib/db/outings";

export type OutingScope = "me" | "couple";
export type ViewContext = "me" | "us";
export type OutingSummary = Readonly<{
  id: string; scope: OutingScope; name: string; startsOn: string | null; endsOn: string | null; budgetMinor: bigint | null;
  outingType: "trip" | "outing" | "event" | "other" | null; status: "active" | "closed"; version: number; totalMinor: bigint; createdAt: string;
}>;

/** Una fila de `outings_list` como resumen (el total lo calcula el servidor: en un plan de la pareja, el compartido; 27.5). */
export const toSummary = (row: OutingTransport): OutingSummary => ({
  id: row.id, scope: row.scope, name: row.name, startsOn: row.starts_on, endsOn: row.ends_on,
  budgetMinor: row.budget_minor === null ? null : BigInt(row.budget_minor), outingType: row.outing_type, status: row.status,
  version: row.version, totalMinor: BigInt(row.total_minor), createdAt: row.created_at,
});

/** Lo que el selector de Anotar necesita de un plan (sin cifras). */
export type PickerPlan = Pick<OutingSummary, "id" | "scope" | "name" | "startsOn" | "endsOn" | "status" | "createdAt">;

/** Fecha más reciente del plan, para el Histórico «del más reciente al más antiguo» (FR-040). */
const recency = (p: OutingSummary) => p.endsOn ?? p.startsOn ?? p.createdAt.slice(0, 10);

/**
 * FR-040, FR-041: activos primero y, aparte, el Histórico. En Yo, los personales y, aparte, los de la pareja, sin un
 * total común; en Nosotros, solo los de la pareja. Cada plan de la pareja lleva su total compartido (27.5).
 */
export function groupOutings(plans: readonly OutingSummary[], context: ViewContext) {
  const visible = plans.filter((p) => context === "me" || p.scope === "couple");
  const byCreated = (a: OutingSummary, b: OutingSummary) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
  const active = visible.filter((p) => p.status === "active").sort(byCreated);
  return {
    active: { mine: active.filter((p) => p.scope === "me"), ours: active.filter((p) => p.scope === "couple") },
    history: visible.filter((p) => p.status === "closed").sort((a, b) => recency(b).localeCompare(recency(a)) || byCreated(a, b)),
  };
}

/**
 * Compatibilidad en Anotar (Q18; contracts/ui.md; comp 06·5c y 06·5e): en Yo, los planes personales; en Nosotros, los de la
 * pareja. Un gasto privado en un plan de la pareja (Q6) se asocia desde «Añadir gastos» o Editar gasto, no desde Anotar:
 * por eso pasar de Nosotros a Yo descarta un plan de la pareja con «{plan} es de la pareja; este gasto ya no lleva plan».
 */
const compatible = (p: PickerPlan, context: ViewContext) => outingFitsContext(p.scope, context, "annotate");

/**
 * FR-050; Q18; D1(b): solo planes activos y compatibles; la sugerencia sale de pickSuggestedOuting con `today`, que el
 * consumidor da siempre con todayInBogota() (research R19), y nunca queda seleccionada. Sin opciones, la fila mínima.
 */
export function pickerState<T extends PickerPlan>(plans: readonly T[], context: ViewContext, today: string) {
  const options = plans.filter((p) => p.status === "active" && compatible(p, context));
  const suggestion = pickSuggestedOuting(options.map((p) => ({ ...p, compatible: true })), today);
  return { options, suggestion: suggestion ? options.find((p) => p.id === suggestion.id)! : null, selected: null as T | null, minimal: options.length === 0 };
}

/**
 * 006-T068 (FR-040a; D3): el plan de la tarjeta de Inicio, o null (sin tarjeta). La misma función que Anotar con otra
 * elegibilidad: en Yo, también los de la pareja (con su total compartido, que trae el servidor); en Nosotros, solo esos.
 */
export function homeSuggestion<T extends PickerPlan>(plans: readonly T[], context: ViewContext, today: string): T | null {
  const picked = pickSuggestedOuting(plans.map((p) => ({ ...p, compatible: outingFitsContext(p.scope, context, "home") })), today);
  return picked ? plans.find((p) => p.id === picked.id)! : null;
}

/** FR-051: el plan elegido que deja de ser compatible al cambiar de contexto se descarta; devuelve el descartado. */
export function dropOnContextChange<T extends PickerPlan>(selected: T | null, next: ViewContext) {
  return selected && !compatible(selected, next) ? selected : null;
}

type PlanRef = { id: string; name: string } | null | undefined;
/** F125-18: el aviso del Deshacer de Mover a Pareja dice siempre, y con verdad, dónde quedó el gasto. */
export function undoNotice(result: { outing?: PlanRef; outing_skipped?: PlanRef }) {
  if (result.outing) return copy.outings.undo.inPlan(result.outing.name);
  if (result.outing_skipped) return copy.outings.undo.skipped(result.outing_skipped.name);
  return copy.outings.undo.noPlan;
}

export type OutingError = "outingNotFound" | "outingClosed" | "outingIncompatible" | "outingSelectionChanged" | "invalidOutingName"
  | "invalidOutingDates" | "outingRelayDenied";
/** Texto literal de un rechazo de Planes (contracts/ui.md; FR-070). */
export function outingRejection(error: OutingError, options: { plan?: string; action?: "change" | "remove" | "move" | "delete" } = {}) {
  const e = copy.outings.errors;
  if (error !== "outingClosed") return e[error];
  if (options.action === "delete") return e.outingClosedDelete;
  const plan = options.plan ?? "";
  return options.action === "remove" ? e.outingClosedRemove(plan) : options.action === "move" ? e.outingClosedMove(plan) : e.outingClosed(plan);
}
