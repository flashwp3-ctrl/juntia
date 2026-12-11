// 008 · T024 · Desactualización de la base (FR-013; ADR-021 §3.6; 34.22). En rojo hasta T025. El día llega como
// parámetro: 90 días → no; 91 → desactualizada. Esperados a mano: DS-1 y DS-10.
import { buildRevisions, dayAt, DOMAIN_DAY0, DOMAIN_M0, DS1, DS10, monthAt } from "../golden/distribution";
import { resolveBase, resolveMonth, standingAt } from "./resolve";
import { BASE_STALE_AFTER_DAYS, isBaseStale } from "./staleness";

it("el umbral es de 90 días (FR-013, C-2)", () => expect(BASE_STALE_AFTER_DAYS).toBe(90));

describe("90 y 91 días con el día inyectado", () => {
  it.each([
    ["2027-01-05", "2027-04-05", false],
    ["2027-01-05", "2027-04-06", true],
    ["2027-01-05", "2027-01-05", false],
    // Cambio de año y año bisiesto (2028).
    ["2027-11-15", "2028-02-13", false],
    ["2027-11-15", "2028-02-14", true],
    ["2028-01-01", "2028-03-31", false],
    ["2028-01-01", "2028-04-01", true],
  ])("escrita el %s, hoy %s → %s", (writtenOn, today, stale) => {
    expect(isBaseStale(writtenOn, today)).toBe(stale);
  });
});

describe("DS-1 · tabla de días (días desde el día inicial)", () => {
  for (const s of DS1.staleness) {
    it(s.description, () => expect(isBaseStale(dayAt(DOMAIN_DAY0, s.writtenAt), dayAt(DOMAIN_DAY0, s.today))).toBe(s.stale));
  }
  for (const s of DS10.staleness) {
    it(`DS-10 · ${s.description}`, () => expect(isBaseStale(dayAt(DOMAIN_DAY0, s.writtenAt), dayAt(DOMAIN_DAY0, s.today))).toBe(s.stale));
  }
});

describe("la revisión renueva la fecha en la vigente y en un ajuste; un ajuste inherit se juzga por la de la vigente", () => {
  const today = dayAt(DOMAIN_DAY0, 91);
  const staleAt = (until: string, month: number) => {
    const revisions = buildRevisions(DS1.writes, "ana", "me", { until });
    const m = monthAt(DOMAIN_M0, month);
    const base = resolveBase(resolveMonth(revisions, m)!, standingAt(revisions, m));
    return isBaseStale(base.writtenOn!, today);
  };
  it("antes de revisar, a los 91 días: M0, M+2 (propia) y M+3 (heredada) desactualizadas", () => {
    expect([staleAt("ds1-carla-crea", 0), staleAt("ds1-carla-crea", 2), staleAt("ds1-carla-crea", 3)]).toEqual([true, true, true]);
  });
  it("revisada la vigente: M0 y M+3 al día; M+2 sigue desactualizada", () => {
    expect([staleAt("ds1-ana-revisa-vigente", 0), staleAt("ds1-ana-revisa-vigente", 2), staleAt("ds1-ana-revisa-vigente", 3)]).toEqual([false, true, false]);
  });
  it("revisado también el ajuste de M+2: los tres al día", () => {
    expect([staleAt("ds1-ana-revisa-m2", 0), staleAt("ds1-ana-revisa-m2", 2), staleAt("ds1-ana-revisa-m2", 3)]).toEqual([false, false, false]);
  });
});
