// 008 · T030 · Escrituras y lectura de lo que rige un mes (FR-060, FR-062, FR-111; SC-005; ADR-021 `[V]` 1; research R5).
// - SC-005: conflicto entre dispositivos en Yo y en Nosotros (JT601 con la versión actual; el perdedor no escribe nada).
// - Dos creaciones a la vez de la misma raíz: una gana, la otra JT601, y no queda ningún idempotency_records pendiente.
// - Reintentos: la misma clave con la misma huella devuelve lo guardado («completed») sin escribir; con otra huella, JT008.
// - DS-8: la pareja formada a mitad de la historia (ADR-021 §2.3).
// - El horizonte del dominio (DISTRIBUTION_HORIZON_MONTHS) contra distribution_horizon_months().
// - `[V]` 1: para cada persona, contexto y mes de DS-1 y DS-2, juntia_private.distribution_effective = resolveMonth y
//   resolveBase del dominio sobre las mismas revisiones; y lo que rige cada mes = el checkpoint escrito a mano.
// - JT614 (R5): con el recorded_at de la última revisión una hora en el futuro (puesto como dueño, en una raíz de
//   prueba), la escritura falla sin escribir; el servidor (withDistributionRetry) la reintenta hasta 2 s y devuelve el error.
// Datos ficticios; «hoy» es el día real de Bogotá. Las escrituras del dataset con `dayOffset` (las revisiones de la base de
// DS-1) van aquí con el día real: lo que compara `[V]` 1 no depende del día (la fecha de la base sí, y se compara con hoy).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DISTRIBUTION_HORIZON_MONTHS, resolveBase, resolveMonth, standingAt, type Revision } from "../../src/domain/distribution";
import { saveDistributionStanding } from "../../src/lib/db/distribution";
import { DbError } from "../../src/lib/db/errors";
import {
  buildRevisions, DS1, DS2, DS8, isWriteError, minor, monthAt, yearMonthAt,
  type Checkpoint, type FixtureWrite, type PersonKey,
} from "../fixtures/distribution/dataset";
import { hash, rpc, setupCoupleFixtures, type Account } from "./support/couple";
import { bogotaMonth, bogotaToday, person, resetDistributions, rootVersion, writeDistribution, type Cast } from "./support/distribution-seed";
import { PsqlClient } from "./support/psql-client";
import { runnerSql } from "./support/sql";
import { createTestUser } from "./support/users";

const CASE_TIMEOUT = 240_000;
const fixtures = setupCoupleFixtures();
const actors = new Set<string>();
let carla: Account, dani: Account;
let reader: PsqlClient, devA: PsqlClient, devB: PsqlClient;
const q = (text: string) => `'${text.replaceAll("'", "''")}'`;

beforeAll(async () => {
  [carla, dani] = await Promise.all([createTestUser("Carla distribución"), createTestUser("Dani reloj")]);
  await Promise.all([rpc(carla.client, "ensure_profile", {}), rpc(dani.client, "ensure_profile", {})]);
  actors.add(carla.id); actors.add(dani.id);
  [reader, devA, devB] = await Promise.all(["Lector", "DispositivoA", "DispositivoB"].map((n) => new PsqlClient(n).open()));
});
afterAll(async () => {
  await Promise.all([reader, devA, devB].filter(Boolean).map((c) => c.close()));
  const ids = [...actors];
  resetDistributions(ids);
  if (ids.length) {
    const list = `array[${ids.map((id) => `'${id}'::uuid`).join(",")}]`;
    runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.audit_events where actor_user_id=any(${list});
delete from juntia_data.idempotency_records where actor_user_id=any(${list});
commit;`);
  }
});

async function newCouple(): Promise<Cast> {
  const p = await fixtures.couple();
  actors.add(p.sara.id); actors.add(p.tomas.id);
  resetDistributions([p.sara.id, p.tomas.id, carla.id, dani.id]);
  return { ana: p.sara, bruno: p.tomas, carla, groupId: p.groupId };
}
const yoPayload = (pesos: bigint, figure: bigint | null = null) => ({
  base: { mode: "own" as const, amount_minor: String(minor(5_000_000n)) },
  allocations: [{ destination: "day_to_day" as const, amount_minor: String(minor(pesos)) }], provision_goal_ids: [],
  shared_figure_minor: figure === null ? null : String(minor(figure)),
});
const usPayload = (pesos: bigint) => ({ allocations: [{ destination: "day_to_day" as const, amount_minor: String(minor(pesos)) }], provision_goal_ids: [] });
/** Todo lo de la raíz (revisiones con sus filas) y las idempotencias pendientes de sus personas, leído por el runner. */
function rootState(where: string, people: readonly string[]) {
  return runnerSql(`select jsonb_build_object(
 'root',(select to_jsonb(d)-'updated_at' from juntia_data.distributions d where ${where}),
 'revisions',(select jsonb_agg(to_jsonb(r) order by r.seq,r.part) from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where ${where}),
 'allocations',(select jsonb_agg(to_jsonb(a) order by a.revision_id,a.destination) from juntia_data.distribution_allocations a join juntia_data.distribution_revisions r on r.id=a.revision_id
   join juntia_data.distributions d on d.id=r.distribution_id where ${where}),
 'figures',(select jsonb_agg(to_jsonb(f) order by f.seq,f.part) from juntia_data.distribution_shared_figures f where f.revision_id in(select r.id from juntia_data.distribution_revisions r
   join juntia_data.distributions d on d.id=r.distribution_id where ${where})),
 'pending',(select count(*) from juntia_data.idempotency_records i where i.status='pending' and i.actor_user_id in(${people.map((id) => `'${id}'`).join(",")})))::text;`);
}
async function rejected(promise: Promise<unknown>): Promise<DbError> {
  const error = await promise.then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(DbError);
  return error as DbError;
}
/** Espera a que la conexión quede esperando un bloqueo (pg_stat_activity), con tope. */
const blocked = (pid: number) => vi.waitFor(() => {
  expect(runnerSql(`select coalesce((select wait_event_type from pg_stat_activity where pid=${pid}),'')`), `la conexión ${pid} espera un bloqueo`).toBe("Lock");
}, { timeout: 15_000, interval: 100 });

// =====================================================================================================================
describe("el horizonte", () => {
  it("DISTRIBUTION_HORIZON_MONTHS del dominio = distribution_horizon_months() de la base", () => {
    expect(Number(runnerSql("select juntia_private.distribution_horizon_months();"))).toBe(DISTRIBUTION_HORIZON_MONTHS);
  });
});

// =====================================================================================================================
describe("SC-005 · conflicto entre dispositivos (JT601 con la versión actual; el perdedor no escribe)", () => {
  it("en Yo: dos dispositivos de Ana con la misma versión vista", async () => {
    const cast = await newCouple();
    const m0 = bogotaMonth();
    const write = (expectedVersion: number | null, pesos: bigint) => saveDistributionStanding(cast.ana.client,
      { idempotencyKey: randomUUID(), context: "me", expectedVersion, seenMonth: m0, payload: yoPayload(pesos, 100_000n) });
    expect((await write(null, 1_000_000n)).version).toBe(1);
    // Los dos vieron la versión 1; guarda primero el dispositivo A.
    expect((await write(1, 1_100_000n)).version).toBe(2);
    const where = `d.owner_user_id='${cast.ana.id}'`;
    const before = rootState(where, [cast.ana.id, cast.bruno.id]);
    const error = await rejected(write(1, 1_200_000n));
    expect([error.kind, error.detail]).toEqual(["distributionVersionConflict", { currentVersion: 2 }]);
    expect(rootState(where, [cast.ana.id, cast.bruno.id]), "el dispositivo B no escribió nada").toBe(before);
  }, CASE_TIMEOUT);

  it("en Nosotros: Ana y Bruno con la misma versión vista", async () => {
    const cast = await newCouple();
    const m0 = bogotaMonth();
    const write = (client: Account["client"], expectedVersion: number | null, pesos: bigint) => saveDistributionStanding(client,
      { idempotencyKey: randomUUID(), context: "us", expectedVersion, seenMonth: m0, payload: usPayload(pesos) });
    expect((await write(cast.ana.client, null, 500_000n)).version).toBe(1);
    expect((await write(cast.ana.client, 1, 600_000n)).version).toBe(2);
    const where = `d.group_id='${cast.groupId}'`;
    const before = rootState(where, [cast.ana.id, cast.bruno.id]);
    const error = await rejected(write(cast.bruno.client, 1, 700_000n));
    expect([error.kind, error.detail]).toEqual(["distributionVersionConflict", { currentVersion: 2 }]);
    expect(rootState(where, [cast.ana.id, cast.bruno.id]), "Bruno no escribió nada").toBe(before);
  }, CASE_TIMEOUT);
});

// =====================================================================================================================
describe("dos creaciones a la vez de la misma raíz", () => {
  const create = (context: "me" | "us", payload: object, k = randomUUID()) =>
    `select public.save_distribution_standing(${q(k)},'${context}',null,date_trunc('month',now() at time zone 'America/Bogota')::date,${q(JSON.stringify(payload))}::jsonb)::text;`;
  for (const context of ["me", "us"] as const) {
    it(`${context === "me" ? "Yo (dos dispositivos de Ana)" : "Nosotros (Ana y Bruno)"}: una gana, la otra JT601, sin idempotency_records pendiente`, async () => {
      const cast = await newCouple();
      await devA.as(cast.ana.id);
      await devB.as(context === "me" ? cast.ana.id : cast.bruno.id);
      const payload = context === "me" ? yoPayload(1_000_000n) : usPayload(500_000n);
      const loserKey = randomUUID();
      try {
        expect((await devA.run("begin;")).error).toBeUndefined();
        const first = await devA.run(create(context, payload));
        expect(first.error, "la primera creación").toBeUndefined();
        const second = devB.run(create(context, payload, loserKey));
        await blocked(devB.pid);
        expect((await devA.run("commit;")).error).toBeUndefined();
        const lost = await second;
        expect(lost.error?.code, "la segunda creación pierde con JT601").toBe("JT601");
      } finally {
        await devA.run("rollback;");
        await devB.run("rollback;");
      }
      const where = context === "me" ? `d.owner_user_id='${cast.ana.id}'` : `d.group_id='${cast.groupId}'`;
      const state = JSON.parse(rootState(where, [cast.ana.id, cast.bruno.id]));
      expect(state.root.version).toBe(1);
      expect(state.revisions).toHaveLength(1);
      expect(state.pending, "ningún idempotency_records pendiente").toBe(0);
      expect(runnerSql(`select count(*) from juntia_data.idempotency_records where idempotency_key='${loserKey}';`), "la clave perdedora no quedó guardada").toBe("0");
    }, CASE_TIMEOUT);
  }
});

// =====================================================================================================================
describe("reintentos con la misma clave", () => {
  it("la misma huella devuelve lo guardado («completed») sin escribir; otra huella, JT008", async () => {
    const cast = await newCouple();
    const m0 = bogotaMonth();
    const k = randomUUID();
    const args = (payload: object) => ({ p_idempotency_key: k, p_context: "me", p_expected_version: null, p_seen_month: m0, p_payload: payload, p_review_base: false, p_review_month: null });
    const first = await rpc(cast.ana.client, "save_distribution_standing", args(yoPayload(1_000_000n))) as { status: string; version: number; revision_ids: string[]; recorded_at: string };
    expect(first.status).toBe("ok");
    const where = `d.owner_user_id='${cast.ana.id}'`;
    const before = rootState(where, [cast.ana.id]);
    const again = await rpc(cast.ana.client, "save_distribution_standing", args(yoPayload(1_000_000n))) as typeof first;
    expect(again).toEqual({ ...first, status: "completed" });
    expect(rootState(where, [cast.ana.id]), "el reintento no escribió").toBe(before);
    // Por el servidor: la misma clave, también «completed».
    const viaServer = await saveDistributionStanding(cast.ana.client, { idempotencyKey: k, context: "me", expectedVersion: null, seenMonth: m0, payload: yoPayload(1_000_000n) });
    expect(viaServer).toEqual({ ...first, status: "completed" });
    // Otra huella con la misma clave: JT008, sin escribir (también si la versión vista cambia).
    for (const other of [args(yoPayload(1_100_000n)), { ...args(yoPayload(1_000_000n)), p_expected_version: 1 }]) {
      const { error } = await cast.ana.client.rpc("save_distribution_standing", other);
      expect([error?.code, error?.message]).toEqual(["JT008", "idempotencyKeyReused"]);
    }
    expect(rootState(where, [cast.ana.id])).toBe(before);
  }, CASE_TIMEOUT);
});

// =====================================================================================================================
describe("DS-8 · pareja formada a mitad de la historia (ADR-021 §2.3)", () => {
  it("Bruno ve «no indicó» en M+3 y $500.000 en los demás meses, igual que el Yo de Ana", async () => {
    const pair = await fixtures.accounts();
    actors.add(pair.sara.id); actors.add(pair.tomas.id);
    resetDistributions([pair.sara.id, pair.tomas.id]);
    const cast: Cast = { ana: pair.sara, bruno: pair.tomas, groupId: null };
    const m0 = bogotaMonth();
    const [beforeCouple, withCouple] = [DS8.writes.filter((w) => w.coupleActive === false), DS8.writes.filter((w) => w.coupleActive !== false)];
    for (const w of beforeCouple) expect((await writeDistribution(cast, w, m0, {})).error, w.id).toBeNull();
    // Se forma la pareja (como support/couple.ts).
    const tokenHash = hash();
    const invitation = await rpc(pair.sara.client, "create_invitation", { p_idempotency_key: randomUUID(), p_email: pair.email, p_token_hash: tokenHash }) as { group_id: string };
    expect((await rpc(pair.tomas.client, "accept_invitation", { p_idempotency_key: randomUUID(), p_token_hash: tokenHash }) as { status: string }).status).toBe("active");
    cast.groupId = invitation.group_id;
    for (const w of withCouple) expect((await writeDistribution(cast, w, m0, {})).error, w.id).toBeNull();

    // Lo que ve Bruno en Nosotros y el Yo de Ana, mes por mes.
    for (const f of DS8.figures) {
      const month = monthAt(m0, f.month);
      const want = f.pesos === null ? null : String(minor(f.pesos));
      await reader.as(cast.bruno.id);
      const screen = await reader.json(`select public.distribution_screen('us','${month}'::date)::text;`) as { figures: { person: string; amount_minor: string | null }[] };
      expect(screen.figures.find((x) => x.person === "partner")?.amount_minor ?? null, `Bruno ve a Ana en M+${f.month}`).toBe(want);
      await reader.as(cast.ana.id);
      const own = await reader.json(`select juntia_private.distribution_effective('me','${month}'::date)::text;`) as { shared_figure_minor: string | null };
      expect(own.shared_figure_minor, `el Yo de Ana en M+${f.month}`).toBe(want);
    }
    // Lo que rige en el Yo de Ana (checkpoint a mano).
    await expectCheckpoints(cast, m0, DS8.writes, DS8.checks[0]);
    // El historial de Nosotros de Bruno: un solo cambio de cifra de Ana, con los tramos de R8 escritos a mano.
    const write = DS8.writes.find((w) => w.id === "ds8-desde-con-pareja")!;
    const segments = (isWriteError(write.expect) ? [] : write.expect.segments ?? []).map((s) => ({
      from: yearMonthAt(m0, s.from), to: s.to === null ? null : yearMonthAt(m0, s.to),
      before_minor: s.before === null ? null : String(minor(s.before)), after_minor: s.after === null ? null : String(minor(s.after)),
    }));
    await reader.as(cast.bruno.id);
    const history = await reader.json(`select public.distribution_history('us')::text;`) as { entries: { kind: string; source: string; segments: unknown }[] };
    expect(history.entries.filter((e) => e.kind === "figure_change").map((e) => ({ source: e.source, segments: e.segments })))
      .toEqual([{ source: "partner", segments }]);
  }, CASE_TIMEOUT);
});

// =====================================================================================================================
// [V] 1 · distribution_effective = resolveMonth/resolveBase del dominio (sobre las revisiones guardadas) y = lo escrito a mano.
// =====================================================================================================================
type DbRevision = { id: string; seq: number; part: number; kind: Revision["kind"]; month: string; base_mode: Revision["baseMode"]; base_minor: string | null;
  base_written_on: string | null; allocations: { destination: Revision["allocations"][number]["destination"]; goal_id: string | null; label: string | null; amount_minor: string }[];
  marks: string[]; shared: string | null };
function storedRevisions(where: string): Revision[] {
  const rows = JSON.parse(runnerSql(`select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'seq',r.seq,'part',r.part,'kind',r.kind,'month',r.month,'base_mode',r.base_mode,
 'base_minor',r.base_minor::text,'base_written_on',r.base_written_on,
 'allocations',coalesce((select jsonb_agg(jsonb_build_object('destination',a.destination,'goal_id',a.goal_id,'label',a.label,'amount_minor',a.amount_minor::text))
   from juntia_data.distribution_allocations a where a.revision_id=r.id),'[]'),
 'marks',coalesce((select jsonb_agg(m.goal_id) from juntia_data.distribution_provision_marks m where m.revision_id=r.id),'[]'),
 'shared',(select f.amount_minor::text from juntia_data.distribution_shared_figures f where f.revision_id=r.id))),'[]')::text
 from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where ${where};`)) as DbRevision[];
  return rows.map((r) => ({
    id: r.id, seq: r.seq, part: r.part, kind: r.kind, month: r.month, baseMode: r.base_mode, baseMinor: r.base_minor === null ? null : BigInt(r.base_minor),
    baseWrittenOn: r.base_written_on, provisionGoalIds: r.marks, sharedFigureMinor: r.shared === null ? null : BigInt(r.shared),
    allocations: r.allocations.map((a) => ({ destination: a.destination, goalId: a.goal_id, label: a.label, amountMinor: BigInt(a.amount_minor) })),
  }));
}
const DEST = ["day_to_day", "commitments", "goal", "other"];
type Normal = { revision_id: string | null; rule: { kind: string; month: string; base: { state: string; amount_minor: string | null; written_on: string | null } } | null;
  allocations: Record<string, string>[]; provision_goal_ids: string[]; shared_figure_minor: string | null };
const sortAllocations = (list: Record<string, string>[]) => [...list].sort((a, b) =>
  DEST.indexOf(a.destination) - DEST.indexOf(b.destination) || (a.goal_id ?? "").localeCompare(b.goal_id ?? "") || (a.label ?? "").localeCompare(b.label ?? ""));
function fromDomain(revisions: readonly Revision[], month: string, context: "me" | "us"): Normal {
  const eff = resolveMonth(revisions, month);
  if (eff === null) return { revision_id: null, rule: null, allocations: [], provision_goal_ids: [], shared_figure_minor: null };
  const base = resolveBase(eff, standingAt(revisions, month));
  return {
    revision_id: eff.id,
    rule: { kind: eff.kind, month: eff.month, base: { state: base.state, amount_minor: base.amountMinor === null ? null : String(base.amountMinor), written_on: base.writtenOn } },
    allocations: sortAllocations(eff.allocations.map((a) => ({ destination: a.destination, ...(a.goalId === null ? {} : { goal_id: a.goalId }),
      ...(a.label === null ? {} : { label: a.label }), amount_minor: String(a.amountMinor) }))),
    provision_goal_ids: [...eff.provisionGoalIds].sort(),
    shared_figure_minor: context === "me" && eff.sharedFigureMinor !== null ? String(eff.sharedFigureMinor) : null,
  };
}
const fromSql = (j: Normal & { version?: unknown }): Normal => ({
  revision_id: j.revision_id, rule: j.rule, allocations: sortAllocations(j.allocations), provision_goal_ids: [...j.provision_goal_ids].sort(), shared_figure_minor: j.shared_figure_minor ?? null,
});

/** Para cada persona y contexto con raíz posible, cada mes de M0 a M+12: la base de datos y el dominio dicen lo mismo. */
async function expectTwin(cast: Cast, m0: string, label: string) {
  const targets: [PersonKey, "me" | "us"][] = [["ana", "me"], ["bruno", "me"], ["ana", "us"], ["bruno", "us"]];
  if (cast.carla) targets.push(["carla", "me"]);
  for (const [who, context] of targets) {
    const where = context === "me" ? `d.owner_user_id='${person(cast, who).id}'` : `d.group_id='${cast.groupId}'`;
    const revisions = storedRevisions(where);
    await reader.as(person(cast, who).id);
    const sql = await reader.json(`select jsonb_agg(juntia_private.distribution_effective('${context}',m::date) order by m)::text
      from generate_series('${m0}'::date,'${monthAt(m0, 12)}'::date,interval '1 month') m;`) as Normal[];
    sql.forEach((j, k) => {
      const month = monthAt(m0, k);
      expect(fromSql(j), `${label} · ${who} · ${context} · M+${k}: distribution_effective = dominio`).toEqual(fromDomain(revisions, month, context));
    });
  }
}

/** Lo que rige cada mes del checkpoint, a mano: la escritura (y su parte), la base y la cifra de lo común. */
async function expectCheckpoints(cast: Cast, m0: string, writes: readonly FixtureWrite[], checkpoint: Checkpoint) {
  const today = bogotaToday();
  for (const c of checkpoint.months) {
    const where = c.context === "me" ? `d.owner_user_id='${person(cast, c.who).id}'` : `d.group_id='${cast.groupId}'`;
    await reader.as(person(cast, c.who).id);
    const sql = await reader.json(`select juntia_private.distribution_effective('${c.context}','${monthAt(m0, c.month)}'::date)::text;`) as Normal;
    const label = `después de ${checkpoint.after} · ${c.who} · ${c.context} · M+${c.month}`;
    if (c.rules === null) { expect(sql.revision_id, label).toBeNull(); continue; }
    const expected = buildRevisions(writes, c.who, c.context, { m0, day0: today }).find((r) => r.writeId === c.rules!.write && r.part === (c.rules!.part ?? 1));
    expect(expected, `${label}: la escritura ${c.rules.write} existe en el dataset`).toBeDefined();
    const got = storedRevisions(where).find((r) => r.id === sql.revision_id);
    expect(got && { seq: got.seq, part: got.part }, `${label}: rige ${c.rules.write}`).toEqual({ seq: expected!.seq, part: expected!.part });
    if (c.base) {
      expect(sql.rule?.base.state, `${label}: estado de la base`).toBe(c.base.state);
      if (c.base.state !== "none") {
        expect(sql.rule?.base.amount_minor, `${label}: importe de la base`).toBe(String(minor(c.base.pesos)));
        expect(sql.rule?.base.written_on, `${label}: fecha de la base (todas las escrituras de esta prueba son de hoy)`).toBe(today);
      }
    }
    if (c.sharedFigure !== undefined) expect(sql.shared_figure_minor ?? null, `${label}: cifra de lo común`).toBe(c.sharedFigure === null ? null : String(minor(c.sharedFigure)));
  }
}

async function runDataset(cast: Cast, writes: readonly FixtureWrite[], checks: readonly Checkpoint[], label: string) {
  const m0 = bogotaMonth();
  for (const w of writes) {
    const version = rootVersion(cast, w.who, w.context);
    const r = await writeDistribution(cast, w, m0, {}, { ignoreDay: true });
    if (isWriteError(w.expect)) {
      expect(r.error?.code, `${w.id}: error`).toBe(w.expect.error);
      if (w.expect.detailMonth !== undefined) expect(r.error?.details, `${w.id}: el último mes`).toBe(monthAt(m0, w.expect.detailMonth));
      expect(rootVersion(cast, w.who, w.context), `${w.id}: sin escribir`).toBe(version);
    } else {
      expect(r.error, w.id).toBeNull();
      const data = r.data as { status: string; version: number; revision_ids: string[] };
      expect([data.status, data.version, data.revision_ids.length], w.id).toEqual(["ok", (version ?? 0) + 1, w.expect.revisions.length]);
    }
    for (const checkpoint of checks.filter((c) => c.after === w.id)) {
      await expectCheckpoints(cast, m0, writes, checkpoint);
      await expectTwin(cast, m0, `${label}, después de ${w.id}`);
    }
  }
  await expectTwin(cast, m0, `${label}, al final`);
}

describe("[V] 1 · lo que rige un mes: la base de datos = el dominio = el dataset", () => {
  it("DS-1 · base vacía, $0, propia y heredada, y sus revisiones (34.22)", async () => {
    await runDataset(await newCouple(), DS1.writes, DS1.checks, "DS-1");
  }, CASE_TIMEOUT);
  it("DS-2 · vigencia, ajustes, horizonte (34.23) y errores", async () => {
    await runDataset(await newCouple(), DS2.writes, DS2.checks, "DS-2");
  }, CASE_TIMEOUT);
});

// =====================================================================================================================
describe("JT614 · el reloj por detrás de la última revisión (R5)", () => {
  it("la escritura falla sin escribir; el servidor reintenta hasta 2 s y devuelve el error", async () => {
    resetDistributions([dani.id]);
    const m0 = bogotaMonth();
    const created = await saveDistributionStanding(dani.client, { idempotencyKey: randomUUID(), context: "me", expectedVersion: null, seenMonth: m0, payload: yoPayload(1_000_000n) });
    expect(created.version).toBe(1);
    // Como dueño de las tablas (el runner), en la raíz de prueba de Dani: su última revisión, una hora en el futuro.
    runnerSql(`begin; set local session_replication_role='replica';
update juntia_data.distribution_revisions set recorded_at=now()+interval '1 hour' where distribution_id=(select id from juntia_data.distributions where owner_user_id='${dani.id}');
update juntia_data.distribution_shared_figures set recorded_at=now()+interval '1 hour' where user_id='${dani.id}';
commit;`);
    const where = `d.owner_user_id='${dani.id}'`;
    const before = rootState(where, [dani.id]);
    // Directo, sin el servidor: JT614.
    const { error } = await dani.client.rpc("save_distribution_standing", { p_idempotency_key: randomUUID(), p_context: "me", p_expected_version: 1, p_seen_month: m0,
      p_payload: yoPayload(1_100_000n), p_review_base: false, p_review_month: null });
    expect([error?.code, error?.message]).toEqual(["JT614", "distributionClockBehind"]);
    // Por el servidor: la misma llamada, reintentada con espera creciente hasta 2 s, y después el error.
    const started = Date.now();
    const failure = await rejected(saveDistributionStanding(dani.client, { idempotencyKey: randomUUID(), context: "me", expectedVersion: 1, seenMonth: m0, payload: yoPayload(1_100_000n) }));
    const elapsed = Date.now() - started;
    expect(failure.kind).toBe("distributionClockBehind");
    expect(elapsed, "esperó los 2 s del presupuesto").toBeGreaterThanOrEqual(2000);
    expect(elapsed, "y no mucho más").toBeLessThan(30_000);
    expect(rootState(where, [dani.id]), "ningún intento escribió").toBe(before);
  }, CASE_TIMEOUT);
});
