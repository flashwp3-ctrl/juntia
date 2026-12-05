// 007 · T034 · Vista previa de «Cambiar frecuencia» (ADR-016 §3.4; research R19). Gemela del modo cambio de
// public.recurring_end_preview. Puro: c, N′ y el arranque por omisión de la regla nueva.
import { originFor, periodStartOf, plannedDateOf, type Calendar, type DaySpec, type Unit } from "./calendar";
import { cutPosition } from "./versions";

export type PositionFact = "confirmed" | "skipped" | "reopened" | "cancelled";
export function frequencyChangePreview(o: {
  calendar: Calendar;
  startDate: string;
  /** Fechas fijadas por posición (filas de recurring_occurrences). */
  fixed: ReadonlyMap<number, string>;
  /** Hechos vigentes por posición. */
  facts: ReadonlyMap<number, PositionFact>;
  today: string;
  next: { unit: Unit; interval: number; day: DaySpec };
}): { c: number; nPrime: number | null; start: string } {
  const c = cutPosition(o.calendar, o.fixed, o.today);
  let kept = 0;
  for (const [p, f] of o.facts) if (p > c && f !== "cancelled") kept++;
  const n = o.calendar.unit === "once" ? 1 : o.calendar.count ?? null;
  const nPrime = n === null ? null : n - c - kept;
  // R19: con c = 0 la nueva arranca por omisión en la fecha inicial de la anterior.
  if (c === 0) return { c, nPrime, start: o.startDate };
  // §3.4: el primer periodo nuevo que empieza en o después del fin del periodo de c, con su fecha > E.
  let period = firstPeriodStartOnOrAfter(o.next.unit, periodStartOf(o.calendar, c + 1));
  // F143-11: una sola fecha no tiene periodos siguientes (su periodo es su fecha): la primera fecha > E desde ese comienzo.
  if (o.next.unit === "once") {
    const dayAfter = periodStartOf({ unit: "day", interval: 1, origin: o.today, days: [] }, 2);
    return { c, nPrime, start: period > o.today ? period : dayAfter };
  }
  for (;;) {
    const planned = plannedDateOf({ unit: o.next.unit, interval: 1, origin: period, days: [{ from: 1, ...o.next.day }] }, 1);
    if (planned > o.today) return { c, nPrime, start: planned };
    period = periodStartOf({ unit: o.next.unit, interval: 1, origin: period, days: [] }, 2);
  }
}

/** El primer comienzo de periodo de la unidad (mes, mitad, semana o día) en o después de la fecha. */
function firstPeriodStartOnOrAfter(unit: Unit, date: string): string {
  if (unit === "day" || unit === "once") return date;
  // El periodo que contiene la fecha es el origen de su último día; si empieza antes, se toma el siguiente.
  const last: DaySpec = unit === "month" ? { ref_day: 31 } : unit === "week" ? { weekday: 7 } : { semimonth_days: [15, 31] };
  const containing = originFor(unit, date, last);
  return containing >= date ? containing : periodStartOf({ unit, interval: 1, origin: containing, days: [] }, 2);
}
