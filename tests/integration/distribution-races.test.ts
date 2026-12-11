// 008 · T021 · `[V]` 5 dinámica, primera parte (ADR-021 §6.4 y `[V]` 5; SC-005, parte de servidor; research R14).
// Una escritura de Yo no toma ningún bloqueo que tome Nosotros ni el dinero compartido de P0, ni al revés: con una
// transacción abierta de verdad que ya hizo su escritura (la «retenedora»), la otra escritura corre en otra conexión con
// `lock_timeout` corto y tiene que terminar sin error. Cualquier espera de bloqueo acaba en 55P03 (la prueba falla) y un
// interbloqueo, en 40P01. Se prueban los dos órdenes: lo compartido abierto frente a Yo, y Yo abierto frente a lo
// compartido. Controles positivos: una retenedora que sí toma la raíz de Yo o la pareja hace que la otra escritura
// espere y reciba 55P03, así que la prueba detecta una espera cuando la hay. Datos sintéticos; «hoy» es el día de Bogotá.
//
// 008 · T033 · `[V]` 5 y `[V]` 10, segunda parte (los describe del final): la pantalla con una escritura intercalada entre
// sus componentes (envoltorio derivado en el ancla, N-3) y el control con los componentes por separado; el historial
// paginado de ADR-021 §8 con la confirmación tardía; un cambio de cifra que no sube la versión (R7); y un 40P01 forzado
// con locked-race.ts que reintenta withDistributionRetry (T028) con una sola operación escrita (N-6; solo en CI).
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { saveDistributionStanding } from "../../src/lib/db/distribution";
import { isDevTarget } from "../support/dev-target";
import { rpc, setupCoupleFixtures } from "./support/couple";
import { installSeamWrapper, SEAM_ANCHOR, SEAM_LOCK_KEY, seamScreenCall, seamWrapperSql } from "./support/distribution-wrappers";
import { raceUnderLock } from "./support/locked-race";
import { fundedArgs, pendingExpense, seedGoal, type PlanningPair } from "./support/planning";
import { PsqlClient } from "./support/psql-client";
import { runnerSql } from "./support/sql";

const LOCK_TIMEOUT = "1500ms";
const CASE_TIMEOUT = 60_000;
const fixtures = setupCoupleFixtures();
const actors = new Set<string>();
let ana: PsqlClient, ana2: PsqlClient, bruno: PsqlClient, bruno2: PsqlClient, gate: PsqlClient;

const q = (text: string) => `'${text.replaceAll("'", "''")}'`;
const call = (fn: string, args: Record<string, string | null>) =>
  `select public.${fn}(${Object.entries(args).map(([k, v]) => `${k}=>${v === null ? "null" : v}`).join(",")}) is not null as ok;`;
const seen = "date_trunc('month',now() at time zone 'America/Bogota')::date";
const key = () => q(randomUUID());
// La versión confirmada de la raíz, leída por el runner al preparar la llamada: `authenticated` no lee juntia_data.
const versionOf = (where: string) => runnerSql(`select version from juntia_data.distributions where ${where}`) || "null";

// ---------------------------------------------------------------------------------------------------------------------
// Las escrituras de Yo de Ana: con cambio de cifra de lo común, sin él, y solo la base.
// ---------------------------------------------------------------------------------------------------------------------
type Yo = "con cambio de cifra" | "sin cambio de cifra" | "solo base";
const YO: readonly Yo[] = ["con cambio de cifra", "sin cambio de cifra", "solo base"];
let figure = 0;
function yoWrite(p: PlanningPair, kind: Yo): string {
  if (kind === "con cambio de cifra") figure++;
  const payload = {
    base: { mode: "own", amount_minor: String(kind === "solo base" ? 600_000_000 + figure * 100 : 500_000_000) },
    allocations: [{ destination: "day_to_day", amount_minor: kind === "sin cambio de cifra" ? String(100_000_000 + Math.floor(Math.random() * 1000) * 100) : "100000000" }],
    provision_goal_ids: [],
    shared_figure_minor: String(1_000_000 + figure * 100),
  };
  const version = versionOf(`owner_user_id='${p.sara.id}'`);
  return call("save_distribution_standing", { p_idempotency_key: key(), p_context: "'me'", p_expected_version: version, p_seen_month: seen, p_payload: `${q(JSON.stringify(payload))}::jsonb` });
}
function usWrite(p: PlanningPair): string {
  const version = versionOf(`group_id='${p.groupId}'`);
  const payload = { allocations: [{ destination: "day_to_day", amount_minor: String(200_000_000 + Math.floor(Math.random() * 1000) * 100) }] };
  return call("save_distribution_standing", { p_idempotency_key: key(), p_context: "'us'", p_expected_version: version, p_seen_month: seen, p_payload: `${q(JSON.stringify(payload))}::jsonb` });
}

// ---------------------------------------------------------------------------------------------------------------------
// Lo compartido: Nosotros y las funciones de dinero compartido de P0 que toman la pareja, con los llamadores de T004
// de check_transaction_goal_amount (update_shared_expense) y de remove_transaction_goal_funding (remove_goal_usage,
// void_shared_expense). Cada una prepara sus datos por las RPC antes de abrir la retenedora. `who` es la conexión.
// ---------------------------------------------------------------------------------------------------------------------
type Shared = { name: string; who: "bruno" | "ana"; prepare: (p: PlanningPair) => Promise<string> };
const fundedSql = (p: PlanningPair, goal: string, requested = "10000") => {
  const a = fundedArgs(p, goal, { p_requested_minor: requested });
  return call("create_expense_with_goal", {
    p_idempotency_key: key(), p_context: "'us'", p_amount_minor: q(a.p_amount_minor), p_category_id: q(a.p_category_id), p_transaction_date: q(a.p_transaction_date),
    p_description: q(a.p_description), p_payer_user_id: q(a.p_payer_user_id), p_split_mode: "'equal'", p_split_percents: null, p_parts: `${q(JSON.stringify(a.p_parts))}::jsonb`,
    p_goal_id: q(goal), p_own_minor: q(a.p_own_minor), p_requested_minor: q(requested),
  });
};
const usedExpense = async (p: PlanningPair) => {
  const g = seedGoal(p);
  const tx = await rpc(p.tomas.client, "create_expense_with_goal", fundedArgs(p, g.id, { p_requested_minor: "0" }));
  return { g, tx };
};
const SHARED: readonly Shared[] = [
  { name: "Nosotros (save_distribution_standing us)", who: "bruno", prepare: async (p) => usWrite(p) },
  { name: "create_expense_with_goal (meta compartida)", who: "bruno", prepare: async (p) => fundedSql(p, seedGoal(p).id, "0") },
  { name: "contribute_to_goal (meta compartida)", who: "bruno", prepare: async (p) => call("contribute_to_goal", { p_idempotency_key: key(), p_goal_id: q(seedGoal(p).id), p_amount_minor: "'10000'", p_entry_date: "'2026-11-03'", p_funding_mode: "'reserved'" }) },
  { name: "remove_goal_usage (llama a remove_transaction_goal_funding)", who: "bruno", prepare: async (p) => {
    const { tx } = await usedExpense(p);
    return call("remove_goal_usage", { p_idempotency_key: key(), p_transaction_id: q(tx.id), p_expected_version: "1" });
  } },
  { name: "void_shared_expense (llama a remove_transaction_goal_funding)", who: "bruno", prepare: async (p) => {
    const { tx } = await usedExpense(p);
    return call("void_shared_expense", { p_idempotency_key: key(), p_transaction_id: q(tx.id), p_expected_version: "1", p_reason: "'delete'" });
  } },
  { name: "update_shared_expense (llama a check_transaction_goal_amount)", who: "bruno", prepare: async (p) => {
    const { tx } = await usedExpense(p);
    const a = fundedArgs(p, "");
    return call("update_shared_expense", { p_idempotency_key: key(), p_transaction_id: q(tx.id), p_expected_version: "1", p_amount_minor: q(a.p_amount_minor), p_category_id: q(a.p_category_id),
      p_transaction_date: q(a.p_transaction_date), p_description: "'editado'", p_payer_user_id: q(a.p_payer_user_id), p_split_mode: "'equal'", p_split_percents: null, p_parts: `${q(JSON.stringify(a.p_parts))}::jsonb` });
  } },
  { name: "approve_usage_request", who: "bruno", prepare: async (p) => {
    const { request } = await pendingExpense(p, seedGoal(p).id);
    return call("approve_usage_request", { p_idempotency_key: key(), p_request_id: q(request.id), p_expected_version: "1" });
  } },
  { name: "cancel_usage_request", who: "ana", prepare: async (p) => {
    const { request } = await pendingExpense(p, seedGoal(p).id);
    return call("cancel_usage_request", { p_idempotency_key: key(), p_request_id: q(request.id), p_expected_version: "1" });
  } },
];

/**
 * La retenedora abre su transacción y hace su escritura sin confirmar; la otra conexión corre la suya con lock_timeout.
 * Devuelve el resultado de la otra; la retenedora confirma después (y su escritura tiene que haber ido bien).
 */
async function heldAgainst(holder: PsqlClient, holderSql: string, other: PsqlClient, otherSql: string) {
  expect((await holder.run("begin;")).error).toBeUndefined();
  const held = await holder.run(holderSql);
  expect(held.error, `la retenedora falló: ${JSON.stringify(held.error)}`).toBeUndefined();
  await other.value(`set lock_timeout='${LOCK_TIMEOUT}'; select 'ok';`);
  const result = await other.run(otherSql);
  await other.value("reset lock_timeout; select 'ok';");
  expect((await holder.run("commit;")).error).toBeUndefined();
  return result;
}

beforeAll(async () => {
  [ana, ana2, bruno, bruno2, gate] = await Promise.all(["Ana", "Ana2", "Bruno", "Bruno2", "Barrera"].map((n) => new PsqlClient(n).open()));
});

afterEach(async () => {
  for (const c of [ana, ana2, bruno, bruno2, gate]) await c.run("rollback;");
});

afterAll(async () => {
  await Promise.all([ana, ana2, bruno, bruno2, gate].filter(Boolean).map((c) => c.close()));
  if (!actors.size) return;
  const list = `array[${[...actors].map((id) => `'${id}'::uuid`).join(",")}]`;
  // Solo las filas de la distribución de las personas de este archivo; el resto lo limpian las fixtures de la pareja.
  runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.distribution_shared_figures where user_id=any(${list});
delete from juntia_data.distribution_allocations where revision_id in(select id from juntia_data.distribution_revisions where created_by=any(${list}));
delete from juntia_data.distribution_provision_marks where revision_id in(select id from juntia_data.distribution_revisions where created_by=any(${list}));
delete from juntia_data.distribution_revisions where created_by=any(${list});
delete from juntia_data.distributions where created_by=any(${list});
commit;`);
});

async function couple() {
  const p = await fixtures.couple();
  actors.add(p.sara.id); actors.add(p.tomas.id);
  await ana.as(p.sara.id); await ana2.as(p.sara.id); await bruno.as(p.tomas.id); await bruno2.as(p.tomas.id);
  // Ana ya tiene su Yo y la pareja su Nosotros, para que las escrituras de la prueba sean revisiones, no creaciones.
  expect((await ana2.run(yoWrite(p, "con cambio de cifra"))).error).toBeUndefined();
  expect((await bruno2.run(usWrite(p))).error).toBeUndefined();
  return p;
}
const conn = (who: Shared["who"]) => (who === "bruno" ? bruno : ana2);

describe("[V] 5: Yo frente a lo compartido, sin espera ni interbloqueo", () => {
  for (const shared of SHARED) for (const yo of YO) {
    it(`${shared.name} abierta → Yo ${yo} no espera`, async () => {
      const p = await couple();
      const sharedSql = await shared.prepare(p);
      const result = await heldAgainst(conn(shared.who), sharedSql, ana, yoWrite(p, yo));
      expect(result.error, `Yo esperó o falló: ${JSON.stringify(result.error)}`).toBeUndefined();
    }, CASE_TIMEOUT);
    it(`Yo ${yo} abierta → ${shared.name} no espera`, async () => {
      const p = await couple();
      const sharedSql = await shared.prepare(p);
      const result = await heldAgainst(ana, yoWrite(p, yo), conn(shared.who), sharedSql);
      expect(result.error, `lo compartido esperó o falló: ${JSON.stringify(result.error)}`).toBeUndefined();
    }, CASE_TIMEOUT);
  }
});

describe("controles positivos: la prueba detecta una espera cuando la hay", () => {
  it("una retenedora que bloquea la raíz de Yo de Ana → su escritura de Yo recibe 55P03", async () => {
    const p = await couple();
    const result = await heldAgainst(gate, `select id from juntia_data.distributions where owner_user_id='${p.sara.id}' for update;`, ana, yoWrite(p, "sin cambio de cifra"));
    expect(result.error?.code).toBe("55P03");
  }, CASE_TIMEOUT);
  it("una retenedora que bloquea la pareja → Nosotros recibe 55P03", async () => {
    const p = await couple();
    const result = await heldAgainst(gate, `select id from juntia_data.groups where id='${p.groupId}' for update;`, bruno, usWrite(p));
    expect(result.error?.code).toBe("55P03");
  }, CASE_TIMEOUT);
});

// =====================================================================================================================
// 008 · T033 · Segunda parte: lecturas con escrituras intercaladas, historial paginado y el 40P01 forzado.
// =====================================================================================================================
type Destination = { shown_as: string; goal_id: string | null; executed_minor: string | null };
type Screen = { effective_revision_id: string | null; provision_goal_ids: string[]; destinations: Destination[] };
const screenOf = async (c: PsqlClient) => JSON.parse(await c.value(`select public.distribution_screen('me',${seen})::text;`)) as Screen;
const executedIn = (rows: readonly Destination[], shownAs: string, goal: string) =>
  rows.find((d) => d.shown_as === shownAs && d.goal_id === goal)?.executed_minor;
/** Una meta privada de Ana con fecha objetivo (una marca de provisión la exige), sembrada como dueño. */
function provisionGoal(p: PlanningPair) {
  const id = randomUUID();
  runnerSql(`insert into juntia_data.savings_goals(id,owner_user_id,name,goal_type,target_minor,target_month,created_by,created_at)
    values('${id}','${p.sara.id}','Predial sintético','other',100000000,(date_trunc('month',now() at time zone 'America/Bogota')+interval '6 months')::date,
    '${p.sara.id}','2025-12-01');`);
  return id;
}
/** El Yo de Ana con un destino a la meta, marcada o no como provisión; la cifra de lo común no cambia. */
function yoWithGoal(p: PlanningPair, goal: string, marked: boolean, dayToDay: string): string {
  const payload = {
    base: { mode: "own", amount_minor: "500000000" },
    allocations: [{ destination: "day_to_day", amount_minor: dayToDay }, { destination: "goal", goal_id: goal, amount_minor: "5000000" }],
    provision_goal_ids: marked ? [goal] : [],
    shared_figure_minor: String(1_000_000 + figure * 100),
  };
  return call("save_distribution_standing", { p_idempotency_key: key(), p_context: "'me'", p_expected_version: versionOf(`owner_user_id='${p.sara.id}'`), p_seen_month: seen,
    p_payload: `${q(JSON.stringify(payload))}::jsonb` });
}
const contribute = (goal: string, amount: string) => call("contribute_to_goal", { p_idempotency_key: key(), p_goal_id: q(goal), p_amount_minor: q(amount),
  p_entry_date: "(now() at time zone 'America/Bogota')::date::text", p_funding_mode: "'reserved'" });
async function ok(c: PsqlClient, sql: string) {
  const result = await c.run(sql);
  expect(result.error, `${c.name}: ${JSON.stringify(result.error)}`).toBeUndefined();
  return result;
}

describe("[V] 10: la pantalla es una sola instantánea, también con una escritura intercalada (N-3)", () => {
  it("el ancla está una sola vez en las migraciones y el envoltorio falla si falta o se repite", () => {
    const dir = "supabase/migrations";
    const lines = readdirSync(dir).filter((f) => f.endsWith(".sql"))
      .flatMap((f) => readFileSync(`${dir}/${f}`, "utf8").split("\n").filter((l) => l.includes("test-seam")).map((l) => `${f}: ${l.trim()}`));
    expect(lines).toHaveLength(1);
    const definition = runnerSql("select pg_get_functiondef('public.distribution_screen(text,date)'::regprocedure);");
    expect(seamWrapperSql(definition)).toContain("tests.distribution_seam_wait((SELECT eff.j FROM eff))");
    expect(() => seamWrapperSql(definition.replaceAll(SEAM_ANCHOR, "-- otra marca"))).toThrow(/aparece 0 veces/);
    expect(() => seamWrapperSql(`${definition}\n-- ${SEAM_ANCHOR}`)).toThrow(/aparece 2 veces/);
  });

  it("una operación confirmada mientras la pantalla espera entre sus componentes no entra en esa lectura", async () => {
    const p = await couple();
    const goal = provisionGoal(p);
    await ok(ana2, yoWithGoal(p, goal, true, "100000000"));
    await ok(ana2, contribute(goal, "2000000"));
    const before = await screenOf(ana);
    expect(before.provision_goal_ids).toEqual([goal]);
    expect(executedIn(before.destinations, "provisions", goal)).toBe("2000000");
    const cleanup = installSeamWrapper();
    let pending: ReturnType<PsqlClient["run"]> | undefined;
    try {
      await gate.value(`select pg_advisory_lock(${SEAM_LOCK_KEY}); select 'ok';`);
      pending = ana.run(seamScreenCall("me", seen));
      // La pantalla ya leyó la revisión efectiva (la espera la recibe) y está detenida en el ancla.
      await vi.waitFor(() => expect(runnerSql(`select count(*) from pg_stat_activity where pid=${ana.pid} and wait_event_type='Lock' and wait_event='advisory'`)).toBe("1"),
        { timeout: 15_000 });
      // Otra conexión confirma una operación de Yo (sin la marca y con otros destinos) y un aporte nuevo a la meta.
      await ok(ana2, `begin; ${yoWithGoal(p, goal, false, "120000000")} ${contribute(goal, "3000000")} commit;`);
      await gate.value(`select pg_advisory_unlock(${SEAM_LOCK_KEY}); select 'ok';`);
      const during = await pending;
      expect(during.error).toBeUndefined();
      // Una sola instantánea: la revisión, sus asignaciones, sus marcas y lo ejecutado clasificado con ellas, como antes.
      expect(JSON.parse(during.rows[during.rows.length - 1])).toEqual(before);
      const after = await screenOf(ana);
      expect(after.effective_revision_id).not.toBe(before.effective_revision_id);
      expect(after.provision_goal_ids).toEqual([]);
      expect(executedIn(after.destinations, "goals", goal)).toBe("5000000");
      expect(executedIn(after.destinations, "provisions", goal)).toBeUndefined();
    } finally {
      await gate.run("select pg_advisory_unlock_all(); select 'ok';");
      if (pending) await pending;
      cleanup();
    }
  }, CASE_TIMEOUT);

  it("control: los componentes pedidos por separado sí ven la mezcla", async () => {
    const p = await couple();
    const goal = provisionGoal(p);
    await ok(ana2, yoWithGoal(p, goal, true, "100000000"));
    await ok(ana2, contribute(goal, "2000000"));
    const effective = JSON.parse(await ana.value(`select juntia_private.distribution_effective('me',${seen})::text;`)) as { revision_id: string; provision_goal_ids: string[] };
    expect(effective.provision_goal_ids).toEqual([goal]);
    await ok(ana2, `begin; ${yoWithGoal(p, goal, false, "120000000")} ${contribute(goal, "3000000")} commit;`);
    const executed = JSON.parse(await ana.value(`select juntia_private.distribution_executed('me',${seen},'${effective.revision_id}')::text;`)) as Destination[];
    const now = await screenOf(ana);
    // Lo ejecutado ya trae el aporte nuevo, pero clasificado con la marca de una revisión que ya no rige.
    expect(executedIn(executed, "provisions", goal)).toBe("5000000");
    expect(now.effective_revision_id).not.toBe(effective.revision_id);
    expect(executedIn(now.destinations, "provisions", goal)).toBeUndefined();
    expect(executedIn(now.destinations, "goals", goal)).toBe("5000000");
  }, CASE_TIMEOUT);
});

// ---------------------------------------------------------------------------------------------------------------------
// El historial de Nosotros por páginas, leído por Bruno (ADR-021 §8, «Historial paginado»; R7).
// ---------------------------------------------------------------------------------------------------------------------
type Entry = { source: string; recorded_at: string; author: string; kind: string };
type Page = { entries: Entry[]; next_cursor: string | null; newest: string | null };
const PAGE = 2;
const history = async (c: PsqlClient, cursor: string | null, limit: number) =>
  JSON.parse(await c.value(`select public.distribution_history('us',${cursor === null ? "null" : q(cursor)},${limit})::text;`)) as Page;
async function walk(c: PsqlClient, cursor: string | null, limit = PAGE) {
  const out: Entry[] = [];
  for (let next = cursor; next; ) {
    const page = await history(c, next, limit);
    out.push(...page.entries);
    next = page.next_cursor;
  }
  return out;
}
/** El historial entero, por páginas de 50. Las personas de este archivo se reutilizan entre casos (cada caso forma una
 * pareja nueva con las mismas cuentas), así que el historial de Ana trae también sus cambios de cifra de casos anteriores. */
async function allHistory(c: PsqlClient) {
  const first = await history(c, null, 50);
  return [...first.entries, ...await walk(c, first.next_cursor, 50)];
}
const entryKey = (e: Entry) => `${e.recorded_at}|${e.source}|${e.author}|${e.kind}`;
/** Las claves por fuente del cursor (R7): solo `v` y `k`, tres parejas de enteros, sin nada más. Nula → -1. */
function sourceKeys(cursor: string): bigint[] {
  const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as { v: number; k: ([number, number] | null)[] };
  expect(Object.keys(decoded).sort()).toEqual(["k", "v"]);
  expect(decoded.v).toBe(1);
  expect(decoded.k).toHaveLength(3);
  return decoded.k.map((pair) => (pair === null ? -1n : BigInt(pair[0])));
}
const newerSources = (now: string, then: string) => sourceKeys(now).flatMap((k, i) => (k > sourceKeys(then)[i] ? [i] : []));
/** Rango de Ana en el historial común: 1 o 2 por user_id ascendente (R7). */
const anaRank = (p: PlanningPair) => [p.sara.id, p.tomas.id].sort().indexOf(p.sara.id) + 1;

/** Al menos cinco entradas confirmadas (tres de Nosotros de esta pareja y los cambios de cifra de Ana) y la primera página de Bruno. */
async function seededHistory() {
  const p = await couple();
  await ok(bruno2, usWrite(p));
  await ok(ana2, yoWrite(p, "con cambio de cifra"));
  await ok(bruno2, usWrite(p));
  const full = await allHistory(bruno);
  expect(full.length).toBeGreaterThanOrEqual(5);
  const first = await history(bruno, null, PAGE);
  expect(first.entries).toEqual(full.slice(0, PAGE));
  expect(first.next_cursor).not.toBeNull();
  sourceKeys(first.next_cursor!);
  return { p, full, first };
}

describe("[V] 10: el historial paginado no repite ni pierde entradas (ADR-021 §8)", () => {
  // Cada paso se arma al correr, con la versión que la raíz tiene en ese momento.
  type Step = { who: () => PsqlClient; sql: (p: PlanningPair) => string };
  const CASES: readonly { name: string; steps: readonly Step[]; source: ((p: PlanningPair) => number) | null }[] = [
    { name: "Ana cambia su cifra de lo común (entra una entrada nueva)", steps: [{ who: () => ana2, sql: (p) => yoWrite(p, "con cambio de cifra") }], source: anaRank },
    { name: "Ana edita solo su base o sus destinos privados (no entra nada)", steps: [
      { who: () => ana2, sql: (p) => yoWrite(p, "solo base") }, { who: () => ana2, sql: (p) => yoWrite(p, "sin cambio de cifra") }], source: null },
    { name: "Bruno guarda Nosotros (entra una entrada nueva)", steps: [{ who: () => bruno2, sql: usWrite }], source: () => 0 },
  ];
  for (const c of CASES) {
    it(`entre la página 1 y la 2, ${c.name}: la 2 sigue justo después de la 1`, async () => {
      const { p, full, first } = await seededHistory();
      for (const step of c.steps) await ok(step.who(), step.sql(p));
      const rest = await walk(bruno, first.next_cursor);
      expect([...first.entries, ...rest].map(entryKey)).toEqual(full.map(entryKey));
      const again = await history(bruno, null, PAGE);
      if (c.source === null) {
        // Nada entró: la misma primera página, el mismo cursor y las mismas claves por fuente.
        expect(again).toEqual(first);
      } else {
        expect(full.map(entryKey)).not.toContain(entryKey(again.entries[0]));
        expect(again.entries[1]).toEqual(full[0]);
        expect(newerSources(again.newest!, first.newest!)).toEqual([c.source(p)]);
      }
    }, CASE_TIMEOUT);
  }

  it("una confirmación tardía entre páginas aparece en una página siguiente o la detectan las claves por fuente; nunca se pierde", async () => {
    const { p, full } = await seededHistory();
    // Ana toma su instante bajo el bloqueo de su raíz y no confirma todavía.
    await ok(ana, "begin;");
    await ok(ana, yoWrite(p, "con cambio de cifra"));
    // Otra fuente confirma y Bruno lee la página 1.
    await ok(bruno2, usWrite(p));
    const first = await history(bruno, null, PAGE);
    await ok(ana, "commit;");
    const after = await allHistory(bruno);
    const added = after.filter((e) => !full.map(entryKey).includes(entryKey(e)));
    expect(added.map((e) => e.kind).sort()).toEqual(["figure_change", "operation"]);
    const late = added.find((e) => e.kind === "figure_change")!;
    const op = added.find((e) => e.kind === "operation")!;
    expect(late).toMatchObject({ source: "partner", author: "partner" });
    expect(late.recorded_at < op.recorded_at, "la entrada tardía tomó su instante antes que la de Nosotros").toBe(true);
    expect(first.entries.map(entryKey)).not.toContain(entryKey(late));
    const rest = await walk(bruno, first.next_cursor);
    const seenKeys = [...first.entries, ...rest].map(entryKey);
    expect(new Set(seenKeys).size, "ninguna entrada se repite").toBe(seenKeys.length);
    const again = await history(bruno, null, PAGE);
    const inLaterPage = rest.map(entryKey).includes(entryKey(late));
    const detected = newerSources(again.newest!, first.newest!).includes(anaRank(p));
    expect(inLaterPage || detected, "la entrada tardía se pierde").toBe(true);
    expect(after.filter((e) => e !== late).map(entryKey).filter((k) => !seenKeys.includes(k))).toEqual([]);
  }, CASE_TIMEOUT);
});

describe("R7: un cambio de cifra no sube la versión de Nosotros y se detecta sin ella", () => {
  it("newest detecta lo nuevo sin la versión, y la página siguiente con el cursor viejo no repite ni pierde nada", async () => {
    const { p, full, first } = await seededHistory();
    const version = versionOf(`group_id='${p.groupId}'`);
    await ok(ana2, yoWrite(p, "con cambio de cifra"));
    expect(versionOf(`group_id='${p.groupId}'`)).toBe(version);
    const again = await history(bruno, null, PAGE);
    expect(again.entries[0]).toMatchObject({ kind: "figure_change", source: "partner", author: "partner" });
    expect(newerSources(again.newest!, first.newest!)).toEqual([anaRank(p)]);
    const rest = await walk(bruno, first.next_cursor);
    expect([...first.entries, ...rest].map(entryKey)).toEqual(full.map(entryKey));
  }, CASE_TIMEOUT);
});

// ---------------------------------------------------------------------------------------------------------------------
// 40P01 forzado (N-6; R5): la barrera de locked-race.ts sostiene la pareja; Nosotros (por src/lib/db) espera la pareja y
// otra conexión, que ya bloqueó la raíz de Nosotros, también. Al soltar la barrera, Nosotros toma la pareja y espera la
// raíz: interbloqueo. La otra conexión tiene un deadlock_timeout largo, así que la víctima es Nosotros (40P01), y
// withDistributionRetry repite la misma llamada con la misma clave.
// ---------------------------------------------------------------------------------------------------------------------
describe("40P01 forzado: withDistributionRetry reintenta con la misma clave y escribe una sola operación (N-6)", () => {
  // Solo en CI: como el 40P01 real de money.test.ts, la carrera depende de tiempos que, con la latencia de juntia-dev, no
  // se reproducen de forma fiable (docs/TESTING.md). `test:integration:dev` la salta y la lista por nombre en su resumen.
  it.skipIf(isDevTarget())("40P01 forzado en Nosotros: un interbloqueo, un reintento con la misma clave y una sola operación escrita", async () => {
    const p = await couple();
    const where = `group_id='${p.groupId}'`;
    const before = Number(versionOf(where));
    const root = runnerSql(`select id from juntia_data.distributions where ${where};`);
    const client = p.tomas.client;
    const original = client.rpc.bind(client);
    const outcomes: (string | null)[] = [];
    const keys: unknown[] = [];
    const spy = vi.spyOn(client, "rpc").mockImplementation(((name: string, args?: Record<string, unknown>) => {
      const request = original(name, args);
      if (name !== "save_distribution_standing") return request;
      keys.push(args?.p_idempotency_key);
      return request.then((r) => { outcomes.push(r.error ? r.error.code : null); return r; });
    }) as never);
    const idempotencyKey = randomUUID();
    const seenMonth = runnerSql(`select ${seen};`);
    const partner = await new PsqlClient("Socio").open();
    try {
      await partner.value("set deadlock_timeout='30s'; select 'ok';");
      const [saved, held] = await raceUnderLock({ row: "groups", id: p.groupId },
        { name: "save_distribution_standing", wait: { row: "groups" }, run: () => saveDistributionStanding(client, {
          idempotencyKey, context: "us", expectedVersion: before, seenMonth,
          payload: { allocations: [{ destination: "day_to_day", amount_minor: "250000000" }], provision_goal_ids: [] },
        }) },
        { name: "deadlock_partner", wait: { row: "groups" }, run: async () => {
          const result = await partner.run(`begin; select id from juntia_data.distributions where ${where} for update;
select pg_backend_pid() as deadlock_partner,id from juntia_data.groups where id='${p.groupId}' for update; commit;`);
          if (result.error) throw new Error(`la otra conexión falló: ${result.error.code} ${result.error.message}`);
          return result;
        } });
      expect(saved.status, JSON.stringify(saved)).toBe("fulfilled");
      expect(held.status, JSON.stringify(held)).toBe("fulfilled");
      expect(outcomes, "exactamente un 40P01 y un reintento que pasa").toEqual(["40P01", null]);
      expect(keys).toEqual([idempotencyKey, idempotencyKey]);
      expect(Number(versionOf(where))).toBe(before + 1);
      expect(runnerSql(`select count(distinct seq) from juntia_data.distribution_revisions where distribution_id='${root}' and seq>${before};`)).toBe("1");
      expect(runnerSql(`select count(*) from juntia_data.audit_events where entity_type='distribution' and entity_id='${root}' and ("after"->>'version')::integer>${before};`)).toBe("1");
      expect(runnerSql(`select count(*) from juntia_data.idempotency_records where idempotency_key='${idempotencyKey}';`)).toBe("1");
      console.log("[T033] 40P01 forzado: un interbloqueo, un reintento con la misma clave y una sola operación escrita");
    } finally {
      spy.mockRestore();
      await partner.close();
    }
  }, CASE_TIMEOUT);
});

// ---------------------------------------------------------------------------------------------------------------------
// Privacidad del historial común (ADR-021 §2.3; R8.8): un cambio de cifra hecho en otra pareja no es de este historial.
// Las filas de la cifra de Ana pasan a llevar el group_id de una pareja que ya no existe (como quedarían tras disolverse
// la pareja con la que las escribió); Bruno no ve ninguna de esas entradas, ni con fecha ni sin tramos.
// ---------------------------------------------------------------------------------------------------------------------
describe("historial común: los cambios de cifra de una pareja anterior no entran", () => {
  it("con las filas de Ana en otra pareja, Bruno no ve ningún cambio de cifra de Ana", async () => {
    const p = await couple();
    await ok(ana2, yoWrite(p, "con cambio de cifra"));
    const before = (await allHistory(bruno)).filter((e) => e.kind === "figure_change" && e.author === "partner");
    expect(before.length).toBeGreaterThanOrEqual(1);
    runnerSql(`begin; set local session_replication_role='replica';
update juntia_data.distribution_shared_figures set group_id='${randomUUID()}' where user_id='${p.sara.id}'; commit;`);
    const after = (await allHistory(bruno)).filter((e) => e.kind === "figure_change" && e.author === "partner");
    expect(after).toEqual([]);
  }, CASE_TIMEOUT);
});
