// 006 PR B · F44-1 en el detalle (decisión de Alejandro del 1 dic 2026, «dale») — capa: componentes (Vitest, sin DOM). En
// Nosotros, lo que el servidor manda al cliente (`loadOutingDetailPage`) no lleva los totales privados propios ni sus filas:
// no basta con que no se pinten. En Yo, la dueña sí los recibe, aparte (Q6). Un plan personal pedido en Nosotros no existe.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
const db = vi.hoisted(() => ({ outingDetail: vi.fn(), outingExpenses: vi.fn(), expenseGoalFundingFor: vi.fn(async (...args: [unknown, string[]]) => (args.length ? [] : []) as unknown[]) }));
vi.mock("@/lib/db/outings", async (original) => ({ ...(await original<object>()), outingDetail: db.outingDetail, outingExpenses: db.outingExpenses }));
vi.mock("@/lib/db/goal-usage", () => ({ expenseGoalFundingFor: db.expenseGoalFundingFor }));
const sharedDb = vi.hoisted(() => ({ sharedExpensesByIds: vi.fn(async (...args: [unknown, string[]]) => args[1].map((id) => ({ id })) as unknown[]) }));
vi.mock("@/lib/db/shared-expenses", () => sharedDb);
const { loadOutingDetailPage } = await import("./load");
type Page = import("./load").OutingDetailPage;
const valueOf = (loaded: Awaited<ReturnType<typeof loadOutingDetailPage>>) => (loaded as { ok: true; value: Page }).value;

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const PRIVATE_ID = "99999999-9999-4999-8999-999999999999";
const outing = (scope: "me" | "couple") => ({ id: "o1", scope, name: "Cartagena", starts_on: null, ends_on: null, budget_minor: null, outing_type: "trip",
  status: "active", version: 1, created_at: "2026-11-20T00:00:00Z", updated_at: "2026-11-20T00:00:00Z" });
const sharedDetail = {
  outing: outing("couple"), total_minor: "24000000",
  payer_inputs: [{ amount_minor: "24000000", payer_user_id: SARA, category_id: "restaurants", goal_usage: [],
    allocations: [{ user_id: SARA, amount_minor: "12000000" }, { user_id: TOMAS, amount_minor: "12000000" }] }],
  categories: [{ category_id: "restaurants", amount_minor: "24000000" }],
  members: [{ user_id: SARA, join_order: 1 }, { user_id: TOMAS, join_order: 2 }],
  own_private_minor: "15000000", own_private_count: 1,
};
const expense = (id: string, ownPrivate: boolean) => ({ outing_id: "o1", id, type: "expense", transaction_date: "2026-12-06", category_id: "clothing",
  description: ownPrivate ? "Vestido de baño" : "Cena", amount_minor: ownPrivate ? "15000000" : "24000000", currency: "COP", context: ownPrivate ? "me" : "us",
  payer_user_id: ownPrivate ? null : SARA, is_own_private: ownPrivate, version: 1, created_at: "2026-12-06T00:00:00Z", updated_at: "2026-12-06T00:00:00Z" });

beforeEach(() => {
  vi.clearAllMocks();
  db.outingDetail.mockResolvedValue(sharedDetail);
  db.outingExpenses.mockResolvedValue([expense("11111111-0000-4000-8000-000000000001", false), expense(PRIVATE_ID, true)]);
});

describe("loadOutingDetailPage · F44-1", () => {
  it("en Nosotros, la respuesta no contiene el total privado propio, su número ni sus filas", async () => {
    const loaded = await loadOutingDetailPage("o1", "us", "/actividad/planes/o1");
    expect(loaded.ok).toBe(true);
    const value = valueOf(loaded);
    expect(value.ownPrivate).toBeNull();
    const wire = JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v));
    expect(wire).not.toContain(PRIVATE_ID);
    expect(wire).not.toContain("Vestido de baño");
    expect(wire).not.toContain("15000000");
    expect(wire).not.toMatch(/own_private|"ownPrivate":true/);
    // Ni siquiera se pide el uso de metas del privado.
    expect(db.expenseGoalFundingFor.mock.calls[0]![1]).not.toContain(PRIVATE_ID);
    expect(sharedDb.sharedExpensesByIds.mock.calls[0]![1]).not.toContain(PRIVATE_ID);
  });

  it("en Yo, la dueña recibe su línea aparte y la fila marcada como privada propia", async () => {
    const loaded = await loadOutingDetailPage("o1", "me", "/actividad/planes/o1");
    const value = valueOf(loaded);
    expect(value.ownPrivate).toEqual({ amountMinor: 15000000n, count: 1 });
    expect(value.expenses.find((e) => e.id === PRIVATE_ID)?.ownPrivate).toBe(true);
    expect(value.outing.totalMinor).toBe(24000000n); // el total compartido no suma el privado
  });

  it("F130-13: si falta un compartido en la lectura, es un error (Reintentar), nunca una fila privada", async () => {
    sharedDb.sharedExpensesByIds.mockResolvedValueOnce([]);
    expect(await loadOutingDetailPage("o1", "us", "/actividad/planes/o1")).toEqual({ ok: false });
  });

  it("un plan personal pedido en Nosotros es «no encontrado» (null), sin leer sus gastos", async () => {
    db.outingDetail.mockResolvedValue({ ...sharedDetail, outing: outing("me"), payer_inputs: [], members: [], own_private_minor: null, own_private_count: null });
    expect(await loadOutingDetailPage("o1", "us", "/actividad/planes/o1")).toEqual({ ok: true, value: null });
    expect(db.outingExpenses).not.toHaveBeenCalled();
  });
});
