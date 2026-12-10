// 008 · T015 · Prueba pura de la estadística de la medición (sin base de datos). Datos sintéticos fijos, con semilla.
// Para que la prueba corra en segundos, los casos de la corrida usan 300 medidas en caliente, 60 en frío y 2.000
// remuestreos; la corrida real usa 1.000, 60 y 10.000 (DEFAULTS, comprobado abajo).
import { describe, expect, it } from "vitest";
import {
  analyze, coldBackendValid, DEFAULTS, driftExceeded, holm, READS, rng, shuffled, tost, ci90, bootstrapDeltas, quantile,
  type BlockC, type BlockV, type Cell, type Read,
} from "./stats";
import { DEV_REF, PROD_REF } from "../../../scripts/dev-target/guard.mjs";
import { extractPlans, measuredDo, parseRegister, planFootprint, readBody } from "./measure.mjs";
import { pairIds } from "./ds9.mjs";
import { DIRECT_VAR, perfTarget } from "./target.mjs";

/** Normal sembrada (Box-Muller), en ms. */
function normal(seed: number, n: number, mean: number, sd: number): number[] {
  const next = rng(seed);
  return Array.from({ length: n }, () => {
    const u = Math.max(next(), 1e-12);
    const v = next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  });
}

const MEAN: Record<Read, number> = { L1: 4, L2: 12, L3: 20, L4: 30 };
const cell = (seed: number, read: Read, shift = 0, coldShift = 0): Cell => ({
  warm: normal(seed, 300, MEAN[read] + shift, MEAN[read] * 0.05),
  cold: normal(seed + 1, 60, MEAN[read] * 4 + coldShift, MEAN[read] * 0.2),
});

function blocks(opts: { cPrimeShift?: number; vPrimeShift?: number; muchasShift?: number } = {}): { c: BlockC; v: BlockV } {
  const c = {} as BlockC;
  const v = {} as BlockV;
  READS.forEach((read, i) => {
    const s = 100 * (i + 1);
    c[read] = { pocas: cell(s + 1, read), pocasPrime: cell(s + 3, read, (opts.cPrimeShift ?? 0) * MEAN[read]) };
    v[read] = {
      pocas: cell(s + 11, read),
      pocasPrime: cell(s + 13, read, (opts.vPrimeShift ?? 0) * MEAN[read]),
      muchas: cell(s + 15, read, (opts.muchasShift ?? 0) * MEAN[read]),
    };
  });
  return { c, v };
}

const RUN = { seeds: { c: 20261210, v: 20261211 }, resamples: 2000 } as const;

describe("estadística de [V] 8 (R10, puntos 8 a 10)", () => {
  it("fija los parámetros de la corrida real", () => {
    expect(DEFAULTS).toEqual({ resamples: 10_000, alpha: 0.05, noiseQuantile: 0.975, floorWarm: 0.05, floorCold: 0.1, ceilingWarm: 0.2, ceilingCold: 0.3 });
  });

  it("dos muestras de la misma distribución → pasa", () => {
    const r = analyze({ structureOk: true, ...blocks(), ...RUN });
    expect(r.outcome).toBe("pasa");
    expect(r.aa).toHaveLength(12);
    expect(r.ab).toHaveLength(12);
    expect(r.ab.filter((x) => x.family === "warm")).toHaveLength(8);
    expect(r.ab.filter((x) => x.family === "cold")).toHaveLength(4);
    // Con el piso: T_med nunca baja del 5 % de la mediana de «pocas» en C, ni T_frío del 10 %.
    for (const read of READS) {
      expect(r.margins![read].T_med).toBeGreaterThanOrEqual(0.05 * quantile(blocks().c[read].pocas.warm, 0.5) - 1e-9);
      expect(r.margins![read].T_cold).toBeGreaterThanOrEqual(0.1 * quantile(blocks().c[read].pocas.cold, 0.5) - 1e-9);
    }
  }, 60_000);

  it("«muchas» desplazada 2T → falla", () => {
    const base = analyze({ structureOk: true, ...blocks(), ...RUN });
    const twoT = (2 * base.margins!.L3.T_med) / MEAN.L3;
    const r = analyze({ structureOk: true, ...blocks({ muchasShift: twoT }), ...RUN });
    expect(r.outcome).toBe("falla");
    expect(r.aa.every((x) => x.rejected)).toBe(true);
    expect(r.ab.find((x) => x.read === "L3" && x.stat === "median" && x.family === "warm")!.rejected).toBe(false);
  }, 60_000);

  it("también falla si «muchas» es mucho más rápida (bilateral)", () => {
    const r = analyze({ structureOk: true, ...blocks({ muchasShift: -0.3 }), ...RUN });
    expect(r.outcome).toBe("falla");
  }, 60_000);

  it("ruido A/A de C por encima del techo → inconclusa, sin calcular margen", () => {
    const r = analyze({ structureOk: true, ...blocks({ cPrimeShift: 0.3 }), ...RUN });
    expect(r.outcome).toBe("inconclusa");
    expect(r.margins).toBeNull();
    expect(r.noise.some((x) => x.overCeiling)).toBe(true);
    expect(r.noise.every((x) => x.margin === null)).toBe(true);
    expect(r.ab).toHaveLength(0);
  }, 60_000);

  it("control A/A de V desplazado → inconclusa", () => {
    const r = analyze({ structureOk: true, ...blocks({ vPrimeShift: 0.15 }), ...RUN });
    expect(r.outcome).toBe("inconclusa");
    expect(r.margins).not.toBeNull();
    expect(r.aa.some((x) => !x.rejected)).toBe(true);
  }, 60_000);

  it("la estructura que falla decide sola", () => {
    const r = analyze({ structureOk: false, ...blocks(), ...RUN });
    expect(r.outcome).toBe("falla");
    expect(r.noise).toHaveLength(0);
  });

  it("Holm, a mano", () => {
    // Ordenados: 0,005·4 = 0,02; 0,01·3 = 0,03; 0,03·2 = 0,06; 0,04·1 = 0,04 → máx acumulado 0,06.
    const { adjusted, reject } = holm([0.01, 0.04, 0.03, 0.005]);
    expect(adjusted.map((p) => Number(p.toFixed(10)))).toEqual([0.03, 0.06, 0.06, 0.02]);
    expect(reject).toEqual([true, false, false, true]);
    expect(holm([0.2, 0.9]).adjusted).toEqual([0.4, 0.9]);
    expect(holm([0.6, 0.7]).adjusted).toEqual([1, 1]);
  });

  it("TOST: p = el mayor de los dos unilaterales; aislado y sin ajustar, equivale al IC del 90 % dentro de (−T, +T)", () => {
    const d = bootstrapDeltas(normal(1, 300, 10, 1), normal(2, 300, 10, 1), ["median"], { seed: 3, resamples: 2000 }).median;
    for (const T of [0.05, 0.1, 0.2, 0.4]) {
      const t = tost(d, T);
      expect(t.p).toBe(Math.max(t.pPlus, t.pMinus));
      const [lo, hi] = ci90(d);
      if (t.p < 0.045) expect(lo > -T && hi < T).toBe(true);
      if (t.p > 0.055) expect(lo > -T && hi < T).toBe(false);
    }
    expect(() => tost(d, 0)).toThrow();
  });

  it("el bootstrap es reproducible con la semilla", () => {
    const a = normal(5, 100, 3, 0.3);
    const b = normal(6, 100, 3, 0.3);
    expect(bootstrapDeltas(a, b, ["p95"], { seed: 9, resamples: 200 }).p95).toEqual(bootstrapDeltas(a, b, ["p95"], { seed: 9, resamples: 200 }).p95);
    expect(shuffled([1, 2, 3, 4, 5, 6], 7)).toEqual(shuffled([1, 2, 3, 4, 5, 6], 7));
    expect([...shuffled([1, 2, 3, 4, 5, 6], 7)].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe("controles operativos de measure.mjs", () => {
  const ok = { pid: 200, backendStartUs: 1_000_500, openedAtClientUs: 1_000_000, offsetUs: 300, uncertaintyUs: 1_000 };
  it("un backend nuevo vale", () => {
    expect(coldBackendValid(ok, { seenPids: new Set([100]), previousStatementEndUs: 999_000 })).toEqual({ valid: true });
  });
  it("(a) dos medidas en frío con el mismo pid: reutilizado", () => {
    const seen = new Set<number>();
    expect(coldBackendValid(ok, { seenPids: seen, previousStatementEndUs: null }).valid).toBe(true);
    seen.add(ok.pid);
    expect(coldBackendValid({ ...ok, backendStartUs: 2_000_000, openedAtClientUs: 1_999_000 }, { seenPids: seen, previousStatementEndUs: 1_500_000 }))
      .toMatchObject({ valid: false, condition: "a" });
  });
  it("(b) backend_start no posterior al final de la medida anterior", () => {
    expect(coldBackendValid(ok, { seenPids: new Set(), previousStatementEndUs: 1_000_500 })).toMatchObject({ valid: false, condition: "b" });
  });
  it("(c) backend_start anterior a la apertura, más allá de la incertidumbre", () => {
    expect(coldBackendValid({ ...ok, backendStartUs: 999_000 }, { seenPids: new Set(), previousStatementEndUs: null })).toMatchObject({ valid: false, condition: "c" });
    expect(coldBackendValid({ ...ok, backendStartUs: 999_400 }, { seenPids: new Set(), previousStatementEndUs: null }).valid).toBe(true);
  });
  it("deriva: la mediana de la última ventana de 200 pasa de 3 veces la de las primeras 200", () => {
    const flat = normal(1, 400, 10, 1);
    expect(driftExceeded(flat)).toBe(false);
    expect(driftExceeded([...flat.slice(0, 200), ...normal(2, 200, 35, 1)])).toBe(true);
    expect(driftExceeded(flat.slice(0, 399))).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// T016: el guardia de la medición (perfTarget, la conexión directa de juntia-dev y nada más) y las piezas puras de
// measure.mjs. Van en este archivo para que la medición no sume ninguna otra prueba de tests/perf/ (T015).
// ---------------------------------------------------------------------------------------------------------------------
const base = {
  JUNTIA_DEV_SUPABASE_URL: `https://${DEV_REF}.supabase.co`,
  JUNTIA_DEV_PUBLISHABLE_KEY: "sb_publishable_sintetica",
  JUNTIA_DEV_SECRET_KEY: "sb_secret_sintetica",
  JUNTIA_DEV_DB_URL: `postgresql://postgres.${DEV_REF}:clave%40sintetica@aws-1-us-east-1.pooler.supabase.com:5432/postgres`,
};
const directOk = `postgresql://postgres:clave%40sintetica@db.${DEV_REF}.supabase.co:5432/postgres`;

describe("perfTarget: la conexión directa de juntia-dev y nada más", () => {
  it("sin --direct no la pide; con --direct la exige", () => {
    expect(perfTarget({ fileEnv: base }).directUrl).toBeNull();
    expect(() => perfTarget({ fileEnv: base, direct: true })).toThrow(new RegExp(`falta ${DIRECT_VAR}`));
  });
  it("acepta db.<ref>.supabase.co:5432 con usuario postgres", () => {
    expect(perfTarget({ fileEnv: { ...base, [DIRECT_VAR]: directOk }, direct: true }).directUrl).toBe(directOk);
  });
  it.each([
    ["el pooler de sesión", base.JUNTIA_DEV_DB_URL, /no es la conexión directa/],
    ["el pooler de transacción", `postgresql://postgres.${DEV_REF}:x@aws-1-us-east-1.pooler.supabase.com:6543/postgres`, /6543|5432|directa/],
    ["otro proyecto", "postgresql://postgres:x@db.otroproyectootroproy.supabase.co:5432/postgres", /no es la conexión directa ni el pooler/],
    ["producción", `postgresql://postgres:x@db.${PROD_REF}.supabase.co:5432/postgres`, /./],
    ["parámetros de libpq", `${directOk}?hostaddr=10.0.0.1`, /sin parámetros/],
    ["otro puerto", `postgresql://postgres:x@db.${DEV_REF}.supabase.co:6543/postgres`, /puerto 5432/],
    ["otro usuario", `postgresql://otro:x@db.${DEV_REF}.supabase.co:5432/postgres`, /usuario postgres/],
  ])("rechaza %s", (_name, url, message) => {
    expect(() => perfTarget({ fileEnv: { ...base, [DIRECT_VAR]: url }, direct: true })).toThrow(message);
  });
});

describe("measure.mjs: piezas puras", () => {
  const ids = pairIds("pocas");
  it("cada lectura va como Bruno, sin consultas antes del do medido", () => {
    for (const read of ["L1", "L2", "L3", "L4"]) {
      const sql = measuredDo(read, ids, "2026-12-01");
      expect(sql.startsWith("do $m$")).toBe(true);
      expect(sql).toContain(`"sub":"${ids.bruno}"`);
      expect(sql).toContain("perform set_config('juntia.measure'");
    }
    expect(readBody("L2", ids, "2026-12-01")).toContain('"before_us":9223372036854775807');
    expect(() => readBody("L9", ids, "2026-12-01")).toThrow();
  });
  it("lee el registro", () => {
    expect(parseRegister("123,1700000000000000,1700000000500000,4200:3")).toEqual({ pid: 123, backendStartUs: 1700000000000000, statementUs: 1700000000500000, serverUs: 4200, pages: 3 });
  });
  it("extrae los planes JSON de auto_explain y suma filas examinadas y bucles", () => {
    const plan = { Plan: { "Node Type": "Nested Loop", "Actual Loops": 1, "Actual Rows": 2, Plans: [
      { "Node Type": "Index Scan", "Relation Name": "distribution_shared_figures", "Actual Loops": 4, "Actual Rows": 1, "Rows Removed by Filter": 2 },
      { "Node Type": "Result", "Parent Relationship": "SubPlan", "Actual Loops": 3 },
    ] } };
    const notices = `NOTICE:  duration: 1.0 ms  plan:\n${JSON.stringify(plan)}\nNOTICE:  otra cosa {"no":"es plan"}\n`;
    const plans = extractPlans(notices);
    expect(plans).toHaveLength(1);
    const fp = planFootprint(plans);
    expect(fp.tables.distribution_shared_figures).toEqual({ examined: 12, loops: [4] });
    expect(fp.subplans).toEqual([3]);
  });
});
