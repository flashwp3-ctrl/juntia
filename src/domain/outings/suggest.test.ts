// 006 · T020 · Sugerencia de plan de Anotar y de la tarjeta de Inicio (FR-050, FR-040a; D1(b); research R19; F125-15).
// Criterio literal: contracts/dataset.md D-10. En rojo hasta T033.
import { todayInBogota } from "../transactions";
import { outingFitsContext, pickSuggestedOuting, type SuggestCandidate } from "./suggest";
import { D10 } from "../golden/outings-2026";

const plans: SuggestCandidate[] = D10.plans.map((p) => ({ id: p.key, startsOn: p.startsOn, endsOn: p.endsOn, createdAt: p.createdAt,
  status: p.status as "active" | "closed", compatible: true }));

describe("D-10 · elegibilidad y desempate determinista", () => {
  it("gana E2: inicio más reciente y, a igualdad, created_at más reciente", () => {
    expect(pickSuggestedOuting(plans, D10.today)?.id).toBe(D10.expected);
  });
  it("solo planes activos, compatibles y con fechas que incluyen hoy", () => {
    for (const p of D10.plans) {
      const alone = pickSuggestedOuting(plans.filter((x) => x.id === p.key), D10.today);
      expect(alone?.id ?? null).toBe(p.eligible ? p.key : null);
    }
    expect(pickSuggestedOuting(plans.map((p) => ({ ...p, compatible: false })), D10.today)).toBeNull();
  });
  it("con E1 y E2 iguales también en created_at, gana el de mayor id", () => {
    const tie = plans.filter((p) => p.id === "E1" || p.id === "E2").map((p) => ({ ...p, startsOn: "2026-12-05", createdAt: "2026-11-01T12:00:00-05:00" }));
    expect(pickSuggestedOuting(tie, D10.today)?.id).toBe("E2");
  });
  it("un plan sin inicio (solo fin) queda detrás de cualquiera con inicio", () => {
    expect(pickSuggestedOuting(plans.filter((p) => p.id === "E1" || p.id === "E3"), D10.today)?.id).toBe("E1");
  });
  it("sin ninguno elegible, no hay sugerencia (ni tarjeta)", () => expect(pickSuggestedOuting([], D10.today)).toBeNull());
});

describe("«Hoy» en America/Bogota cerca de medianoche (research R19)", () => {
  const e7: SuggestCandidate = { id: "E7", startsOn: null, endsOn: D10.midnight.endsOn, createdAt: "2026-11-08T12:00:00-05:00", status: "active", compatible: true };
  it("a las 23:59 de Bogotá (04:59 UTC del día siguiente) todavía se sugiere", () => {
    expect(pickSuggestedOuting([e7], todayInBogota(new Date(D10.midnight.stillAt)))?.id).toBe("E7");
  });
  it.each(D10.midnight.goneAt)("a las %s (00:00 y 00:01 de Bogotá) ya no", (instant) => {
    expect(pickSuggestedOuting([e7], todayInBogota(new Date(instant)))).toBeNull();
  });
  it("un plan que empieza el 7 dic se sugiere desde las 00:00 de Bogotá, no desde las 00:00 UTC", () => {
    const starts: SuggestCandidate = { ...e7, id: "E8", startsOn: "2026-12-07", endsOn: null };
    expect(pickSuggestedOuting([starts], todayInBogota(new Date("2026-12-07T00:30:00Z")))).toBeNull();
    expect(pickSuggestedOuting([starts], todayInBogota(new Date("2026-12-07T05:00:00Z")))?.id).toBe("E8");
  });
});

describe("006-T068 · elegibilidad por contexto y superficie (FR-040a; D3 del 2 dic 2026)", () => {
  it("Anotar: en Yo, solo los personales; en Nosotros, solo los de la pareja (sin cambios)", () => {
    expect(outingFitsContext("me", "me", "annotate")).toBe(true);
    expect(outingFitsContext("couple", "me", "annotate")).toBe(false);
    expect(outingFitsContext("couple", "us", "annotate")).toBe(true);
    expect(outingFitsContext("me", "us", "annotate")).toBe(false);
  });
  it("Inicio: en Yo, los personales y los de la pareja; en Nosotros, solo los de la pareja", () => {
    expect(outingFitsContext("me", "me", "home")).toBe(true);
    expect(outingFitsContext("couple", "me", "home")).toBe(true);
    expect(outingFitsContext("couple", "us", "home")).toBe(true);
    expect(outingFitsContext("me", "us", "home")).toBe(false);
  });
});
