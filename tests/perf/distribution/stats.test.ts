// 008 · T015 · Prueba pura de la estadística de la medición (sin base de datos). Datos sintéticos fijos, con semilla.
// Para que la prueba corra en segundos, los casos de la corrida usan 300 medidas en caliente y 2.000 remuestreos; la
// corrida real usa 1.000 y 10.000 (DEFAULTS, comprobado abajo). Solo en caliente: la medición en frío queda diferida y
// no ejecutada (decisión 34.25 del maestro).
import { describe, expect, it } from "vitest";
import {
  analyze, DEFAULTS, driftExceeded, holm, READS, rng, shuffled, tost, ci90, bootstrapDeltas, quantile,
  type BlockC, type BlockV, type Cell, type Read,
} from "./stats";
import { DEV_REF, PROD_REF } from "../../../scripts/dev-target/guard.mjs";
import { extractPlans, measuredDo, ownReadDo, parseRegister, planFootprint, planShapes, readBody, tableAccesses, TRAP_SETUP, TRAP_TABLES, trapHits } from "./measure.mjs";
import { pairIds } from "./ds9.mjs";
import { perfTarget } from "./target.mjs";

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
const cell = (seed: number, read: Read, shift = 0): Cell => normal(seed, 300, MEAN[read] + shift, MEAN[read] * 0.05);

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
    expect(DEFAULTS).toEqual({ resamples: 10_000, alpha: 0.05, noiseQuantile: 0.975, floor: 0.05, ceiling: 0.2 });
  });

  it("dos muestras de la misma distribución → pasa", () => {
    const r = analyze({ structureOk: true, ...blocks(), ...RUN });
    expect(r.outcome).toBe("pasa");
    // Dos familias de 8, cada una con su Holm: 4 lecturas × mediana y p95. Ninguna comparación en frío.
    expect(r.aa).toHaveLength(8);
    expect(r.ab).toHaveLength(8);
    for (const rows of [r.aa, r.ab]) expect(new Set(rows.map((x) => `${x.read}/${x.stat}`)).size).toBe(8);
    expect(Object.keys(r.margins!.L1).sort()).toEqual(["T_med", "T_p95"]);
    expect(r.noise).toHaveLength(8);
    // Con el piso: T_med y T_p95 nunca bajan del 5 % de la mediana y del p95 de «pocas» en C.
    for (const read of READS) {
      expect(r.margins![read].T_med).toBeGreaterThanOrEqual(0.05 * quantile(blocks().c[read].pocas, 0.5) - 1e-9);
      expect(r.margins![read].T_p95).toBeGreaterThanOrEqual(0.05 * quantile(blocks().c[read].pocas, 0.95) - 1e-9);
    }
  }, 60_000);

  it("«muchas» desplazada 2T → falla", () => {
    const base = analyze({ structureOk: true, ...blocks(), ...RUN });
    const twoT = (2 * base.margins!.L3.T_med) / MEAN.L3;
    const r = analyze({ structureOk: true, ...blocks({ muchasShift: twoT }), ...RUN });
    expect(r.outcome).toBe("falla");
    expect(r.aa.every((x) => x.rejected)).toBe(true);
    expect(r.ab.find((x) => x.read === "L3" && x.stat === "median")!.rejected).toBe(false);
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

  it("Holm se aplica por separado a las 8 A/A y a las 8 A/B", () => {
    const r = analyze({ structureOk: true, ...blocks(), ...RUN });
    for (const rows of [r.aa, r.ab]) {
      const { adjusted } = holm(rows.map((x) => x.p));
      expect(rows.map((x) => x.pHolm)).toEqual(adjusted);
    }
  }, 60_000);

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
  it("deriva: la mediana de la última ventana de 200 pasa de 3 veces la de las primeras 200", () => {
    const flat = normal(1, 400, 10, 1);
    expect(driftExceeded(flat)).toBe(false);
    expect(driftExceeded([...flat.slice(0, 200), ...normal(2, 200, 35, 1)])).toBe(true);
    expect(driftExceeded(flat.slice(0, 399))).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// T016: el guardia de la medición (perfTarget: juntia-dev y nada más) y las piezas puras de
// measure.mjs. Van en este archivo para que la medición no sume ninguna otra prueba de tests/perf/ (T015).
// ---------------------------------------------------------------------------------------------------------------------
const base = {
  JUNTIA_DEV_SUPABASE_URL: `https://${DEV_REF}.supabase.co`,
  JUNTIA_DEV_PUBLISHABLE_KEY: "sb_publishable_sintetica",
  JUNTIA_DEV_SECRET_KEY: "sb_secret_sintetica",
  JUNTIA_DEV_DB_URL: `postgresql://postgres.${DEV_REF}:clave%40sintetica@aws-1-us-east-1.pooler.supabase.com:5432/postgres`,
};

describe("perfTarget: juntia-dev y nada más (sin conexión directa, 34.25)", () => {
  it("acepta la conexión de .env.test de juntia-dev y no pide ninguna otra", () => {
    const t = perfTarget({ fileEnv: base });
    expect(t.ref).toBe(DEV_REF);
    expect(t).not.toHaveProperty("directUrl");
    expect(perfTarget({ fileEnv: { ...base, JUNTIA_DEV_DB_DIRECT_URL: "postgresql://postgres:x@db.otro.supabase.co:5432/postgres" } })).not.toHaveProperty("directUrl");
  });
  it.each([
    ["producción", { JUNTIA_DEV_DB_URL: `postgresql://postgres.${PROD_REF}:x@aws-1-us-east-1.pooler.supabase.com:5432/postgres` }],
    ["otro proyecto", { JUNTIA_DEV_SUPABASE_URL: "https://otroproyectootroproy.supabase.co" }],
    ["sin URL de base", { JUNTIA_DEV_DB_URL: "" }],
  ])("rechaza %s", (_name, override) => {
    expect(() => perfTarget({ fileEnv: { ...base, ...override } })).toThrow();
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
    const { plans, marks, truncated } = extractPlans(notices);
    expect(plans).toHaveLength(1);
    expect([marks, truncated]).toEqual([1, 0]);
    const fp = planFootprint(plans);
    expect(fp.tables.distribution_shared_figures).toEqual({ examined: 12, loops: [4], rows: [4] });
    expect(fp.subplans).toEqual([3]);
  });
  it("la correspondencia de planes compara la forma sin cifras y localiza los Seq Scan (T018 ampliado)", () => {
    const idx = { Plan: { "Node Type": "Index Scan", "Relation Name": "distributions", "Index Name": "distributions_owner_key", "Index Cond": "(owner_user_id = $1)", "Actual Rows": 1, "Actual Loops": 1 } };
    const full = { Plan: { "Node Type": "Index Scan", "Relation Name": "distribution_revisions", "Index Name": "distribution_revisions_pkey", Filter: "x", "Actual Rows": 1, "Actual Loops": 1 } };
    const idx2 = { Plan: { ...idx.Plan, "Actual Rows": 9, "Actual Loops": 3 } };
    const seq = { Plan: { "Node Type": "Seq Scan", "Relation Name": "distribution_allocations", "Actual Rows": 1, "Actual Loops": 1 } };
    expect(planShapes([idx])).toEqual(planShapes([idx2]));
    expect(planShapes([idx])).not.toEqual(planShapes([seq]));
    expect(tableAccesses([idx, seq])).toEqual([
      { table: "distributions", node: "Index Scan", index: "distributions_owner_key", unbounded: false },
      { table: "distribution_allocations", node: "Seq Scan", index: null, unbounded: false },
    ]);
    expect(tableAccesses([full])).toEqual([{ table: "distribution_revisions", node: "Index Scan", index: "distribution_revisions_pkey", unbounded: true }]);
  });
  it("un aviso truncado o ilegible cuenta y no se ignora (O175-2)", () => {
    const whole = `NOTICE:  plan:\n{"Plan":{"Node Type":"Result"}}\n`;
    expect(extractPlans(whole + 'NOTICE:  plan:\n{"Plan":{"Node Type":"Seq').truncated).toBe(1);
    expect(extractPlans(whole + 'NOTICE:  plan:\n{"Plan":{"Node Type" "x"}}\n')).toMatchObject({ marks: 2, truncated: 1 });
    expect(extractPlans(whole + 'NOTICE:  plan: sin json').truncated).toBe(1);
  });
  it("la trampa de accesos a Yo cubre las cuatro tablas y solo vive en un rollback (O175-1)", () => {
    expect(TRAP_TABLES).toEqual(["distributions", "distribution_revisions", "distribution_allocations", "distribution_provision_marks"]);
    for (const t of TRAP_TABLES) expect(TRAP_SETUP).toContain(`create policy f1_trap on juntia_data.${t} as restrictive for select`);
    expect(trapHits("NOTICE:  F1_TRAP distributions\nNOTICE:  F1_TRAP distribution_revisions\nNOTICE:  F1_TRAP distribution_revisions\n"))
      .toEqual({ distributions: 1, distribution_revisions: 2, distribution_allocations: 0, distribution_provision_marks: 0 });
    expect(ownReadDo(pairIds("muchas"), "2026-12-01")).toContain(`"sub":"${pairIds("muchas").ana}"`);
  });
});
