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
import { compareCells, extractPlans, FIGURES, FINGERPRINT_FUNCTIONS, FINGERPRINT_TABLES, sha256, helperKind, measuredDo, normalizeCond, normalizePublic, outputDo, ownReadDo, parseRegister, planFootprint, planShapes, readBody, tableAccesses, TRAP_SETUP, TRAP_TABLES, trapHits, UID_PER_PARTNER } from "./measure.mjs";
import { analyzeSql, pairIds, statisticsSql } from "./ds9.mjs";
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

// ---------------------------------------------------------------------------------------------------------------------
// Criterio revisado de T018 (opción 3; veredicto de GPT sobre caf3e5b, D7). Controles positivos y negativos: la excepción
// de la cifra se admite solo en una sonda acotada y con la diferencia de planes conciliada; todo lo demás sigue fallando.
// ---------------------------------------------------------------------------------------------------------------------
describe("T018 · criterio D7 con la decisión 34.26 (validación de cada celda, bloqueantes y diagnóstico)", () => {
  const SEQ = "((user_id = $1) AND (kind = 'adjustment'::text) AND (month = (gm.m)::date) AND (seq < $2))";
  const RECALC = "with prm as (select 1) select r.seq<v_ch.seq";
  const probe = (rows: number, cond = SEQ, loops = 14, extra: object = {}) => ({ "Node Type": "Index Scan", "Relation Name": FIGURES,
    "Index Name": "distribution_shared_figures_rule", "Index Cond": cond, "Actual Rows": rows, "Actual Loops": loops, "Rows Removed by Filter": 0,
    "Shared Hit Blocks": 2 * loops, ...extra });
  const init = (fn: string, run: boolean) => ({ "Node Type": "Result", "Parent Relationship": "InitPlan", "Actual Rows": run ? 1 : 0, "Actual Loops": run ? 1 : 0, Output: [`juntia_private.${fn}()`] });
  const stmt = (node: object, run: boolean, text = RECALC) => ({ "Query Text": text, Plan: { "Node Type": "Limit", "Actual Rows": 1, "Actual Loops": 1,
    Plans: [init("current_uid", run), init("active_partner_id", run), node] } });
  const partner = { "Query Text": " select b.user_id from juntia_data.group_members a join juntia_data.group_members b", Plan: { "Node Type": "Limit", "Actual Rows": 1, "Actual Loops": 1 } };
  const uid = { "Query Text": "", Plan: { "Node Type": "Result", "Actual Rows": 1, "Actual Loops": 1,
    Output: ["(COALESCE(NULLIF(current_setting('request.jwt.claim.sub'::text, true), ''::text)))::uuid"] } };
  const other = (rows = 2) => ({ "Query Text": "select from distributions", Plan: { "Node Type": "Index Scan", "Relation Name": "distributions",
    "Index Name": "distributions_pkey", "Index Cond": "(id = $1)", "Actual Rows": rows, "Actual Loops": 1 } });
  const zero = Object.fromEntries(["distributions", "distribution_revisions", "distribution_allocations", "distribution_provision_marks", FIGURES].map((t) => [t, [0, 0, 0, 0]]));
  const cell = (plans: object[], fig = [0, 10, 0, 28], extra: object = {}) => ({ plans, marks: plans.length, truncated: 0, seqscanAfter: "on",
    trap: Object.fromEntries(TRAP_TABLES.map((t) => [t, 0])), counters: { ...zero, distributions: [0, 2, 0, 1], [FIGURES]: fig }, outputs: "[]", ...extra });
  // pocas: la sonda no encuentra nada y los InitPlan del lector no corren. muchas: encuentra una fila de Ana; corren los
  // dos InitPlan y quedan su llamada a active_partner_id y 1 + UID_PER_PARTNER llamadas a current_uid.
  const pocas = () => cell([other(), stmt(probe(0), false)]);
  const members = () => ({ "Query Text": "select from group_members", Plan: { "Node Type": "Index Scan", "Relation Name": "group_members", "Index Cond": "(user_id = $1)", "Actual Rows": 1, "Actual Loops": 1 } });
  // La consulta de cambios de cifra de un límite (clase ii), con las dos formas de la corrida 1 de T019.
  const sortedChanges = () => ({ "Query Text": "select c.seq from changes", Plan: { "Node Type": "Limit", "Actual Rows": 1, "Actual Loops": 1, Plans: [{ "Node Type": "Sort", "Actual Rows": 5, "Actual Loops": 1,
    Plans: [{ "Node Type": "Index Scan", "Relation Name": FIGURES, "Index Cond": "(user_id = $1)", "Actual Rows": 5, "Actual Loops": 1, "Shared Hit Blocks": 3 }] }] } });
  const hashedChanges = () => ({ "Query Text": "select c.seq from changes", Plan: { "Node Type": "Limit", "Actual Rows": 1, "Actual Loops": 1, Plans: [{ "Node Type": "Bitmap Heap Scan",
    "Relation Name": FIGURES, "Recheck Cond": "(user_id = $1)", "Actual Rows": 5, "Actual Loops": 1 }] } });
  const muchas = (p = probe(1), plans: object[] = []) => cell([other(), uid, ...Array(UID_PER_PARTNER).fill(uid), partner, stmt(p, true), ...plans], [0, 11, 0, 28]);

  it("admite la variación de una sonda acotada con la diferencia de planes conciliada (control positivo)", () => {
    const r = compareCells("L2", pocas(), muchas());
    expect(r.diffs).toEqual([]);
    expect(r.detail.figuresVariation.length).toBe(2);
    expect(helperKind(partner)).toBe("partner");
    expect(helperKind(uid)).toBe("uid");
  });
  it("falla si la sonda del recálculo pierde su límite de secuencia", () => {
    const cond = "((user_id = $1) AND (kind = 'adjustment'::text) AND (month = (gm.m)::date))";
    const r = compareCells("L2", cell([other(), stmt(probe(0, cond), false)]), muchas(probe(1, cond)));
    expect(r.diffs.join()).toMatch(/perdió su límite de secuencia/);
  });
  it("falla si la variación no viene de una sonda acotada (recorrido de las filas de una persona)", () => {
    const scan = (rows: number) => probe(rows, "((user_id = $1) AND (seq < $2))", 1);
    const r = compareCells("L2", cell([other(), stmt(scan(5), false)]), muchas(scan(40)));
    expect(r.diffs.join()).toMatch(/no son sondas de una fila/);
  });
  it("falla si una sonda examina más de una fila por bucle aunque tenga kind y mes", () => {
    const r = compareCells("L2", cell([other(), stmt(probe(0, SEQ, 1), false)]), muchas(probe(3, SEQ, 1)));
    expect(r.diffs.join()).toMatch(/más de una por bucle/);
  });
  it("falla con un recorrido de índice sin condición sobre la cifra", () => {
    const r = compareCells("L2", pocas(), muchas(probe(1, undefined as unknown as string, 14, { "Index Cond": undefined })));
    expect(r.diffs.join()).toMatch(/sin condición de índice/);
  });
  it("falla si cambia el número de sondas (idx_scan) o el de bucles de una sonda", () => {
    expect(compareCells("L2", pocas(), { ...muchas(), counters: { ...muchas().counters, [FIGURES]: [0, 11, 0, 29] } }).diffs.join()).toMatch(/sondas \(idx_scan\) en pocas/);
    expect(compareCells("L2", pocas(), muchas(probe(1, SEQ, 15))).diffs.join()).toMatch(/14 sondas acotadas en pocas y 15 en muchas/);
  });
  it("34.26: el número de planes y la conciliación de D7.3 son diagnóstico: una sentencia conocida que corre más veces o una llamada auxiliar no conciliada se registran sin bloquear", () => {
    const extra = compareCells("L2", cell([other(), stmt(probe(0), false), members()]), muchas(probe(1), [members(), members()]));
    expect(extra.diffs).toEqual([]);
    expect(extra.diagnostics.join()).toMatch(/planes no auxiliares/);
    const p1 = compareCells("L2", pocas(), muchas(probe(1), [partner]));
    expect(p1.diffs).toEqual([]);
    expect(p1.diagnostics.join()).toMatch(/no atribuidas al InitPlan/);
    expect(compareCells("L2", pocas(), muchas(probe(1), [uid])).diagnostics.join()).toMatch(/current_uid no atribuidas/);
  });
  it("una sentencia de más que lee Yo sigue bloqueando por los contadores o por la trampa", () => {
    const m = muchas(probe(1), [other()]);
    expect(compareCells("L2", pocas(), { ...m, counters: { ...m.counters, distributions: [0, 3, 0, 2] } }).diffs.join()).toMatch(/distributions: contadores/);
    expect(compareCells("L2", pocas(), { ...m, trap: { ...m.trap, distributions: 1 } }).diffs.join()).toMatch(/la trampa vio/);
  });
  it("falla con cualquier diferencia en las otras tablas, la trampa o los resultados públicos", () => {
    expect(compareCells("L2", pocas(), { ...muchas(), counters: { ...muchas().counters, distributions: [0, 3, 0, 1] } }).diffs.join()).toMatch(/distributions: contadores/);
    const m = muchas(); m.plans[0] = other(3);
    expect(compareCells("L2", pocas(), m).diagnostics.join()).toMatch(/distributions: filas/);
    expect(compareCells("L2", pocas(), { ...muchas(), trap: { ...muchas().trap, distribution_revisions: 1 } }).diffs.join()).toMatch(/la trampa vio/);
    expect(compareCells("L2", pocas(), { ...muchas(), outputs: "[1]" }).diffs.join()).toMatch(/resultados públicos/);
  });
  it("falla si una sonda solo corre a veces (un InitPlan o SubPlan que no es del lector cambia de bucles)", () => {
    const lazy = (loops: number) => ({ "Node Type": "Limit", "Parent Relationship": "InitPlan", "Subplan Name": "InitPlan 12", "Actual Rows": 0, "Actual Loops": loops,
      Plans: [probe(0, "((user_id = $1) AND (kind = 'standing'::text) AND (month < prm.wm))", loops)] });
    const r = compareCells("L2", cell([other(), stmt(lazy(1), false)]), muchas(lazy(0) as never));
    expect(r.diffs.join()).toMatch(/1 sondas acotadas en pocas y 0 en muchas/);
    expect(r.diagnostics.join()).toMatch(/bucles 1 ≠ 0/);
  });
  it("falla si un plan cambia de forma o queda truncado", () => {
    const seqScan = { "Node Type": "Seq Scan", "Relation Name": FIGURES, "Actual Rows": 1, "Actual Loops": 14 };
    expect(compareCells("L2", pocas(), muchas(seqScan as never)).diffs.join()).toMatch(/Seq Scan|otra forma/);
    expect(compareCells("L2", pocas(), { ...muchas(), truncated: 1 }).diffs.join()).toMatch(/truncado/);
  });
  it("falla si alguna sonda no baja por el índice (clave nula: bucles sin bloques leídos)", () => {
    const r = compareCells("L2", cell([other(), stmt(probe(0, SEQ, 14, { "Shared Hit Blocks": 13 }), false)]), muchas());
    expect(r.diffs.join()).toMatch(/alguna sonda no bajó por el índice/);
  });
  it("L3: cualquier variación en la cifra bloquea; su número de planes es diagnóstico (34.26)", () => {
    expect(compareCells("L3", pocas(), muchas()).diffs.join()).toMatch(/L3 tiene que ser idéntica/);
    const lazyOnly = cell([other(), uid, ...Array(UID_PER_PARTNER).fill(uid), partner, stmt(probe(0), true)]);
    const r = compareCells("L3", pocas(), lazyOnly);
    expect(r.diffs).toEqual([]);
    expect(r.diagnostics.join()).toMatch(/planes anidados/);
  });
  // Controles combinados (F175-26-1): una forma distinta o un número de planes distinto no apaga ningún bloqueante.
  it("forma distinta sin violación pasa con diagnóstico; con una sonda sin condición de índice, falla", () => {
    expect(compareCells("L2", cell([other(), stmt(probe(0), false), sortedChanges()]), muchas(probe(1), [hashedChanges()])).diffs).toEqual([]);
    const noCond = probe(1, "", 14, { "Index Cond": undefined });
    const r = compareCells("L2", cell([other(), stmt(probe(0), false), sortedChanges()]), muchas(noCond, [hashedChanges()]));
    expect(r.diagnostics.join()).toMatch(/otra forma|planes/);
    expect(r.diffs.join()).toMatch(/sin condición de índice|no fija user_id/);
  });
  it("distinto número de planes con un acceso a Yo: falla", () => {
    const yo = { "Query Text": "select from distributions", Plan: { "Node Type": "Index Scan", "Relation Name": "distribution_revisions", "Index Cond": "(distribution_id = $1)", "Actual Rows": 3, "Actual Loops": 1, "Shared Hit Blocks": 2 } };
    const m = muchas(probe(1), [yo]);
    const r = compareCells("L2", pocas(), { ...m, trap: { ...m.trap, distribution_revisions: 3 } });
    expect(r.diagnostics.join()).toMatch(/planes/);
    expect(r.diffs.join()).toMatch(/la trampa vio/);
    expect(r.diffs.join()).toMatch(/distribution_revisions: accesos distintos/);
  });
  it("forma distinta con pérdida del límite de secuencia: falla", () => {
    const noSeq = "((user_id = $1) AND (kind = 'adjustment'::text) AND (month = (gm.m)::date))";
    const r = compareCells("L2", cell([other(), stmt(probe(0), false), sortedChanges()]), muchas(probe(1, noSeq), [hashedChanges()]));
    expect(r.diagnostics.join()).toMatch(/otra forma|planes/);
    expect(r.diffs.join()).toMatch(/perdió su límite de secuencia/);
  });
  it("distinta cantidad de planes con resultados públicos distintos: falla", () => {
    const r = compareCells("L2", pocas(), { ...muchas(probe(1), [members()]), outputs: "[1]" });
    expect(r.diffs.join()).toMatch(/resultados públicos/);
  });
  it("la captura incompleta dentro de una celda bloquea aunque la forma también difiera", () => {
    const r = compareCells("L2", cell([other(), stmt(probe(0), false), sortedChanges()]), { ...muchas(probe(1), [hashedChanges()]), marks: 99 });
    expect(r.diffs.join()).toMatch(/avisos de plan/);
  });
  it("una sentencia desconocida o una relación inesperada bloquean", () => {
    const odd = { "Query Text": "select from profiles where x", Plan: { "Node Type": "Index Scan", "Relation Name": "auth_users_shadow", Schema: "juntia_data", "Index Cond": "(id = $1)", "Actual Rows": 1, "Actual Loops": 1 } };
    const r = compareCells("L2", pocas(), muchas(probe(1), [odd]));
    expect(r.diffs.join()).toMatch(/solo corren en una pareja/);
    expect(r.diffs.join()).toMatch(/relación inesperada/);
  });
  it("F175-26-2: la MISMA sonda excesiva en las dos parejas falla (cada sonda se comprueba sola)", () => {
    const r = compareCells("L2", cell([other(), stmt(probe(3, SEQ, 1), false)]), cell([other(), stmt(probe(3, SEQ, 1), false)]));
    expect(r.diffs.join()).toMatch(/más de una por bucle/);
  });
  it("F175-26-2: una consulta de varios cambios de cifra (clase ii) puede devolver varias filas si es igual en las dos", () => {
    expect(compareCells("L2", cell([other(), stmt(probe(0), false), hashedChanges()]), muchas(probe(1), [hashedChanges()])).diffs).toEqual([]);
  });
  it("la huella cubre todas las funciones del camino medido, sus auxiliares y las tablas de la distribución (T022)", () => {
    for (const f of ["distribution_figures", "active_partner_id", "active_couple_id", "is_couple_member", "shares_couple_with", "current_uid", "distribution_today"])
      expect(FINGERPRINT_FUNCTIONS).toContain(f);
    for (const t of [FIGURES, "distributions", "group_members", "groups"]) expect(FINGERPRINT_TABLES).toContain(t);
    // Corrida 1 de T019: la siembra analiza explícitamente todas esas tablas y la huella registra sus estadísticas.
    for (const t of FINGERPRINT_TABLES) expect(analyzeSql()).toContain(`analyze juntia_data.${t};`);
    for (const k of ["pg_stats", "most_common_vals", "histogram_bounds", "reltuples", "last_autoanalyze", "autoanalyze_count", "pg_settings", "Query Tuning"]) expect(statisticsSql()).toContain(k);
    expect(sha256("a")).toBe("ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb");
  });
  it("normaliza solo identidades, identificadores, instantes y cursores (D7.4)", () => {
    const ids = pairIds("pocas");
    const a = normalizePublic({ user_id: ids.ana, recorded_at: "2026-12-11T01:56:25.54+00:00", next_cursor: "eyJx", version: 30, amount_minor: "100" }, ids);
    const b = normalizePublic({ user_id: pairIds("muchas").ana, recorded_at: "2026-12-11T01:59:36.81+00:00", next_cursor: "eyJy", version: 30, amount_minor: "100" }, pairIds("muchas"));
    expect(a).toBe(b);
    expect(normalizePublic({ version: 31 }, ids)).not.toBe(normalizePublic({ version: 30 }, ids));
    expect(normalizePublic({ amount_minor: "101" }, ids)).not.toBe(normalizePublic({ amount_minor: "100" }, ids));
    expect(outputDo("L2", ids, "2026-12-01")).toContain("insert into f1_out(r) values(r)");
    expect(normalizeCond("(user_id = ('a0d59000-0000-4000-8000-000000000001'::uuid)) AND (seq < 45)")).toBe(normalizeCond("(user_id = $10) AND (seq < $20)"));
  });
});
