// 007 · T034 · Calendario puro de una recurrencia (ADR-016 §2, §3; research R4). Fechas civiles ISO 'YYYY-MM-DD' sin
// hora ni zona, aritmética con enteros de días desde 1970-01-01 y sin biblioteca. Gemela de
// juntia_private.recurring_positions: las dos recorren tests/fixtures/recurrences/calendar-cases.json ([V] P2).
// Ninguna función lee el reloj: «hoy» llega como parámetro (research R18).

export type Unit = "once" | "day" | "week" | "month" | "semimonth";
export type DaySpec = { ref_day?: number; weekday?: number; semimonth_days?: readonly [number, number] | readonly number[]; once_date?: string };
/** Día de una versión: rige desde su day_from_position. */
export type DaySpecEntry = DaySpec & { from: number };
export type Calendar = {
  unit: Unit;
  interval: number;
  /** origin_period_start: el comienzo del periodo de origen, fijo e inmutable (§3.1). */
  origin: string;
  /** Días de cada versión, en orden de versión. */
  days: readonly DaySpecEntry[];
  end_date?: string | null;
  count?: number | null;
};
export type Position = { position: number; periodStart: string; plannedDate: string };
export type Pause = { started_on: string; ended_on: string | null };

const DAY = 86_400_000;
function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return [y, m, d];
}
export function toDays(iso: string): number {
  const [y, m, d] = parts(iso);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
export function fromDays(n: number): string {
  return new Date(n * DAY).toISOString().slice(0, 10);
}
export function addDays(iso: string, n: number): string {
  return fromDays(toDays(iso) + n);
}
function ymd(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
export function lastDayOfMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
/** Primer día del mes que está k meses después del de iso. */
function addMonths(iso: string, k: number): string {
  const [y, m] = parts(iso);
  const idx = y * 12 + (m - 1) + k;
  return ymd(Math.floor(idx / 12), (idx % 12) + 1, 1);
}
/** 1 = lunes … 7 = domingo. */
export function isoWeekday(iso: string): number {
  return ((toDays(iso) + 3) % 7 + 7) % 7 + 1;
}

function dayFor(days: readonly DaySpecEntry[], position: number): DaySpecEntry {
  let chosen = days[0]!;
  for (const d of days) if (d.from <= position) chosen = d;
  return chosen;
}

function periodStart(cal: Calendar, k: number): string {
  switch (cal.unit) {
    case "month": return addMonths(cal.origin, (k - 1) * cal.interval);
    case "week": return addDays(cal.origin, (k - 1) * cal.interval * 7);
    case "day": return addDays(cal.origin, (k - 1) * cal.interval);
    case "semimonth": {
      const [y, m, d] = parts(cal.origin);
      const half = (y * 12 + (m - 1)) * 2 + (d >= 16 ? 1 : 0) + (k - 1);
      const month = Math.floor(half / 2);
      return ymd(Math.floor(month / 12), (month % 12) + 1, half % 2 ? 16 : 1);
    }
    // Una sola fecha: su único periodo es su fecha (§3.4), que una edición sin hechos puede poner antes del origen (F143-4).
    case "once": return dayFor(cal.days, k).once_date ?? cal.origin;
  }
}

function plannedIn(cal: Calendar, start: string, day: DaySpec): string {
  const [y, m, d] = parts(start);
  switch (cal.unit) {
    case "month": return ymd(y, m, Math.min(day.ref_day!, lastDayOfMonth(y, m)));
    case "week": return addDays(start, day.weekday! - 1);
    case "day": return start;
    case "semimonth": return d >= 16 ? ymd(y, m, Math.min(day.semimonth_days![1]!, lastDayOfMonth(y, m))) : ymd(y, m, day.semimonth_days![0]!);
    case "once": return day.once_date ?? start;
  }
}

/** Posiciones desde `from` con fecha prevista <= `to`, dentro de N y de end_date (§3.2). */
export function positions(cal: Calendar, from: number, to: string): Position[] {
  const out: Position[] = [];
  const last = cal.unit === "once" ? 1 : cal.count ?? Number.POSITIVE_INFINITY;
  for (let k = Math.max(1, from); k <= last; k++) {
    const start = periodStart(cal, k);
    if (start > to) break;
    const planned = plannedIn(cal, start, dayFor(cal.days, k));
    if (cal.end_date && planned > cal.end_date) break;
    if (planned > to) break;
    out.push({ position: k, periodStart: start, plannedDate: planned });
  }
  return out;
}

/** La fecha calculada de una posición, sin límite superior de fecha (N y end_date aparte). */
export function plannedDateOf(cal: Calendar, position: number): string {
  return plannedIn(cal, periodStart(cal, position), dayFor(cal.days, position));
}
export function periodStartOf(cal: Calendar, position: number): string {
  return periodStart(cal, position);
}

/** Orden de fechas ISO que no se equivoca más allá del año 9999 (una fecha con más dígitos de año es posterior). */
const after = (a: string, b: string) => (a.length !== b.length ? a.length > b.length : a > b);

/**
 * La primera posición cuya fecha calculada es posterior a `date` (F147-4). La fecha calculada crece con la posición (cada una
 * cae dentro de su periodo y los periodos avanzan), así que basta una búsqueda exponencial y binaria: no recorre desde el origen
 * ni tiene un tope silencioso. N y end_date van aparte, como en plannedDateOf.
 */
export function firstPositionAfter(cal: Calendar, date: string): number {
  if (cal.unit === "once") return after(plannedDateOf(cal, 1), date) ? 1 : 2;
  if (after(plannedDateOf(cal, 1), date)) return 1;
  let lo = 1;
  let hi = 2;
  while (!after(plannedDateOf(cal, hi), date)) { lo = hi; hi *= 2; }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (after(plannedDateOf(cal, mid), date)) hi = mid; else lo = mid;
  }
  return hi;
}

/** La última posición con fecha calculada <= `date`, dentro de N (0 si ninguna). Para la vista previa de una fecha final. */
export function lastPositionOnOrBefore(cal: Calendar, date: string): number {
  const last = firstPositionAfter(cal, date) - 1;
  const n = cal.unit === "once" ? 1 : cal.count ?? null;
  return n === null ? last : Math.min(last, n);
}

/** Origen al crear (§3.1): el periodo de la primera fecha >= la inicial con los días elegidos. */
export function originFor(unit: Unit, start: string, day: DaySpec): string {
  const probe = (origin: string) => plannedIn({ unit, interval: 1, origin, days: [] }, origin, day);
  switch (unit) {
    case "month": {
      const [y, m] = parts(start);
      const first = ymd(y, m, 1);
      return probe(first) >= start ? first : addMonths(first, 1);
    }
    case "week": {
      const monday = addDays(start, 1 - isoWeekday(start));
      return probe(monday) >= start ? monday : addDays(monday, 7);
    }
    case "semimonth": {
      const [y, m, d] = parts(start);
      const half = ymd(y, m, d >= 16 ? 16 : 1);
      if (probe(half) >= start) return half;
      return d >= 16 ? addMonths(half, 1) : ymd(y, m, 16);
    }
    case "day": return start;
    case "once": return day.once_date ?? start;
  }
}

/** Aviso previo de C-8 (R10): cuántas posiciones tienen fecha <= hoy, contándolas enumeradas. */
export function pastPositionsCount(cal: Calendar, today: string): number {
  return positions(cal, 1, today).length;
}
/** Vista previa de C-8: el número y, hasta seis, sus fechas; con más, la primera y la última. */
export function pendingPreview(cal: Calendar, today: string): { count: number; dates: string[] | null; first: string | null; last: string | null } {
  const dates = positions(cal, 1, today).map((p) => p.plannedDate);
  return { count: dates.length, dates: dates.length <= 6 ? dates : null, first: dates[0] ?? null, last: dates.at(-1) ?? null };
}

/** §6.2: d cae en la pausa si started_on < d y (ended_on es nulo o d < ended_on). */
export function isConsumed(date: string, pauses: readonly Pause[]): boolean {
  return pauses.some((p) => p.started_on < date && (p.ended_on === null || date < p.ended_on));
}
