// 009 · T002 · Tasa mensual (ADR-022 §3.1; V1). La referencia es la del contrato, truncada a 30 decimales y calculada
// aparte; la implementación a 10^18 debe ser su truncación exacta a 18 decimales.
import { CASE_RATE_EA_MILLIONTHS, CASE_RATE_MONTHLY_REF_30, RATE_SWEEP_REF_30 } from "../golden/credits";
import { E18, isExactMonthlyRate, monthlyRateE18 } from "./rate";

/** Truncación a 18 decimales de una referencia escrita con 30, como entero a escala 10^18 (sin aritmética de flotantes). */
function truncateRef(ref30: string): bigint {
  if (ref30 === "0") return 0n;
  const [whole, frac = ""] = ref30.split(".");
  return BigInt(whole) * E18 + BigInt(frac.padEnd(30, "0").slice(0, 18));
}

describe("monthlyRateE18 (V1)", () => {
  it("10,8 % E.A. es la truncación exacta a 18 decimales de la referencia del contrato", () => {
    expect(monthlyRateE18(CASE_RATE_EA_MILLIONTHS)).toBe(truncateRef(CASE_RATE_MONTHLY_REF_30));
  });
  it.each(RATE_SWEEP_REF_30)("barrido: $eaMillionths millonésimas", ({ eaMillionths, monthly30 }) => {
    expect(monthlyRateE18(eaMillionths)).toBe(truncateRef(monthly30));
  });
  it("es la mayor x con (10^18 + x)^12 · 10^6 ≤ (10^6 + ea) · 10^216 en un barrido de 0 % a 100 %", () => {
    for (let ea = 0; ea <= 1_000_000; ea += 37_123) {
      const x = monthlyRateE18(ea);
      expect(isExactMonthlyRate(ea, x)).toBe(true);
      expect(isExactMonthlyRate(ea, x + 1n)).toBe(false);
      if (x > 0n) expect(isExactMonthlyRate(ea, x - 1n)).toBe(false);
    }
  });
  it("rechaza tasas fuera de 0 a 1.000.000 millonésimas", () => {
    expect(() => monthlyRateE18(-1)).toThrow(RangeError);
    expect(() => monthlyRateE18(1_000_001)).toThrow(RangeError);
    expect(() => monthlyRateE18(1.5)).toThrow(RangeError);
  });
});
