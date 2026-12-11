// 008 · T031 · Lo ejecutado de la Distribución mensual contra el oráculo y contra el esperado a mano (ADR-021 §4.1–§4.6,
// `[V]` 2 y `[V]` 3; research R13; FR-014, FR-024, FR-032a, FR-034, FR-040–FR-049, FR-055, FR-071; SC-002, SC-003).
// - R13: juntia_private.distribution_executed = classify del dominio = el esperado escrito a mano en el dataset, por
//   destino, por meta y en «Pagado con meta», en cada contexto (Yo de Ana, Yo de Bruno, Nosotros) y en cada mes con
//   hechos (M0 y M−1) de DS-4, DS-5 y DS-7, también después de cada corrección de FR-048 (DS-4, acumulativas).
// - `[V]` 2: Σ de los destinos = total_destinado_neto de metric_months, en cada contexto y mes, incluidos negativos,
//   participación cero, uso pendiente ajeno y cada corrección.
// - SC-002 sin solapes, hecho por hecho: los hechos de DS-4 entran de uno en uno; lo que cambia la sentencia después de
//   cada uno es exactamente un destino por contexto (o ninguno), el de la tabla de dataset.md, y el detalle por hecho
//   del oráculo dice lo mismo.
// - FR-044: una instancia de Recurrentes prevista o pendiente, en el mismo mes y destino, no cambia lo ejecutado ni Σ.
// - SC-003: con y sin distribución, las cifras de Inicio, Actividad, Balance, presupuestos, Análisis, Metas, DEC-G04 y
//   §5.1 no cambian, con el comparador completo de 007-T014 (support/sc001.ts), sin cambios.
// DS-6 (orígenes por Mover a Pareja y aportes programados) es de T032; DS-10 (con el día simulado), de T034.
// Datos ficticios; M0 es el mes real de Bogotá y los hechos van el día 1 de su mes.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { classify, type ExecutedRow } from "../../src/domain/distribution";
import {
  applyChanges, buildFacts, COUPLE, DS4, DS5, DS7, minor, monthAt,
  type BuiltFact, type ClassifyInputs, type ContextKey, type ExpectedRow, type ExpectedRows, type FixtureFact, type FixtureGoal,
} from "../fixtures/distribution/dataset";
import { rpc, setupCoupleFixtures } from "./support/couple";
import {
  applyCorrection, bogotaMonth, bogotaToday, resetDistributions, seedFact, seedGoals, seedRules, writeDistribution,
  type Cast, type Seeded,
} from "./support/distribution-seed";
import { PsqlClient } from "./support/psql-client";
import { figuresSnapshot } from "./support/sc001";
import { runnerSql } from "./support/sql";

const CASE_TIMEOUT = 300_000;
const CONTEXTS: readonly ContextKey[] = ["ana", "bruno", "us"];
const ORDER = ["day_to_day", "commitments", "provisions", "goals", "shared", "other"];
const fixtures = setupCoupleFixtures();
const actors = new Set<string>();
let reader: PsqlClient, readerB: PsqlClient;

beforeAll(async () => { [reader, readerB] = await Promise.all([new PsqlClient("Lector").open(), new PsqlClient("LectorB").open()]); });
afterAll(async () => {
  await Promise.all([reader, readerB].filter(Boolean).map((c) => c.close()));
  resetDistributions([...actors]);
});

async function newCouple(): Promise<Cast> {
  const p = await fixtures.couple();
  actors.add(p.sara.id); actors.add(p.tomas.id);
  resetDistributions([p.sara.id, p.tomas.id]);
  return { ana: p.sara, bruno: p.tomas, groupId: p.groupId };
}

// ---------------------------------------------------------------------------------------------------------------------
// Las tres fuentes en una sola forma: destino, meta por clave del dataset, importe y «Pagado con meta» (null = ninguno).
// ---------------------------------------------------------------------------------------------------------------------
type Row = { shownAs: string; goal: string | null; executedMinor: bigint; paidMinor: bigint | null };
const sortRows = (rows: Row[]) => [...rows].sort((a, b) => ORDER.indexOf(a.shownAs) - ORDER.indexOf(b.shownAs) || (a.goal ?? "").localeCompare(b.goal ?? ""));
const fromHand = (rows: readonly ExpectedRow[]): Row[] =>
  sortRows(rows.map((r) => ({ shownAs: r.shownAs, goal: r.goal ?? null, executedMinor: minor(r.pesos), paidMinor: r.paidPesos === undefined ? null : minor(r.paidPesos) })));
const fromOracle = (rows: readonly ExecutedRow[]): Row[] =>
  sortRows(rows.map((r) => ({ shownAs: r.shownAs, goal: r.goalId, executedMinor: r.executedMinor, paidMinor: r.paidWithGoalMinor })));
const sum = (rows: readonly Row[]) => rows.reduce((s, r) => s + r.executedMinor, 0n);
const show = (rows: readonly Row[]) => rows.map((r) => `${r.shownAs}${r.goal ? `:${r.goal}` : ""} ${r.executedMinor}${r.paidMinor === null ? "" : ` pagado ${r.paidMinor}`}`);

const who = (cast: Cast, ctx: ContextKey) => (ctx === "bruno" ? cast.bruno.id : cast.ana.id);
const sqlContext = (ctx: ContextKey) => (ctx === "us" ? "us" : "me");

/** La sentencia, con la revisión que rige el mes en ese contexto (la misma que compone distribution_screen). */
async function sqlRows(cast: Cast, ctx: ContextKey, month: string, goalKeys: ReadonlyMap<string, string>): Promise<Row[]> {
  await reader.as(who(cast, ctx));
  const c = sqlContext(ctx);
  const raw = await reader.json(`select juntia_private.distribution_executed('${c}','${month}'::date,
    (juntia_private.distribution_effective('${c}','${month}'::date)->>'revision_id')::uuid)::text;`) as
    { shown_as: string; goal_id: string | null; executed_minor: string; paid_with_goal_minor: string | null }[] | null;
  expect(raw, `${ctx} ${month}: un mes pasado o en curso no devuelve nulo`).not.toBeNull();
  return sortRows(raw!.map((r) => {
    const goal = r.goal_id === null ? null : goalKeys.get(r.goal_id);
    if (goal === undefined) throw new Error(`meta desconocida en la sentencia: ${r.goal_id}`);
    return { shownAs: r.shown_as, goal, executedMinor: BigInt(r.executed_minor), paidMinor: r.paid_with_goal_minor === null ? null : BigInt(r.paid_with_goal_minor) };
  }));
}

/** total_destinado_neto de metric_months en ese contexto y mes, leído como la persona; null si la fila no existe. */
async function metricTotal(cast: Cast, ctx: ContextKey, month: string): Promise<bigint | null> {
  await reader.as(who(cast, ctx));
  const v = await reader.value(`select coalesce((select total_destinado_neto from public.metric_months where context='${sqlContext(ctx)}' and month='${month}'::date),'-');`);
  return v === "-" ? null : BigInt(v);
}

function oracle(facts: readonly BuiltFact[], ctx: ContextKey, month: string, inputs: ClassifyInputs) {
  const i = inputs[ctx] ?? { marks: [], hasShared: false };
  return classify(facts, ctx === "us" ? { scope: "us", groupId: COUPLE, month } : { scope: "me", userId: ctx, month }, i.marks, i.hasShared);
}

/**
 * En cada contexto y mes: sentencia = oráculo (R13); = el esperado a mano cuando el dataset lo escribe; Σ =
 * total_destinado_neto ([V] 2; sin hechos, ni filas ni fila de metric_months).
 */
async function expectMonths(label: string, cast: Cast, m0: string, facts: readonly FixtureFact[], goals: readonly FixtureGoal[], rulesKeys: Parameters<typeof buildFacts>[2],
  months: readonly number[], hand: Readonly<Partial<Record<number, ExpectedRows>>>, inputs: (m: number) => ClassifyInputs, goalKeys: ReadonlyMap<string, string>) {
  const built = buildFacts(facts, goals, rulesKeys, m0);
  for (const m of months) {
    const month = monthAt(m0, m);
    for (const ctx of CONTEXTS) {
      const where = `${label} · ${ctx} · M${m >= 0 ? "+" : ""}${m}`;
      const sql = await sqlRows(cast, ctx, month, goalKeys);
      const fromDomain = fromOracle(oracle(built, ctx, month, inputs(m)).rows);
      expect(show(sql), `${where}: sentencia = oráculo`).toEqual(show(fromDomain));
      const expected = hand[m]?.[ctx];
      if (expected) expect(show(sql), `${where}: sentencia = esperado a mano`).toEqual(show(fromHand(expected)));
      const total = await metricTotal(cast, ctx, month);
      if (total === null) expect(show(sql), `${where}: sin fila de metric_months, sin destinos`).toEqual([]);
      else expect(sum(sql), `${where}: Σ = total_destinado_neto`).toBe(total);
    }
  }
}

type Delta = { key: string; executed: bigint; paid: bigint };
function delta(before: readonly Row[], after: readonly Row[]): Delta[] {
  const index = (rows: readonly Row[]) => new Map(rows.map((r) => [`${r.shownAs}|${r.goal ?? ""}`, r]));
  const b = index(before), a = index(after);
  const out: Delta[] = [];
  for (const k of new Set([...b.keys(), ...a.keys()])) {
    const x = b.get(k), y = a.get(k);
    const d = { key: k, executed: (y?.executedMinor ?? 0n) - (x?.executedMinor ?? 0n), paid: (y?.paidMinor ?? 0n) - (x?.paidMinor ?? 0n) };
    if (d.executed !== 0n || d.paid !== 0n || !x !== !y) out.push(d);
  }
  return out.sort((p, q) => p.key.localeCompare(q.key));
}
const goalKeysOf = (goals: Readonly<Record<string, string>>) => new Map(Object.entries(goals).map(([k, id]) => [id, k]));
const ok = (label: string) => (r: { error: unknown }) => expect(r.error, label).toBeNull();

// =====================================================================================================================
describe("DS-4 · lo ejecutado en M0 y M−1, hecho por hecho y con las correcciones de FR-048", () => {
  it("R13, [V] 2, SC-002 sin solapes, FR-048 y FR-044", async () => {
    const cast = await newCouple();
    const m0 = bogotaMonth(), today = bogotaToday();
    const goals = seedGoals(cast, DS4.goals, m0, { viaje: { ana: 2_000_000n, bruno: 1_000_000n }, soat: { ana: 200_000n } });
    const goalKeys = goalKeysOf(goals);
    const rules = await seedRules(cast, DS4.rules, today);
    for (const w of DS4.writes) ok(w.id)(await writeDistribution(cast, w, m0, goals));
    const inputs = (m: number) => (m < 0 ? DS4.classifyInputsPast : DS4.classifyInputs);

    // SC-002 sin solapes: cada hecho entra solo y mueve un destino por contexto (o ninguno), el de la tabla.
    const seeded = new Map<string, Seeded>();
    let facts: FixtureFact[] = [];
    let before: Record<ContextKey, Row[]> = { ana: [], bruno: [], us: [] };
    for (const ctx of CONTEXTS) before[ctx] = await sqlRows(cast, ctx, m0, goalKeys);
    for (const f of DS4.facts) {
      seeded.set(f.key, await seedFact(cast, f, m0, today, goals, rules));
      facts = [...facts, f];
      const after: Record<ContextKey, Row[]> = { ana: [], bruno: [], us: [] };
      for (const ctx of CONTEXTS) after[ctx] = await sqlRows(cast, ctx, m0, goalKeys);
      const built = buildFacts(facts, DS4.goals, DS4.rules, m0);
      for (const ctx of CONTEXTS) {
        const expected = (DS4.byFact as Record<string, Partial<Record<ContextKey, ExpectedRow | null>>>)[f.key][ctx] ?? null;
        const want: Delta[] = expected === null ? [] : [{ key: `${expected.shownAs}|${expected.goal ?? ""}`, executed: minor(expected.pesos), paid: expected.paidPesos === undefined ? 0n : minor(expected.paidPesos) }];
        expect(delta(before[ctx], after[ctx]), `${f.key} · ${ctx}: la sentencia lo pone en un solo destino`).toEqual(want);
        const detail = oracle(built, ctx, m0, DS4.classifyInputs).detail.filter((d) => d.factId === f.key)
          .map((d) => ({ key: `${d.shownAs}|${d.goalId ?? ""}`, executed: d.executedMinor, paid: d.paidWithGoalMinor ?? 0n }));
        expect(detail, `${f.key} · ${ctx}: el detalle por hecho del oráculo`).toEqual(want);
      }
      before = after;
    }

    // R13 y [V] 2 con todos los hechos: M0 con su esperado a mano; M−1 todavía sin hechos.
    await expectMonths("DS-4", cast, m0, facts, DS4.goals, DS4.rules, [-1, 0], { ...DS4.rows, [-1]: { ana: [], bruno: [], us: [] } }, inputs, goalKeys);
    for (const ctx of CONTEXTS) expect(await metricTotal(cast, ctx, m0), `Σ de ${ctx} en M0 (DS-4, a mano)`).toBe(minor(DS4.totals[0][ctx]));

    // FR-048: las correcciones, acumulativas, cada una con su esperado a mano (un contexto que no nombra no cambia).
    const current: Record<number, Record<string, readonly ExpectedRow[]>> = { 0: { ...DS4.rows[0] }, [-1]: { ana: [], bruno: [], us: [] } };
    for (const c of DS4.corrections) {
      await applyCorrection(cast, seeded, c.changes, m0, today, goals, rules);
      facts = applyChanges(facts, c.changes);
      for (const [m, r] of Object.entries(c.rows)) if (r) current[Number(m)] = { ...(current[Number(m)] ?? {}), ...r };
      await expectMonths(`${c.key} (${c.description})`, cast, m0, facts, DS4.goals, DS4.rules, [-1, 0], structuredClone(current) as Record<number, ExpectedRows>, inputs, goalKeys);
    }

    // FR-044: una regla nueva con su instancia de hoy por confirmar y las previstas del mes, privada y compartida, en el
    // destino de los compromisos: lo ejecutado y Σ no cambian (la sentencia no lee instancias pendientes).
    const snapshot = async () => {
      const out: Record<string, unknown> = {};
      for (const ctx of CONTEXTS) out[ctx] = { rows: show(await sqlRows(cast, ctx, m0, goalKeys)), total: String(await metricTotal(cast, ctx, m0)) };
      return out;
    };
    const beforeRules = await snapshot();
    const extra = await seedRules(cast, [{ key: "luz-ana", name: "Luz", scope: "private", owner: "ana", pesos: 90_000n },
      { key: "gas", name: "Gas", scope: "shared", owner: null, pesos: 70_000n }], today);
    await reader.as(cast.ana.id);
    for (const rule of Object.values(extra)) {
      const states = await reader.value(`select string_agg(distinct x.state,',' order by x.state) from public.recurring_occurrences_between('${m0}'::date,
        (('${m0}'::date+interval '1 month')::date-1),'any','${rule}') x;`);
      expect(states.split(",").every((s) => s === "pending" || s === "forecast") && states.includes("pending"), `instancias de M0 sin confirmar: ${states}`).toBe(true);
    }
    expect(await snapshot(), "FR-044: las instancias sin confirmar no son ejecutado").toEqual(beforeRules);
  }, CASE_TIMEOUT);
});

// =====================================================================================================================
describe("DS-5 · fondos ajenos pendientes (precisión 5; FR-042), sin distribuciones", () => {
  for (const v of DS5.variants) {
    it(v.key, async () => {
      const cast = await newCouple();
      const m0 = bogotaMonth(), today = bogotaToday();
      const goals = seedGoals(cast, DS5.goals, m0, { hogar: { ana: 1_000_000n, bruno: 1_000_000n } });
      const fact = DS5.expense(v.brunoStatus, v.status);
      await seedFact(cast, fact, m0, today, goals, {});
      await expectMonths(`DS-5 ${v.key}`, cast, m0, [fact], DS5.goals, [], [0], { 0: v.rows }, () => DS5.classifyInputs, goalKeysOf(goals));
    }, CASE_TIMEOUT);
  }
});

// =====================================================================================================================
describe("DS-7 · provisión que perdió la fecha y planes con y sin vínculo (FR-034; D-A)", () => {
  it("el aporte sigue en provisiones; el plan sin vínculo al día a día y con vínculo a compromisos", async () => {
    const cast = await newCouple();
    const m0 = bogotaMonth(), today = bogotaToday();
    // La meta archivada de DS-7 solo sirve a sus escrituras rechazadas (T021/T022); aquí no se siembra.
    const used = DS7.goals.filter((g) => g.status === undefined);
    const goals = seedGoals(cast, used, m0);
    const rules = await seedRules(cast, DS7.rules, today);
    const write = (id: string) => DS7.writes.find((w) => w.id === id)!;
    ok("ds7-crea")(await writeDistribution(cast, write("ds7-crea"), m0, goals));
    // Los cambios en Metas entre escrituras, por sus funciones: «curso» se archiva y «prima» pierde la fecha.
    const goalVersion = (id: string) => Number(runnerSql(`select version from juntia_data.savings_goals where id='${id}';`));
    for (const e of DS7.goalEvents) {
      const id = goals[e.goal];
      if ("status" in e.set) {
        await rpc(cast.ana.client, "archive_goal", { p_idempotency_key: randomUUID(), p_goal_id: id, p_expected_version: goalVersion(id) });
      } else {
        const g = used.find((x) => x.key === e.goal)!;
        await rpc(cast.ana.client, "update_goal", { p_idempotency_key: randomUUID(), p_goal_id: id, p_expected_version: goalVersion(id), p_name: g.name, p_goal_type: "other",
          p_target_minor: String(minor(g.targetPesos)), p_target_month: null });
      }
    }
    ok("ds7-conserva")(await writeDistribution(cast, write("ds7-conserva"), m0, goals));
    for (const f of DS7.facts) await seedFact(cast, f, m0, today, goals, rules);
    await expectMonths("DS-7", cast, m0, DS7.facts, used, DS7.rules, [0], { 0: DS7.rows }, () => DS7.classifyInputs, goalKeysOf(goals));
  }, CASE_TIMEOUT);
});

// =====================================================================================================================
describe("SC-003 · con y sin distribución, ninguna cifra de MVP-1 cambia ([V] 3, servidor)", () => {
  it("Inicio, Actividad, Balance, presupuestos, Análisis, Metas, DEC-G04 y §5.1: 0 diferencias, con el comparador de 007-T014", async () => {
    const cast = await newCouple();
    const m0 = bogotaMonth(), today = bogotaToday();
    const goals = seedGoals(cast, DS4.goals, m0, { viaje: { ana: 2_000_000n, bruno: 1_000_000n }, soat: { ana: 200_000n } });
    const rules = await seedRules(cast, DS4.rules, today);
    // El mismo dataset de dinero de DS-4 en las dos fotos, más un presupuesto de cada contexto (FR-055).
    await rpc(cast.ana.client, "create_budget", { p_idempotency_key: randomUUID(), p_context: "me", p_category_id: "transport", p_limit_minor: "50000000" });
    await rpc(cast.ana.client, "create_budget", { p_idempotency_key: randomUUID(), p_context: "us", p_category_id: "transport", p_limit_minor: "90000000" });
    for (const f of DS4.facts) await seedFact(cast, f, m0, today, goals, rules);
    const snapshot = () => figuresSnapshot([[cast.ana.id, reader], [cast.bruno.id, readerB]]);
    const without = await snapshot();
    // Con distribución: las tres raíces de DS-4 (con marca de provisión y «Lo de Nosotros») y un ajuste de M+1.
    for (const w of DS4.writes) ok(w.id)(await writeDistribution(cast, w, m0, goals));
    ok("ajuste de M+1")(await writeDistribution(cast, { id: "sc003-m1", who: "bruno", context: "me", call: "save_distribution_adjustment", month: 1,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 1_000_000n }], sharedFigure: 200_000n },
      expect: { op: "future_adjustment", revisions: [] } }, m0, goals));
    expect(await snapshot(), "las mismas cifras con la distribución").toEqual(without);
  }, CASE_TIMEOUT);
});
