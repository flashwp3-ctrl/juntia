// 007 PR A2c · T073 · El modelo del ciclo de vida (07·11 y 07·12, pausa), sin React: qué acciones ofrece una regla según la
// tabla «Estados y transiciones» de la spec, la vista previa de la pausa de un compromiso finito (P-9; ADR-016 §6.3) y cómo se
// agrupa la lista exacta que se cancela (FR-007, FR-076). Ninguna regla de negocio nueva: la lista sale del servidor
// (recurring_end_preview) y las fechas, del dominio (src/domain/recurrences/calendar.ts), gemelo de la base.
import { addDays, firstPositionAfter, isConsumed, positions, type Calendar } from "@/domain/recurrences/calendar";
import type { DetailData } from "./model";

export type Expected = { position: number; planned_date: string; version_no: number };
/** La vista previa del servidor para finalizar o eliminar: si tiene historia y la lista exacta que la escritura recibe (R7). */
export type EndPreviewData = { hasHistory: boolean; expected: Expected[] };
export type GoalStatus = "active" | "completed" | "archived";

/**
 * Qué ofrece el detalle (tabla «Estados y transiciones»): activa → pausar, finalizar y eliminar; en pausa → reanudar, finalizar y
 * eliminar; terminada, finalizada o archivada → nada. Reanudar un aporte cuya meta no está activa no se ofrece (FR-034: solo
 * hacia una meta activa); una que terminó durante una pausa dice por qué ya no se reanuda (07·11h; F101-15).
 */
export type LifecycleOffer = {
  pause: boolean;
  resume: "available" | "goalInactive" | "exhausted" | "endDatePassed" | null;
  end: boolean;
  remove: boolean;
};
export function lifecycleOffer(data: Pick<DetailData, "rule" | "pauses"> & { goalStatus?: GoalStatus | null }): LifecycleOffer {
  const { rule } = data;
  const none: LifecycleOffer = { pause: false, resume: null, end: false, remove: false };
  if (rule.state === "active") return { pause: true, resume: null, end: true, remove: true };
  if (rule.state === "paused") {
    const goalInactive = rule.kind === "goal_contribution" && data.goalStatus !== "active";
    return { pause: false, resume: goalInactive ? "goalInactive" : "available", end: true, remove: true };
  }
  if (rule.state === "ended_auto" && data.pauses.some((p) => p.to === null)) {
    return { ...none, resume: rule.total !== null || rule.unit === "once" ? "exhausted" : "endDatePassed" };
  }
  return none;
}

/** Un compromiso finito: con N o con fecha final (FR-038a). La pausa de uno sin fin no lleva vista previa (07·11a). */
export const isFinite = (rule: Pick<DetailData["rule"], "total" | "endDate" | "unit">) => rule.total !== null || rule.endDate !== null || rule.unit === "once";

/**
 * 07·11b (P-9; ADR-016 §6.3): lo que se consumiría si la pausa empezara hoy y se reanudara el `resumeOn` hipotético. Una posición
 * se consume si su fecha cae dentro de la pausa (hoy < d < reanudación, §6.2) y no tiene hechos: una omitida o confirmada por
 * adelantado conserva lo suyo. Las consumidas cuentan para N y la fecha final no cambia (FR-038). Acotado por las dos fechas.
 */
export function pausePreview(cal: Calendar, today: string, resumeOn: string, facts: DetailData["facts"]): { position: number; plannedDate: string }[] {
  if (resumeOn <= today) return [];
  const withFacts = new Set(facts.map((f) => f.position));
  const pause = [{ started_on: today, ended_on: resumeOn }];
  return positions(cal, firstPositionAfter(cal, today), addDays(resumeOn, -1))
    .filter((p) => isConsumed(p.plannedDate, pause) && !withFacts.has(p.position))
    .map((p) => ({ position: p.position, plannedDate: p.plannedDate }));
}

/** Tramos de posiciones consecutivas: «8 a 11 y 13 a 24» (07·11d). */
export function runsOf<T extends { position: number }>(items: readonly T[]): { first: T; last: T }[] {
  const out: { first: T; last: T }[] = [];
  for (const item of [...items].sort((a, b) => a.position - b.position)) {
    const tail = out.at(-1);
    if (tail && item.position === tail.last.position + 1) tail.last = item;
    else out.push({ first: item, last: item });
  }
  return out;
}

/**
 * La lista del servidor, partida como la enseña 07·11d: las por confirmar una a una (con su importe y su estado), y las previstas
 * que se cancelan en tramos. Por confirmar es lo que ya llegó o lo que el detalle leyó como pendiente (las reabiertas por D1).
 */
export function splitExpected(expected: readonly Expected[], data: Pick<DetailData, "today" | "rows">) {
  const pendingRows = new Set(data.rows.filter((r) => r.state === "pending").map((r) => r.position));
  const pending = expected.filter((e) => e.planned_date <= data.today || pendingRows.has(e.position));
  const forecast = expected.filter((e) => !pending.includes(e));
  return { pending, forecast };
}

/** Lo que tiene hechos después de hoy y por eso no se cancela (07·11d: «La 12 sigue omitida»). Solo en compromisos finitos. */
export const keptAhead = (data: Pick<DetailData, "facts" | "today">) =>
  data.facts.filter((f) => f.plannedDate > data.today && (f.state === "skipped" || f.state === "confirmed")).sort((a, b) => a.position - b.position);
