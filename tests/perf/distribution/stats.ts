// 008 · T015 · Estadística de la medición temporal de privacidad (ADR-021 [V] 8; research R10, puntos 8 a 10;
// F173-5, F173-5a). Pura: sin base de datos, sin reloj y sin azar no sembrado. La usa measure.mjs al terminar una
// corrida completa; nunca sobre una corrida anulada.
//
// - Bootstrap estratificado por pareja: cada pareja se remuestrea solo con sus propias medidas (10.000 remuestreos).
// - ruido = percentil 97,5 de |Δ_AA| («pocas′» − «pocas») del bloque C.
// - Márgenes con piso del 5 % y techo del 20 %: por encima del techo, inconclusa y sin margen.
// - TOST bilateral por comparación: p = máx(p⁺, p⁻), con p⁺ = proporción de Δ* ≥ +T y p⁻ = proporción de Δ* ≤ −T.
//   Solo para una comparación aislada y sin ajustar equivale a que el IC bootstrap del 90 % quede dentro de (−T, +T);
//   la decisión no usa ese IC sino Holm a α = 0,05 sobre las 8 comparaciones A/B.
// - El control A/A del bloque V, con los márgenes de C y su propio Holm, aparte, sobre sus 8.
// - Tres resultados: pasa, falla, inconclusa (R10, punto 10).
// - Solo en caliente (decisión 34.25 del maestro): la medición en frío queda diferida y no ejecutada; aquí no hay
//   ninguna medida, margen ni comparación en frío.

export const READS = ["L1", "L2", "L3", "L4"] as const;
export type Read = (typeof READS)[number];
export type Stat = "median" | "p95";

export const DEFAULTS = {
  resamples: 10_000,
  alpha: 0.05,
  noiseQuantile: 0.975,
  floor: 0.05,
  ceiling: 0.2,
} as const;

/** Generador sembrado (mulberry32): la misma semilla da los mismos remuestreos. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cuantil de una muestra ordenada, interpolación lineal (tipo 7 de Hyndman y Fan, el de R y NumPy). */
export function quantileSorted(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length;
  if (n === 0) throw new Error("muestra vacía");
  const h = (n - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.min(lo + 1, n - 1);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

export function quantile(xs: readonly number[], p: number): number {
  return quantileSorted(Float64Array.from(xs).sort(), p);
}

export const median = (xs: readonly number[]) => quantile(xs, 0.5);
export const p95 = (xs: readonly number[]) => quantile(xs, 0.95);
const statOf = (sorted: Float64Array, stat: Stat) => quantileSorted(sorted, stat === "median" ? 0.5 : 0.95);

function resampleSorted(xs: readonly number[], next: () => number, out: Float64Array): Float64Array {
  for (let i = 0; i < out.length; i++) out[i] = xs[Math.floor(next() * xs.length)];
  return out.sort();
}

/**
 * Δ* = estadístico(b*) − estadístico(a*), con a y b remuestreadas cada una con sus propias medidas (estratificado por
 * pareja). Devuelve un arreglo por estadístico pedido, del mismo largo que `resamples`.
 */
export function bootstrapDeltas(
  a: readonly number[],
  b: readonly number[],
  stats: readonly Stat[],
  opts: { seed: number; resamples?: number },
): Record<Stat, Float64Array> {
  if (a.length === 0 || b.length === 0) throw new Error("muestra vacía");
  const resamples = opts.resamples ?? DEFAULTS.resamples;
  const next = rng(opts.seed);
  const out = Object.fromEntries(stats.map((s) => [s, new Float64Array(resamples)])) as Record<Stat, Float64Array>;
  const ra = new Float64Array(a.length);
  const rb = new Float64Array(b.length);
  for (let r = 0; r < resamples; r++) {
    resampleSorted(a, next, ra);
    resampleSorted(b, next, rb);
    for (const s of stats) out[s][r] = statOf(rb, s) - statOf(ra, s);
  }
  return out;
}

/** ruido = percentil 97,5 de |Δ_AA| en los remuestreos. */
export function noiseOf(deltasAA: Float64Array, q: number = DEFAULTS.noiseQuantile): number {
  return quantileSorted(Float64Array.from(deltasAA, Math.abs).sort(), q);
}

/** TOST bilateral bootstrap: p = máx(proporción de Δ* ≥ +T, proporción de Δ* ≤ −T). */
export function tost(deltas: Float64Array, T: number): { pPlus: number; pMinus: number; p: number } {
  if (!(T > 0)) throw new Error("margen no positivo");
  let plus = 0;
  let minus = 0;
  for (const d of deltas) {
    if (d >= T) plus++;
    if (d <= -T) minus++;
  }
  const pPlus = plus / deltas.length;
  const pMinus = minus / deltas.length;
  return { pPlus, pMinus, p: Math.max(pPlus, pMinus) };
}

/** IC bootstrap del 90 % (percentiles 5 y 95): solo informativo; la decisión es de Holm. */
export function ci90(deltas: Float64Array): [number, number] {
  const sorted = Float64Array.from(deltas).sort();
  return [quantileSorted(sorted, 0.05), quantileSorted(sorted, 0.95)];
}

/** Holm-Bonferroni: p-valores ajustados (en el orden de entrada) y rechazo a α. */
export function holm(ps: readonly number[], alpha: number = DEFAULTS.alpha): { adjusted: number[]; reject: boolean[] } {
  const m = ps.length;
  const order = ps.map((p, i) => [p, i] as const).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const adjusted = new Array<number>(m);
  let running = 0;
  order.forEach(([p, i], k) => {
    running = Math.max(running, Math.min(1, (m - k) * p));
    adjusted[i] = running;
  });
  return { adjusted, reject: adjusted.map((p) => p <= alpha) };
}

// ---------------------------------------------------------------------------------------------------------------------
// La corrida
// ---------------------------------------------------------------------------------------------------------------------

/** Medidas de servidor en caliente (ms) de una lectura y una pareja. */
export type Cell = number[];
export type BlockC = Record<Read, { pocas: Cell; pocasPrime: Cell }>;
export type BlockV = Record<Read, { pocas: Cell; pocasPrime: Cell; muchas: Cell }>;
export type Margins = Record<Read, { T_med: number; T_p95: number }>;

export type NoiseRow = {
  read: Read;
  stat: Stat;
  noise: number;
  base: number;
  floor: number;
  ceiling: number;
  overCeiling: boolean;
  margin: number | null;
};

export type ComparisonRow = {
  control: "AA" | "AB";
  read: Read;
  stat: Stat;
  T: number;
  delta: number;
  ci90: [number, number];
  pPlus: number;
  pMinus: number;
  p: number;
  pHolm: number;
  rejected: boolean;
};

export type Outcome = "pasa" | "falla" | "inconclusa";

export type Report = {
  outcome: Outcome;
  reason: string;
  noise: NoiseRow[];
  margins: Margins | null;
  aa: ComparisonRow[];
  ab: ComparisonRow[];
  seeds: { c: number; v: number };
  resamples: number;
};

/** Márgenes del bloque C (R10, punto 9). Por encima del techo, `margins` es nulo y no se calcula ningún margen. */
export function marginsFromC(c: BlockC, opts: { seed: number; resamples?: number }): { noise: NoiseRow[]; margins: Margins | null } {
  const noise: NoiseRow[] = [];
  let seed = opts.seed;
  for (const read of READS) {
    const { pocas, pocasPrime } = c[read];
    const deltas = bootstrapDeltas(pocas, pocasPrime, ["median", "p95"], { seed: seed++, resamples: opts.resamples });
    const rows: [Stat, Float64Array, number][] = [
      ["median", deltas.median, median(pocas)],
      ["p95", deltas.p95, p95(pocas)],
    ];
    for (const [stat, ds, base] of rows) {
      const n = noiseOf(ds);
      const overCeiling = n > DEFAULTS.ceiling * base;
      noise.push({
        read, stat, noise: n, base, floor: DEFAULTS.floor * base, ceiling: DEFAULTS.ceiling * base, overCeiling,
        margin: overCeiling ? null : Math.max(n, DEFAULTS.floor * base),
      });
    }
  }
  if (noise.some((row) => row.overCeiling)) return { noise: noise.map((row) => ({ ...row, margin: null })), margins: null };
  const pick = (read: Read, stat: Stat) => noise.find((r) => r.read === read && r.stat === stat)!.margin!;
  const margins = Object.fromEntries(READS.map((read) => [read, { T_med: pick(read, "median"), T_p95: pick(read, "p95") }])) as Margins;
  return { noise, margins };
}

/** Las 8 comparaciones TOST de `b` frente a `a` en V (4 lecturas × mediana y p95), con un solo Holm sobre las 8. */
export function compareFamily(
  control: "AA" | "AB",
  pairs: Record<Read, { a: Cell; b: Cell }>,
  margins: Margins,
  opts: { seed: number; resamples?: number; alpha?: number },
): ComparisonRow[] {
  let seed = opts.seed;
  const raw: Omit<ComparisonRow, "pHolm" | "rejected">[] = [];
  for (const read of READS) {
    const { a, b } = pairs[read];
    const deltas = bootstrapDeltas(a, b, ["median", "p95"], { seed: seed++, resamples: opts.resamples });
    const cases: [Stat, Float64Array, number, number][] = [
      ["median", deltas.median, margins[read].T_med, median(b) - median(a)],
      ["p95", deltas.p95, margins[read].T_p95, p95(b) - p95(a)],
    ];
    for (const [stat, ds, T, delta] of cases) raw.push({ control, read, stat, T, delta, ci90: ci90(ds), ...tost(ds, T) });
  }
  const { adjusted, reject } = holm(raw.map((r) => r.p), opts.alpha ?? DEFAULTS.alpha);
  return raw.map((r, k) => ({ ...r, pHolm: adjusted[k], rejected: reject[k] }));
}

/**
 * El análisis completo de una corrida terminada (R10, punto 10). `structureOk` es el veredicto determinista de T018;
 * si falla, no se calcula nada más.
 */
export function analyze(input: {
  structureOk: boolean;
  c: BlockC;
  v: BlockV;
  seeds: { c: number; v: number };
  resamples?: number;
  alpha?: number;
}): Report {
  const resamples = input.resamples ?? DEFAULTS.resamples;
  const base = { seeds: input.seeds, resamples };
  if (!input.structureOk) return { ...base, outcome: "falla", reason: "La estructura no cumple (R10, punto 1).", noise: [], margins: null, aa: [], ab: [] };
  const { noise, margins } = marginsFromC(input.c, { seed: input.seeds.c, resamples });
  if (!margins) return { ...base, outcome: "inconclusa", reason: "El ruido A/A del bloque C pasa del techo; no se calcula ningún margen.", noise, margins: null, aa: [], ab: [] };
  const opts = { resamples, alpha: input.alpha };
  const aa = compareFamily("AA", Object.fromEntries(READS.map((r) => [r, { a: input.v[r].pocas, b: input.v[r].pocasPrime }])) as Record<Read, { a: Cell; b: Cell }>, margins, { ...opts, seed: input.seeds.v });
  const ab = compareFamily("AB", Object.fromEntries(READS.map((r) => [r, { a: input.v[r].pocas, b: input.v[r].muchas }])) as Record<Read, { a: Cell; b: Cell }>, margins, { ...opts, seed: input.seeds.v + 1000 });
  if (!aa.every((r) => r.rejected)) return { ...base, outcome: "inconclusa", reason: "El control A/A del bloque V no pasa con los márgenes de C.", noise, margins, aa, ab };
  if (!ab.every((r) => r.rejected)) return { ...base, outcome: "falla", reason: "Alguna comparación A/B no pasa tras Holm, con el control A/A en verde.", noise, margins, aa, ab };
  return { ...base, outcome: "pasa", reason: "Estructura, techo, control A/A (8, Holm) y las 8 comparaciones A/B tras Holm.", noise, margins, aa, ab };
}

// ---------------------------------------------------------------------------------------------------------------------
// Controles operativos de measure.mjs (puros)
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Criterio de aborto 3: la mediana de la última ventana de `window` medidas seguidas de una lectura (todas las parejas
 * juntas) pasa de `factor` veces la mediana de las primeras `window` de esa lectura en el bloque.
 */
export function driftExceeded(series: readonly number[], window = 200, factor = 3): boolean {
  if (series.length < 2 * window) return false;
  const baseline = median(series.slice(0, window));
  return median(series.slice(series.length - window)) > factor * baseline;
}

/** Orden intercalado al azar de un bloque, con su semilla (Fisher-Yates). */
export function shuffled<T>(items: readonly T[], seed: number): T[] {
  const next = rng(seed);
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
