// ADR-020, F144-4 (revisión del PR #144) — capa: unidad (Vitest, proyecto components). Con la caché de cliente del router,
// una escritura cuya respuesta se perdió y se recupera con «Comprobar estado» debe vaciar la caché igual que la respuesta
// directa: si no, la pestaña ya vista seguiría enseñando el dato de antes durante 30 s. Toda acción de estado que recupera
// `completed` llama a `revalidatePath("/", "layout")`; con `not_found` no hay nada que invalidar.
import { beforeEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
const db = vi.hoisted(() => ({ status: { state: "not_found" } as unknown }));
vi.mock("next/cache", () => cache);
// La acción de recurrencias lee la pareja activa (shared-load, `server-only`) para crear en Nosotros.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/db/write-status", async (original) => ({ ...(await original<object>()), writeStatus: vi.fn(async () => db.status) }));

const { privateWriteStatusAction } = await import("@/features/expenses/actions");
const { sharedWriteStatusAction } = await import("@/features/expenses/shared-actions");
const { goalWriteStatusAction } = await import("@/features/goals/actions");
const { goalFundingWriteStatusAction } = await import("@/features/expenses/goal-funding/actions");
const { outingWriteStatusAction } = await import("@/features/outings/actions");
const { checkBudgetWriteAction } = await import("@/features/plan/actions");
const { checkInvitationWriteAction } = await import("@/features/couple/actions");
const { recurrenceWriteStatusAction } = await import("@/features/recurrences/actions");

const KEY = "33333333-3333-4333-8333-333333333333";
const ID = "66666666-6666-4666-8666-666666666666";
// Un resultado con los campos que leen todas las traducciones; a esta prueba solo le importa la invalidación.
const RESULT = { id: ID, version: 2, status: "voided", entry_id: ID, request_id: ID, transaction_id: ID, outing_id: ID, tagged: 1, deleted: ID, budget_id: ID, group_id: ID };

const cases: [string, (input: unknown) => Promise<{ state: string }>, string][] = [
  ["privado", privateWriteStatusAction, "void_transaction"],
  ["compartido", sharedWriteStatusAction, "void_settlement"],
  ["metas", goalWriteStatusAction, "void_goal_entry"],
  ["uso de metas", goalFundingWriteStatusAction, "cancel_usage_request"],
  ["planes", outingWriteStatusAction, "delete_outing"],
  ["presupuestos", checkBudgetWriteAction, "create_budget"],
  ["pareja", checkInvitationWriteAction, "cancel_invitation"],
  // 007 PR A2a: crear, editar y cambiar la frecuencia de una recurrencia.
  ["recurrencias", recurrenceWriteStatusAction, "create_recurring_rule"],
];

beforeEach(() => cache.revalidatePath.mockClear());

describe("F144-4: «Comprobar estado» invalida la caché cuando recupera una escritura completada", () => {
  it.each(cases)("%s: completed → revalidatePath del layout", async (_, action, name) => {
    db.status = { state: "completed", result: RESULT };
    expect((await action({ action: name, idempotencyKey: KEY })).state).toBe("completed");
    expect(cache.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it.each(cases)("%s: not_found → no invalida", async (_, action, name) => {
    db.status = { state: "not_found" };
    expect((await action({ action: name, idempotencyKey: KEY })).state).toBe("not_found");
    expect(cache.revalidatePath).not.toHaveBeenCalled();
  });
});
