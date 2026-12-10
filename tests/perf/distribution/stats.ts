// 008 · T015 · Estadística de la medición temporal de privacidad (ADR-021 [V] 8; research R10, puntos 8 a 10;
// F173-5, F173-5a). Pura: sin base de datos, sin reloj y sin azar no sembrado. La usa measure.mjs al terminar una
// corrida completa; nunca sobre una corrida anulada.
//
// - Bootstrap estratificado por pareja: cada pareja se remuestrea solo con sus propias medidas (10.000 remuestreos).
// - ruido = percentil 97,5 de |Δ_AA| («pocas′» − «pocas») del bloque C.
// - Márgenes con pisos (5 % en caliente, 10 % en frío) y techos (20 % y 30 %): por encima del techo, inconclusa y sin
//   margen.
// - TOST bilateral por comparación: p = máx(p⁺, p⁻), con p⁺ = proporción de Δ* ≥ +T y p⁻ = proporción de Δ* ≤ −T.
//   Solo para una comparación aislada y sin ajustar equivale a que el IC bootstrap del 90 % quede dentro de (−T, +T);
//   la decisión no usa ese IC sino Holm a α = 0,05 sobre cada familia: 8 en caliente y 4 en frío.
// - El control A/A del bloque V, con los márgenes de C y su propio Holm sobre sus 8 + 4.
// - Tres resultados: pasa, falla, inconclusa (R10, punto 10).

export const READS = ["L1", "L2", "L3", "L4"] as const;
export type Read = (typeof READS)[number];
export type Stat = "median" | "p95";
export type Family = "warm" | "cold";

export const DEFAULTS = {
  resamples: 10_000,
  alpha: 0.05,
  noiseQuantile: 0.975,
  floorWarm: 0.05,
  floorCold: 0.1,
  ceilingWarm: 0.2,
  ceilingCold: 0.3,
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

/** Medidas de servidor (ms) de una lectura: caliente y frío, por pareja. */
export type Cell = { warm: number[]; cold: number[] };
export type BlockC = Record<Read, { pocas: Cell; pocasPrime: Cell }>;
export type BlockV = Record<Read, { pocas: Cell; pocasPrime: Cell; muchas: Cell }>;
export type Margins = Record<Read, { T_med: number; T_p95: number; T_cold: number }>;

export type NoiseRow = {
  read: Read;
  family: Family;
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
  family: Family;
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

/** Márgenes del bloque C (R10, punto 9). Por encima de un techo, `margins` es nulo y no se calcula ningún margen. */
export function marginsFromC(c: BlockC, opts: { seed: number; resamples?: number }): { noise: NoiseRow[]; margins: Margins | null } {
  const noise: NoiseRow[] = [];
  let seed = opts.seed;
  for (const read of READS) {
    const { pocas, pocasPrime } = c[read];
    const warm = bootstrapDeltas(pocas.warm, pocasPrime.warm, ["median", "p95"], { seed: seed++, resamples: opts.resamples });
    const cold = bootstrapDeltas(pocas.cold, pocasPrime.cold, ["median"], { seed: seed++, resamples: opts.resamples });
    const rows: [Family, Stat, Float64Array, number, number, number][] = [
      ["warm", "median", warm.median, median(pocas.warm), DEFAULTS.floorWarm, DEFAULTS.ceilingWarm],
      ["warm", "p95", warm.p95, p95(pocas.warm), DEFAULTS.floorWarm, DEFAULTS.ceilingWarm],
      ["cold", "median", cold.median, median(pocas.cold), DEFAULTS.floorCold, DEFAULTS.ceilingCold],
    ];
    for (const [family, stat, deltas, base, floorRate, ceilingRate] of rows) {
      const n = noiseOf(deltas);
      const overCeiling = n > ceilingRate * base;
      noise.push({
        read, family, stat, noise: n, base, floor: floorRate * base, ceiling: ceilingRate * base, overCeiling,
        margin: overCeiling ? null : Math.max(n, floorRate * base),
      });
    }
  }
  if (noise.some((row) => row.overCeiling)) return { noise: noise.map((row) => ({ ...row, margin: null })), margins: null };
  const pick = (read: Read, family: Family, stat: Stat) => noise.find((r) => r.read === read && r.family === family && r.stat === stat)!.margin!;
  const margins = Object.fromEntries(
    READS.map((read) => [read, { T_med: pick(read, "warm", "median"), T_p95: pick(read, "warm", "p95"), T_cold: pick(read, "cold", "median") }]),
  ) as Margins;
  return { noise, margins };
}

/** Las 8 + 4 comparaciones TOST de `b` frente a `a` en V, cada familia con su Holm. */
export function compareFamilies(
  control: "AA" | "AB",
  pairs: Record<Read, { a: Cell; b: Cell }>,
  margins: Margins,
  opts: { seed: number; resamples?: number; alpha?: number },
): ComparisonRow[] {
  let seed = opts.seed;
  const raw: Omit<ComparisonRow, "pHolm" | "rejected">[] = [];
  for (const read of READS) {
    const { a, b } = pairs[read];
    const warm = bootstrapDeltas(a.warm, b.warm, ["median", "p95"], { seed: seed++, resamples: opts.resamples });
    const cold = bootstrapDeltas(a.cold, b.cold, ["median"], { seed: seed++, resamples: opts.resamples });
    const cases: [Family, Stat, Float64Array, number, number][] = [
      ["warm", "median", warm.median, margins[read].T_med, median(b.warm) - median(a.warm)],
      ["warm", "p95", warm.p95, margins[read].T_p95, p95(b.warm) - p95(a.warm)],
      ["cold", "median", cold.median, margins[read].T_cold, median(b.cold) - median(a.cold)],
    ];
    for (const [family, stat, deltas, T, delta] of cases) raw.push({ control, read, family, stat, T, delta, ci90: ci90(deltas), ...tost(deltas, T) });
  }
  const rows: ComparisonRow[] = raw.map((r) => ({ ...r, pHolm: Number.NaN, rejected: false }));
  for (const family of ["warm", "cold"] as const) {
    const idx = rows.map((r, i) => (r.family === family ? i : -1)).filter((i) => i >= 0);
    const { adjusted, reject } = holm(idx.map((i) => rows[i].p), opts.alpha ?? DEFAULTS.alpha);
    idx.forEach((i, k) => {
      rows[i].pHolm = adjusted[k];
      rows[i].rejected = reject[k];
    });
  }
  return rows;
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
  const aa = compareFamilies("AA", Object.fromEntries(READS.map((r) => [r, { a: input.v[r].pocas, b: input.v[r].pocasPrime }])) as Record<Read, { a: Cell; b: Cell }>, margins, { ...opts, seed: input.seeds.v });
  const ab = compareFamilies("AB", Object.fromEntries(READS.map((r) => [r, { a: input.v[r].pocas, b: input.v[r].muchas }])) as Record<Read, { a: Cell; b: Cell }>, margins, { ...opts, seed: input.seeds.v + 1000 });
  if (!aa.every((r) => r.rejected)) return { ...base, outcome: "inconclusa", reason: "El control A/A del bloque V no pasa con los márgenes de C.", noise, margins, aa, ab };
  if (!ab.every((r) => r.rejected)) return { ...base, outcome: "falla", reason: "Alguna comparación A/B no pasa tras Holm, con el control A/A en verde.", noise, margins, aa, ab };
  return { ...base, outcome: "pasa", reason: "Estructura, techo, control A/A y las 8 + 4 comparaciones A/B tras Holm.", noise, margins, aa, ab };
}

// ---------------------------------------------------------------------------------------------------------------------
// Controles operativos de measure.mjs (puros)
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Validez de una medida en frío («Carga sobre juntia-dev», condiciones (a) a (c); criterio de aborto 5). Instantes en
 * microsegundos desde la época; `openedAtClient` es la apertura de la conexión en el reloj del cliente y `offsetUs` el
 * desfase servidor − cliente medido en la conexión caliente; `uncertaintyUs` es el RTT completo de esa medida del
 * desfase más la resolución del reloj del cliente.
 */
export function coldBackendValid(
  m: { pid: number; backendStartUs: number; openedAtClientUs: number; offsetUs: number; uncertaintyUs: number },
  ctx: { seenPids: ReadonlySet<number>; previousStatementEndUs: number | null },
): { valid: true } | { valid: false; condition: "a" | "b" | "c"; reason: string } {
  if (ctx.seenPids.has(m.pid)) return { valid: false, condition: "a", reason: `pid ${m.pid} ya apareció en la corrida` };
  if (ctx.previousStatementEndUs !== null && !(m.backendStartUs > ctx.previousStatementEndUs))
    return { valid: false, condition: "b", reason: "backend_start no es posterior al final de la medida anterior" };
  const openedAtServer = m.openedAtClientUs + m.offsetUs;
  if (!(m.backendStartUs >= openedAtServer - m.uncertaintyUs))
    return { valid: false, condition: "c", reason: "backend_start es anterior a la apertura de la conexión, con su incertidumbre" };
  return { valid: true };
}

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
