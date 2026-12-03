// 007 · T034 · Versiones por posición y corte de una edición (ADR-016 §3.4, §4). Puro.
import { plannedDateOf, type Calendar, type DaySpec } from "./calendar";

export type VersionRef = { version_no: number; effective_from_position: number; day_from_position: number };
/** §4: datos de la última versión con effective_from <= p; día de la última con day_from <= p. */
export function versionForPosition(versions: readonly VersionRef[], position: number): { data: number; day: number } {
  let data = 1, day = 1;
  for (const v of versions) {
    if (v.effective_from_position <= position) data = v.version_no;
    if (v.day_from_position <= position) day = v.version_no;
  }
  return { data, day };
}

/** La fecha efectiva de una posición: la fijada si tiene fila, si no la calculada. */
function dateOf(cal: Calendar, fixed: ReadonlyMap<number, string>, p: number): string {
  return fixed.get(p) ?? plannedDateOf(cal, p);
}
/** c: la última posición con fecha <= E (0 si ninguna). Por §3.1 es siempre un prefijo. */
export function cutPosition(cal: Calendar, fixed: ReadonlyMap<number, string>, today: string): number {
  if (cal.unit === "once") return dateOf(cal, fixed, 1) <= today ? 1 : 0;
  let c = 0;
  while (dateOf(cal, fixed, c + 1) <= today) c++;
  return c;
}

/**
 * §3.4: los datos rigen desde c + 1; el día nuevo, desde c + 1 o, si c + 1 con el día nuevo caería en una fecha <= E
 * (regla del periodo en curso), desde c + 2. Una edición solo de datos (newDay nulo) hereda el day_from de la anterior.
 */
export function editCut(cal: Calendar, fixed: ReadonlyMap<number, string>, today: string, newDay: DaySpec | null): { c: number; effectiveFrom: number; dayFrom: number } {
  const c = cutPosition(cal, fixed, today);
  if (newDay === null) return { c, effectiveFrom: c + 1, dayFrom: cal.days.at(-1)!.from };
  const next = plannedDateOf({ ...cal, days: [...cal.days, { from: c + 1, ...newDay }] }, c + 1);
  return { c, effectiveFrom: c + 1, dayFrom: next <= today ? c + 2 : c + 1 };
}
