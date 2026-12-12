// 009 · T003 · Tasa mensual (ADR-022 §3.1, versión 1 del algoritmo). i = (1 + EA)^(1/12) − 1 en punto fijo a escala
// 10^18, sin flotantes: la mayor x entera con (10^18 + x)^12 · 10^6 ≤ (10^6 + ea) · 10^216, con ea en millonésimas.
// La potencia es EXACTA (bigint sin truncar), así que la bisección no se pasa en una unidad. La base no la calcula: la
// verifica con las mismas dos potencias (juntia_private.credit_rate_is_exact; ADR-022 §5).

export const E18 = 10n ** 18n;
const E216 = E18 ** 12n;
export const MAX_RATE_EA_MILLIONTHS = 1_000_000;

function assertRate(eaMillionths: number) {
  if (!Number.isInteger(eaMillionths) || eaMillionths < 0 || eaMillionths > MAX_RATE_EA_MILLIONTHS) throw new RangeError("invalidRate");
}

/** ¿Es x la truncación exacta a 18 decimales de la tasa mensual de ea? (las dos desigualdades de ADR-022 §5) */
export function isExactMonthlyRate(eaMillionths: number, x: bigint): boolean {
  assertRate(eaMillionths);
  if (x < 0n) return false;
  const target = BigInt(1_000_000 + eaMillionths) * E216;
  return (E18 + x) ** 12n * 1_000_000n <= target && target < (E18 + x + 1n) ** 12n * 1_000_000n;
}

export function monthlyRateE18(eaMillionths: number): bigint {
  assertRate(eaMillionths);
  const target = BigInt(1_000_000 + eaMillionths) * E216;
  let lo = 0n, hi = E18; // (1 + i)^12 ≤ 2 ⇒ i < 1
  while (lo < hi) {
    const mid = (lo + hi + 1n) / 2n;
    if ((E18 + mid) ** 12n * 1_000_000n <= target) lo = mid; else hi = mid - 1n;
  }
  return lo;
}
