// 007 · T022 · Calendario puro (ADR-016 §3, [V] P2; research R4). Recorre la tabla de casos de T004, la misma que
// recorre el gemelo SQL (tests/integration/recurrences-calendar-twin.test.ts). «Hoy» siempre inyectado (research R18).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { todayInBogota } from "../transactions";
import { D3, addDays } from "../golden/recurrences-2026";
import { firstPositionAfter, isConsumed, lastPositionOnOrBefore, originFor, pastPositionsCount, plannedDateOf, positions, type Calendar, type DaySpecEntry } from "./calendar";

type Row = [number, string, string];
type Cases = {
  positions: { id: string; calendar: Calendar; from: number; to: string; expected: Row[] }[];
  origins: { id: string; unit: Calendar["unit"]; start: string; day: Omit<DaySpecEntry, "from">; origin: string }[];
  pauses: { id: string; started_on: string; ended_on: string | null; date: string; consumed: boolean }[];
};
const cases = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/recurrences/calendar-cases.json"), "utf8")) as Cases;

describe("P2 · posiciones, periodos y fechas (tabla de casos)", () => {
  it.each(cases.positions.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    const got = positions(c.calendar, c.from, c.to).map((p) => [p.position, p.periodStart, p.plannedDate]);
    expect(got).toEqual(c.expected);
  });
  it("el orden por posición es el cronológico en todos los casos", () => {
    for (const c of cases.positions) {
      const dates = positions(c.calendar, c.from, c.to).map((p) => p.plannedDate);
      expect([...dates].sort()).toEqual(dates);
      for (const p of positions(c.calendar, c.from, c.to)) expect(p.plannedDate >= p.periodStart).toBe(true);
    }
  });
});

describe("§3.1 · origen fijo al crear: el periodo de la primera fecha >= la inicial", () => {
  it.each(cases.origins.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    expect(originFor(c.unit, c.start, c.day)).toBe(c.origin);
  });
});

describe("§6.2 · intervalo pausado: started_on < d y (ended_on nulo o d < ended_on)", () => {
  it.each(cases.pauses.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    expect(isConsumed(c.date, [{ started_on: c.started_on, ended_on: c.ended_on }])).toBe(c.consumed);
  });
});

describe("C-8 · aviso previo con fecha inicial pasada (R10)", () => {
  it("D-3 da 4 con hoy 14 de noviembre de 2026, con sus fechas", () => {
    const cal: Calendar = { unit: "month", interval: 1, origin: originFor("month", D3.rule.start, D3.rule.day), days: [{ from: 1, ...D3.rule.day }] };
    expect(pastPositionsCount(cal, D3.today)).toBe(D3.expectedPast);
    expect(positions(cal, 1, D3.today).map((p) => p.plannedDate)).toEqual(D3.expectedDates);
  });
  it("la diaria desde hace 400 días cuenta 400 posiciones enumeradas", () => {
    const today = "2026-11-14";
    const start = addDays(today, D3.daily.start.daysFromToday);
    const cal: Calendar = { unit: "day", interval: 1, origin: originFor("day", start, {}), days: [{ from: 1 }] };
    expect(pastPositionsCount(cal, today)).toBe(D3.dailyPast);
  });
  it("una regla que todavía no llegó a su primera fecha no avisa nada", () => {
    expect(pastPositionsCount({ unit: "once", interval: 1, origin: "2026-12-24", days: [{ from: 1, once_date: "2026-12-24" }] }, "2026-12-23")).toBe(0);
  });
});

describe("R18 · «hoy» en America/Bogota a las 23:59, 00:00 y 00:01", () => {
  it("cambia de día a la medianoche de Bogotá (UTC−5), no a la de UTC", () => {
    expect(todayInBogota(new Date("2026-12-04T04:59:00Z"))).toBe("2026-12-03");
    expect(todayInBogota(new Date("2026-12-04T05:00:00Z"))).toBe("2026-12-04");
    expect(todayInBogota(new Date("2026-12-04T05:01:00Z"))).toBe("2026-12-04");
  });
  it("una posición de hoy cuenta como pasada a las 00:00 y no a las 23:59 del día anterior", () => {
    const cal: Calendar = { unit: "day", interval: 1, origin: "2026-12-04", days: [{ from: 1 }] };
    expect(pastPositionsCount(cal, todayInBogota(new Date("2026-12-04T04:59:00Z")))).toBe(0);
    expect(pastPositionsCount(cal, todayInBogota(new Date("2026-12-04T05:00:00Z")))).toBe(1);
  });
});

// F147-4 (revisión del PR #147): la primera fecha posterior a «hoy» sin recorrer desde el origen ni un tope silencioso. Se
// compara con el recorrido lineal en todos los casos de la tabla, y con reglas diarias muy antiguas que el tope de 5000
// posiciones de antes cortaba sin decirlo.
describe("F147-4 · firstPositionAfter y lastPositionOnOrBefore", () => {
  const linear = (cal: Calendar, date: string) => { let k = 1; while (plannedDateOf(cal, k) <= date) k++; return k; };
  it.each(cases.positions.map((c) => [c.id, c] as const))("%s: igual que recorrer posición por posición", (_id, c) => {
    for (const date of [c.to, addDays(c.to, -40), addDays(c.to, 400)]) {
      if (c.calendar.unit === "once") continue;
      expect(firstPositionAfter(c.calendar, date)).toBe(linear(c.calendar, date));
    }
  });
  it("una regla diaria de hace 30 años: la siguiente es mañana (posición 10.958 y más, sin tope)", () => {
    const cal: Calendar = { unit: "day", interval: 1, origin: "1996-12-05", days: [{ from: 1 }] };
    const k = firstPositionAfter(cal, "2026-12-04");
    expect(k).toBeGreaterThan(5000);
    expect(plannedDateOf(cal, k)).toBe("2026-12-05");
    expect(plannedDateOf(cal, k - 1)).toBe("2026-12-04");
  });
  it("con versiones de día: respeta la posición desde la que rige cada día", () => {
    const cal: Calendar = { unit: "month", interval: 1, origin: "2026-01-01", days: [{ from: 1, ref_day: 10 }, { from: 6, ref_day: 25 }] };
    expect(firstPositionAfter(cal, "2026-06-10")).toBe(6);
    expect(plannedDateOf(cal, 6)).toBe("2026-06-25");
    expect(firstPositionAfter(cal, "2026-06-25")).toBe(7);
  });
  it("una sola fecha: 1 si es posterior, 2 si ya pasó", () => {
    const cal: Calendar = { unit: "once", interval: 1, origin: "2026-12-20", days: [{ from: 1, once_date: "2026-12-20" }] };
    expect(firstPositionAfter(cal, "2026-12-04")).toBe(1);
    expect(firstPositionAfter(cal, "2026-12-20")).toBe(2);
  });
  it("cerca del año 9999 termina y no confunde el orden de las fechas", () => {
    const cal: Calendar = { unit: "month", interval: 12, origin: "2026-01-01", days: [{ from: 1, ref_day: 1 }] };
    expect(plannedDateOf(cal, firstPositionAfter(cal, "9999-06-01"))).toBe("10000-01-01");
  });
  it("lastPositionOnOrBefore: la última dentro de la fecha final y de N", () => {
    const cal: Calendar = { unit: "month", interval: 1, origin: "2026-01-01", days: [{ from: 1, ref_day: 10 }], count: 24 };
    expect(lastPositionOnOrBefore(cal, "2026-12-09")).toBe(11);
    expect(lastPositionOnOrBefore(cal, "2026-12-10")).toBe(12);
    expect(lastPositionOnOrBefore(cal, "2030-01-01")).toBe(24);
    expect(lastPositionOnOrBefore(cal, "2025-01-01")).toBe(0);
  });
});
