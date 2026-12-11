// 008 · T032 · Comparativas de privacidad DS-6 para Bruno, byte a byte (FR-112, FR-083; SC-004; ADR-021 §5.2 y §7.2;
// research R5 y R15; contracts/dataset.md, DS-6). Dos grupos en el mismo archivo:
// - «grupo temprano»: distribution_screen en Nosotros y en su Yo (M0 y M+1), distribution_history en los dos contextos
//   (todas las páginas, con el cursor y `newest`) y los errores de sus escrituras de Nosotros;
// - «grupo de exportación»: su exportación JSON y CSV con `now` inyectado (en rojo hasta T036, F174-3).
// Cada par sale de la misma pareja en dos estados seguidos que solo difieren en lo que dice DS-6: (a) el gasto compartido
// anotado a mano (después anulado) frente al que viene por Mover a Pareja de una recurrencia privada de Ana; (b) el aporte
// manual de Ana (después anulado) frente al confirmado desde su aporte programado; (c) Ana sin Yo frente a Ana con Yo sin
// «Lo de Nosotros»; (d) Ana con cifra antes y después de guardar su Yo varias veces sin cambiar la cifra. En (a) y (b) el
// movimiento mismo tiene otra fecha de creación (y en (a) el anulado queda), así que de la exportación se compara entera la
// parte de la distribución (las tres claves JSON y la cabecera con todas las filas `distribution_*` del CSV); en (c) y (d),
// los archivos enteros. Datos sintéticos de DS-6 (src/domain/golden/distribution.ts), con los esperados escritos a mano.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { rpc, setupCoupleFixtures, type Account } from "./support/couple";
import { runnerSql } from "./support/sql";
import { exportTransactions } from "../../src/lib/db/export";
import {
  clearDistributionAdjustment, distributionHistory, distributionScreen, saveDistributionAdjustment, saveDistributionStanding,
  type DistributionContext, type DistributionHistoryPage, type DistributionPayload, type DistributionScreen,
} from "../../src/lib/db/distribution";
import { DS6, minor, monthAt, type ExpectedRows, type FixtureFact, type FixtureWrite } from "../fixtures/distribution/dataset";

const CASE_TIMEOUT = 240_000;
const fixtures = setupCoupleFixtures();
type Pair = { sara: Account; tomas: Account; groupId: string };
const actors = new Set<string>();
let M0 = "";
const M = (offset: number) => monthAt(M0, offset);
const text = (pesos: bigint) => String(minor(pesos));

beforeAll(() => {
  M0 = runnerSql("select date_trunc('month',juntia_private.distribution_today()::timestamp)::date::text;");
});

// Solo las filas de la distribución de las personas de este archivo (como distribution-races): las fixtures de la pareja
// limpian lo demás, pero no la distribución, y las cuentas se reutilizan entre casos.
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

// ---------------------------------------------------------------------------------------------------------------------
// Escrituras por el adaptador del servidor (la versión y el mes en curso salen de la pantalla, como en la app).
// Ana = sara y Bruno = tomas de las fixtures de la pareja.
// ---------------------------------------------------------------------------------------------------------------------
const seenOf = async (a: Account, context: DistributionContext) => {
  const s = await distributionScreen(a.client, { context, month: M0 });
  return { expectedVersion: s.version, seenMonth: s.current_month };
};
const standing = async (a: Account, context: DistributionContext, payload: DistributionPayload) =>
  saveDistributionStanding(a.client, { idempotencyKey: randomUUID(), context, ...await seenOf(a, context), payload });
const adjustment = async (a: Account, context: DistributionContext, month: string, payload: DistributionPayload) =>
  saveDistributionAdjustment(a.client, { idempotencyKey: randomUUID(), context, ...await seenOf(a, context), month, payload });
const clear = async (a: Account, context: DistributionContext, month: string) =>
  clearDistributionAdjustment(a.client, { idempotencyKey: randomUUID(), context, ...await seenOf(a, context), month });
const yo = (basePesos: bigint | "inherit", dayToDay: bigint, figure: bigint | null): DistributionPayload => ({
  base: basePesos === "inherit" ? { mode: "inherit" } : { mode: "own", amount_minor: text(basePesos) },
  allocations: [{ destination: "day_to_day", amount_minor: text(dayToDay) }], provision_goal_ids: [], shared_figure_minor: figure === null ? null : text(figure),
});
/** La carga de una escritura de DS-6 (la de (c)), en la forma de contracts/db-api.md. */
function payloadOf(w: FixtureWrite): DistributionPayload {
  const p = w.payload!;
  const base = p.base?.mode === "own" ? { mode: "own" as const, amount_minor: text(p.base.pesos) } : { mode: p.base?.mode ?? "none" };
  return { base, allocations: p.allocations.map((a): DistributionPayload["allocations"][number] => {
    if (a.destination === "goal") throw new Error("DS-6 (c) no asigna metas");
    return { destination: a.destination, amount_minor: text(a.pesos) };
  }),
  provision_goal_ids: [], shared_figure_minor: p.sharedFigure === undefined || p.sharedFigure === null ? null : text(p.sharedFigure) };
}

// ---------------------------------------------------------------------------------------------------------------------
// DS-6 sembrado: la meta compartida «casa», Nosotros (creado por Bruno) y el Yo de Bruno, sin «Lo de Nosotros» en ningún Yo
// (así valen las filas escritas a mano de DS-6). Lo que cambia en cada par se añade encima.
// ---------------------------------------------------------------------------------------------------------------------
type Seeded = { p: Pair; casa: string };
async function seedDs6(): Promise<Seeded> {
  const p = await couple();
  const goal = DS6.goals[0];
  const casa = ((await rpc(p.sara.client, "create_goal", { p_idempotency_key: randomUUID(), p_context: "us", p_name: goal.name, p_goal_type: "other",
    p_target_minor: text(goal.targetPesos), p_target_month: M(goal.targetMonth) })) as { id: string }).id;
  await standing(p.tomas, "us", { allocations: [{ destination: "day_to_day", amount_minor: text(1_000_000n) }, { destination: "goal", goal_id: casa, amount_minor: text(300_000n) }],
    provision_goal_ids: [] });
  await standing(p.tomas, "me", yo(1_500_000n, 600_000n, null));
  return { p, casa };
}

// Hechos de DS-6 (a) y (b), por las funciones de siempre. El día es el 1 del mes en curso (month 0, day 1); el aporte, hoy
// (también en M0): un aporte no puede ser anterior a la creación de su meta (JT208), y «casa» se crea en la prueba.
const contributionDate = () => runnerSql("select juntia_private.distribution_today()::text;");
const factDate = (f: FixtureFact) => `${M(f.month).slice(0, 8)}${String(f.day).padStart(2, "0")}`;
const sharedParts = (p: Pair, f: Extract<FixtureFact, { scope: "shared" }>) => ({ [p.sara.id]: text(f.shares.ana!), [p.tomas.id]: text(f.shares.bruno!) });
async function manualShared(s: Seeded, f: Extract<FixtureFact, { scope: "shared" }>) {
  return (await rpc(s.p.sara.client, "create_shared_expense", { p_idempotency_key: randomUUID(), p_amount_minor: text(f.pesos), p_category_id: "market",
    p_transaction_date: factDate(f), p_description: "Mercado", p_payer_user_id: s.p.sara.id, p_split_mode: "amount", p_split_percents: null, p_parts: sharedParts(s.p, f) })) as { id: string };
}
/** (a) La recurrencia privada «Mercado» de Ana, su gasto vinculado y Mover a Pareja. */
async function movedShared(s: Seeded, f: Extract<FixtureFact, { scope: "shared" }>) {
  const date = factDate(f);
  const rule = DS6.rules[0];
  const ruleId = ((await rpc(s.p.sara.client, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "me", p_goal_id: null, p_unit: "day",
    p_interval: 1, p_start_date: date, p_day: null, p_end_date: null, p_occurrence_count: null,
    p_version: { name: rule.name, amount_kind: "fixed", amount_minor: text(rule.pesos), category_id: "market" } })) as { rule_id: string }).rule_id;
  const tx = (await rpc(s.p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: text(f.pesos), p_category_id: "market",
    p_transaction_date: date, p_description: "Mercado" })) as { id: string };
  await rpc(s.p.sara.client, "link_occurrence", { p_idempotency_key: randomUUID(), p_rule_id: ruleId, p_position: 1, p_planned_date: date, p_version_no: 1, p_transaction_id: tx.id });
  await rpc(s.p.sara.client, "reclassify_to_shared", { p_idempotency_key: randomUUID(), p_transaction_id: tx.id, p_expected_version: 1, p_split_mode: "amount",
    p_split_percents: null, p_parts: sharedParts(s.p, f) });
}
async function manualContribution(s: Seeded, f: Extract<FixtureFact, { type: "contribution" | "withdrawal" }>) {
  return (await rpc(s.p.sara.client, "contribute_to_goal", { p_idempotency_key: randomUUID(), p_goal_id: s.casa, p_amount_minor: text(f.pesos), p_entry_date: contributionDate(),
    p_funding_mode: "reserved" })) as { id: string };
}
/** (b) El aporte programado de Ana a «casa», confirmado. */
async function scheduledContribution(s: Seeded, f: Extract<FixtureFact, { type: "contribution" | "withdrawal" }>) {
  const date = contributionDate();
  const ruleId = ((await rpc(s.p.sara.client, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "goal_contribution", p_context: "me", p_goal_id: s.casa,
    p_unit: "day", p_interval: 1, p_start_date: date, p_day: null, p_end_date: null, p_occurrence_count: null,
    p_version: { name: "Aporte a la casa", amount_kind: "fixed", amount_minor: text(f.pesos), funding_mode: "reserved" } })) as { rule_id: string }).rule_id;
  await rpc(s.p.sara.client, "confirm_contribution_occurrence", { p_idempotency_key: randomUUID(), p_rule_id: ruleId, p_position: 1, p_planned_date: date, p_version_no: 1,
    p_effective_date: date, p_draft: null });
}

// ---------------------------------------------------------------------------------------------------------------------
// Lo que Bruno ve.
// ---------------------------------------------------------------------------------------------------------------------
async function allPages(a: Account, context: DistributionContext) {
  const pages: DistributionHistoryPage[] = [];
  for (let cursor: string | null = null; ;) {
    const page = await distributionHistory(a.client, { context, cursor, limit: 50 });
    pages.push(page);
    if (!page.next_cursor || !page.entries.length) return pages;
    cursor = page.next_cursor;
  }
}
/** El error crudo de PostgREST (código, mensaje, detalle, pista) de una escritura de Nosotros de Bruno; tiene que fallar. */
async function usError(a: Account, args: Record<string, unknown>) {
  const { data, error } = await a.client.rpc("save_distribution_standing", { p_idempotency_key: randomUUID(), p_context: "us", p_seen_month: M0,
    p_payload: { allocations: [{ destination: "day_to_day", amount_minor: "100000000" }], provision_goal_ids: [] }, p_review_base: false, p_review_month: null, ...args });
  expect(data, "la escritura de prueba tenía que fallar").toBeNull();
  return error;
}
async function brunoView(p: Pair) {
  const b = p.tomas;
  const version = (await distributionScreen(b.client, { context: "us", month: M0 })).version;
  return JSON.stringify({
    screens: {
      usM0: await distributionScreen(b.client, { context: "us", month: M(0) }), usM1: await distributionScreen(b.client, { context: "us", month: M(1) }),
      meM0: await distributionScreen(b.client, { context: "me", month: M(0) }), meM1: await distributionScreen(b.client, { context: "me", month: M(1) }),
    },
    history: { us: await allPages(b, "us"), me: await allPages(b, "me") },
    errors: [
      await usError(b, { p_expected_version: 999 }),
      await usError(b, { p_expected_version: version, p_seen_month: M(-1) }),
      await usError(b, { p_expected_version: version, p_payload: { base: { mode: "own", amount_minor: "100000000" }, allocations: [], provision_goal_ids: [] } }),
    ],
  });
}
async function brunoExport(p: Pair, now: Date) {
  return { json: (await exportTransactions(p.tomas.client, "json", now)).body, csv: (await exportTransactions(p.tomas.client, "csv", now)).body };
}
const DISTRIBUTION_KEYS = ["distribution_me", "distribution_us", "distribution_shared_figures"];
/** La parte de la distribución del archivo: la cola del JSON desde su primera clave y, del CSV, la cabecera y sus filas. */
function distributionPart(file: { json: string; csv: string }) {
  const [header, ...lines] = file.csv.split("\r\n");
  return { json: file.json.slice(file.json.indexOf('\n  "distribution_me"')),
    csv: [header, ...lines.filter((l) => /(^|,)distribution_(me|us)_(entry|allocation)(,|$)|(^|,)distribution_shared_figure(_change)?(,|$)/.test(l))].join("\r\n") };
}
/** F174-3: la igualdad del grupo de exportación no es trivial: las tres claves existen y Nosotros tiene historial. */
function expectDistributionExported(file: { json: string; csv: string }) {
  const body = JSON.parse(file.json);
  expect(Object.keys(body).slice(-3)).toEqual(DISTRIBUTION_KEYS);
  expect(body.distribution_me.history.length).toBeGreaterThan(0);
  expect(body.distribution_us.history.length).toBeGreaterThan(0);
  expect(file.csv).toMatch(/,distribution_us_entry,/);
}

/** Filas con algo ejecutado (no nulo ni "0"), en la forma de las filas escritas a mano de DS-6. */
const rowsOf = (s: DistributionScreen, goals: Record<string, string>) => s.destinations
  .filter((d) => d.executed_minor !== null && d.executed_minor !== "0")
  .map((d) => ({ shownAs: d.shown_as, ...(d.goal_id ? { goal: goals[d.goal_id] ?? d.goal_id } : {}), minor: d.executed_minor }));
const expectedRows = (rows: ExpectedRows, who: "ana" | "bruno" | "us") =>
  (rows[who] ?? []).map((r) => ({ shownAs: r.shownAs, ...(r.goal ? { goal: r.goal } : {}), minor: text(r.pesos) }));
async function expectDs6Rows(s: Seeded, rows: ExpectedRows) {
  const goals = { [s.casa]: "casa" };
  expect(rowsOf(await distributionScreen(s.p.tomas.client, { context: "us", month: M0 }), goals)).toEqual(expectedRows(rows, "us"));
  expect(rowsOf(await distributionScreen(s.p.tomas.client, { context: "me", month: M0 }), goals)).toEqual(expectedRows(rows, "bruno"));
  expect(rowsOf(await distributionScreen(s.p.sara.client, { context: "me", month: M0 }), goals)).toEqual(expectedRows(rows, "ana"));
}

// ---------------------------------------------------------------------------------------------------------------------
// Los pares de DS-6. Cada uno devuelve lo que Bruno ve en los dos estados.
// ---------------------------------------------------------------------------------------------------------------------
type Capture<T> = (p: Pair) => Promise<T>;
async function pairA<T>(capture: Capture<T>) {
  const s = await seedDs6();
  const manual = await manualShared(s, DS6.a.manual);
  await expectDs6Rows(s, DS6.a.rows);
  const withManual = await capture(s.p);
  await rpc(s.p.sara.client, "void_shared_expense", { p_idempotency_key: randomUUID(), p_transaction_id: manual.id, p_expected_version: 1, p_reason: "delete" });
  await movedShared(s, DS6.a.moved);
  await expectDs6Rows(s, DS6.a.rows);
  return [withManual, await capture(s.p)] as const;
}
async function pairB<T>(capture: Capture<T>) {
  const s = await seedDs6();
  const manual = await manualContribution(s, DS6.b.manual);
  await expectDs6Rows(s, DS6.b.rows);
  const withManual = await capture(s.p);
  await rpc(s.p.sara.client, "void_goal_entry", { p_idempotency_key: randomUUID(), p_entry_id: manual.id, p_reason: "void" });
  await scheduledContribution(s, DS6.b.scheduled);
  await expectDs6Rows(s, DS6.b.rows);
  return [withManual, await capture(s.p)] as const;
}
async function pairC<T>(capture: Capture<T>) {
  const s = await seedDs6();
  const withoutYo = await capture(s.p);
  for (const w of DS6.c.withYo) await standing(s.p.sara, "me", payloadOf(w));
  // Lo que Bruno ve de Ana: «no indicó» en M0 y M+1 (escrito a mano en DS-6 (c)).
  for (const { month, pesos } of DS6.c.anaFigureForBruno) {
    const partner = (await distributionScreen(s.p.tomas.client, { context: "us", month: M(month) })).figures?.find((f) => f.person === "partner");
    expect(partner, `M${month}`).toBeDefined();
    expect(partner!.amount_minor).toBe(pesos);
  }
  return [withoutYo, await capture(s.p)] as const;
}
/** (d) Ana declara su cifra; después guarda su Yo de cuatro maneras sin cambiarla (ADR-021 §5.2, punto 3). */
async function pairD<T>(capture: Capture<T>) {
  const s = await seedDs6();
  await standing(s.p.sara, "me", yo(2_000_000n, 500_000n, 300_000n));
  const before = await capture(s.p);
  await standing(s.p.sara, "me", yo(2_500_000n, 700_000n, 300_000n));
  await adjustment(s.p.sara, "me", M(0), yo("inherit", 400_000n, 300_000n));
  await adjustment(s.p.sara, "me", M(2), yo("inherit", 900_000n, 300_000n));
  await clear(s.p.sara, "me", M(2));
  return [before, await capture(s.p)] as const;
}

describe("grupo temprano: pantalla, historial y errores de Bruno, byte a byte", () => {
  it("DS-6 (a): gasto compartido por Mover a Pareja desde la recurrencia privada de Ana = el mismo anotado a mano", async () => {
    const [manual, moved] = await pairA(brunoView);
    expect(moved).toBe(manual);
  }, CASE_TIMEOUT);
  it("DS-6 (b): aporte de Ana confirmado desde su aporte programado = el aporte manual", async () => {
    const [manual, scheduled] = await pairB(brunoView);
    expect(scheduled).toBe(manual);
  }, CASE_TIMEOUT);
  it("DS-6 (c): Ana con Yo sin «Lo de Nosotros» = Ana sin Yo", async () => {
    const [withoutYo, withYo] = await pairC(brunoView);
    expect(withYo).toBe(withoutYo);
  }, CASE_TIMEOUT);
  it("guardar Yo sin cambiar la cifra no cambia ningún byte de lo que Bruno ve", async () => {
    const [before, after] = await pairD(brunoView);
    expect(JSON.parse(before).history.us[0].entries.filter((e: { kind: string }) => e.kind === "figure_change")).toHaveLength(1);
    expect(after).toBe(before);
  }, CASE_TIMEOUT);
  it("R5: en el historial de Nosotros, ningún recorded_at de un cambio de cifra es otro privado más 1 µs", async () => {
    const s = await seedDs6();
    const ana = s.p.sara;
    await standing(ana, "me", yo(2_000_000n, 500_000n, 300_000n));
    await standing(ana, "me", yo(2_000_000n, 600_000n, 300_000n));
    await standing(ana, "me", yo(2_000_000n, 600_000n, 350_000n));
    await adjustment(ana, "me", M(2), yo("inherit", 800_000n, 350_000n));
    await adjustment(ana, "me", M(3), yo("inherit", 800_000n, 400_000n));
    await standing(s.p.tomas, "me", yo(1_500_000n, 650_000n, null));
    const micros = (t: string) => {
      const m = /^(.+?)(?:\.(\d{1,6}))?(Z|[+-]\d{2}:?\d{2})$/.exec(t)!;
      return BigInt(Date.parse(`${m[1]}${m[3]}`)) * 1000n + BigInt((m[2] ?? "").padEnd(6, "0"));
    };
    const changes = (await allPages(s.p.tomas, "us")).flatMap((pg) => pg.entries).filter((e) => e.kind === "figure_change" && e.author === "partner").map((e) => micros(e.recorded_at));
    const privates = [...(await allPages(ana, "me")), ...(await allPages(s.p.tomas, "me"))].flatMap((pg) => pg.entries).map((e) => micros(e.recorded_at));
    expect(changes).toHaveLength(3);
    expect(privates).toHaveLength(7);
    for (const change of changes) {
      // El instante visible es el de la propia operación de Ana (una lectura del reloj), nunca uno derivado de otra.
      expect(privates.filter((t) => t === change)).toHaveLength(1);
      expect(privates.filter((t) => t + 1n === change), `cambio en ${change}`).toEqual([]);
    }
  }, CASE_TIMEOUT);
});

describe("grupo de exportación: JSON y CSV de Bruno, byte a byte", () => {
  it("DS-6 (a): Mover a Pareja frente al manual, la distribución del archivo idéntica", async () => {
    const now = new Date();
    const [manual, moved] = await pairA((p) => brunoExport(p, now));
    expectDistributionExported(manual);
    expect(distributionPart(moved)).toEqual(distributionPart(manual));
  }, CASE_TIMEOUT);
  it("DS-6 (b): aporte programado frente al manual, la distribución del archivo idéntica", async () => {
    const now = new Date();
    const [manual, scheduled] = await pairB((p) => brunoExport(p, now));
    expectDistributionExported(manual);
    expect(distributionPart(scheduled)).toEqual(distributionPart(manual));
  }, CASE_TIMEOUT);
  it("DS-6 (c): Ana con Yo sin «Lo de Nosotros» = Ana sin Yo, los archivos enteros", async () => {
    const now = new Date();
    const [withoutYo, withYo] = await pairC((p) => brunoExport(p, now));
    expectDistributionExported(withoutYo);
    expect(withYo.json).toBe(withoutYo.json);
    expect(withYo.csv).toBe(withoutYo.csv);
  }, CASE_TIMEOUT);
  it("guardar Yo sin cambiar la cifra no cambia ningún byte de la exportación de Bruno", async () => {
    const now = new Date();
    const [before, after] = await pairD((p) => brunoExport(p, now));
    expectDistributionExported(before);
    expect(JSON.parse(before.json).distribution_shared_figures.changes).toHaveLength(1);
    expect(after.json).toBe(before.json);
    expect(after.csv).toBe(before.csv);
  }, CASE_TIMEOUT);
});
