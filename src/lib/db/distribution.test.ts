// @vitest-environment node
// 008 · T028 (FR-062; contracts/db-api.md, «Reglas comunes», N-6; research R5): el adaptador llama a los envoltorios
// `public` con los nombres de parámetro de la migración y reintenta la MISMA llamada (misma clave, misma carga) ante 40P01
// y 40001 (hasta 3 intentos) y ante JT614 (espera creciente hasta 2 s, después el error); ante cualquier otro error, no.
// Las pruebas de reintento contra la base son T030 y T033.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearDistributionAdjustment, distributionHistory, distributionScreen, saveDistributionAdjustment, saveDistributionStanding,
  DISTRIBUTION_CLOCK_BUDGET_MS, withDistributionRetry,
} from "./distribution";

type Reply = { data: unknown; error: unknown };
function fakeClient(replies: Reply[]) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const client = {
    auth: { getClaims: async () => ({ data: { claims: { sub: "u" } }, error: null }) },
    rpc: (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args: structuredClone(args) });
      return Promise.resolve(replies[Math.min(calls.length, replies.length) - 1]!);
    },
  };
  return { client: client as never, calls };
}
const ok = { data: { status: "ok", version: 2, revision_ids: ["r"], recorded_at: "2026-12-11T00:00:00Z" }, error: null };
const deadlock = { data: null, error: { code: "40P01", message: "deadlock detected" } };
const serialization = { data: null, error: { code: "40001", message: "could not serialize access" } };
const clockBehind = { data: null, error: { code: "JT614", message: "distributionClockBehind" } };
const payload = { base: { mode: "own" as const, amount_minor: "100000000" }, allocations: [{ destination: "day_to_day" as const, amount_minor: "40000000" }],
  provision_goal_ids: [], shared_figure_minor: null };
const standing = { idempotencyKey: "00000000-0000-4000-8000-000000000001", context: "me" as const, expectedVersion: 1, seenMonth: "2026-12-01", payload };

// Los nombres de parámetro de las firmas públicas de 20261211120100_distribution_functions.sql.
function publicSignature(name: string): string[] {
  const sql = readFileSync("supabase/migrations/20261211120100_distribution_functions.sql", "utf8");
  const match = new RegExp(`create function public\\.${name}\\(([^)]*)\\)`).exec(sql);
  expect(match, name).not.toBeNull();
  return match![1]!.split(",").map((p) => p.trim().split(/\s+/)[0]!);
}

describe("llamadas", () => {
  it.each([
    ["save_distribution_standing", (c: never) => saveDistributionStanding(c, { ...standing, reviewBase: false })],
    ["save_distribution_adjustment", (c: never) => saveDistributionAdjustment(c, { ...standing, month: "2027-01-01" })],
    ["clear_distribution_adjustment", (c: never) => clearDistributionAdjustment(c, { ...standing, month: "2027-01-01" })],
  ])("%s usa el envoltorio público con todos sus parámetros", async (name, run) => {
    const { client, calls } = fakeClient([ok]);
    await expect(run(client)).resolves.toMatchObject({ status: "ok", version: 2 });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.name).toBe(name);
    expect(Object.keys(calls[0]!.args).sort()).toEqual(publicSignature(name).sort());
    expect(calls[0]!.args).toMatchObject({ p_idempotency_key: standing.idempotencyKey, p_context: "me", p_expected_version: 1, p_seen_month: "2026-12-01" });
  });

  it("revisar la base viaja sin carga y con el mes que se ve", async () => {
    const { client, calls } = fakeClient([ok]);
    await saveDistributionStanding(client, { ...standing, payload: null, reviewBase: true, reviewMonth: "2027-02-01" });
    expect(calls[0]!.args).toMatchObject({ p_payload: null, p_review_base: true, p_review_month: "2027-02-01" });
  });

  it("las lecturas: pantalla y historial con sus parámetros", async () => {
    const { client, calls } = fakeClient([{ data: { destinations: [{ executed_minor: "-500" }] }, error: null }]);
    await distributionScreen(client, { context: "us", month: "2026-12-01" });
    await distributionHistory(client, { context: "us", cursor: "abc", limit: 20 });
    await distributionHistory(client, { context: "me" });
    expect(calls.map((x) => x.name)).toEqual(["distribution_screen", "distribution_history", "distribution_history"]);
    expect(Object.keys(calls[0]!.args).sort()).toEqual(publicSignature("distribution_screen").sort());
    expect(Object.keys(calls[1]!.args).sort()).toEqual(publicSignature("distribution_history").sort());
    expect(calls[2]!.args).toEqual({ p_context: "me", p_cursor: null });
  });

  it("un importe numérico en la respuesta se rechaza (planningMoney)", async () => {
    const { client } = fakeClient([{ data: { destinations: [{ executed_minor: 500 }] }, error: null }]);
    await expect(distributionScreen(client, { context: "me", month: "2026-12-01" })).rejects.toMatchObject({ kind: "unexpected" });
  });
});

describe("reintento", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const settle = async <T>(promise: Promise<T>) => {
    const outcome = promise.then((value) => ({ value }), (error: unknown) => ({ error }));
    await vi.runAllTimersAsync();
    return outcome;
  };

  it.each([["40P01", deadlock], ["40001", serialization]])("%s: reintenta con la misma clave y la misma carga", async (_, transient) => {
    const { client, calls } = fakeClient([transient, ok]);
    const out = await settle(saveDistributionStanding(client, standing));
    expect(out).toMatchObject({ value: { status: "ok" } });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual(calls[0]);
  });

  it("40P01 tres veces: retryExhausted, sin un cuarto intento", async () => {
    const { client, calls } = fakeClient([deadlock, deadlock, deadlock, ok]);
    const out = await settle(saveDistributionStanding(client, standing));
    expect(out).toMatchObject({ error: { kind: "retryExhausted" } });
    expect(calls).toHaveLength(3);
  });

  it("JT614: reintenta con espera creciente y la misma llamada hasta que pasa", async () => {
    const { client, calls } = fakeClient([clockBehind, clockBehind, ok]);
    const out = await settle(clearDistributionAdjustment(client, { ...standing, month: "2027-01-01" }));
    expect(out).toMatchObject({ value: { status: "ok" } });
    expect(calls).toHaveLength(3);
    expect(new Set(calls.map((x) => JSON.stringify(x))).size).toBe(1);
  });

  it("JT614 persistente: espera creciente hasta 2 s y después el error, con su copy", async () => {
    const waits: number[] = [];
    const real = globalThis.setTimeout;
    const spy = vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void, ms?: number) => { waits.push(ms ?? 0); return real(fn, ms); }) as typeof setTimeout);
    const request = vi.fn(async () => clockBehind);
    const out = await settle(withDistributionRetry(request));
    spy.mockRestore();
    expect(out).toMatchObject({ error: { kind: "distributionClockBehind" } });
    expect(waits.reduce((a, b) => a + b, 0)).toBe(DISTRIBUTION_CLOCK_BUDGET_MS);
    for (let k = 1; k < waits.length - 1; k++) expect(waits[k]!).toBeGreaterThan(waits[k - 1]!);
    expect(request).toHaveBeenCalledTimes(waits.length + 1);
  });

  it.each([
    ["JT601", "distributionVersionConflict"], ["JT602", "distributionMonthChanged"], ["JT611", "distributionInvalidPayload"],
    ["JT105", "coupleNotActive"], ["JT008", "idempotencyKeyReused"], ["57014", "unexpected"],
  ])("%s no se reintenta", async (code, kind) => {
    const { client, calls } = fakeClient([{ data: null, error: { code, message: "x" } }, ok]);
    const out = await settle(saveDistributionStanding(client, standing));
    expect(out).toMatchObject({ error: { kind } });
    expect(calls).toHaveLength(1);
  });

  it("un fallo de red no se reintenta", async () => {
    const request = vi.fn(async (): Promise<Reply> => { throw new TypeError("fetch failed"); });
    const out = await settle(withDistributionRetry(request));
    expect(out).toMatchObject({ error: { kind: "network" } });
    expect(request).toHaveBeenCalledTimes(1);
  });
});

// Prueba estática (T028, «Acepta»): ningún archivo de src llama a un núcleo con fecha simulada. Equivale a la búsqueda
// `rg -n` de los tres nombres con el sufijo `_at` sobre src, vacía; los nombres se arman aquí para que este archivo (ni este
// comentario) no los contenga.
it("ninguna llamada a un núcleo …_at en src", () => {
  const cores = ["save_distribution_standing", "save_distribution_adjustment", "clear_distribution_adjustment"].map((name) => `${name}_at`);
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]);
  const hits = files("src").filter((file) => cores.some((core) => readFileSync(file, "utf8").includes(core)));
  expect(hits).toEqual([]);
});
