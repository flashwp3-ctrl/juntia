// @vitest-environment node
// 006 PR B · F130-1 y F130-4 — capa: componentes (Vitest, sin DOM). «Comprobar estado» de las escrituras compartidas:
// el alta con plan se consulta por su propia acción, y lo recuperado de Mover a Pareja y de su Deshacer lleva el plan,
// normalizado igual que la respuesta directa (los tres resultados del contrato: outing, outing_skipped, ninguno).
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
const db = vi.hoisted(() => ({ writeStatus: vi.fn() }));
vi.mock("@/lib/db/write-status", () => db);
const { sharedWriteStatusAction } = await import("./shared-actions");

const KEY = "33333333-3333-4333-8333-333333333333";
const PLAN = { id: "c0000000-0000-4000-8000-000000000001", name: "Ir al pueblo" };
beforeEach(() => vi.clearAllMocks());

describe("sharedWriteStatusAction · planes", () => {
  it.each([
    ["en el plan", { outing: PLAN, outing_skipped: null }, { outing: PLAN, outingSkipped: null }],
    ["plan privado cerrado", { outing: null, outing_skipped: PLAN }, { outing: null, outingSkipped: PLAN }],
    ["sin plan", { outing: null, outing_skipped: null }, { outing: null, outingSkipped: null }],
  ])("Deshacer de Mover a Pareja recuperado · %s", async (_name, fields, expected) => {
    db.writeStatus.mockResolvedValue({ state: "completed", result: { restored_private_id: "r1", ...fields } });
    expect(await sharedWriteStatusAction({ action: "undo_reclassify_to_shared", idempotencyKey: KEY })).toEqual({ state: "completed", value: { restoredPrivateId: "r1", ...expected } });
  });

  it("el alta con plan se consulta por create_shared_expense_in_outing", async () => {
    db.writeStatus.mockResolvedValue({ state: "not_found" });
    expect(await sharedWriteStatusAction({ action: "create_shared_expense_in_outing", idempotencyKey: KEY })).toEqual({ state: "not_found" });
    expect(db.writeStatus).toHaveBeenCalledWith(expect.anything(), "create_shared_expense_in_outing", KEY);
  });
});
