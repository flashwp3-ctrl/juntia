// 008 PR B · T046 — capa: unidad (Vitest, proyecto components). Lo que llega a la RPC desde las Server Actions de la
// Distribución mensual: se simula solo el cliente de Supabase y se leen los argumentos reales que arma src/lib/db/distribution.ts.
// Datos ficticios.
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => ({
  calls: [] as { name: string; args: Record<string, unknown> }[],
  next: [] as ({ data: unknown; error: unknown } | Error)[],
}));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/db/session", () => ({ requireClaims: vi.fn(async () => ({ sub: "u" })) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    rpc: vi.fn(async (name: string, args: Record<string, unknown>) => {
      rpc.calls.push({ name, args });
      const result = rpc.next.shift() ?? { data: { status: "ok", version: 2, revision_ids: ["r"], recorded_at: "2027-01-02T13:00:00Z" }, error: null };
      if (result instanceof Error) throw result;
      return result;
    }),
  })),
}));

const { saveDistributionAction, checkDistributionWriteAction } = await import("./actions");
const { useDistributionWrite } = await import("./use-distribution-write");

const KEY = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const KEY2 = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const payload = { base: { mode: "own" as const, amount_minor: "400000000" }, allocations: [{ destination: "day_to_day" as const, amount_minor: "100000000" }], provision_goal_ids: [], shared_figure_minor: null };
const standing = { kind: "standing" as const, idempotencyKey: KEY, context: "me" as const, expectedVersion: 3, seenMonth: "2027-01-01", month: "2027-01-01", payload };
const sent = () => rpc.calls.at(-1)!;

describe("T046 · Server Actions de la distribución", () => {
  beforeEach(() => { rpc.calls.length = 0; rpc.next.length = 0; revalidatePath.mockClear(); });

  // «`version`, `p_seen_month` y, al revisar la vigente, `p_review_month`; `effective_revision_id` no viaja a ninguna
  // escritura (F173-3)» (tasks T046).
  it("guardar la vigente envía versión, mes visto y la carga completa, y nunca effective_revision_id", async () => {
    const outcome = await saveDistributionAction({ ...standing, effective_revision_id: "11111111-1111-4111-8111-111111111111", payload: { ...payload, effective_revision_id: "x" } });
    expect(outcome).toEqual({ status: "ok", value: { version: 2 } });
    expect(sent().name).toBe("save_distribution_standing");
    expect(sent().args).toEqual({ p_idempotency_key: KEY, p_context: "me", p_expected_version: 3, p_seen_month: "2027-01-01", p_payload: payload, p_review_base: false, p_review_month: null });
    expect(JSON.stringify(rpc.calls)).not.toContain("effective_revision_id");
  });

  it("un ajuste viaja con su mes", async () => {
    await saveDistributionAction({ ...standing, kind: "adjustment", month: "2027-03-01", payload: { ...payload, base: { mode: "inherit" } } });
    expect(sent().name).toBe("save_distribution_adjustment");
    expect(sent().args).toMatchObject({ p_month: "2027-03-01", p_payload: { base: { mode: "inherit" } }, p_review_base: false });
  });

  // R12: «Sigue igual» sobre la vigente envía el mes de la pantalla como p_review_month; sobre un ajuste, su mes.
  it("revisar la base de la vigente envía el mes de la pantalla como p_review_month, sin carga", async () => {
    await saveDistributionAction({ ...standing, month: "2027-02-01", payload: null, reviewBase: true });
    expect(sent().args).toMatchObject({ p_payload: null, p_review_base: true, p_review_month: "2027-02-01" });
  });
  it("revisar la base propia de un ajuste va por save_distribution_adjustment con su mes", async () => {
    await saveDistributionAction({ ...standing, kind: "adjustment", month: "2027-06-01", payload: null, reviewBase: true });
    expect(sent().name).toBe("save_distribution_adjustment");
    expect(sent().args).toMatchObject({ p_month: "2027-06-01", p_payload: null, p_review_base: true });
  });
  it("quitar un ajuste (34.15) envía solo el mes, la versión y el mes visto", async () => {
    await saveDistributionAction({ ...standing, kind: "clear", month: "2027-03-01", payload: null });
    expect(sent()).toEqual({ name: "clear_distribution_adjustment", args: { p_idempotency_key: KEY, p_context: "me", p_expected_version: 3, p_seen_month: "2027-01-01", p_month: "2027-03-01" } });
  });

  // «invalidación con `ok` y con `completed` (ADR-020 G1 y G2)».
  it("invalida con ok y con completed", async () => {
    await saveDistributionAction(standing);
    rpc.next.push({ data: { status: "completed", version: 2, revision_ids: [], recorded_at: "2027-01-02T13:00:00Z" }, error: null });
    const outcome = await saveDistributionAction(standing);
    expect(outcome).toEqual({ status: "ok", value: { version: 2 } });
    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("un rechazo confirmado (JT601) trae la versión actual y no invalida", async () => {
    rpc.next.push({ data: null, error: { code: "JT601", message: "x", details: "5" } });
    expect(await saveDistributionAction(standing)).toEqual({ status: "rejected", error: "distributionVersionConflict", detail: { currentVersion: 5 } });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it("la red caída es un resultado desconocido, nunca un rechazo", async () => {
    rpc.next.push(new TypeError("fetch failed"));
    expect(await saveDistributionAction(standing)).toEqual({ status: "unknown" });
  });
  it("una entrada mal formada se rechaza sin llamar a la base", async () => {
    for (const bad of [{ ...standing, idempotencyKey: "x" }, { ...standing, context: "otro" }, { ...standing, seenMonth: "2027-01-15" }, { ...standing, payload: { allocations: "no" } }, null]) {
      expect(await saveDistributionAction(bad)).toEqual({ status: "rejected", error: "distributionInvalidPayload" });
    }
    expect(rpc.calls).toHaveLength(0);
  });

  it("«Comprobar estado» lee write_status con la acción de la escritura y su clave", async () => {
    rpc.next.push({ data: { state: "completed", result: { status: "ok", version: 4 } }, error: null });
    expect(await checkDistributionWriteAction({ kind: "adjustment", idempotencyKey: KEY })).toEqual({ state: "completed", value: { version: 4 } });
    expect(sent()).toEqual({ name: "write_status", args: { p_action: "save_distribution_adjustment", p_idempotency_key: KEY } });
    expect(revalidatePath).toHaveBeenCalledOnce();
  });

  // «una clave de idempotencia nueva por intento de la persona y la misma al reintentar» (tasks T046; FR-062).
  it("reintentar repite la misma clave y la misma carga; un intento nuevo trae otra", async () => {
    const run = vi.fn<(input: { idempotencyKey: string }) => Promise<{ status: "unknown" }>>(async () => ({ status: "unknown" }));
    const { result } = renderHook(() => useDistributionWrite({ run, check: vi.fn() }));
    await act(() => result.current.submit({ ...standing }));
    expect(result.current.state.phase).toBe("unknown");
    await act(() => result.current.retry());
    expect(run.mock.calls.map(([input]) => (input as { idempotencyKey: string }).idempotencyKey)).toEqual([KEY, KEY]);
    expect(run.mock.calls[1][0]).toEqual(run.mock.calls[0][0]);
    act(() => result.current.reset());
    await act(() => result.current.submit({ ...standing, idempotencyKey: KEY2 }));
    expect((run.mock.calls[2][0] as { idempotencyKey: string }).idempotencyKey).toBe(KEY2);
  });
});
