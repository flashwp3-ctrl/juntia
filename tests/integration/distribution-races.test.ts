// 008 · T021 · `[V]` 5 dinámica, primera parte (ADR-021 §6.4 y `[V]` 5; SC-005, parte de servidor; research R14).
// Una escritura de Yo no toma ningún bloqueo que tome Nosotros ni el dinero compartido de P0, ni al revés: con una
// transacción abierta de verdad que ya hizo su escritura (la «retenedora»), la otra escritura corre en otra conexión con
// `lock_timeout` corto y tiene que terminar sin error. Cualquier espera de bloqueo acaba en 55P03 (la prueba falla) y un
// interbloqueo, en 40P01. Se prueban los dos órdenes: lo compartido abierto frente a Yo, y Yo abierto frente a lo
// compartido. Controles positivos: una retenedora que sí toma la raíz de Yo o la pareja hace que la otra escritura
// espere y reciba 55P03, así que la prueba detecta una espera cuando la hay. Datos sintéticos; «hoy» es el día de Bogotá.
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { rpc, setupCoupleFixtures } from "./support/couple";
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
