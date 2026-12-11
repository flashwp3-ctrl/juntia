// 008 · T035 · La distribución en la exportación (research R15; ADR-021 §7.2; FR-083, FR-090; M-4, M-5). En rojo hasta
// T036. Las tres claves JSON al final y los seis record_type del CSV; `choice` con su vocabulario propio y ningún literal
// de `op` en ninguna parte del archivo; el primer mes de by_month solo con lo que quien exporta ya ve; revision_ref y
// revision_effect en una operación de dos revisiones; orden total (dos metas con el mismo nombre → dos exportaciones
// idénticas); sin UUID, seq, part, op, version, claves ni cursores. Con DS-6 sembrado, las tres claves existen y no están
// vacías y cada record_type aparece al menos una vez, para Ana y para Bruno (F174-3). Ana = sara y Bruno = tomas de las
// fixtures de la pareja; los esperados están escritos a mano. planning-export.test.ts no se toca (M-2).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { rpc, setupCoupleFixtures, type Account } from "./support/couple";
import { runnerSql } from "./support/sql";
import { exportTransactions } from "../../src/lib/db/export";
import {
  distributionScreen, saveDistributionAdjustment, saveDistributionStanding, type DistributionContext, type DistributionPayload,
} from "../../src/lib/db/distribution";
import { CHOICES, OPS } from "../../src/domain/distribution/choice";
import { DS6, minor, monthAt } from "../fixtures/distribution/dataset";

const CASE_TIMEOUT = 240_000;
const fixtures = setupCoupleFixtures();
type Pair = { sara: Account; tomas: Account; groupId: string };
const actors = new Set<string>();
let M0 = "";
let TODAY = "";
const M = (offset: number) => monthAt(M0, offset);
const ym = (offset: number) => M(offset).slice(0, 7);
const text = (pesos: bigint) => String(minor(pesos));
const KEYS = ["distribution_me", "distribution_us", "distribution_shared_figures"];
const RECORD_TYPES = ["distribution_me_entry", "distribution_me_allocation", "distribution_us_entry", "distribution_us_allocation",
  "distribution_shared_figure", "distribution_shared_figure_change"];
/** Los literales de `op` que no son palabras comunes (R15, M-5): ninguno aparece en ninguna parte del archivo. */
const OP_LITERALS = OPS.filter((op) => op !== "create");
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const FORBIDDEN_KEYS = ["id", "goal_id", "provision_goal_ids", "revision_id", "effective_revision_id", "seq", "part", "op", "kind", "source", "version",
  "version_before", "version_after", "next_cursor", "newest", "cursor", "idempotency_key", "user_id", "group_id", "owner_user_id", "created_by"];

beforeAll(() => {
  M0 = runnerSql("select date_trunc('month',juntia_private.distribution_today()::timestamp)::date::text;");
  TODAY = runnerSql("select juntia_private.distribution_today()::text;");
});

function resetDistributions(ids: readonly string[]) {
  if (!ids.length) return;
  const list = `array[${ids.map((id) => `'${id}'::uuid`).join(",")}]`;
  runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.distribution_shared_figures where user_id=any(${list});
delete from juntia_data.distribution_allocations where revision_id in(select id from juntia_data.distribution_revisions where created_by=any(${list}));
delete from juntia_data.distribution_provision_marks where revision_id in(select id from juntia_data.distribution_revisions where created_by=any(${list}));
delete from juntia_data.distribution_revisions where created_by=any(${list});
delete from juntia_data.distributions where created_by=any(${list}) or owner_user_id=any(${list});
commit;`);
}
afterAll(() => resetDistributions([...actors]));
async function couple(): Promise<Pair> {
  const p = await fixtures.couple();
  actors.add(p.sara.id); actors.add(p.tomas.id);
  resetDistributions([p.sara.id, p.tomas.id]);
  return p;
}

const seenOf = async (a: Account, context: DistributionContext) => {
  const s = await distributionScreen(a.client, { context, month: M0 });
  return { expectedVersion: s.version, seenMonth: s.current_month };
};
const standing = async (a: Account, context: DistributionContext, payload: DistributionPayload) =>
  saveDistributionStanding(a.client, { idempotencyKey: randomUUID(), context, ...await seenOf(a, context), payload });
const adjustment = async (a: Account, context: DistributionContext, month: string, payload: DistributionPayload) =>
  saveDistributionAdjustment(a.client, { idempotencyKey: randomUUID(), context, ...await seenOf(a, context), month, payload });
const goal = async (a: Account, context: "me" | "us", name: string, targetMonth: number) =>
  ((await rpc(a.client, "create_goal", { p_idempotency_key: randomUUID(), p_context: context, p_name: name, p_goal_type: "other", p_target_minor: "900000000",
    p_target_month: M(targetMonth) })) as { id: string }).id;
const own = (pesos: bigint) => ({ mode: "own" as const, amount_minor: text(pesos) });

/** RFC 4180 con BOM: filas como objetos por la cabecera. */
function parseCsv(body: string) {
  const src = body.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\r" && src[i + 1] === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i++; }
    else cell += ch;
  }
  const [header, ...lines] = rows;
  return { header, records: lines.map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""]))) };
}
function keysOf(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const v of value) keysOf(v, out);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) { out.add(k); keysOf(v, out); }
  return out;
}
const noTime = (e: Record<string, unknown>) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "recorded_at"));

/** Las reglas del archivo (R15) sobre una exportación JSON y CSV completas. */
function expectFileRules(json: string, csv: string) {
  for (const body of [json, csv]) {
    expect(body).not.toMatch(UUID);
    for (const literal of OP_LITERALS) expect(body, literal).not.toContain(literal);
  }
  const parsed = JSON.parse(json);
  expect(Object.keys(parsed).slice(-3)).toEqual(KEYS);
  const distribution = Object.fromEntries(KEYS.map((k) => [k, parsed[k]]));
  const keys = keysOf(distribution);
  for (const key of FORBIDDEN_KEYS) expect(keys.has(key), key).toBe(false);
  for (const e of [...parsed.distribution_me.history, ...parsed.distribution_us.history]) {
    expect(CHOICES).toContain(e.choice);
    expect(OPS).not.toContain(e.choice);
  }
  const { header, records } = parseCsv(csv);
  for (const key of ["seq", "part", "op", "version", "version_before", "version_after", "next_cursor", "newest", "goal_id", "revision_id"]) expect(header, key).not.toContain(key);
  expect(header.at(-1)).toBe("outing_name");
  for (const r of records.filter((x) => x.record_type.startsWith("distribution_") && x.choice)) expect(CHOICES).toContain(r.choice);
  return { parsed, records };
}

// ---------------------------------------------------------------------------------------------------------------------
// DS-6 sembrado: Nosotros (Bruno), el Yo de Ana de DS-6 (c), su «Solo este mes» y su «Desde este mes» con cifra (dos
// revisiones: quita el ajuste del mes y escribe la vigente), y el Yo de Bruno con cifra.
// ---------------------------------------------------------------------------------------------------------------------
async function seedDs6() {
  const p = await couple();
  const casa = await goal(p.sara, "us", DS6.goals[0].name, DS6.goals[0].targetMonth!);
  const fondo = await goal(p.sara, "me", "Fondo propio de Ana", 6);
  await standing(p.tomas, "us", { allocations: [{ destination: "day_to_day", amount_minor: text(1_000_000n) }, { destination: "goal", goal_id: casa, amount_minor: text(300_000n) },
    { destination: "other", label: "Abono tarjeta", amount_minor: text(50_000n) }], provision_goal_ids: [casa] });
  const c = DS6.c.withYo[0].payload!;
  await standing(p.sara, "me", { base: own(2_000_000n), allocations: [{ destination: "day_to_day", amount_minor: text(c.allocations[0].pesos) }], provision_goal_ids: [],
    shared_figure_minor: null });
  await adjustment(p.sara, "me", M0, { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", amount_minor: text(400_000n) }], provision_goal_ids: [], shared_figure_minor: null });
  await standing(p.sara, "me", { base: own(2_000_000n), allocations: [{ destination: "goal", goal_id: fondo, amount_minor: text(100_000n) },
    { destination: "day_to_day", amount_minor: text(600_000n) }], provision_goal_ids: [fondo], shared_figure_minor: text(300_000n) });
  await standing(p.tomas, "me", { base: own(1_500_000n), allocations: [{ destination: "commitments", amount_minor: text(400_000n) }], provision_goal_ids: [],
    shared_figure_minor: text(200_000n) });
  return p;
}
const exportOf = async (a: Account, now: Date) => ({ json: (await exportTransactions(a.client, "json", now)).body, csv: (await exportTransactions(a.client, "csv", now)).body });

describe("T035 · la distribución en la exportación", () => {
  it("DS-6: las tres claves al final y los seis record_type, con su contenido, para Ana y para Bruno", async () => {
    const p = await seedDs6();
    const now = new Date();
    const usOp = (author: "me" | "partner") => ({ entry_ref: 1, author, choice: "first_distribution", month: M0, revisions: [{ revision_ref: 1, revision_effect: "distribution_set",
      month: M0, allocations: [{ destination: "day_to_day", amount_minor: text(1_000_000n) }, { destination: "goal", goal_name: "Cuota de la casa", amount_minor: text(300_000n) },
        { destination: "other", label: "Abono tarjeta", amount_minor: text(50_000n) }], provision_goals: ["Cuota de la casa"] }] });
    const months = Array.from({ length: 13 }, (_, i) => M(i));
    const change = (author: "me" | "partner", pesos: bigint) => ({ author, segments: [{ from: ym(0), to: null, before_minor: null, after_minor: text(pesos) }] });

    // Ana.
    const ana = await exportOf(p.sara, now);
    const a = expectFileRules(ana.json, ana.csv);
    const ownBase = { amount_minor: text(2_000_000n), written_on: TODAY, mode: "own" };
    expect(a.parsed.distribution_me.history.map(noTime)).toEqual([
      { entry_ref: 1, choice: "first_distribution", month: M0, revisions: [{ revision_ref: 1, revision_effect: "distribution_set", month: M0, base: ownBase,
        allocations: [{ destination: "day_to_day", amount_minor: text(500_000n) }], provision_goals: [], shared_figure: null }] },
      { entry_ref: 2, choice: "this_month_only", month: M0, revisions: [{ revision_ref: 1, revision_effect: "distribution_set", month: M0,
        base: { amount_minor: null, written_on: null, mode: "inherit" }, allocations: [{ destination: "day_to_day", amount_minor: text(400_000n) }], provision_goals: [], shared_figure: null }] },
      { entry_ref: 3, choice: "from_now_on", month: M0, revisions: [
        { revision_ref: 1, revision_effect: "month_adjustment_removed", month: M0, base: "none", allocations: [], provision_goals: [], shared_figure: null },
        { revision_ref: 2, revision_effect: "distribution_set", month: M0, base: ownBase,
          allocations: [{ destination: "day_to_day", amount_minor: text(600_000n) }, { destination: "goal", goal_name: "Fondo propio de Ana", amount_minor: text(100_000n) }],
          provision_goals: ["Fondo propio de Ana"], shared_figure: text(300_000n) }] },
    ]);
    expect(a.parsed.distribution_us.history.map(noTime)).toEqual([usOp("partner")]);
    expect(a.parsed.distribution_shared_figures.by_month).toEqual(months.map((month) => ({ month, me: text(300_000n), partner: text(200_000n) })));
    expect(a.parsed.distribution_shared_figures.changes.map(noTime)).toEqual([change("me", 300_000n), change("partner", 200_000n)]);
    for (const e of [...a.parsed.distribution_me.history, ...a.parsed.distribution_us.history, ...a.parsed.distribution_shared_figures.changes]) {
      expect(e.recorded_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
    }
    // CSV: los seis record_type; la operación de dos revisiones sale en dos filas de entrada, y sus asignaciones son de la 2.
    for (const type of RECORD_TYPES) expect(a.records.some((r) => r.record_type === type), type).toBe(true);
    const third = a.records.filter((r) => r.entry_ref === "3");
    expect(third.filter((r) => r.record_type === "distribution_me_entry").map((r) => [r.revision_ref, r.revision_effect, r.choice])).toEqual([
      ["1", "month_adjustment_removed", "from_now_on"], ["2", "distribution_set", "from_now_on"]]);
    expect(third.filter((r) => r.record_type === "distribution_me_allocation").map((r) => [r.revision_ref, r.destination, r.goal_name, r.amount_minor])).toEqual([
      ["2", "day_to_day", "", text(600_000n)], ["2", "goal", "Fondo propio de Ana", text(100_000n)]]);
    expect(a.records.filter((r) => r.record_type === "distribution_shared_figure")).toHaveLength(13);

    // Bruno: su Yo, el mismo Nosotros y la cifra de Ana solo como la ve Nosotros; nada del Yo de Ana.
    const bruno = await exportOf(p.tomas, now);
    const b = expectFileRules(bruno.json, bruno.csv);
    expect(b.parsed.distribution_me.history.map(noTime)).toEqual([
      { entry_ref: 1, choice: "first_distribution", month: M0, revisions: [{ revision_ref: 1, revision_effect: "distribution_set", month: M0,
        base: { amount_minor: text(1_500_000n), written_on: TODAY, mode: "own" }, allocations: [{ destination: "commitments", amount_minor: text(400_000n) }],
        provision_goals: [], shared_figure: text(200_000n) }] }]);
    expect(b.parsed.distribution_us.history.map(noTime)).toEqual([usOp("me")]);
    expect(b.parsed.distribution_shared_figures.by_month).toEqual(months.map((month) => ({ month, me: text(200_000n), partner: text(300_000n) })));
    expect(b.parsed.distribution_shared_figures.changes.map(noTime)).toEqual([change("partner", 300_000n), change("me", 200_000n)]);
    for (const type of RECORD_TYPES) expect(b.records.some((r) => r.record_type === type), type).toBe(true);
    // La base, una asignación, la meta privada y las elecciones del Yo de Ana (no 40000000 ni 50000000: son subcadenas de los
    // importes propios de Bruno, 40000000 y 150000000).
    for (const body of [bruno.json, bruno.csv]) {
      for (const secret of ["Fondo propio de Ana", text(2_000_000n), text(600_000n), "this_month_only", "from_now_on"]) expect(body, secret).not.toContain(secret);
    }
  }, CASE_TIMEOUT);

  it("M-4: el primer mes de by_month sale solo de lo que quien exporta ya ve; el Yo sin cifra de Ana no cambia nada para Bruno", async () => {
    const p = await couple();
    const now = new Date();
    const nothing = await exportOf(p.tomas, now);
    // Ana con Yo sin «Lo de Nosotros» (DS-6 (c)): la exportación de Bruno es la misma, byte a byte.
    const c = DS6.c.withYo[0].payload!;
    await standing(p.sara, "me", { base: own(2_000_000n), allocations: [{ destination: "day_to_day", amount_minor: text(c.allocations[0].pesos) }], provision_goal_ids: [],
      shared_figure_minor: null });
    const withYo = await exportOf(p.tomas, now);
    expect(withYo.json).toBe(nothing.json);
    expect(withYo.csv).toBe(nothing.csv);
    // Ana declara su cifra solo en un ajuste de M+2: el primer mes que Bruno ve es M+2 (el «desde» del tramo).
    await adjustment(p.sara, "me", M(2), { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", amount_minor: text(500_000n) }], provision_goal_ids: [],
      shared_figure_minor: text(300_000n) });
    const bruno = JSON.parse((await exportOf(p.tomas, now)).json);
    expect(bruno.distribution_me.history).toEqual([]);
    expect(bruno.distribution_us.history).toEqual([]);
    expect(bruno.distribution_shared_figures.by_month).toEqual(Array.from({ length: 11 }, (_, i) => ({ month: M(i + 2), me: null, partner: i === 0 ? text(300_000n) : null })));
    // Ana sí parte de M0: es el primer mes de su propio Yo.
    const ana = JSON.parse((await exportOf(p.sara, now)).json);
    expect(ana.distribution_shared_figures.by_month).toEqual(Array.from({ length: 13 }, (_, i) => ({ month: M(i), me: i === 2 ? text(300_000n) : null, partner: null })));
    // Con Nosotros creado en M0, Bruno también parte de M0.
    await standing(p.tomas, "us", { allocations: [{ destination: "day_to_day", amount_minor: text(1_000_000n) }], provision_goal_ids: [] });
    const after = JSON.parse((await exportOf(p.tomas, now)).json);
    expect(after.distribution_shared_figures.by_month.map((m: { month: string }) => m.month)).toEqual(Array.from({ length: 13 }, (_, i) => M(i)));
  }, CASE_TIMEOUT);

  it("orden total: dos metas con el mismo nombre → dos exportaciones seguidas idénticas", async () => {
    const p = await couple();
    const now = new Date();
    const first = await goal(p.sara, "us", "Viaje", 6);
    const second = await goal(p.sara, "us", "Viaje", 8);
    await standing(p.sara, "us", { allocations: [{ destination: "goal", goal_id: second, amount_minor: text(200_000n) }, { destination: "goal", goal_id: first, amount_minor: text(100_000n) },
      { destination: "other", label: "Abono", amount_minor: text(20_000n) },
      { destination: "day_to_day", amount_minor: text(500_000n) }], provision_goal_ids: [second, first] });
    const one = await exportOf(p.sara, now);
    const two = await exportOf(p.sara, now);
    expect(two.json).toBe(one.json);
    expect(two.csv).toBe(one.csv);
    const { parsed } = expectFileRules(one.json, one.csv);
    // Por destino y, en las metas, por nombre (intercalación C) y, a igual nombre, por la creación de la meta. «Otro» es uno solo.
    expect(parsed.distribution_us.history[0].revisions[0].allocations).toEqual([
      { destination: "day_to_day", amount_minor: text(500_000n) },
      { destination: "goal", goal_name: "Viaje", amount_minor: text(100_000n) }, { destination: "goal", goal_name: "Viaje", amount_minor: text(200_000n) },
      { destination: "other", label: "Abono", amount_minor: text(20_000n) }]);
    expect(parsed.distribution_us.history[0].revisions[0].provision_goals).toEqual(["Viaje", "Viaje"]);
  }, CASE_TIMEOUT);
});
