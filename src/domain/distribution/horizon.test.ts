// 008 · T024 · Horizonte (ADR-021 §3.4; 34.5, 34.23; FR-050). En rojo hasta T025. El 12 vive en una sola constante del
// dominio; T030 la compara con distribution_horizon_months().
import { DOMAIN_M0, DS2, monthAt } from "../golden/distribution";
import { addMonths, DISTRIBUTION_HORIZON_MONTHS, horizon, isWithinHorizon } from "./horizon";

it("el horizonte es de 12 meses", () => expect(DISTRIBUTION_HORIZON_MONTHS).toBe(12));

describe("horizon(mes en curso) = [mes en curso, mes en curso + 12]", () => {
  it.each([
    ["2027-01-01", "2028-01-01"],
    ["2026-12-01", "2027-12-01"],
    ["2027-02-01", "2028-02-01"],
  ])("%s → hasta %s", (current, last) => expect(horizon(current)).toEqual([current, last]));
  it("DS-2: de M0 a M+12", () => expect(horizon(DOMAIN_M0)).toEqual([monthAt(DOMAIN_M0, DS2.horizon.first), monthAt(DOMAIN_M0, DS2.horizon.last)]));
});

describe("isWithinHorizon · un ajuste se admite del mes en curso al último mes del horizonte", () => {
  it.each([
    ["2026-12-01", false],
    ["2027-01-01", true],
    ["2027-06-01", true],
    ["2028-01-01", true],
    ["2028-02-01", false],
  ])("con mes en curso 2027-01: %s → %s", (month, inside) => expect(isWithinHorizon("2027-01-01", month)).toBe(inside));
});

describe("addMonths · aritmética de meses, sin fechas ni zonas", () => {
  it.each([
    ["2027-01-01", 1, "2027-02-01"],
    ["2027-12-01", 1, "2028-01-01"],
    ["2027-01-01", -1, "2026-12-01"],
    ["2027-01-01", 13, "2028-02-01"],
    ["2027-03-01", 0, "2027-03-01"],
  ])("%s + %i → %s", (month, k, expected) => expect(addMonths(month, k)).toBe(expected));
});
