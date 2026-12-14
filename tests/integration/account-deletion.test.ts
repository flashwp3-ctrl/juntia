// 005 · T039 (FR-067; D2, opción a). contracts/account-deletion.md §6, los once casos (interpretación I1):
// «el borrado de los datos y el del usuario de Auth no pueden ser atómicos [...] El procedimiento no promete atomicidad
// entre los dos: promete un estado verificable y una recuperación idempotente» (§4).
// `run.mjs` recibe por inyección un cliente de Auth del runner que se puede hacer fallar, la base y un reloj. El destino
// lo fija la prueba ("juntia-dev"): aquí el guardia es el del arnés (runnerEnv/assertTestTarget), no la línea de órdenes.
import { randomUUID, createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { runDeletion, psqlDatabase, supabaseAuth, shortHash, statePathFor } from "../../scripts/account-deletion/run.mjs";
import { cleanPgEnv } from "../../scripts/dev-target/guard.mjs";
import { runnerEnv } from "./support/env";
import { runnerSql, spawnRunnerSql } from "./support/sql";
import { assertTestTarget } from "../support/dev-target";
import { seedCouple, seedGoldenMovements, seedUser, type SeededUser } from "../support/seed";

type Auth = ReturnType<typeof supabaseAuth>;
type Clock = { now: () => number };
const DAY = 24 * 3600e3;
const TRIGGERS = ["audit_events_append_only", "budget_versions_append_only", "goal_ledger_append_only", "goal_allocations_append_only", "settlements_guard", "allocations_check_sum"];

const work = mkdtempSync(join(tmpdir(), "juntia-deletion-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

function database() {
  const { apiUrl, secretKey } = runnerEnv();
  const raw = process.env.DB_URL ?? "";
  assertTestTarget(raw, "El borrado de cuentas");
  const db = psqlDatabase({ env: cleanPgEnv(process.env, raw) as NodeJS.ProcessEnv });
  const admin = createClient(apiUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return { db, admin };
}
const { db, admin } = database();

/**
 * Auth del runner con fallos inyectables y el reloj de la prueba. GoTrue fija `banned_until` con su propia hora; para
 * simular días de espera, este envoltorio recuerda el `banned_until` en la hora del reloj inyectado al bloquear y lo
 * devuelve mientras el usuario siga bloqueado de verdad.
 */
function testAuth(clock: Clock, faults: { ban?: (id: string, duration: string) => boolean; deleteUser?: (id: string) => boolean } = {}) {
  const real: Auth = supabaseAuth({ admin, db });
  const until = new Map<string, string | null>();
  const calls: string[] = [];
  const auth: Auth = {
    async getUser(id) {
      const user = await real.getUser(id);
      if (!user.exists) return user;
      const bannedReally = !!user.bannedUntil && Date.parse(user.bannedUntil) > Date.now();
      return { exists: true, bannedUntil: bannedReally ? (until.get(id) ?? user.bannedUntil) : null };
    },
    async ban(id, duration) {
      calls.push(`ban ${shortHash(id)} ${duration}`);
      if (faults.ban?.(id, duration)) throw new Error("fallo inyectado: ban");
      await real.ban(id, duration);
      until.set(id, duration === "none" ? null : new Date(clock.now() + Number.parseInt(duration) * 3600e3).toISOString());
    },
    async revokeSessions(id) { calls.push(`revoke ${shortHash(id)}`); await real.revokeSessions(id); },
    async deleteUser(id) {
      calls.push(`delete ${shortHash(id)}`);
      if (faults.deleteUser?.(id)) throw new Error("fallo inyectado: deleteUser");
      await real.deleteUser(id);
    },
  };
  return { auth, calls };
}

const fakeClock = (): Clock & { advance: (ms: number) => void } => {
  let offset = 0;
  return { now: () => Date.now() + offset, advance: (ms) => { offset += ms; } };
};
const noSleep = async () => {};
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

/** Manifiesto completo y coherente (§3), con aprobaciones, exportaciones y confirmaciones de prueba. */
function manifest(users: string[], groupId: string | null, patch: (m: Record<string, unknown>) => void = () => {}) {
  const requestId = randomUUID();
  const approvals = users.map((id, i) => ({ user_id: id, approved_at: "2026-11-18T10:00:00-05:00", channel: `canal-${i + 1}`, text_sha256: sha(`aprobación ${id}`) }));
  const m: Record<string, unknown> = {
    request_id: requestId, target: "juntia-dev", users, group_id: groupId, access_token_lifetime_s: 3600, backup: null,
    approvals,
    exports: users.map((id) => ({ user_id: id, exported_at: "2026-11-18T09:00:00-05:00", file_sha256: sha(`export ${id}`), size_bytes: 2048 })),
    confirmations: users.map((id, i) => ({ user_id: id, channel: `canal-${i + 1}`, message_ref: `hilo-${i + 1} 10:30`, received_at: "2026-11-18T10:30:00-05:00",
      message_sha256: sha(`confirmación ${id}`), request_id: requestId, scope: { kind: users.length === 2 ? "couple" : "self", users: users.map(shortHash) },
      approval_sha256: approvals[i].text_sha256 })),
  };
  patch(m);
  const path = join(work, `deletion-${m.request_id}.json`);
  writeFileSync(path, JSON.stringify(m, null, 2));
  return path;
}

let seq = Math.floor(Math.random() * 1e6);
/** Pareja mínima por la invitación real (cumple las invariantes de la base) con una meta compartida, un gasto con meta
 * cuya solicitud aprobó la pareja (ciclo `confirmation_id` ↔ `usage_entry_id`), un `void` de aporte y un gasto movido. */
async function couple({ golden = false } = {}) {
  const index = ++seq;
  const pair = golden ? await seedCouple({ index, golden: true }) : await (async () => {
    const [sara, tomas] = await Promise.all([seedUser({ role: "borrado-sara", index, displayName: "Sara" }), seedUser({ role: "borrado-tomas", index, displayName: "Tomás" })]);
    const token = randomUUID(), tokenHash = sha(token);
    const invitation = await call(sara, "create_invitation", { p_idempotency_key: randomUUID(), p_email: tomas.email, p_token_hash: tokenHash });
    await call(tomas, "accept_invitation", { p_idempotency_key: randomUUID(), p_token_hash: tokenHash });
    return { groupId: (invitation as { group_id: string }).group_id, sara, tomas };
  })();
  const { sara, tomas, groupId } = pair;
  const goalId = golden ? runnerSql(`select id from juntia_data.savings_goals where group_id='${groupId}'`) : randomUUID();
  if (!golden) runnerSql(`insert into juntia_data.savings_goals(id,group_id,name,goal_type,target_minor,created_by,created_at) values('${goalId}','${groupId}','Meta sintética','travel',100000000,'${sara.id}','2025-12-01');
    insert into juntia_data.goal_ledger_entries(goal_id,kind,member_user_id,amount_minor,entry_date,funding_mode,created_by) values
    ('${goalId}','contribution','${sara.id}',10000000,'2026-10-01','reserved','${sara.id}'),('${goalId}','contribution','${tomas.id}',10000000,'2026-10-01','reserved','${tomas.id}');`);
  const funded = await call(sara, "create_expense_with_goal", { p_idempotency_key: randomUUID(), p_context: "us", p_amount_minor: "30000", p_category_id: "transport", p_transaction_date: "2026-11-03",
    p_description: "Tiquetes sintéticos", p_payer_user_id: tomas.id, p_split_mode: "equal", p_split_percents: null, p_parts: { [sara.id]: "15000", [tomas.id]: "15000" },
    p_goal_id: goalId, p_own_minor: "10000", p_requested_minor: "10000" }) as { id: string };
  const request = runnerSql(`select id from juntia_data.goal_usage_confirmations where transaction_id='${funded.id}'`);
  await call(tomas, "approve_usage_request", { p_idempotency_key: randomUUID(), p_request_id: request, p_expected_version: 1 });
  const contribution = await call(sara, "contribute_to_goal", { p_idempotency_key: randomUUID(), p_goal_id: goalId, p_amount_minor: "10000", p_entry_date: "2026-11-10", p_funding_mode: "reserved" }) as { id: string };
  await call(sara, "void_goal_entry", { p_idempotency_key: randomUUID(), p_entry_id: contribution.id, p_reason: "void" });
  const own = await call(sara, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "20000", p_category_id: "market", p_transaction_date: "2026-11-05", p_description: null }) as { id: string };
  await call(sara, "reclassify_to_shared", { p_idempotency_key: randomUUID(), p_transaction_id: own.id, p_expected_version: 1, p_split_mode: "equal", p_split_percents: null, p_parts: { [sara.id]: "10000", [tomas.id]: "10000" } });
  return { ...pair, goalId, request };
}
async function call(user: SeededUser, name: string, args: Record<string, unknown>) {
  const { data, error } = await user.client.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.code} ${error.message}`);
  return data as unknown;
}
async function loner() {
  const user = await seedUser({ role: "borrado-sola", index: ++seq, displayName: "Lucía" });
  await seedGoldenMovements(user);
  return user;
}

/** Recuento por tabla de todo lo que nombra a unas personas (el mismo alcance que el script; solo lectura). */
const counts = (users: string[], groupId: string | null = null) =>
  JSON.parse(db.files([join("scripts", "account-deletion", "closure.sql")], { users: `{${users.join(",")}}`, group_id: groupId ?? "" }).split("\n").find((l: string) => l.startsWith("COUNTS "))!.slice(7)) as Record<string, number>;
const total = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0);
const triggersEnabled = () => runnerSql(`select string_agg(tgname||'='||tgenabled::text,',' order by tgname) from pg_trigger where tgname in(${TRIGGERS.map((t) => `'${t}'`).join(",")})`);
const allEnabled = TRIGGERS.slice().sort().map((t) => `${t}=O`).join(",");
const state = (path: string) => JSON.parse(readFileSync(statePathFor(path), "utf8"));
const inAuth = async (id: string) => (await supabaseAuth({ admin, db }).getUser(id)).exists;
const bannedNow = async (id: string) => { const u = await supabaseAuth({ admin, db }).getUser(id); return u.exists && !!u.bannedUntil && Date.parse(u.bannedUntil) > Date.now(); };
const sessions = (id: string) => Number(runnerSql(`select count(*) from auth.sessions where user_id='${id}'`));

// Cada caso siembra parejas reales y recorre las fases completas (dos veces en los casos 9 y 10): tope propio, en el runner
// y en juntia-dev, en vez del de Vitest por defecto.
describe("borrado manual en fases (contracts/account-deletion.md §6)", { timeout: 180_000 }, () => {
  it("1 · ciclo real (F85-1): se borra la pareja del dataset dorado; la tercera persona, intacta; triggers activos; invariantes", async () => {
    const pair = await couple({ golden: true });
    const third = await loner();
    // El ciclo existe de verdad: la solicitud aprobada y su asiento de uso se apuntan entre sí.
    expect(runnerSql(`select count(*) from juntia_data.goal_ledger_entries e join juntia_data.goal_usage_confirmations c on c.id=e.confirmation_id and c.usage_entry_id=e.id where c.id='${pair.request}'`)).toBe("1");
    expect(Number(runnerSql(`select count(*) from juntia_data.goal_ledger_entries where goal_id='${pair.goalId}' and kind='void'`))).toBe(1);
    expect(Number(runnerSql(`select count(*) from juntia_data.transactions where group_id='${pair.groupId}' and moved_from_transaction_id is not null`))).toBe(1);
    expect(Number(runnerSql(`select count(*) from juntia_data.transaction_allocations a join juntia_data.transactions t on t.id=a.transaction_id where t.group_id='${pair.groupId}'`))).toBeGreaterThan(0);
    const thirdBefore = counts([third.id]);
    const before = counts([pair.sara.id, pair.tomas.id], pair.groupId);
    expect(sessions(pair.sara.id)).toBeGreaterThan(0);
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const clock = fakeClock();
    const { auth } = testAuth(clock);

    const result = await runDeletion({ manifestPath: path, auth, db, clock, sleep: noSleep, target: "juntia-dev" });

    expect(result.phase).toBe("verified");
    expect(result.history.map((h: { phase: string }) => h.phase)).toEqual(["planned", "locked", "data_deleted", "auth_deleted", "verified"]);
    expect(result.counts_before).toEqual(before);
    expect(total(result.counts_after)).toBe(0);
    expect(total(counts([pair.sara.id, pair.tomas.id], pair.groupId))).toBe(0);
    expect(await inAuth(pair.sara.id)).toBe(false);
    expect(await inAuth(pair.tomas.id)).toBe(false);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(triggersEnabled()).toBe(allEnabled);
    expect(() => runnerSql(`begin; delete from juntia_data.audit_events where actor_user_id='${third.id}'; rollback;`)).toThrow();
    expect(runnerSql(`begin;\n\\i '${join(process.cwd(), "supabase", "restore", "check-invariants.sql").replace(/\\/g, "/")}'\nselect 'ok';\nrollback;`)).toBe("ok");
  });

  it("2 · persona sola: se borra la tercera; una pareja resembrada queda intacta", async () => {
    const pair = await couple();
    const third = await loner();
    const pairBefore = counts([pair.sara.id, pair.tomas.id], pair.groupId);
    const path = manifest([third.id], null);
    const result = await runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(total(counts([third.id]))).toBe(0);
    expect(await inAuth(third.id)).toBe(false);
    expect(counts([pair.sara.id, pair.tomas.id], pair.groupId)).toEqual(pairBefore);
    expect(await inAuth(pair.sara.id)).toBe(true);
  });

  it("3 · fallo dentro de la fase 1: todo como antes y el estado sigue en locked", async () => {
    const pair = await couple();
    const before = counts([pair.sara.id, pair.tomas.id], pair.groupId);
    const confirmation = runnerSql(`select string_agg(id||':'||coalesce(confirmation_id::text,'-'),',' order by id) from juntia_data.goal_ledger_entries where goal_id='${pair.goalId}'`);
    const fail = join(work, "fail-after-delete.sql");
    writeFileSync(fail, "do $$ begin raise exception 'fallo provocado después de los delete'; end $$;\n");
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev", extraSqlFiles: [fail] })).rejects.toThrow(/fallo provocado/);
    expect(state(path).phase).toBe("locked");
    expect(counts([pair.sara.id, pair.tomas.id], pair.groupId)).toEqual(before);
    expect(runnerSql(`select string_agg(id||':'||coalesce(confirmation_id::text,'-'),',' order by id) from juntia_data.goal_ledger_entries where goal_id='${pair.goalId}'`)).toBe(confirmation);
    expect(triggersEnabled()).toBe(allEnabled);
    await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
  });

  it("4 · fallo de Auth en el primer usuario (F85-2): data_deleted sin usuarios borrados; --resume termina en verified", async () => {
    const pair = await couple();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const failing = testAuth(fakeClock(), { deleteUser: () => true });
    await expect(runDeletion({ manifestPath: path, auth: failing.auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/deleteUser/);
    expect(state(path).phase).toBe("data_deleted");
    expect(state(path).auth_deleted).toEqual([]);
    for (const id of [pair.sara.id, pair.tomas.id]) { expect(await bannedNow(id)).toBe(true); expect(sessions(id)).toBe(0); }
    expect(total(counts([pair.sara.id, pair.tomas.id], pair.groupId))).toBe(0);
    const result = await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(await inAuth(pair.sara.id)).toBe(false);
    expect(await inAuth(pair.tomas.id)).toBe(false);
  });

  it("5 · fallo de Auth en el segundo usuario: data_deleted con el primero borrado; --resume borra solo el segundo", async () => {
    const pair = await couple();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock(), { deleteUser: (id) => id === pair.tomas.id }).auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/deleteUser/);
    expect(state(path)).toMatchObject({ phase: "data_deleted", auth_deleted: [pair.sara.id] });
    expect(await inAuth(pair.sara.id)).toBe(false);
    expect(await bannedNow(pair.tomas.id)).toBe(true);
    const resumed = testAuth(fakeClock());
    const result = await runDeletion({ manifestPath: path, mode: "resume", auth: resumed.auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(resumed.calls.filter((c) => c.startsWith("delete"))).toEqual([`delete ${shortHash(pair.tomas.id)}`]);
  });

  it("6 · manifiesto incompleto (F85-3): se detiene antes de la fase 0 sin escribir", async () => {
    const pair = await couple();
    const third = await loner();
    const users = [pair.sara.id, pair.tomas.id];
    const variants: [string, string][] = [
      ["falta la segunda aprobación", manifest(users, pair.groupId, (m) => { (m.approvals as unknown[]).pop(); })],
      ["falta la segunda exportación", manifest(users, pair.groupId, (m) => { (m.exports as unknown[]).pop(); })],
      ["las dos aprobaciones son de la misma persona", manifest(users, pair.groupId, (m) => { (m.approvals as { user_id: string }[])[1].user_id = pair.sara.id; })],
      ["los UUID no son los miembros del grupo", manifest([pair.sara.id, third.id], pair.groupId)],
      ["una sola persona con pareja activa", manifest([pair.sara.id], null)],
    ];
    const before = counts(users, pair.groupId);
    for (const [why, path] of variants) {
      const { auth, calls } = testAuth(fakeClock());
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" }), why).rejects.toThrow(/^manifest:/);
      expect(existsSync(statePathFor(path)), why).toBe(false);
      expect(calls, why).toEqual([]);
    }
    expect(counts(users, pair.groupId)).toEqual(before);
    expect(await bannedNow(pair.sara.id)).toBe(false);
  });

  it("7 · cierre: una fila fuera del alcance que apunta a una de dentro detiene el script antes de la fase 0", async () => {
    const pair = await couple();
    const third = await loner();
    // Preparación: un presupuesto propio de la tercera persona con una versión que nombra a Sara. Es un vínculo que la app
    // no crea, elegido porque no rompe las invariantes que otras pruebas comprueban sobre toda la base a la vez.
    const budget = randomUUID(), outside = randomUUID();
    runnerSql(`begin; insert into juntia_data.budgets(id,owner_user_id,category_id,created_by) values('${budget}','${third.id}','health','${third.id}');
      insert into juntia_data.budget_versions(id,budget_id,effective_month,limit_minor,changed_by) values('${outside}','${budget}','2026-11-01',100000,'${pair.sara.id}'); commit;`);
    try {
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const { auth, calls } = testAuth(fakeClock());
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(new RegExp(`ACCOUNT_DELETION_CLOSURE: budget_versions ${outside}`));
      expect(existsSync(statePathFor(path))).toBe(false);
      expect(calls).toEqual([]);
    } finally {
      runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.budget_versions where id='${outside}'; delete from juntia_data.budgets where id='${budget}'; commit;`);
    }
  });

  it("8 · huellas válidas sin confirmaciones propias (F85-12): rechazo antes de la fase 0", async () => {
    const pair = await couple();
    const users = [pair.sara.id, pair.tomas.id];
    const variants: [string, string][] = [
      ["sin confirmations[]", manifest(users, pair.groupId, (m) => { delete m.confirmations; })],
      ["con una sola", manifest(users, pair.groupId, (m) => { (m.confirmations as unknown[]).pop(); })],
      ["las dos del mismo canal", manifest(users, pair.groupId, (m) => { (m.confirmations as { channel: string }[])[1].channel = "canal-1"; })],
      ["otro request_id", manifest(users, pair.groupId, (m) => { (m.confirmations as { request_id: string }[])[0].request_id = randomUUID(); })],
      ["otro alcance", manifest(users, pair.groupId, (m) => { (m.confirmations as { scope: unknown }[])[1].scope = { kind: "self", users: [shortHash(pair.tomas.id)] }; })],
    ];
    for (const [why, path] of variants) {
      const { auth, calls } = testAuth(fakeClock());
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" }), why).rejects.toThrow(/^manifest: .*confirmations|^manifest: las dos confirmaciones/);
      expect(existsSync(statePathFor(path)), why).toBe(false);
      expect(calls, why).toEqual([]);
    }
  });

  it("9 · bloqueo parcial (F85-10): --abort levanta solo a la primera; en otra corrida, --resume bloquea a la segunda y sigue", async () => {
    for (const exit of ["abort", "resume"] as const) {
      const pair = await couple();
      const before = counts([pair.sara.id, pair.tomas.id], pair.groupId);
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const clock = fakeClock();
      await expect(runDeletion({ manifestPath: path, auth: testAuth(clock, { ban: (id) => id === pair.tomas.id }).auth, db, clock, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/ban/);
      expect(state(path).phase).toBe("planned");
      expect(state(path).people.map((p: { ban: string }) => p.ban)).toEqual(["applied", "pending"]);
      expect(await bannedNow(pair.sara.id)).toBe(true);
      expect(await bannedNow(pair.tomas.id)).toBe(false);
      const next = testAuth(clock);
      const result = await runDeletion({ manifestPath: path, mode: exit, auth: next.auth, db, clock, sleep: noSleep, target: "juntia-dev" });
      if (exit === "abort") {
        expect(result.phase).toBe("aborted");
        expect(next.calls).toEqual([`ban ${shortHash(pair.sara.id)} none`]);
        expect(await bannedNow(pair.sara.id)).toBe(false);
        expect(counts([pair.sara.id, pair.tomas.id], pair.groupId)).toEqual(before);
        // Idempotente: repetir no cambia nada.
        expect((await runDeletion({ manifestPath: path, mode: "abort", auth: next.auth, db, clock, sleep: noSleep, target: "juntia-dev" })).phase).toBe("aborted");
      } else {
        expect(result.phase).toBe("verified");
        expect(next.calls).toContain(`ban ${shortHash(pair.tomas.id)} 720h`);
      }
    }
  });

  it("10 · interrupción larga (F85-10): renueva con menos de 7 días; con el bloqueo caducado, lo repone y cierra sesiones antes de la fase 1", async () => {
    for (const [label, days] of [["menos de 7 días", 25], ["caducado", 31]] as const) {
      const pair = await couple();
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const clock = fakeClock();
      // Se para en locked: la primera fase 1 falla.
      let failOnce = true;
      const stopping = { ...db, files: (files: string[], vars: Record<string, string>) => {
        if (failOnce && files.some((f) => f.endsWith("delete-account.sql"))) { failOnce = false; throw new Error("parada en locked"); }
        return db.files(files, vars);
      } };
      await expect(runDeletion({ manifestPath: path, auth: testAuth(clock).auth, db: stopping, clock, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/parada en locked/);
      expect(state(path).phase, label).toBe("locked");
      const first = Date.parse(state(path).people[0].banned_until);
      clock.advance(days * DAY);
      const resumed = testAuth(clock);
      const result = await runDeletion({ manifestPath: path, mode: "resume", auth: resumed.auth, db, clock, sleep: noSleep, target: "juntia-dev" });
      expect(result.phase, label).toBe("verified");
      expect(resumed.calls.filter((c) => c.startsWith("ban")), label).toEqual([`ban ${shortHash(pair.sara.id)} 720h`, `ban ${shortHash(pair.tomas.id)} 720h`]);
      expect(Date.parse(result.people[0].banned_until), label).toBeGreaterThan(first);
      if (days === 31) {
        // Repuesto y con sesiones cerradas antes de la fase 1: ban y revoke de cada persona preceden a cualquier borrado.
        expect(resumed.calls.slice(0, 4), label).toEqual([`ban ${shortHash(pair.sara.id)} 720h`, `revoke ${shortHash(pair.sara.id)}`, `ban ${shortHash(pair.tomas.id)} 720h`, `revoke ${shortHash(pair.tomas.id)}`]);
      }
    }
  });

  it("11 · --abort tardío: desde data_deleted se rechaza y el estado no cambia", async () => {
    const pair = await couple();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock(), { deleteUser: () => true }).auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/deleteUser/);
    const saved = readFileSync(statePathFor(path), "utf8");
    expect(JSON.parse(saved).phase).toBe("data_deleted");
    await expect(runDeletion({ manifestPath: path, mode: "abort", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^abort:/);
    expect(readFileSync(statePathFor(path), "utf8")).toBe(saved);
    await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
  });
});

// Revisión del PR #87 (ChatGPT, en 33036fd): F87-1, F87-2 y F87-5.
describe("borrado manual · revisión del PR #87", { timeout: 180_000 }, () => {
  /** Base que cuenta sus llamadas y puede fallar al lanzar la fase 1, antes o después del COMMIT. */
  const countingDb = (fail?: "before" | "after") => {
    const calls: string[] = [];
    let armed = true;
    const wrapped = {
      query: (sql: string) => { calls.push("query"); return db.query(sql); },
      files: (files: string[], vars: Record<string, string>) => {
        const phase1 = files.some((f) => f.endsWith("delete-account.sql"));
        calls.push(phase1 ? "fase 1" : "cierre");
        if (phase1 && armed && fail === "before") { armed = false; throw new Error("parada antes de la fase 1"); }
        const output = db.files(files, vars);
        if (phase1 && armed && fail === "after") { armed = false; throw new Error("caída después del COMMIT"); }
        return output;
      },
    };
    return { db: wrapped, calls };
  };

  it("F87-1 · nunca se borra la auditoría de un actor externo: con una sobre una entidad del alcance, se detiene antes de la fase 0", async () => {
    const pair = await couple();
    const third = await loner();
    const shared = runnerSql(`select id from juntia_data.transactions where group_id='${pair.groupId}' and status='active' limit 1`);
    const audit = randomUUID();
    runnerSql(`insert into juntia_data.audit_events(id,actor_user_id,entity_type,entity_id,action) values('${audit}','${third.id}','transaction','${shared}','update')`);
    try {
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const { auth, calls } = testAuth(fakeClock());
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(new RegExp(`ACCOUNT_DELETION_CLOSURE: audit_events ${audit}`));
      expect(existsSync(statePathFor(path))).toBe(false);
      expect(calls).toEqual([]);
      expect(runnerSql(`select count(*) from juntia_data.audit_events where id='${audit}'`)).toBe("1");
    } finally {
      runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.audit_events where id='${audit}'; commit;`);
    }
  });

  it("F87-2 · con el mismo request_id y otro alcance, --resume y --abort se rechazan sin SQL ni Auth", async () => {
    const pair = await couple();
    const third = await loner();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const stopping = countingDb("before");
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db: stopping.db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/parada antes/);
    expect(state(path).phase).toBe("locked");
    const original = readFileSync(path, "utf8");
    for (const change of [(m: Record<string, unknown>) => { m.users = [pair.sara.id, third.id]; }, (m: Record<string, unknown>) => { m.group_id = randomUUID(); }]) {
      const m = JSON.parse(original);
      change(m);
      writeFileSync(path, JSON.stringify(m, null, 2));
      for (const mode of ["resume", "abort"] as const) {
        const next = countingDb();
        const { auth, calls } = testAuth(fakeClock());
        await expect(runDeletion({ manifestPath: path, mode, auth, db: next.db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^(state|manifest):/);
        expect(next.calls, mode).toEqual([]);
        expect(calls, mode).toEqual([]);
      }
    }
    writeFileSync(path, original);
    expect((await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" })).phase).toBe("verified");
  });

  it("F87-5 · caída después del COMMIT de la fase 1: --resume no repite el SQL y conserva los recuentos originales", async () => {
    const pair = await couple();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const crashing = countingDb("after");
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db: crashing.db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/caída después del COMMIT/);
    const interrupted = state(path);
    expect(interrupted.phase).toBe("locked");
    expect(interrupted.phase1_started).toBeTruthy();
    expect(total(counts([pair.sara.id, pair.tomas.id], pair.groupId))).toBe(0);
    // F87-8: con la fase 1 empezada, --abort se rechaza siempre, sin levantar ningún bloqueo.
    const aborting = testAuth(fakeClock());
    const before = readFileSync(statePathFor(path), "utf8");
    await expect(runDeletion({ manifestPath: path, mode: "abort", auth: aborting.auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^abort: la fase 1 ya empezó/);
    expect(aborting.calls).toEqual([]);
    expect(readFileSync(statePathFor(path), "utf8")).toBe(before);
    for (const id of [pair.sara.id, pair.tomas.id]) expect(await bannedNow(id)).toBe(true);
    const resumed = countingDb();
    const result = await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db: resumed.db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(resumed.calls).not.toContain("fase 1");
    expect(result.counts_before).toEqual(interrupted.counts_at_plan);
    expect(total(result.counts_before)).toBeGreaterThan(0);
    expect(result.recovery?.motivo).toMatch(/se confirmó antes de guardar el estado/);
  });

  // F87-10: la recuperación decide por identificadores, no por recuentos.
  /** Interrumpe con `phase1_started` y sin SQL; devuelve una auditoría planeada de Sara, para tocarla desde fuera. */
  async function interruptedBeforeSql() {
    const pair = await couple();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db: countingDb("before").db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/parada antes/);
    expect(state(path)).toMatchObject({ phase: "locked", phase1_started: expect.any(String) });
    const planned = runnerSql(`select id from juntia_data.audit_events where actor_user_id='${pair.sara.id}' order by occurred_at limit 1`);
    const entity = runnerSql(`select entity_id from juntia_data.audit_events where id='${planned}'`);
    return { pair, path, planned, entity };
  }

  it("F87-10 · mismos recuentos con identificadores distintos: indeterminate, sin borrar ni verificar", async () => {
    const { pair, path, planned, entity } = await interruptedBeforeSql();
    // Desde fuera: desaparece una fila planeada y aparece otra de la misma tabla. Los recuentos quedan iguales.
    runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.audit_events where id='${planned}';
      insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action) values('${pair.sara.id}','transaction','${entity}','update'); commit;`);
    expect(counts([pair.sara.id, pair.tomas.id], pair.groupId)).toEqual(state(path).counts_at_plan);
    const next = countingDb();
    await expect(runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db: next.db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^indeterminate:/);
    expect(state(path).phase).toBe("indeterminate");
    expect(next.calls).not.toContain("fase 1");
    expect(total(counts([pair.sara.id, pair.tomas.id], pair.groupId))).toBeGreaterThan(0);
    await expect(runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^indeterminate:/);
    await expect(runDeletion({ manifestPath: path, mode: "abort", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^abort:/);
  });

  it("F87-10 · desaparición externa parcial tras phase1_started: se detiene antes de la fase 1, nunca verified", async () => {
    const { pair, path, planned } = await interruptedBeforeSql();
    runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.audit_events where id='${planned}'; commit;`);
    const next = countingDb();
    await expect(runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db: next.db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^phase1: el alcance cambió/);
    expect(next.calls).not.toContain("fase 1");
    expect(state(path).phase).not.toBe("verified");
    expect(total(counts([pair.sara.id, pair.tomas.id], pair.groupId))).toBeGreaterThan(0);
  });
});

// Gate del PR #87 (run 44384613716): «deadlock detected» con escrituras concurrentes. La fase 1 toma todas sus tablas en un
// orden fijo y con `lock_timeout`; si no las consigue, revierte sin cambiar nada, el estado sigue en `locked` y `--resume`
// reintenta.
describe("borrado manual · bloqueos de la fase 1", { timeout: 180_000 }, () => {
  it("con una tabla retenida por otra sesión, falla limpio por lock_timeout (recuperable) y --resume termina después", async () => {
    const pair = await couple();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const before = counts([pair.sara.id, pair.tomas.id], pair.groupId);
    // Otra sesión retiene audit_events (ACCESS SHARE choca con el ACCESS EXCLUSIVE de la fase 1) hasta soltarla.
    const holder = spawnRunnerSql();
    const held = new Promise<void>((resolve) => holder.stdout.on("data", (chunk) => { if (String(chunk).includes("held")) resolve(); }));
    holder.stdin.write("begin; lock table juntia_data.audit_events in access share mode; select 'held';\n");
    await held;
    try {
      await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev", lockTimeout: "1s" }))
        .rejects.toThrow(/^lock: la fase 1 no obtuvo los bloqueos.*reintenta con --resume/);
      expect(state(path).phase).toBe("locked");
      expect(counts([pair.sara.id, pair.tomas.id], pair.groupId)).toEqual(before);
      expect(triggersEnabled()).toBe(allEnabled);
    } finally {
      await new Promise<void>((resolve) => { holder.on("close", () => resolve()); holder.stdin.end("commit;\n"); });
    }
    const result = await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(result.counts_before).toEqual(before);
  });
});

// 006 · T017 · Borrado administrativo con Planes (research R15; F125-17, F125-19, F125-23; F127-11). En rojo hasta T037 y
// T038. El procedimiento corre como dueño de las tablas y sin usuario: suspende por nombre los dos triggers de Planes y
// borra también la auditoría clasificada para las personas del alcance. Cifras hipotéticas, en unidades menores.
describe("borrado manual · Planes (006)", { timeout: 240_000 }, () => {
  const PLAN_TRIGGERS = ["outing_tags_cascade_audit", "outing_tags_closed_guard"];
  const planTriggersEnabled = () => runnerSql(`select string_agg(tgname||'='||tgenabled::text,',' order by tgname) from pg_trigger where tgname in(${PLAN_TRIGGERS.map((t) => `'${t}'`).join(",")})`);
  const planTriggersOn = PLAN_TRIGGERS.slice().sort().map((t) => `${t}=O`).join(",");
  const outing = async (who: SeededUser, scope: "me" | "couple", name: string) =>
    (await call(who, "create_outing", { p_idempotency_key: randomUUID(), p_scope: scope, p_name: name, p_starts_on: null, p_ends_on: null, p_budget: null, p_outing_type: null })) as { id: string };
  const privateTx = async (who: SeededUser) =>
    (await call(who, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "15000000", p_category_id: "shopping", p_transaction_date: "2026-12-06", p_description: null })) as { id: string };
  const tag = (who: SeededUser, plan: string, ids: string[]) => call(who, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: plan, p_transaction_ids: ids });
  const planRows = (users: string[], groupId: string) => {
    const list = users.map((u) => `'${u}'`).join(",");
    return Number(runnerSql(`select (select count(*) from juntia_data.outings where group_id='${groupId}' or owner_user_id in(${list}) or created_by in(${list}))
      + (select count(*) from juntia_data.outing_transactions where tagged_by in(${list}) or private_owner_user_id in(${list}))
      + (select count(*) from juntia_data.audit_events where actor_user_id in(${list}) or visible_to_user_id in(${list}))`));
  };

  /** Pareja de couple() con: un plan compartido activo y otro cerrado, gastos compartidos y un privado de Sara en el compartido,
   * un plan privado de cada uno y un plan eliminado antes por Tomás que dejó un evento con actor Tomás y visible_to = Sara. */
  async function withPlans() {
    const pair = await couple();
    const active = await outing(pair.sara, "couple", "Cartagena"), closed = await outing(pair.tomas, "couple", "Cartagena 2024");
    const shared = (await call(pair.sara, "create_shared_expense", { p_idempotency_key: randomUUID(), p_amount_minor: "18000000", p_category_id: "restaurants",
      p_transaction_date: "2026-12-06", p_description: null, p_payer_user_id: pair.sara.id, p_split_mode: "equal", p_split_percents: null,
      p_parts: { [pair.sara.id]: "9000000", [pair.tomas.id]: "9000000" } })) as { id: string };
    const priv = await privateTx(pair.sara);
    await tag(pair.sara, active.id, [shared.id, priv.id]);
    await tag(pair.sara, closed.id, [(await privateTx(pair.sara)).id]);
    await call(pair.tomas, "close_outing", { p_idempotency_key: randomUUID(), p_outing_id: closed.id, p_expected_version: 1 });
    await outing(pair.sara, "me", "Ir al pueblo");
    await outing(pair.tomas, "me", "Finca");
    const gone = await outing(pair.sara, "couple", "Plan eliminado");
    await tag(pair.sara, gone.id, [(await privateTx(pair.sara)).id]);
    await call(pair.tomas, "delete_outing", { p_idempotency_key: randomUUID(), p_outing_id: gone.id, p_expected_version: 1 });
    expect(Number(runnerSql(`select count(*) from juntia_data.audit_events where actor_user_id='${pair.tomas.id}' and visible_to_user_id='${pair.sara.id}'`))).toBeGreaterThan(0);
    return { pair, active, closed };
  }

  it("positivo: cero filas de Planes del alcance, sin eventos sin actor, triggers activos y la tercera persona intacta", async () => {
    const { pair } = await withPlans();
    const third = await loner();
    const thirdBefore = counts([third.id]);
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const result = await runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(planRows([pair.sara.id, pair.tomas.id], pair.groupId)).toBe(0);
    expect(Number(runnerSql(`select count(*) from juntia_data.audit_events where actor_user_id is null`))).toBe(0);
    expect(planTriggersEnabled()).toBe(planTriggersOn);
    expect(triggersEnabled()).toBe(allEnabled);
    expect(counts([third.id])).toEqual(thirdBefore);
  });

  it("negativo · ids distintos ANTES de la fase 1 (mismos recuentos): se detiene por cambio de alcance, sin borrar", async () => {
    const { pair, active } = await withPlans();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    let swapped = false;
    // Entre el plan y la fase 1 (el bloqueo de Auth va en medio): un plan del alcance se cambia por otro, mismos recuentos.
    const { auth } = testAuth(fakeClock(), { ban: () => {
      if (!swapped) {
        swapped = true;
        const fresh = randomUUID();
        runnerSql(`begin; set local session_replication_role='replica';
          insert into juntia_data.outings(id,group_id,name,status,version,created_by,updated_by) select '${fresh}',group_id,name,status,version,created_by,updated_by from juntia_data.outings where id='${active.id}';
          update juntia_data.outing_transactions set outing_id='${fresh}' where outing_id='${active.id}';
          delete from juntia_data.outings where id='${active.id}'; commit;`);
      }
      return false;
    } });
    await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^phase1: el alcance cambió desde el plan \(identificadores distintos\)/);
    expect(planRows([pair.sara.id, pair.tomas.id], pair.groupId)).toBeGreaterThan(0);
  });

  it("negativo · ids distintos al conciliar una fase 1 interrumpida: indeterminate, sin borrar", async () => {
    const { pair } = await withPlans();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const stopBefore = { query: (sql: string) => db.query(sql), files: (files: string[], vars: Record<string, string>) => {
      if (files.some((f) => f.endsWith("delete-account.sql"))) throw new Error("parada antes de la fase 1");
      return db.files(files, vars);
    } };
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db: stopBefore, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/parada antes/);
    expect(state(path)).toMatchObject({ phase: "locked", phase1_started: expect.any(String) });
    // Aparece un plan del alcance que no estaba en el plan del borrado.
    runnerSql(`begin; set local session_replication_role='replica'; insert into juntia_data.outings(group_id,name,status,version,created_by,updated_by)
      values('${pair.groupId}','Tardío','active',1,'${pair.sara.id}','${pair.sara.id}'); commit;`);
    await expect(runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^indeterminate:/);
    expect(planRows([pair.sara.id, pair.tomas.id], pair.groupId)).toBeGreaterThan(0);
  });

  it.each(["actor", "clasificación"] as const)("negativo · referencia externa por %s: ACCOUNT_DELETION_CLOSURE antes de cualquier delete", async (kind) => {
    const { pair, active } = await withPlans();
    const third = await loner();
    const event = randomUUID();
    const values = kind === "actor" ? `'outing','${active.id}','update',null` : `'outing_tag','${randomUUID()}','untag','${pair.sara.id}'`;
    runnerSql(`insert into juntia_data.audit_events(id,actor_user_id,entity_type,entity_id,action,visible_to_user_id) values('${event}','${third.id}',${values})`);
    try {
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const before = planRows([pair.sara.id, pair.tomas.id], pair.groupId);
      const { auth, calls } = testAuth(fakeClock());
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/ACCOUNT_DELETION_CLOSURE: audit_events/);
      expect(calls).toEqual([]);
      expect(planRows([pair.sara.id, pair.tomas.id], pair.groupId)).toBe(before);
    } finally {
      runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.audit_events where id='${event}'; commit;`);
    }
  });

  it("negativo · fallo intermedio en la fase 1: se revierte todo, con las mismas filas y los triggers activos", async () => {
    const { pair } = await withPlans();
    const before = planRows([pair.sara.id, pair.tomas.id], pair.groupId);
    const fail = join(work, "fail-after-plan-deletes.sql");
    writeFileSync(fail, "do $$ begin raise exception 'fallo provocado después de borrar etiquetas y planes'; end $$;\n");
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev", extraSqlFiles: [fail] })).rejects.toThrow(/fallo provocado/);
    expect(state(path).phase).toBe("locked");
    expect(planRows([pair.sara.id, pair.tomas.id], pair.groupId)).toBe(before);
    expect(planTriggersEnabled()).toBe(planTriggersOn);
    await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
  });

  const lateRow = (branch: string, late: string, pair: { sara: SeededUser; groupId: string }) => ({
    "outings": `insert into juntia_data.outings(id,owner_user_id,name,status,version,created_by,updated_by) values('${late}','${pair.sara.id}','Tardío','active',1,'${pair.sara.id}','${pair.sara.id}');`,
    "outing_transactions": `insert into juntia_data.outing_transactions(transaction_id,outing_id,tagged_by,tagged_at,private_owner_user_id) values('${late}','${randomUUID()}','${pair.sara.id}',now(),'${pair.sara.id}');`,
    "audit_events.visible_to_user_id": `insert into juntia_data.audit_events(id,actor_user_id,entity_type,entity_id,action,visible_to_user_id) values('${late}','${randomUUID()}','outing_tag','${randomUUID()}','untag','${pair.sara.id}');`,
    "outings de la pareja": `insert into juntia_data.outings(id,group_id,name,status,version,created_by,updated_by) values('${late}','${pair.groupId}','Tardío','active',1,'${randomUUID()}','${randomUUID()}');`,
  } as Record<string, string>)[branch];

  it.each(["outings", "outing_transactions", "audit_events.visible_to_user_id", "outings de la pareja"])(
    "negativo · fila tardía en %s después de la fase 1: la verificación de la fase 3 se para con «quedan filas»", async (branch) => {
      const pair = await couple();
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const base = testAuth(fakeClock()).auth;
      let inserted = false;
      const late = randomUUID();
      const auth: Auth = { ...base, async getUser(id) {
        const user = await base.getUser(id);
        if (!user.exists && !inserted) {
          inserted = true;
          // Ya borradas en Auth: la fila tardía entra sin claves (replica), como un resto que la fase 1 no vio.
          runnerSql(`begin; set local session_replication_role='replica'; ${lateRow(branch, late, pair)} commit;`);
        }
        return user;
      } };
      try {
        await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^verify: quedan filas/);
        expect(inserted).toBe(true);
      } finally {
        runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.outing_transactions where transaction_id='${late}';
          delete from juntia_data.outings where id='${late}'; delete from juntia_data.audit_events where id='${late}'; commit;`);
      }
    });
});

// 007 · T020 (FR-078; ADR-016 C1, §13; research R14; F141-12): el borrado administrativo con las seis tablas nuevas. Es la
// prueba definitiva de C1 (casos 4 y 5) con el script real ampliado (T039–T040), sin suspender ningún trigger nuevo.
describe("borrado manual · Recurrentes (007)", { timeout: 240_000 }, () => {
  const REC_TABLES = ["recurring_rules", "recurring_rule_versions", "recurring_rule_pauses", "recurring_occurrences", "recurring_occurrence_links", "goal_status_events"];
  /** Los triggers de las seis tablas, con su estado: todos «O» (activos) antes y después; ninguno se suspende. */
  const recTriggers = () => runnerSql(`select string_agg(tgname||'='||tgenabled::text,',' order by tgname) from pg_trigger
    where not tgisinternal and tgrelid in(${REC_TABLES.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`);
  const today = () => runnerSql(`select (now() at time zone 'America/Bogota')::date;`);
  /** Huella de TODA juntia_data leída desde otra sesión: recuento y md5 del contenido de cada tabla (F143-9). */
  const fingerprint = () => {
    const tables = runnerSql("select string_agg(tablename,',' order by tablename) from pg_tables where schemaname='juntia_data';").split(",");
    return runnerSql(tables.map((t) => `select '${t}:'||count(*)||':'||md5(coalesce(string_agg(x::text,'|' order by x::text),'')) from juntia_data.${t} x`).join("\nunion all\n") + ";")
      .split("\n").sort().join("\n");
  };
  const ago = (n: number) => runnerSql(`select '${today()}'::date-${n};`);
  /** Las filas de las seis tablas que pertenecen a una pareja (por persona, grupo o meta), contadas por separado. */
  const recRows = (users: string[], groupId: string, goalId: string) => {
    const list = users.map((u) => `'${u}'`).join(",");
    const rules = `select id from juntia_data.recurring_rules where owner_user_id in(${list}) or group_id='${groupId}' or created_by in(${list})`;
    return JSON.parse(runnerSql(`select jsonb_build_object(
      'recurring_rules',(select count(*) from (${rules}) r),
      'recurring_rule_versions',(select count(*) from juntia_data.recurring_rule_versions where rule_id in(${rules}) or created_by in(${list})),
      'recurring_rule_pauses',(select count(*) from juntia_data.recurring_rule_pauses where rule_id in(${rules}) or created_by in(${list})),
      'recurring_occurrences',(select count(*) from juntia_data.recurring_occurrences where rule_id in(${rules}) or created_by in(${list})),
      'recurring_occurrence_links',(select count(*) from juntia_data.recurring_occurrence_links where created_by in(${list})),
      'goal_status_events',(select count(*) from juntia_data.goal_status_events where goal_id='${goalId}'))::text`)) as Record<string, number>;
  };

  /** Pareja de couple() con una programación privada de Sara (vínculo y omisión), una compartida pausada y reanudada (una
   * pausa cerrada) y un aporte programado privado a la meta compartida, que después se logra (evento en la historia). */
  async function withRecurrences() {
    const pair = await couple();
    const key = () => randomUUID();
    const rule = async (who: SeededUser, kind: string, context: string, goal: string | null, start: string, version: Record<string, unknown>) =>
      ((await call(who, "create_recurring_rule", { p_idempotency_key: key(), p_kind: kind, p_context: context, p_goal_id: goal, p_unit: "day", p_interval: 1,
        p_start_date: start, p_day: null, p_end_date: null, p_occurrence_count: null, p_version: version })) as { rule_id: string }).rule_id;
    const gym = await rule(pair.sara, "expense", "me", null, ago(3), { name: "Gimnasio", amount_kind: "fixed", amount_minor: "5000000", category_id: "entertainment" });
    const tx = (await call(pair.sara, "create_transaction", { p_idempotency_key: key(), p_type: "expense", p_amount_minor: "5000000", p_category_id: "entertainment",
      p_transaction_date: ago(3), p_description: null })) as { id: string };
    await call(pair.sara, "link_occurrence", { p_idempotency_key: key(), p_rule_id: gym, p_position: 1, p_planned_date: ago(3), p_version_no: 1, p_transaction_id: tx.id });
    await call(pair.sara, "skip_occurrence", { p_idempotency_key: key(), p_rule_id: gym, p_position: 2, p_planned_date: ago(2), p_version_no: 1 });
    const internet = await rule(pair.tomas, "expense", "us", null, ago(2), { name: "Internet", amount_kind: "fixed", amount_minor: "9000000", category_id: "services",
      payer_user_id: pair.tomas.id, split_mode: "amount", parts: { [pair.sara.id]: "4500000", [pair.tomas.id]: "4500000" } });
    await call(pair.tomas, "pause_recurring_rule", { p_idempotency_key: key(), p_rule_id: internet, p_expected_version: 1 });
    await call(pair.tomas, "resume_recurring_rule", { p_idempotency_key: key(), p_rule_id: internet, p_expected_version: 2 });
    await rule(pair.sara, "goal_contribution", "me", pair.goalId, ago(1), { name: "Aporte al viaje", amount_kind: "fixed", amount_minor: "2000000", funding_mode: "reserved" });
    await call(pair.sara, "complete_goal", { p_idempotency_key: key(), p_goal_id: pair.goalId,
      p_expected_version: Number(runnerSql(`select version from juntia_data.savings_goals where id='${pair.goalId}'`)) });
    const rows = recRows([pair.sara.id, pair.tomas.id], pair.groupId, pair.goalId);
    for (const table of REC_TABLES) expect(rows[table], table).toBeGreaterThan(0);
    return { pair, gym };
  }

  it("positivo (C1, caso 4): cero filas del alcance en las seis tablas, ningún trigger suspendido y la tercera persona intacta", async () => {
    const { pair } = await withRecurrences();
    const third = await loner();
    const thirdBefore = counts([third.id]);
    const triggersBefore = recTriggers();
    expect(triggersBefore).not.toMatch(/=[^O,]/);
    // El recuento previo del script incluye las seis tablas.
    const before = counts([pair.sara.id, pair.tomas.id], pair.groupId);
    for (const table of REC_TABLES) expect(before[table], table).toBeGreaterThan(0);
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const result = await runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(recRows([pair.sara.id, pair.tomas.id], pair.groupId, pair.goalId)).toEqual(Object.fromEntries(REC_TABLES.map((t) => [t, 0])));
    expect(recTriggers()).toBe(triggersBefore);
    expect(triggersEnabled()).toBe(allEnabled);
    expect(counts([third.id])).toEqual(thirdBefore);
  });

  it("negativo (C1, caso 5) · fallo intermedio en la fase 1: se revierte todo, con los mismos identificadores y los triggers activos", async () => {
    const { pair } = await withRecurrences();
    const ids = () => db.files([join("scripts", "account-deletion", "closure.sql")], { users: `{${pair.sara.id},${pair.tomas.id}}`, group_id: pair.groupId })
      .split("\n").find((l: string) => l.startsWith("IDS "))!;
    const before = ids(), triggersBefore = recTriggers(), contentBefore = fingerprint();
    const fail = join(work, "fail-after-recurring-deletes.sql");
    writeFileSync(fail, "do $$ begin raise exception 'fallo provocado después de borrar las programaciones'; end $$;\n");
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev", extraSqlFiles: [fail] })).rejects.toThrow(/fallo provocado/);
    expect(state(path).phase).toBe("locked");
    expect(ids()).toBe(before);
    expect(fingerprint()).toBe(contentBefore);
    expect(recTriggers()).toBe(triggersBefore);
    await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
  });

  it("negativo (C1, caso 5) · fallo DENTRO del script real, justo después de borrar las programaciones: se revierte todo (F143-9)", async () => {
    const { pair } = await withRecurrences();
    const users = [pair.sara.id, pair.tomas.id];
    const ids = () => db.files([join("scripts", "account-deletion", "closure.sql")], { users: `{${users.join(",")}}`, group_id: pair.groupId })
      .split("\n").find((l: string) => l.startsWith("IDS "))!;
    // La fuente es el script de producción, que no se modifica: la prueba escribe una copia con la inyección y comprueba
    // que solo difiere en el bloque inyectado y en que sus \ir (scope.sql y las invariantes) pasan a rutas absolutas.
    const realPath = join("scripts", "account-deletion", "delete-account.sql");
    const real = readFileSync(realPath, "utf8");
    const realHash = createHash("sha256").update(real).digest("hex");
    const anchor = "delete from juntia_data.recurring_rules where id in(select id from del_rec_rules);\n";
    expect(real.split(anchor)).toHaveLength(2);
    const includes = real.split("\n").filter((line) => line.startsWith("\\ir "));
    expect(includes).toEqual(["\\ir scope.sql", "\\ir ../../supabase/restore/check-invariants.sql"]);
    const absolute = (line: string) => `\\i '${resolve("scripts", "account-deletion", line.slice(4)).replaceAll("\\", "/")}'`;
    const injected = `do $c1_fault$ declare n bigint; begin
 select (select count(*) from juntia_data.recurring_occurrence_links where id in(select id from del_rec_links))
  +(select count(*) from juntia_data.recurring_occurrences where id in(select id from del_rec_occurrences))
  +(select count(*) from juntia_data.recurring_rule_pauses where id in(select id from del_rec_pauses))
  +(select count(*) from juntia_data.recurring_rule_versions where (rule_id,version_no) in(select rule_id,version_no from del_rec_versions))
  +(select count(*) from juntia_data.recurring_rules where id in(select id from del_rec_rules)) into n;
 raise exception using errcode='P0C15',message='C1_FORCED_AFTER_RECURRING_DELETES in_scope_after_delete='||n;
end $c1_fault$;
`;
    let copy = real.replace(anchor, anchor + injected);
    for (const line of includes) copy = copy.replace(line, absolute(line));
    let back = copy.replace(injected, "");
    for (const line of includes) back = back.replace(absolute(line), line);
    expect(back).toBe(real);
    const faultPath = join(work, "delete-account-fault.sql");
    writeFileSync(faultPath, copy);
    const path = manifest(users, pair.groupId);
    // La foto previa se toma justo antes de la fase 1, desde otra sesión.
    let before: { ids: string; content: string; counts: Record<string, number>; triggers: string } | null = null;
    const faulty = { ...db, files: (files: string[], vars: Record<string, string>) => {
      if (!files.some((file) => file.endsWith("delete-account.sql"))) return db.files(files, vars);
      before = { ids: ids(), content: fingerprint(), counts: counts(users, pair.groupId), triggers: recTriggers() };
      // VERBOSITY es una variable de presentación de psql, solo en esta ejecución: el error trae su SQLSTATE delante.
      return db.files(files.map((file) => (file.endsWith("delete-account.sql") ? faultPath : file)), { ...vars, VERBOSITY: "verbose" });
    } };
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db: faulty, sleep: noSleep, target: "juntia-dev" }))
      .rejects.toThrow(/(?:^|\s)P0C15: C1_FORCED_AFTER_RECURRING_DELETES in_scope_after_delete=0$/);
    expect(before).not.toBeNull();
    for (const table of REC_TABLES) expect(before!.counts[table], table).toBeGreaterThan(0);
    // Desde otra sesión: los mismos identificadores, recuentos y contenido, y los triggers activos.
    expect(state(path).phase).toBe("locked");
    expect(ids()).toBe(before!.ids);
    expect(counts(users, pair.groupId)).toEqual(before!.counts);
    expect(fingerprint()).toBe(before!.content);
    expect(recTriggers()).toBe(before!.triggers);
    expect(triggersEnabled()).toBe(allEnabled);
    expect(createHash("sha256").update(readFileSync(realPath, "utf8")).digest("hex"), "el script de producción no cambió").toBe(realHash);
    const done = await runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(done.phase).toBe("verified");
  });

  it("negativo · ids distintos ANTES de la fase 1 (mismos recuentos): se detiene por cambio de alcance, sin borrar", async () => {
    const { pair, gym } = await withRecurrences();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    let swapped = false;
    // Entre el plan y la fase 1: la instancia omitida se cambia por otra igual con otro id; los recuentos no cambian.
    const { auth } = testAuth(fakeClock(), { ban: () => {
      if (!swapped) {
        swapped = true;
        // (rule_id, position) es única y no diferible: primero se copia la fila, después se borra y se inserta con otro id.
        runnerSql(`begin; set local session_replication_role='replica';
          create temp table swap on commit drop as select * from juntia_data.recurring_occurrences where rule_id='${gym}' and position=2;
          delete from juntia_data.recurring_occurrences where rule_id='${gym}' and position=2;
          insert into juntia_data.recurring_occurrences(id,rule_id,position,planned_date,rule_version_no,skipped_at,skipped_by,created_by,created_at)
           select gen_random_uuid(),rule_id,position,planned_date,rule_version_no,skipped_at,skipped_by,created_by,created_at from swap; commit;`);
      }
      return false;
    } });
    await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^phase1: el alcance cambió desde el plan \(identificadores distintos\)/);
    expect(recRows([pair.sara.id, pair.tomas.id], pair.groupId, pair.goalId).recurring_occurrences).toBeGreaterThan(0);
  });

  it("negativo · ids distintos al conciliar una fase 1 interrumpida: indeterminate, sin borrar", async () => {
    const { pair, gym } = await withRecurrences();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const stopBefore = { query: (sql: string) => db.query(sql), files: (files: string[], vars: Record<string, string>) => {
      if (files.some((f) => f.endsWith("delete-account.sql"))) throw new Error("parada antes de la fase 1");
      return db.files(files, vars);
    } };
    await expect(runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db: stopBefore, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/parada antes/);
    expect(state(path)).toMatchObject({ phase: "locked", phase1_started: expect.any(String) });
    // Aparece una pausa del alcance que no estaba en el plan del borrado.
    runnerSql(`begin; set local session_replication_role='replica'; insert into juntia_data.recurring_rule_pauses(rule_id,reason,started_on,ended_on,created_by,ended_by)
      values('${gym}','manual','${ago(30)}','${ago(29)}','${pair.sara.id}','${pair.sara.id}'); commit;`);
    await expect(runDeletion({ manifestPath: path, mode: "resume", auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^indeterminate:/);
    expect(recRows([pair.sara.id, pair.tomas.id], pair.groupId, pair.goalId).recurring_rule_pauses).toBeGreaterThan(0);
  });

  it("negativo · referencia externa: un vínculo del alcance que apunta a un movimiento de otra persona detiene el cierre antes de cualquier delete", async () => {
    const { pair, gym } = await withRecurrences();
    const third = await loner();
    const outside = runnerSql(`select id from juntia_data.transactions where created_by='${third.id}' and status='active' limit 1`);
    const link = randomUUID();
    // La instancia 3 de Sara, vinculada (en replica, sin la compatibilidad) a un gasto de la tercera persona.
    runnerSql(`begin; set local session_replication_role='replica';
      insert into juntia_data.recurring_occurrences(id,rule_id,position,planned_date,rule_version_no,created_by) values('${link}','${gym}',3,'${ago(1)}',1,'${pair.sara.id}');
      insert into juntia_data.recurring_occurrence_links(id,occurrence_id,transaction_id,mode,created_by) values('${link}','${link}','${outside}','linked','${pair.sara.id}'); commit;`);
    try {
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const before = recRows([pair.sara.id, pair.tomas.id], pair.groupId, pair.goalId);
      const { auth, calls } = testAuth(fakeClock());
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/ACCOUNT_DELETION_CLOSURE: recurring_occurrence_links/);
      expect(calls).toEqual([]);
      expect(recRows([pair.sara.id, pair.tomas.id], pair.groupId, pair.goalId)).toEqual(before);
    } finally {
      runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.recurring_occurrence_links where id='${link}';
        delete from juntia_data.recurring_occurrences where id='${link}'; commit;`);
    }
  });

  const lateRow = (branch: string, late: string, pair: { sara: SeededUser; groupId: string }) => ({
    "recurring_rules": `insert into juntia_data.recurring_rules(id,kind,owner_user_id,group_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
      values('${late}','expense','${pair.sara.id}',null,'month',1,date_trunc('month',current_date)::date,current_date,'${pair.sara.id}','${pair.sara.id}');`,
    "recurring_rule_versions": `insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,category_id,ref_day,created_by)
      values('${late}',1,1,1,'Tardía','fixed',100000,'other',1,'${pair.sara.id}');`,
    "recurring_rule_pauses": `insert into juntia_data.recurring_rule_pauses(id,rule_id,reason,started_on,created_by) values('${late}','${randomUUID()}','manual',current_date,'${pair.sara.id}');`,
    "recurring_occurrences": `insert into juntia_data.recurring_occurrences(id,rule_id,position,planned_date,rule_version_no,created_by) values('${late}','${randomUUID()}',1,current_date,1,'${pair.sara.id}');`,
    "recurring_occurrence_links": `insert into juntia_data.recurring_occurrence_links(id,occurrence_id,transaction_id,mode,created_by) values('${late}','${randomUUID()}','${randomUUID()}','linked','${pair.sara.id}');`,
    "programaciones de la pareja": `insert into juntia_data.recurring_rules(id,kind,owner_user_id,group_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
      values('${late}','expense',null,'${pair.groupId}','month',1,date_trunc('month',current_date)::date,current_date,'${randomUUID()}','${randomUUID()}');`,
    "goal_status_events sin meta": `insert into juntia_data.goal_status_events(goal_id,goal_version,status,occurred_at) values('${late}',1,'completed',now());`,
  } as Record<string, string>)[branch];

  it.each(["recurring_rules", "recurring_rule_versions", "recurring_rule_pauses", "recurring_occurrences", "recurring_occurrence_links", "programaciones de la pareja", "goal_status_events sin meta"])(
    "negativo · fila tardía en %s después de la fase 1: la verificación de la fase 3 se para con «quedan filas»", async (branch) => {
      const pair = await couple();
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const base = testAuth(fakeClock()).auth;
      let inserted = false;
      const late = randomUUID();
      const auth: Auth = { ...base, async getUser(id) {
        const user = await base.getUser(id);
        if (!user.exists && !inserted) {
          inserted = true;
          runnerSql(`begin; set local session_replication_role='replica'; ${lateRow(branch, late, pair)} commit;`);
        }
        return user;
      } };
      try {
        await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^verify: quedan filas/);
        expect(inserted).toBe(true);
      } finally {
        runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.recurring_occurrence_links where id='${late}';
          delete from juntia_data.recurring_occurrences where id='${late}'; delete from juntia_data.recurring_rule_pauses where id='${late}';
          delete from juntia_data.recurring_rule_versions where rule_id='${late}'; delete from juntia_data.recurring_rules where id='${late}';
          delete from juntia_data.goal_status_events where goal_id='${late}'; commit;`);
      }
    });
});

// 007 · PR B · T083 (research R14; data-model §8; F141-12): el borrado administrativo con home_dismissals, con los mismos
// elementos que el gate de borrado de A1: la tabla en el recuento y los identificadores del plan, cero filas del alcance
// después, la tercera persona intacta, y la verificación de la fase 3 parada por una fila tardía.
describe("borrado manual · home_dismissals (007 B)", { timeout: 240_000 }, () => {
  const dismissals = (users: string[]) =>
    Number(runnerSql(`select count(*) from juntia_data.home_dismissals where user_id in(${users.map((u) => `'${u}'`).join(",")})`));
  /** Cada persona descarta su módulo en los dos contextos (la fila existe aunque no haya pendientes: el conjunto vacío). */
  async function dismissAll(...people: SeededUser[]) {
    for (const who of people) for (const context of ["me", "us"]) {
      const pending = await call(who, "home_pending_module", { p_context: context }) as { entries: unknown[] };
      await call(who, "dismiss_home_pending", { p_context: context, p_entries: pending.entries });
    }
  }

  it("positivo: el plan cuenta y nombra home_dismissals; después, cero filas del alcance y la tercera persona intacta", async () => {
    const pair = await couple();
    const third = await loner();
    await dismissAll(pair.sara, pair.tomas, third);
    expect(dismissals([pair.sara.id, pair.tomas.id])).toBe(4);
    const thirdBefore = counts([third.id]);
    expect(thirdBefore.home_dismissals).toBe(2);
    const before = counts([pair.sara.id, pair.tomas.id], pair.groupId);
    expect(before.home_dismissals).toBe(4);
    const ids = db.files([join("scripts", "account-deletion", "closure.sql")], { users: `{${pair.sara.id},${pair.tomas.id}}`, group_id: pair.groupId })
      .split("\n").find((l: string) => l.startsWith("IDS "))!;
    expect([...JSON.parse(ids.slice(4)).home_dismissals].sort()).toEqual(
      [`${pair.sara.id}:me`, `${pair.sara.id}:us`, `${pair.tomas.id}:me`, `${pair.tomas.id}:us`].sort());
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const result = await runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(dismissals([pair.sara.id, pair.tomas.id])).toBe(0);
    expect(dismissals([third.id])).toBe(2);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(triggersEnabled()).toBe(allEnabled);
  });

  it("negativo · fila tardía en home_dismissals después de la fase 1: la verificación de la fase 3 se para con «quedan filas»", async () => {
    const pair = await couple();
    const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
    const base = testAuth(fakeClock()).auth;
    let inserted = false;
    const auth: Auth = { ...base, async getUser(id) {
      const user = await base.getUser(id);
      if (!user.exists && !inserted) {
        inserted = true;
        runnerSql(`begin; set local session_replication_role='replica';
          insert into juntia_data.home_dismissals(user_id,context,acknowledged,dismissed_at) values('${pair.sara.id}','me','[]',now()); commit;`);
      }
      return user;
    } };
    try {
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^verify: quedan filas/);
      expect(inserted).toBe(true);
    } finally {
      runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.home_dismissals where user_id='${pair.sara.id}'; commit;`);
    }
  });

});

// 007 · PR C · T109 (ADR-019 §10; research R14; F141-12): el borrado administrativo con capture_presets. La tabla nombra
// personas en cinco sitios (dueña, autora, última editora, pagador y claves de `parts`), y todos entran en el alcance, el
// recuento, el orden de borrado, los restos y la verificación independiente de la fase 3.
describe("borrado manual · Atajos (007 C)", { timeout: 240_000 }, () => {
  const preset = async (who: SeededUser, context: "me" | "couple", name: string, split: Record<string, unknown> = {}) =>
    (await call(who, "create_capture_preset", { p_idempotency_key: randomUUID(), p_context: context, p_kind: "expense", p_name: name,
      p_category_id: "market", p_amount_minor: null, p_note: null, p_payer_user_id: null, p_split_mode: null, p_split_percents: null, p_parts: null, ...split })) as { id: string; version: number };
  /** Las filas que nombran a alguien de `users` por cualquiera de las cinco referencias, o que son de `groupId`. */
  const presetRows = (users: string[], groupId: string | null) => {
    const list = users.map((u) => `'${u}'`).join(",");
    return Number(runnerSql(`select count(*) from juntia_data.capture_presets where owner_user_id in(${list}) or created_by in(${list}) or updated_by in(${list})
      or payer_user_id in(${list}) or parts ?| array[${list}]${groupId ? ` or group_id='${groupId}'` : ""}`));
  };
  async function withPresets() {
    const pair = await couple();
    const third = await loner();
    await preset(pair.sara, "me", "Mercado de Sara");
    await preset(pair.tomas, "me", "Gasolina de Tomás");
    // Uno de la pareja con reparto por importe, cuyas partes nombran a las dos personas; Tomás lo edita (updated_by).
    const parts = { [pair.sara.id]: "60000", [pair.tomas.id]: "40000" };
    const shared = await preset(pair.sara, "couple", "Arriendo", { p_amount_minor: "100000", p_payer_user_id: pair.sara.id, p_split_mode: "amount", p_parts: parts });
    await call(pair.tomas, "update_capture_preset", { p_preset_id: shared.id, p_expected_version: shared.version, p_name: "Arriendo del mes", p_category_id: "market",
      p_amount_minor: "100000", p_note: null, p_payer_user_id: pair.sara.id, p_split_mode: "amount", p_split_percents: null, p_parts: parts });
    // Otro de la pareja cuyo pagador es la otra persona.
    await preset(pair.sara, "couple", "Cena", { p_payer_user_id: pair.tomas.id, p_split_mode: "equal" });
    await preset(third, "me", "Atajo de Lucía");
    return { pair, third };
  }

  it("positivo: el plan cuenta y nombra los cuatro atajos; después, cero filas por las cinco referencias y la tercera persona intacta", async () => {
    const { pair, third } = await withPresets();
    const users = [pair.sara.id, pair.tomas.id];
    expect(presetRows(users, pair.groupId)).toBe(4);
    const thirdBefore = counts([third.id]);
    expect(thirdBefore.capture_presets).toBe(1);
    expect(counts(users, pair.groupId).capture_presets).toBe(4);
    const ids = db.files([join("scripts", "account-deletion", "closure.sql")], { users: `{${users.join(",")}}`, group_id: pair.groupId })
      .split("\n").find((l: string) => l.startsWith("IDS "))!;
    expect(JSON.parse(ids.slice(4)).capture_presets).toHaveLength(4);
    const path = manifest(users, pair.groupId);
    const result = await runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(presetRows(users, pair.groupId)).toBe(0);
    // La auditoría de los atajos de la pareja sale con la de sus actores; la del atajo de Lucía sobrevive.
    expect(Number(runnerSql(`select count(*) from juntia_data.audit_events where entity_type='capture_preset' and actor_user_id in(${users.map((u) => `'${u}'`).join(",")})`))).toBe(0);
    expect(Number(runnerSql(`select count(*) from juntia_data.audit_events where entity_type='capture_preset' and actor_user_id='${third.id}'`))).toBe(1);
    expect(presetRows([third.id], null)).toBe(1);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(triggersEnabled()).toBe(allEnabled);
  });

  it("negativo · cierre: un atajo de otra pareja que nombra a Sara como pagadora y en su reparto detiene el script antes de cualquier delete", async () => {
    const { pair } = await withPresets();
    const other = await couple();
    const outside = randomUUID();
    // En replica: la pareja de fuera no podría nombrar a Sara por las funciones; es el dato incoherente que el cierre detecta.
    runnerSql(`begin; set local session_replication_role='replica';
      insert into juntia_data.capture_presets(id,group_id,kind,name,category_id,payer_user_id,split_mode,parts,created_by,updated_by)
      values('${outside}','${other.groupId}','expense','Ajeno','market','${pair.sara.id}','amount','{"${pair.sara.id}":"1000"}','${other.sara.id}','${other.sara.id}'); commit;`);
    try {
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const before = presetRows([pair.sara.id, pair.tomas.id], pair.groupId);
      const { auth, calls } = testAuth(fakeClock());
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/ACCOUNT_DELETION_CLOSURE: capture_presets/);
      expect(calls).toEqual([]);
      expect(presetRows([pair.sara.id, pair.tomas.id], pair.groupId)).toBe(before);
    } finally {
      runnerSql(`delete from juntia_data.capture_presets where id='${outside}'`);
    }
  });

  const lateRow = (branch: string, late: string, pair: { sara: SeededUser; groupId: string }) => ({
    "dueña": `insert into juntia_data.capture_presets(id,owner_user_id,kind,name,category_id,created_by,updated_by)
      values('${late}','${pair.sara.id}','expense','Tardío','market','${pair.sara.id}','${pair.sara.id}');`,
    "pagador": `insert into juntia_data.capture_presets(id,group_id,kind,name,category_id,payer_user_id,split_mode,created_by,updated_by)
      values('${late}','${randomUUID()}','expense','Tardío','market','${pair.sara.id}','equal','${randomUUID()}','${randomUUID()}');`,
    "parts": `insert into juntia_data.capture_presets(id,group_id,kind,name,category_id,payer_user_id,split_mode,parts,created_by,updated_by)
      values('${late}','${randomUUID()}','expense','Tardío','market','${randomUUID()}','amount','{"${pair.sara.id}":"1000"}','${randomUUID()}','${randomUUID()}');`,
    "atajos de la pareja": `insert into juntia_data.capture_presets(id,group_id,kind,name,category_id,created_by,updated_by)
      values('${late}','${pair.groupId}','expense','Tardío','market','${randomUUID()}','${randomUUID()}');`,
  } as Record<string, string>)[branch];

  it.each(["dueña", "pagador", "parts", "atajos de la pareja"])(
    "negativo · atajo tardío por %s después de la fase 1: la verificación de la fase 3 se para con «quedan filas»", async (branch) => {
      const pair = await couple();
      const path = manifest([pair.sara.id, pair.tomas.id], pair.groupId);
      const base = testAuth(fakeClock()).auth;
      let inserted = false;
      const late = randomUUID();
      const auth: Auth = { ...base, async getUser(id) {
        const user = await base.getUser(id);
        if (!user.exists && !inserted) {
          inserted = true;
          runnerSql(`begin; set local session_replication_role='replica'; ${lateRow(branch, late, pair)} commit;`);
        }
        return user;
      } };
      try {
        await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^verify: quedan filas/);
        expect(inserted).toBe(true);
      } finally {
        runnerSql(`begin; set local session_replication_role='replica'; delete from juntia_data.capture_presets where id='${late}'; commit;`);
      }
    });
});

// 007 · B2 (defecto del código del PR A, encontrado al limpiar el volumen D-8): el cierre «dentro → fuera» comparaba con
// `not in` columnas que admiten NULL. Con el conjunto vacío, `NULL not in (...)` es verdadero, y una cuenta sin asientos de
// metas (o sin movimientos) se paraba con ACCOUNT_DELETION_CLOSURE en un vínculo o un asiento que no cuelga de nada.
describe("borrado manual · referencias vacías en el cierre (007 B2)", { timeout: 240_000 }, () => {
  const today = () => runnerSql(`select (now() at time zone 'America/Bogota')::date;`);
  const ago = (n: number) => runnerSql(`select '${today()}'::date-${n};`);
  const rule = async (who: SeededUser, kind: string, goal: string | null, version: Record<string, unknown>) =>
    ((await call(who, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: kind, p_context: "me", p_goal_id: goal, p_unit: "day", p_interval: 1,
      p_start_date: ago(1), p_day: null, p_end_date: null, p_occurrence_count: null, p_version: version })) as { rule_id: string }).rule_id;
  const rows = (table: string, where: string) => Number(runnerSql(`select count(*) from juntia_data.${table} where ${where}`));

  it("un gasto recurrente confirmado y ningún asiento de metas: el cierre pasa y el borrado termina en verified", async () => {
    const lone = await seedUser({ role: "borrado-recurrente", index: ++seq, displayName: "Ana" });
    const gym = await rule(lone, "expense", null, { name: "Gimnasio", amount_kind: "fixed", amount_minor: "5000000", category_id: "entertainment" });
    await call(lone, "confirm_expense_occurrence", { p_idempotency_key: randomUUID(), p_rule_id: gym, p_position: 1, p_planned_date: ago(1), p_version_no: 1,
      p_effective_date: today(), p_draft: null });
    expect(rows("recurring_occurrence_links", `created_by='${lone.id}' and transaction_id is not null and goal_entry_id is null`)).toBe(1);
    expect(rows("goal_ledger_entries", `created_by='${lone.id}' or member_user_id='${lone.id}'`)).toBe(0);
    const before = counts([lone.id]);
    expect(before.recurring_occurrence_links).toBe(1);
    expect(before.goal_ledger_entries).toBe(0);
    const path = manifest([lone.id], null);
    const result = await runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(total(counts([lone.id]))).toBe(0);
    expect(await inAuth(lone.id)).toBe(false);
    expect(triggersEnabled()).toBe(allEnabled);
  });

  it("simétrica: un aporte programado confirmado a una meta propia y ningún movimiento: el cierre pasa y el borrado termina en verified", async () => {
    const lone = await seedUser({ role: "borrado-aporte", index: ++seq, displayName: "Bruno" });
    const goal = (await call(lone, "create_goal", { p_idempotency_key: randomUUID(), p_context: "me", p_name: "Meta sintética", p_goal_type: "other",
      p_target_minor: "100000000", p_target_month: null }) as { id: string }).id;
    const saving = await rule(lone, "goal_contribution", goal, { name: "Aporte sintético", amount_kind: "fixed", amount_minor: "2000000", funding_mode: "reserved" });
    await call(lone, "confirm_contribution_occurrence", { p_idempotency_key: randomUUID(), p_rule_id: saving, p_position: 1, p_planned_date: ago(1), p_version_no: 1,
      p_effective_date: today(), p_draft: null });
    // El asiento de aporte no tiene movimiento, y el vínculo no tiene movimiento sino asiento.
    expect(rows("goal_ledger_entries", `created_by='${lone.id}' and kind='contribution' and transaction_id is null and voids_entry_id is null`)).toBe(1);
    expect(rows("recurring_occurrence_links", `created_by='${lone.id}' and transaction_id is null and goal_entry_id is not null`)).toBe(1);
    expect(rows("transactions", `created_by='${lone.id}' or owner_user_id='${lone.id}'`)).toBe(0);
    const before = counts([lone.id]);
    expect(before.transactions).toBe(0);
    expect(before.goal_ledger_entries).toBe(1);
    const path = manifest([lone.id], null);
    const result = await runDeletion({ manifestPath: path, auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(total(counts([lone.id]))).toBe(0);
    expect(await inAuth(lone.id)).toBe(false);
    expect(triggersEnabled()).toBe(allEnabled);
  });
});

// 008 · T037 (FR-091; ADR-021 §7.3 y `[V]` 6; contracts/inventory.md §2): el borrado administrativo con las cinco tablas
// de la Distribución mensual. Persona con Yo; pareja completa con Nosotros y las dos Yo; un cierre negativo por cada caso
// de la fila `closure.sql` de inventory §2; y la fase 3 sin restos por personas, raíces, revisiones, metas y grupos.
// Ningún trigger de la distribución se suspende: sus guardias dejan borrar al dueño de la tabla.
describe("borrado manual · Distribución mensual (008)", { timeout: 240_000 }, () => {
  const DIST_TABLES = ["distributions", "distribution_revisions", "distribution_allocations", "distribution_provision_marks", "distribution_shared_figures"];
  /** Los triggers de las cinco tablas, con su estado: todos «O» (activos) antes y después; ninguno se suspende. */
  const distTriggers = () => runnerSql(`select string_agg(tgname||'='||tgenabled::text,',' order by tgname) from pg_trigger
    where not tgisinternal and tgrelid in(${DIST_TABLES.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`);
  const month = (offset = 0) => runnerSql(`select to_char(date_trunc('month',now() at time zone 'America/Bogota')+interval '${offset} month','YYYY-MM-DD');`);
  const key = () => randomUUID();
  const goal = async (who: SeededUser, context: "me" | "us", name: string) =>
    (await call(who, "create_goal", { p_idempotency_key: key(), p_context: context, p_name: name, p_goal_type: "other", p_target_minor: "100000000", p_target_month: "2027-12-01" }) as { id: string }).id;
  const standing = async (who: SeededUser, context: "me" | "us", version: number | null, payload: Record<string, unknown>) =>
    (await call(who, "save_distribution_standing", { p_idempotency_key: key(), p_context: context, p_expected_version: version, p_seen_month: month(), p_payload: payload }) as { version: number }).version;
  const adjustment = async (who: SeededUser, context: "me" | "us", version: number, payload: Record<string, unknown>) =>
    (await call(who, "save_distribution_adjustment", { p_idempotency_key: key(), p_context: context, p_expected_version: version, p_seen_month: month(), p_month: month(1), p_payload: payload }) as { version: number }).version;
  /** Yo de una persona: base propia, día a día, una asignación a su meta con fecha y la marca de provisión de esa meta; después, un ajuste futuro. */
  async function yo(who: SeededUser, figure: string | null) {
    const own = await goal(who, "me", `Meta de ${who.displayName}`);
    const v = await standing(who, "me", null, { base: { mode: "own", amount_minor: "500000000" },
      allocations: [{ destination: "day_to_day", amount_minor: "100000000" }, { destination: "goal", goal_id: own, amount_minor: "20000000" }],
      provision_goal_ids: [own], shared_figure_minor: figure });
    await adjustment(who, "me", v, { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", amount_minor: "120000000" }], provision_goal_ids: [own], shared_figure_minor: figure });
    return own;
  }
  const rootOf = (where: string) => runnerSql(`select id from juntia_data.distributions where ${where}`);
  const firstRevision = (root: string) => runnerSql(`select id from juntia_data.distribution_revisions where distribution_id='${root}' order by seq,part limit 1`);
  /** Las filas de las cinco tablas que pertenecen a unas personas, un grupo o unas metas, por tabla. */
  const distRows = (users: string[], groupId: string | null, goals: string[]) => {
    const list = users.map((u) => `'${u}'`).join(",");
    const goalList = goals.length ? goals.map((g) => `'${g}'`).join(",") : "null";
    const roots = `select id from juntia_data.distributions where owner_user_id in(${list}) or created_by in(${list}) or updated_by in(${list})${groupId ? ` or group_id='${groupId}'` : ""}`;
    const revs = `select id from juntia_data.distribution_revisions where distribution_id in(${roots}) or created_by in(${list})`;
    return JSON.parse(runnerSql(`select jsonb_build_object(
      'distributions',(select count(*) from (${roots}) r),
      'distribution_revisions',(select count(*) from (${revs}) r),
      'distribution_allocations',(select count(*) from juntia_data.distribution_allocations where revision_id in(${revs}) or goal_id in(${goalList})),
      'distribution_provision_marks',(select count(*) from juntia_data.distribution_provision_marks where revision_id in(${revs}) or goal_id in(${goalList})),
      'distribution_shared_figures',(select count(*) from juntia_data.distribution_shared_figures where revision_id in(${revs}) or user_id in(${list})${groupId ? ` or group_id='${groupId}'` : ""}))::text`)) as Record<string, number>;
  };
  const zero = Object.fromEntries(DIST_TABLES.map((t) => [t, 0]));
  const distAudit = (users: string[]) => Number(runnerSql(`select count(*) from juntia_data.audit_events where entity_type='distribution'
    and (actor_user_id in(${users.map((u) => `'${u}'`).join(",")}) or visible_to_user_id in(${users.map((u) => `'${u}'`).join(",")}))`));

  /** Pareja de couple() con las dos Yo (la de Sara con cifra de lo común) y su Nosotros, que escribe Sara y revisa Tomás. */
  async function withCoupleDistribution() {
    const pair = await couple();
    const saraGoal = await yo(pair.sara, "30000000");
    await yo(pair.tomas, null);
    const shared = await goal(pair.sara, "us", "Meta compartida con fecha");
    const v = await standing(pair.sara, "us", null, { allocations: [{ destination: "commitments", amount_minor: "80000000" }, { destination: "goal", goal_id: shared, amount_minor: "10000000" }],
      provision_goal_ids: [shared] });
    await standing(pair.tomas, "us", v, { allocations: [{ destination: "commitments", amount_minor: "90000000" }, { destination: "goal", goal_id: shared, amount_minor: "10000000" }],
      provision_goal_ids: [shared] });
    const saraRoot = rootOf(`owner_user_id='${pair.sara.id}'`);
    const usRoot = rootOf(`group_id='${pair.groupId}'`);
    return { pair, saraGoal, shared, saraRoot, usRoot, saraRev: firstRevision(saraRoot), usRev: firstRevision(usRoot) };
  }
  /** Una tercera persona con su Yo, que el borrado no toca. */
  async function thirdWithYo() {
    const third = await loner();
    const thirdGoal = await yo(third, null);
    const thirdRoot = rootOf(`owner_user_id='${third.id}'`);
    return { third, thirdGoal, thirdRev: firstRevision(thirdRoot) };
  }

  it("positivo · persona con Yo: cero filas de las cinco tablas, su auditoría fuera, ningún trigger suspendido y la tercera persona intacta", async () => {
    const lone = await loner();
    const ownGoal = await yo(lone, null);
    const { third } = await thirdWithYo();
    const before = counts([lone.id]);
    expect(before.distributions).toBe(1);
    expect(before.distribution_revisions).toBe(2);
    expect(before.distribution_allocations).toBe(3);
    expect(before.distribution_provision_marks).toBe(2);
    expect(before.distribution_shared_figures).toBe(2);
    expect(distAudit([lone.id])).toBe(2);
    const thirdBefore = counts([third.id]);
    const thirdAudit = distAudit([third.id]);
    const triggersBefore = distTriggers();
    expect(triggersBefore).not.toMatch(/=[^O,]/);
    const ids = JSON.parse(db.files([join("scripts", "account-deletion", "closure.sql")], { users: `{${lone.id}}`, group_id: "" }).split("\n").find((l: string) => l.startsWith("IDS "))!.slice(4));
    expect(ids.distributions).toEqual([rootOf(`owner_user_id='${lone.id}'`)]);
    expect(ids.distribution_revisions).toHaveLength(2);
    const result = await runDeletion({ manifestPath: manifest([lone.id], null), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(result.counts_before).toEqual(before);
    expect(total(counts([lone.id]))).toBe(0);
    expect(distRows([lone.id], null, [ownGoal])).toEqual(zero);
    expect(distAudit([lone.id])).toBe(0);
    expect(distAudit([third.id])).toBe(thirdAudit);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(distTriggers()).toBe(triggersBefore);
    expect(triggersEnabled()).toBe(allEnabled);
  });

  it("positivo · pareja completa con Nosotros y las dos Yo: cero filas de las cinco tablas, ningún trigger suspendido y la tercera persona intacta", async () => {
    const { pair, saraGoal, shared, usRoot } = await withCoupleDistribution();
    const { third } = await thirdWithYo();
    const users = [pair.sara.id, pair.tomas.id];
    const before = counts(users, pair.groupId);
    // Tres raíces (dos Yo y Nosotros); dos revisiones por Yo y dos de Nosotros; las cifras, una por revisión de Yo.
    expect(before.distributions).toBe(3);
    expect(before.distribution_revisions).toBe(6);
    expect(before.distribution_shared_figures).toBe(4);
    expect(before.distribution_allocations).toBeGreaterThan(0);
    expect(before.distribution_provision_marks).toBeGreaterThan(0);
    expect(Number(runnerSql(`select count(*) from juntia_data.distribution_shared_figures where user_id='${pair.sara.id}' and group_id='${pair.groupId}'`))).toBe(2);
    expect(runnerSql(`select updated_by from juntia_data.distributions where id='${usRoot}'`)).toBe(pair.tomas.id);
    const thirdBefore = counts([third.id]);
    const thirdAudit = distAudit([third.id]);
    const triggersBefore = distTriggers();
    const result = await runDeletion({ manifestPath: manifest(users, pair.groupId), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(total(result.counts_after)).toBe(0);
    expect(distRows(users, pair.groupId, [saraGoal, shared])).toEqual(zero);
    expect(distAudit(users)).toBe(0);
    expect(distAudit([third.id])).toBe(thirdAudit);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(distTriggers()).toBe(triggersBefore);
    expect(triggersEnabled()).toBe(allEnabled);
  });

  // Los casos de la fila `closure.sql` de inventory §2. Cada uno es un dato incoherente que las funciones no crean (con
  // pareja activa el alcance es la pareja completa), sembrado en replica y retirado al final.
  type Ctx = Awaited<ReturnType<typeof withCoupleDistribution>> & Awaited<ReturnType<typeof thirdWithYo>> & { other: Awaited<ReturnType<typeof couple>> };
  const CLOSURE: { name: string; table: string; seed: (c: Ctx) => { sql: string; id: string; cleanup: string } }[] = [
    { name: "una revisión de Nosotros de un grupo de fuera escrita por alguien del alcance", table: "distribution_revisions", seed: (c) => {
      const id = randomUUID(), root = rootOf(`group_id='${c.other.groupId}'`);
      return { id, sql: `insert into juntia_data.distribution_revisions(id,distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
        values('${id}','${root}',99,1,'create','standing','${month()}',now(),'${month()}','none','${c.pair.sara.id}');`,
      cleanup: `delete from juntia_data.distribution_revisions where id='${id}';` };
    } },
    { name: "una asignación del alcance sobre una meta de fuera", table: "distribution_allocations", seed: (c) => ({ id: c.saraRev,
      sql: `insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values('${c.saraRev}','goal','${c.thirdGoal}',100);`,
      cleanup: `delete from juntia_data.distribution_allocations where revision_id='${c.saraRev}' and goal_id='${c.thirdGoal}';` }) },
    { name: "una marca del alcance sobre una meta de fuera", table: "distribution_provision_marks", seed: (c) => ({ id: c.saraRev,
      sql: `insert into juntia_data.distribution_provision_marks(revision_id,goal_id) values('${c.saraRev}','${c.thirdGoal}');`,
      cleanup: `delete from juntia_data.distribution_provision_marks where revision_id='${c.saraRev}' and goal_id='${c.thirdGoal}';` }) },
    { name: "una asignación de fuera sobre una meta del alcance", table: "distribution_allocations", seed: (c) => ({ id: c.thirdRev,
      sql: `insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values('${c.thirdRev}','goal','${c.shared}',100);`,
      cleanup: `delete from juntia_data.distribution_allocations where revision_id='${c.thirdRev}' and goal_id='${c.shared}';` }) },
    { name: "una marca de fuera sobre una meta del alcance", table: "distribution_provision_marks", seed: (c) => ({ id: c.thirdRev,
      sql: `insert into juntia_data.distribution_provision_marks(revision_id,goal_id) values('${c.thirdRev}','${c.shared}');`,
      cleanup: `delete from juntia_data.distribution_provision_marks where revision_id='${c.thirdRev}' and goal_id='${c.shared}';` }) },
    { name: "una cifra del alcance con group_id de un grupo de fuera", table: "distribution_shared_figures", seed: (c) => {
      const id = randomUUID();
      return { id, sql: `insert into juntia_data.distribution_revisions(id,distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
        values('${id}','${c.saraRoot}',99,1,'create','standing','${month()}',now(),'${month()}','none','${c.pair.sara.id}');
        insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
        values('${id}','${c.pair.sara.id}','${c.other.groupId}','standing','${month()}',99,1,now(),100,false,current_date);`,
      cleanup: `delete from juntia_data.distribution_shared_figures where revision_id='${id}'; delete from juntia_data.distribution_revisions where id='${id}';` };
    } },
  ];

  it.each(CLOSURE.map((c) => [c.name, c] as const))("negativo · cierre: %s detiene el script antes de cualquier delete", async (_name, kase) => {
    const base = await withCoupleDistribution();
    const thirdPart = await thirdWithYo();
    const other = await couple();
    await standing(other.sara, "us", null, { allocations: [{ destination: "day_to_day", amount_minor: "100000000" }], provision_goal_ids: [] });
    const ctx: Ctx = { ...base, ...thirdPart, other };
    const users = [base.pair.sara.id, base.pair.tomas.id];
    const seeded = kase.seed(ctx);
    runnerSql(`begin; set local session_replication_role='replica'; ${seeded.sql} commit;`);
    try {
      const rowsBefore = distRows(users, base.pair.groupId, [base.saraGoal, base.shared]);
      const path = manifest(users, base.pair.groupId);
      const { auth, calls } = testAuth(fakeClock());
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" }))
        .rejects.toThrow(new RegExp(`ACCOUNT_DELETION_CLOSURE: ${kase.table} ${seeded.id}`));
      expect(existsSync(statePathFor(path))).toBe(false);
      expect(calls).toEqual([]);
      expect(distRows(users, base.pair.groupId, [base.saraGoal, base.shared])).toEqual(rowsBefore);
    } finally {
      runnerSql(`begin; set local session_replication_role='replica'; ${seeded.cleanup} commit;`);
    }
  });

  // La fase 3 (consulta independiente de run.mjs): una fila tardía, escrita después de la fase 1, que nombra algo borrado
  // por cada rama: personas, raíces, revisiones, metas y grupos (y la clave `distributions_group`).
  type Late = { sql: string; cleanup: string };
  const LATE: Record<string, (c: Awaited<ReturnType<typeof withCoupleDistribution>>) => Late> = {
    "persona · dueña de una raíz": (c) => { const id = randomUUID(); return {
      sql: `insert into juntia_data.distributions(id,owner_user_id,created_by,updated_by) values('${id}','${c.pair.sara.id}','${randomUUID()}','${randomUUID()}');`,
      cleanup: `delete from juntia_data.distributions where id='${id}';` }; },
    "persona · autora de una revisión": (c) => { const id = randomUUID(); return {
      sql: `insert into juntia_data.distribution_revisions(id,distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
        values('${id}','${randomUUID()}',1,1,'create','standing','${month()}',now(),'${month()}','none','${c.pair.tomas.id}');`,
      cleanup: `delete from juntia_data.distribution_revisions where id='${id}';` }; },
    "persona · user_id de una cifra": (c) => { const rev = randomUUID(); return {
      sql: `insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
        values('${rev}','${c.pair.sara.id}',null,'standing','${month()}',1,1,now(),null,false,current_date);`,
      cleanup: `delete from juntia_data.distribution_shared_figures where revision_id='${rev}';` }; },
    "raíz borrada · distribution_id": (c) => { const id = randomUUID(); return {
      sql: `insert into juntia_data.distribution_revisions(id,distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
        values('${id}','${c.usRoot}',99,1,'create','standing','${month()}',now(),'${month()}','none','${randomUUID()}');`,
      cleanup: `delete from juntia_data.distribution_revisions where id='${id}';` }; },
    "revisión borrada · revision_id": (c) => ({
      sql: `insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values('${c.usRev}','day_to_day',100);`,
      cleanup: `delete from juntia_data.distribution_allocations where revision_id='${c.usRev}';` }),
    "meta borrada · goal_id": (c) => { const rev = randomUUID(); return {
      sql: `insert into juntia_data.distribution_provision_marks(revision_id,goal_id) values('${rev}','${c.shared}');`,
      cleanup: `delete from juntia_data.distribution_provision_marks where revision_id='${rev}';` }; },
    "grupo · group_id de la raíz (distributions_group)": (c) => { const id = randomUUID(); return {
      sql: `insert into juntia_data.distributions(id,group_id,created_by,updated_by) values('${id}','${c.pair.groupId}','${randomUUID()}','${randomUUID()}');`,
      cleanup: `delete from juntia_data.distributions where id='${id}';` }; },
    "grupo · group_id de una cifra": (c) => { const rev = randomUUID(); return {
      sql: `insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
        values('${rev}','${randomUUID()}','${c.pair.groupId}','standing','${month()}',1,1,now(),null,false,current_date);`,
      cleanup: `delete from juntia_data.distribution_shared_figures where revision_id='${rev}';` }; },
  };

  it.each(Object.keys(LATE))("negativo · fila tardía por %s después de la fase 1: la verificación de la fase 3 se para con «quedan filas»", async (branch) => {
    const ctx = await withCoupleDistribution();
    const late = LATE[branch](ctx);
    const path = manifest([ctx.pair.sara.id, ctx.pair.tomas.id], ctx.pair.groupId);
    const base = testAuth(fakeClock()).auth;
    let inserted = false;
    const auth: Auth = { ...base, async getUser(id) {
      const user = await base.getUser(id);
      if (!user.exists && !inserted) {
        inserted = true;
        runnerSql(`begin; set local session_replication_role='replica'; ${late.sql} commit;`);
      }
      return user;
    } };
    try {
      await expect(runDeletion({ manifestPath: path, auth, db, sleep: noSleep, target: "juntia-dev" })).rejects.toThrow(/^verify: quedan filas/);
      expect(inserted).toBe(true);
    } finally {
      runnerSql(`begin; set local session_replication_role='replica'; ${late.cleanup} commit;`);
    }
  });
});

// 009 · T016 (FR-091; ADR-022 §11; plan R9): el borrado administrativo con las tres tablas de Créditos y deudas. Persona
// con un crédito de Yo (con eventos, uno anulado); pareja completa con su Nosotros (y su responsabilidad) y las dos Yo,
// como las metas de Nosotros; y un cierre negativo (un crédito de fuera vinculado a una recurrencia del alcance). Ningún
// trigger de los créditos se suspende: sus guardias dejan borrar al dueño de la tabla.
describe("borrado manual · Créditos y deudas (009)", { timeout: 240_000 }, () => {
  const CREDIT_TABLES = ["credits", "credit_events", "credit_shares"];
  const creditTriggers = () => runnerSql(`select string_agg(tgname||'='||tgenabled::text,',' order by tgname) from pg_trigger
    where not tgisinternal and tgrelid in(${CREDIT_TABLES.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`);
  const terms = { p_legal_holder: null, p_start_kind: "disbursement", p_start_date: "2010-01-10", p_principal_minor: "9500000000", p_rate_ea_millionths: 108000,
    p_rate_monthly_e18: "8583006947708344", p_installment_minor: "103835800", p_term_months: 180, p_first_due_date: "2010-02-10", p_pay_day: 10 };
  const credit = async (who: SeededUser, context: "me" | "us", name: string) =>
    (await call(who, "create_credit", { p_idempotency_key: randomUUID(), p_context: context, p_name: name, ...terms }) as { credit_id: string }).credit_id;
  const event = async (who: SeededUser, id: string, version: number, kind: string, date: string, amount: string, mode: string | null = null) =>
    (await call(who, "credit_record_event", { p_idempotency_key: randomUUID(), p_credit_id: id, p_expected_version: version, p_kind: kind,
      p_effective_date: date, p_amount_minor: amount, p_prepayment_mode: mode }) as { event_id: string }).event_id;
  /** Las filas de las tres tablas que nombran a unas personas o a un grupo. */
  const creditRows = (users: string[], groupId: string | null) => {
    const list = users.map((u) => `'${u}'`).join(",");
    const credits = `select id from juntia_data.credits where owner_user_id in(${list}) or created_by in(${list}) or updated_by in(${list})${groupId ? ` or group_id='${groupId}'` : ""}`;
    return JSON.parse(runnerSql(`select jsonb_build_object(
      'credits',(select count(*) from (${credits}) c),
      'credit_events',(select count(*) from juntia_data.credit_events where credit_id in(${credits}) or author_user_id in(${list}) or voided_by in(${list})),
      'credit_shares',(select count(*) from juntia_data.credit_shares where credit_id in(${credits}) or user_id in(${list})))::text`)) as Record<string, number>;
  };
  const zero = Object.fromEntries(CREDIT_TABLES.map((t) => [t, 0]));
  /** Un crédito de Yo con un abono, un seguro y un abono anulado. */
  async function yo(who: SeededUser) {
    const id = await credit(who, "me", `Hipoteca de ${who.displayName}`);
    await event(who, id, 1, "prepayment", "2012-01-11", "400000000", "term");
    await event(who, id, 2, "insurance", "2012-02-11", "8500000");
    const voided = await event(who, id, 3, "prepayment", "2012-03-11", "100000000", "installment");
    await call(who, "void_credit_event", { p_idempotency_key: randomUUID(), p_credit_id: id, p_event_id: voided, p_expected_version: 4 });
    return id;
  }

  it("positivo · persona con Yo y pareja completa con Nosotros: cero filas de las tres tablas, ningún trigger suspendido y la tercera persona intacta", async () => {
    const lone = await loner();
    await yo(lone);
    const third = await loner();
    await yo(third);
    const pair = await couple();
    await yo(pair.sara);
    const shared = await credit(pair.sara, "us", "Crédito de los dos");
    await call(pair.tomas, "set_credit_shares", { p_idempotency_key: randomUUID(), p_credit_id: shared, p_expected_version: 1,
      p_shares: { [pair.sara.id]: 60, [pair.tomas.id]: 40 } });
    await event(pair.tomas, shared, 2, "prepayment", "2012-01-11", "100000000", "term");
    const thirdBefore = counts([third.id]);
    const triggersBefore = creditTriggers();
    expect(triggersBefore).not.toMatch(/=[^O,]/);

    const before = counts([lone.id]);
    expect([before.credits, before.credit_events, before.credit_shares]).toEqual([1, 3, 0]);
    let result = await runDeletion({ manifestPath: manifest([lone.id], null), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(creditRows([lone.id], null)).toEqual(zero);

    const users = [pair.sara.id, pair.tomas.id];
    const pairBefore = counts(users, pair.groupId);
    expect([pairBefore.credits, pairBefore.credit_events, pairBefore.credit_shares]).toEqual([2, 4, 2]);
    result = await runDeletion({ manifestPath: manifest(users, pair.groupId), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(total(result.counts_after)).toBe(0);
    expect(creditRows(users, pair.groupId)).toEqual(zero);
    expect(Number(runnerSql(`select count(*) from juntia_data.audit_events where entity_type in('credit','credit_event')
      and (actor_user_id in('${lone.id}','${pair.sara.id}','${pair.tomas.id}') or visible_to_user_id in('${lone.id}','${pair.sara.id}','${pair.tomas.id}'))`))).toBe(0);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(creditTriggers()).toBe(triggersBefore);
    expect(triggersEnabled()).toBe(allEnabled);
  });

  it("cierre · un crédito de fuera vinculado a una recurrencia del alcance detiene el borrado sin datos", async () => {
    const lone = await loner();
    const third = await loner();
    const rule = (await call(lone, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "me", p_goal_id: null, p_unit: "day",
      p_interval: 1, p_start_date: runnerSql("select (now() at time zone 'America/Bogota')::date-1;"), p_day: null, p_end_date: null, p_occurrence_count: null,
      p_version: { name: "Cuota", amount_kind: "fixed", amount_minor: "103835800", category_id: "home" } }) as { rule_id: string }).rule_id;
    const outside = await credit(third, "me", "Crédito de otra persona");
    runnerSql(`begin; set local session_replication_role='replica'; update juntia_data.credits set recurring_rule_id='${rule}' where id='${outside}'; commit;`);
    try {
      expect(() => counts([lone.id])).toThrow(new RegExp(`ACCOUNT_DELETION_CLOSURE: credits ${outside}`));
    } finally {
      runnerSql(`begin; set local session_replication_role='replica'; update juntia_data.credits set recurring_rule_id=null where id='${outside}'; commit;`);
    }
  });
});

// 010 · T015 (FR-091; ADR-023 §9; plan R8): el borrado administrativo con las cuatro tablas de Patrimonio. Persona con una
// cuenta de Yo (una foto anulada y un «sin cambio» que confirma otra, `confirms_snapshot_id`) y un inmueble vinculado a su
// crédito de Yo; pareja completa con sus dos Yo y su Nosotros (participación 60/40, una confirmación de Tomás y un inmueble
// vinculado al crédito de Nosotros), como las metas y los créditos de Nosotros; y un cierre negativo (una foto de fuera que
// confirma una del alcance). Ningún trigger de Patrimonio se suspende: sus guardias dejan borrar al dueño de la tabla, y
// las fotos salen en una sola sentencia, así que la restricción `on delete restrict` de la confirmación no estorba.
describe("borrado manual · Cuentas, activos y patrimonio (010)", { timeout: 240_000 }, () => {
  const NW_TABLES = ["net_worth_items", "net_worth_snapshots", "net_worth_item_shares", "net_worth_credit_links"];
  const nwTriggers = () => runnerSql(`select string_agg(tgname||'='||tgenabled::text,',' order by tgname) from pg_trigger
    where not tgisinternal and tgrelid in(${NW_TABLES.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`);
  const terms = { p_legal_holder: null, p_start_kind: "disbursement", p_start_date: "2010-01-10", p_principal_minor: "9500000000", p_rate_ea_millionths: 108000,
    p_rate_monthly_e18: "8583006947708344", p_installment_minor: "103835800", p_term_months: 180, p_first_due_date: "2010-02-10", p_pay_day: 10 };
  const credit = async (who: SeededUser, context: "me" | "us", name: string) =>
    (await call(who, "create_credit", { p_idempotency_key: randomUUID(), p_context: context, p_name: name, ...terms }) as { credit_id: string }).credit_id;
  type Created = { item_id: string; snapshot_id: string | null };
  const item = async (who: SeededUser, context: "me" | "us", cls: "account" | "asset", type: string, name: string, first: [string, string] | null) =>
    await call(who, "create_net_worth_item", { p_idempotency_key: randomUUID(), p_context: context, p_item_class: cls, p_item_type: type, p_name: name,
      p_availability: cls === "account" ? "on_demand" : null, p_first_amount_minor: first?.[0] ?? null, p_first_as_of_date: first?.[1] ?? null }) as Created;
  const snapshot = async (who: SeededUser, row: Record<string, string>) =>
    (await call(who, "record_net_worth_snapshots", { p_idempotency_key: randomUUID(), p_snapshots: [row] }) as { snapshots: { snapshot_id: string }[] }).snapshots[0].snapshot_id;
  const link = (who: SeededUser, itemId: string, version: number, creditId: string) =>
    call(who, "link_credit_to_item", { p_idempotency_key: randomUUID(), p_item_id: itemId, p_expected_version: version, p_credit_id: creditId });
  /** Las filas de las cuatro tablas que nombran a unas personas o a un grupo. */
  const nwRows = (users: string[], groupId: string | null) => {
    const list = users.map((u) => `'${u}'`).join(",");
    const items = `select id from juntia_data.net_worth_items where owner_user_id in(${list}) or created_by in(${list}) or updated_by in(${list})${groupId ? ` or group_id='${groupId}'` : ""}`;
    return JSON.parse(runnerSql(`select jsonb_build_object(
      'net_worth_items',(select count(*) from (${items}) i),
      'net_worth_snapshots',(select count(*) from juntia_data.net_worth_snapshots where item_id in(${items}) or author_user_id in(${list}) or voided_by in(${list})),
      'net_worth_item_shares',(select count(*) from juntia_data.net_worth_item_shares where item_id in(${items}) or user_id in(${list})),
      'net_worth_credit_links',(select count(*) from juntia_data.net_worth_credit_links where item_id in(${items}) or created_by in(${list})))::text`)) as Record<string, number>;
  };
  const zero = Object.fromEntries(NW_TABLES.map((t) => [t, 0]));
  const nw = (c: Record<string, number>) => NW_TABLES.map((t) => c[t]);
  /** Una cuenta de Yo con su primera foto, una foto nueva anulada y un «sin cambio» que confirma la primera. */
  async function yo(who: SeededUser) {
    const account = await item(who, "me", "account", "savings", `Ahorros de ${who.displayName}`, ["250000000", "2026-11-01"]);
    const newer = await snapshot(who, { item_id: account.item_id, kind: "new", amount_minor: "260000000", as_of_date: "2026-11-15" });
    await call(who, "void_net_worth_snapshot", { p_idempotency_key: randomUUID(), p_snapshot_id: newer });
    const confirm = await snapshot(who, { item_id: account.item_id, kind: "confirm", confirms_snapshot_id: account.snapshot_id! });
    return { account: account.item_id, first: account.snapshot_id!, confirm };
  }

  it("positivo · persona con Yo y pareja completa con Nosotros: cero filas de las cuatro tablas, ningún trigger suspendido y la tercera persona intacta", async () => {
    const lone = await loner();
    await yo(lone);
    const home = await item(lone, "me", "asset", "home", "Apartamento de Lucía", null);
    await link(lone, home.item_id, 1, await credit(lone, "me", "Hipoteca de Lucía"));
    const third = await loner();
    await yo(third);
    const pair = await couple();
    await yo(pair.sara);
    await yo(pair.tomas);
    const ours = await item(pair.sara, "us", "account", "checking", "Cuenta de los dos", ["80000000", "2026-11-01"]);
    await call(pair.tomas, "set_net_worth_item_shares", { p_idempotency_key: randomUUID(), p_item_id: ours.item_id, p_expected_version: 1,
      p_shares: { [pair.sara.id]: 60, [pair.tomas.id]: 40 } });
    const tomasNew = await snapshot(pair.tomas, { item_id: ours.item_id, kind: "new", amount_minor: "90000000", as_of_date: "2026-11-20" });
    await snapshot(pair.tomas, { item_id: ours.item_id, kind: "confirm", confirms_snapshot_id: tomasNew });
    const oursHome = await item(pair.tomas, "us", "asset", "home", "Casa de los dos", null);
    await link(pair.tomas, oursHome.item_id, 1, await credit(pair.sara, "us", "Crédito de los dos"));
    const thirdBefore = counts([third.id]);
    const triggersBefore = nwTriggers();
    expect(triggersBefore).not.toMatch(/=[^O,]/);

    const before = counts([lone.id]);
    expect(nw(before)).toEqual([2, 3, 0, 1]);
    let result = await runDeletion({ manifestPath: manifest([lone.id], null), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(nwRows([lone.id], null)).toEqual(zero);

    const users = [pair.sara.id, pair.tomas.id];
    const pairBefore = counts(users, pair.groupId);
    // Dos Yo (3 fotos cada una) y dos de Nosotros (la cuenta con 3 fotos y la casa sin fotos), con su participación.
    expect(nw(pairBefore)).toEqual([4, 9, 4, 1]);
    result = await runDeletion({ manifestPath: manifest(users, pair.groupId), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(total(result.counts_after)).toBe(0);
    expect(nwRows(users, pair.groupId)).toEqual(zero);
    expect(Number(runnerSql(`select count(*) from juntia_data.audit_events where entity_type in('net_worth_item','net_worth_snapshot')
      and (actor_user_id in('${lone.id}','${pair.sara.id}','${pair.tomas.id}') or visible_to_user_id in('${lone.id}','${pair.sara.id}','${pair.tomas.id}'))`))).toBe(0);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(nwTriggers()).toBe(triggersBefore);
    expect(triggersEnabled()).toBe(allEnabled);
  });

  it("cierre · una foto de fuera que confirma una del alcance detiene el borrado sin datos (en una transacción que se revierte)", async () => {
    const lone = await loner();
    const inside = await yo(lone);
    const third = await loner();
    const outside = await yo(third);
    // La corrupción no se confirma nunca: el cierre corre en la misma transacción, que termina en rollback, para que ningún
    // check-invariants.sql de otra prueba la vea.
    const scope = resolve("scripts/account-deletion/scope.sql").replaceAll("\\", "/");
    expect(() => runnerSql(`begin;
update juntia_data.net_worth_snapshots set confirms_snapshot_id='${inside.first}' where id='${outside.confirm}';
\\set users '{${lone.id}}'
\\set group_id ''
\\i '${scope}'
rollback;`)).toThrow(new RegExp(`ACCOUNT_DELETION_CLOSURE: net_worth_snapshots ${outside.confirm}`));
    expect(runnerSql(`select confirms_snapshot_id from juntia_data.net_worth_snapshots where id='${outside.confirm}'`)).toBe(outside.first);
    expect(nw(counts([lone.id]))).toEqual([1, 3, 0, 0]);
  });
});

// 011 · T015 (FR-096; ADR-024 §6; plan R9): el borrado administrativo con las dos tablas de Flujo y liquidez. Persona con
// una meta de Yo vinculada a su cuenta (vincular, cambiar y quitar: la fila se conserva) y dos declaraciones del gasto
// esencial; pareja completa con sus dos Yo y su Nosotros (el vínculo de la meta compartida y la declaración de la pareja),
// que siguen la regla de las metas de Nosotros; y un cierre negativo (un vínculo de fuera con una cuenta del alcance).
// Ningún trigger de Flujo se suspende: los dos guardianes dejan borrar al dueño de la tabla.
describe("borrado manual · Flujo y liquidez (011)", { timeout: 240_000 }, () => {
  const CF_TABLES = ["goal_account_links", "essential_expense_declarations"];
  const cfTriggers = () => runnerSql(`select string_agg(tgname||'='||tgenabled::text,',' order by tgname) from pg_trigger
    where not tgisinternal and tgrelid in(${CF_TABLES.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`);
  const goal = async (who: SeededUser, context: "me" | "us", name: string) =>
    (await call(who, "create_goal", { p_idempotency_key: randomUUID(), p_context: context, p_name: name, p_goal_type: "other", p_target_minor: "100000000",
      p_target_month: null }) as { id: string }).id;
  const account = async (who: SeededUser, context: "me" | "us", name: string) =>
    (await call(who, "create_net_worth_item", { p_idempotency_key: randomUUID(), p_context: context, p_item_class: "account", p_item_type: "savings", p_name: name,
      p_availability: "on_demand", p_first_amount_minor: "50000000", p_first_as_of_date: "2026-11-01" }) as { item_id: string }).item_id;
  const link = (who: SeededUser, goalId: string, itemId: string, expected: number | null) =>
    call(who, "link_goal_to_account", { p_idempotency_key: randomUUID(), p_goal_id: goalId, p_item_id: itemId, p_expected_version: expected });
  const declare = async (who: SeededUser, context: "me" | "us", amount: string, expected: string | null) =>
    (await call(who, "declare_essential_expense", { p_idempotency_key: randomUUID(), p_context: context, p_amount_minor: amount,
      p_expected_current_id: expected }) as { declaration_id: string }).declaration_id;
  /** Las filas de las dos tablas que nombran a unas personas o a un grupo. */
  const cfRows = (users: string[], groupId: string | null) => {
    const list = users.map((u) => `'${u}'`).join(",");
    return JSON.parse(runnerSql(`select jsonb_build_object(
      'goal_account_links',(select count(*) from juntia_data.goal_account_links where created_by in(${list}) or updated_by in(${list})
        or goal_id in(select id from juntia_data.savings_goals where owner_user_id in(${list})${groupId ? ` or group_id='${groupId}'` : ""})),
      'essential_expense_declarations',(select count(*) from juntia_data.essential_expense_declarations where owner_user_id in(${list}) or author_user_id in(${list})
        ${groupId ? `or group_id='${groupId}'` : ""}))::text`)) as Record<string, number>;
  };
  const zero = Object.fromEntries(CF_TABLES.map((t) => [t, 0]));
  const cf = (c: Record<string, number>) => CF_TABLES.map((t) => c[t]);
  /** Una meta de Yo vinculada a una cuenta, cambiada a otra y luego desvinculada; y dos declaraciones de Yo. */
  async function yo(who: SeededUser) {
    const g = await goal(who, "me", `Fondo de ${who.displayName}`);
    const a = await account(who, "me", `Ahorros de ${who.displayName}`);
    const b = await account(who, "me", `Bolsillo de ${who.displayName}`);
    await link(who, g, a, null);
    await link(who, g, b, 1);
    await call(who, "unlink_goal_from_account", { p_idempotency_key: randomUUID(), p_goal_id: g, p_expected_version: 2 });
    const first = await declare(who, "me", "180000000", null);
    await declare(who, "me", "190000000", first);
    return { goal: g, account: a };
  }

  it("positivo · persona con Yo y pareja completa con Nosotros: cero filas de las dos tablas, ningún trigger suspendido y la tercera persona intacta", async () => {
    const lone = await loner();
    await yo(lone);
    const third = await loner();
    await yo(third);
    const pair = await couple();
    await yo(pair.sara);
    await yo(pair.tomas);
    const usAccount = await account(pair.tomas, "us", "Cuenta de los dos");
    await link(pair.sara, pair.goalId, usAccount, null);
    await declare(pair.tomas, "us", "400000000", null);
    const thirdBefore = counts([third.id]);
    const triggersBefore = cfTriggers();
    expect(triggersBefore).not.toMatch(/=[^O,]/);

    const before = counts([lone.id]);
    expect(cf(before)).toEqual([1, 2]);
    let result = await runDeletion({ manifestPath: manifest([lone.id], null), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(cfRows([lone.id], null)).toEqual(zero);

    const users = [pair.sara.id, pair.tomas.id];
    const pairBefore = counts(users, pair.groupId);
    // Dos Yo (un vínculo y dos declaraciones cada uno) y Nosotros (el vínculo de la meta compartida y una declaración).
    expect(cf(pairBefore)).toEqual([3, 5]);
    result = await runDeletion({ manifestPath: manifest(users, pair.groupId), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(total(result.counts_after)).toBe(0);
    expect(cfRows(users, pair.groupId)).toEqual(zero);
    expect(Number(runnerSql(`select count(*) from juntia_data.audit_events where entity_type in('goal_account_link','essential_expense')
      and (actor_user_id in('${lone.id}','${pair.sara.id}','${pair.tomas.id}') or visible_to_user_id in('${lone.id}','${pair.sara.id}','${pair.tomas.id}'))`))).toBe(0);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(cfTriggers()).toBe(triggersBefore);
    expect(triggersEnabled()).toBe(allEnabled);
  });

  it("cierre · un vínculo de fuera con una cuenta del alcance detiene el borrado sin datos (en una transacción que se revierte)", async () => {
    const lone = await loner();
    const inside = await yo(lone);
    const third = await loner();
    const outside = await yo(third);
    // La corrupción no se confirma nunca: el cierre corre en la misma transacción, que termina en rollback.
    const scope = resolve("scripts/account-deletion/scope.sql").replaceAll("\\", "/");
    expect(() => runnerSql(`begin;
set local session_replication_role='replica';
update juntia_data.goal_account_links set item_id='${inside.account}' where goal_id='${outside.goal}';
set local session_replication_role='origin';
\\set users '{${lone.id}}'
\\set group_id ''
\\i '${scope}'
rollback;`)).toThrow(new RegExp(`ACCOUNT_DELETION_CLOSURE: goal_account_links ${outside.goal}`));
    expect(runnerSql(`select coalesce(item_id::text,'-') from juntia_data.goal_account_links where goal_id='${outside.goal}'`)).toBe("-");
    expect(cf(counts([lone.id]))).toEqual([1, 2]);
  });
});

// 012 · T015 (ADR-025): el borrado administrativo con las cuatro tablas de Proyecciones. Persona con supuestos, una marca y
// un escenario de Yo; pareja completa con sus dos Yo y su Nosotros, que sigue la regla de las metas de Nosotros; y una
// tercera persona intacta. Ningún trigger se suspende: los guardianes dejan borrar al dueño de la tabla.
describe("borrado manual · Proyecciones y escenarios (012)", { timeout: 240_000 }, () => {
  const TABLES = ["projection_base_assumptions", "projection_asset_payment_marks", "projection_scenarios", "projection_adjustments"];
  const triggers = () => runnerSql(`select string_agg(tgname||'='||tgenabled::text,',' order by tgname) from pg_trigger
    where not tgisinternal and tgrelid in(${TABLES.map((t) => `'juntia_data.${t}'::regclass`).join(",")})`);
  const today = () => runnerSql("select ((now() at time zone 'America/Bogota')::date)::text");
  const declare = (who: SeededUser, context: "me" | "us") => call(who, "projection_declare_base_assumptions", { p_idempotency_key: randomUUID(),
    p_context: context, p_other_expenses_kind: "none", p_default_horizon_months: 12,
    ...(context === "me" ? { p_start_groups: ["on_demand"], p_include_partner_share: true } : {}) });
  const scenario = (who: SeededUser, context: "me" | "us") => call(who, "projection_save_scenario", { p_idempotency_key: randomUUID(), p_context: context,
    p_name: "Escenario", p_horizon_months: 12, p_adjustments: [{ id: randomUUID(), position: 1, kind: "expense_once", label: "Gasto", amount_minor: "100000000",
      starts_on: today() }] });
  /** Supuestos, una marca (con su recurrencia y su bien) y un escenario de Yo. */
  async function yo(who: SeededUser) {
    const rule = (await call(who, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "me", p_goal_id: null, p_unit: "day",
      p_interval: 1, p_start_date: today(), p_day: null, p_end_date: null, p_occurrence_count: 1,
      p_version: { name: "Cuota inicial", amount_kind: "fixed", amount_minor: "90000000", category_id: "home" } })) as { rule_id: string };
    const home = (await call(who, "create_net_worth_item", { p_idempotency_key: randomUUID(), p_context: "me", p_item_class: "asset", p_item_type: "home",
      p_name: "Inmueble", p_first_amount_minor: "30000000000", p_first_as_of_date: today() })) as { item_id: string };
    await declare(who, "me");
    await call(who, "projection_set_asset_mark", { p_idempotency_key: randomUUID(), p_rule_id: rule.rule_id, p_item_id: home.item_id });
    await scenario(who, "me");
  }
  const rows = (users: string[], groupId: string | null) => {
    const list = users.map((u) => `'${u}'`).join(",");
    const group = groupId ? `or group_id='${groupId}'` : "";
    return JSON.parse(runnerSql(`select jsonb_build_object(
      'projection_base_assumptions',(select count(*) from juntia_data.projection_base_assumptions where owner_user_id in(${list}) or author_user_id in(${list}) ${group}),
      'projection_asset_payment_marks',(select count(*) from juntia_data.projection_asset_payment_marks where owner_user_id in(${list}) or created_by in(${list}) ${group}),
      'projection_scenarios',(select count(*) from juntia_data.projection_scenarios where owner_user_id in(${list}) or created_by in(${list}) ${group}),
      'projection_adjustments',(select count(*) from juntia_data.projection_adjustments where created_by in(${list})))::text`)) as Record<string, number>;
  };
  const zero = Object.fromEntries(TABLES.map((t) => [t, 0]));
  const of = (c: Record<string, number>) => TABLES.map((t) => c[t]);

  it("positivo · persona con Yo y pareja completa con Nosotros: cero filas de las cuatro tablas, ningún trigger suspendido y la tercera persona intacta", async () => {
    const lone = await loner();
    await yo(lone);
    const third = await loner();
    await yo(third);
    const pair = await couple();
    await yo(pair.sara);
    await yo(pair.tomas);
    await declare(pair.tomas, "us");
    await scenario(pair.sara, "us");
    const thirdBefore = counts([third.id]);
    const triggersBefore = triggers();
    expect(triggersBefore).not.toMatch(/=[^O,]/);

    expect(of(counts([lone.id]))).toEqual([1, 1, 1, 1]);
    let result = await runDeletion({ manifestPath: manifest([lone.id], null), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(rows([lone.id], null)).toEqual(zero);

    const users = [pair.sara.id, pair.tomas.id];
    expect(of(counts(users, pair.groupId))).toEqual([3, 2, 3, 3]);
    result = await runDeletion({ manifestPath: manifest(users, pair.groupId), auth: testAuth(fakeClock()).auth, db, sleep: noSleep, target: "juntia-dev" });
    expect(result.phase).toBe("verified");
    expect(total(result.counts_after)).toBe(0);
    expect(rows(users, pair.groupId)).toEqual(zero);
    expect(counts([third.id])).toEqual(thirdBefore);
    expect(triggers()).toBe(triggersBefore);
    expect(triggersEnabled()).toBe(allEnabled);
  });
});
