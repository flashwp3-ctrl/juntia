// 006 PR B · Server Actions de Planes: lo que el navegador puede mandar y cómo se clasifica un rechazo (write-result.ts;
// contracts/db-api.md). Las funciones SQL y su RLS están probadas en el PR A (pgTAP e integración).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DbError } from "@/lib/db/errors";

const db = vi.hoisted(() => ({
  createOuting: vi.fn(), updateOuting: vi.fn(), closeOuting: vi.fn(), reopenOuting: vi.fn(), deleteOuting: vi.fn(), tagExpenses: vi.fn(), setExpenseOuting: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/db/outings", () => db);
const actions = await import("./actions");

const KEY = "11111111-1111-4111-8111-111111111111", PLAN = "22222222-2222-4222-8222-222222222222", TX = "33333333-3333-4333-8333-333333333333";
const form = { idempotencyKey: KEY, name: "Cartagena", startsOn: "2026-12-05", endsOn: "2026-12-09", budgetPesos: "3000000", outingType: "trip" };
const row = { id: PLAN, scope: "couple", name: "Cartagena", status: "active", version: 1 };

beforeEach(() => { for (const fn of Object.values(db)) fn.mockReset(); });

describe("crear y editar (FR-001)", () => {
  it("crea con el presupuesto en pesos convertido a unidades menores, o sin presupuesto (DEC-R01)", async () => {
    db.createOuting.mockResolvedValue(row);
    expect(await actions.createOutingAction({ ...form, scope: "couple" })).toEqual({ status: "ok", value: row });
    expect(db.createOuting.mock.calls[0][1].budget).toEqual({ amountMinor: 300_000_000n, currency: "COP" });
    await actions.createOutingAction({ ...form, scope: "me", budgetPesos: null });
    expect(db.createOuting.mock.calls[1][1].budget).toBeNull();
  });
  it.each([
    ["nombre vacío", { name: "  " }], ["nombre de 61 caracteres", { name: "x".repeat(61) }], ["fecha mal formada", { startsOn: "5/12/2026" }],
    ["presupuesto cero", { budgetPesos: "0" }], ["presupuesto con decimales", { budgetPesos: "10.5" }], ["tipo desconocido", { outingType: "cruise" }],
    ["clave que no es UUID", { idempotencyKey: "x" }], ["alcance desconocido", { scope: "group" }],
  ])("rechaza sin llamar a la base: %s", async (_label, patch) => {
    expect(await actions.createOutingAction({ ...form, scope: "me", ...patch })).toEqual({ status: "rejected", error: "invalid" });
    expect(db.createOuting).not.toHaveBeenCalled();
  });
  it("editar exige el plan y la versión", async () => {
    expect(await actions.updateOutingAction({ ...form, outingId: PLAN })).toEqual({ status: "rejected", error: "invalid" });
    db.updateOuting.mockRejectedValue(new DbError("versionConflict"));
    expect(await actions.updateOutingAction({ ...form, outingId: PLAN, expectedVersion: 1 })).toEqual({ status: "rejected", error: "versionConflict" });
  });
});

describe("rechazos de Planes: confirmados, no desconocidos", () => {
  it.each(["outingClosed", "outingNotFound", "outingIncompatible", "outingSelectionChanged", "invalidOutingName", "invalidOutingDates"] as const)("%s", async (kind) => {
    db.closeOuting.mockRejectedValue(new DbError(kind));
    expect(await actions.closeOutingAction({ idempotencyKey: KEY, outingId: PLAN, expectedVersion: 1 })).toEqual({ status: "rejected", error: kind });
  });
  it("un fallo de red es desconocido: nunca se afirma que no se escribió", async () => {
    db.deleteOuting.mockRejectedValue(new DbError("network"));
    expect(await actions.deleteOutingAction({ idempotencyKey: KEY, outingId: PLAN, expectedVersion: 1 })).toEqual({ status: "unknown" });
  });
});

describe("etiquetas (FR-014, FR-052)", () => {
  it("«Añadir gastos»: de 1 a 200 gastos distintos", async () => {
    db.tagExpenses.mockResolvedValue({ outing_id: PLAN, tagged: 1 });
    expect(await actions.tagExpensesAction({ idempotencyKey: KEY, outingId: PLAN, transactionIds: [TX] })).toEqual({ status: "ok", value: { outingId: PLAN, tagged: 1 } });
    for (const transactionIds of [[], [TX, TX], Array(201).fill(TX), ["x"]]) {
      expect(await actions.tagExpensesAction({ idempotencyKey: KEY, outingId: PLAN, transactionIds })).toEqual({ status: "rejected", error: "invalid" });
    }
  });
  it("el campo «Plan» pone, cambia o quita (outingId null)", async () => {
    db.setExpenseOuting.mockResolvedValue({ transaction_id: TX, outing_id: null });
    expect(await actions.setExpenseOutingAction({ idempotencyKey: KEY, transactionId: TX, outingId: null })).toEqual({ status: "ok", value: { transactionId: TX, outingId: null } });
    expect(await actions.setExpenseOutingAction({ idempotencyKey: KEY, transactionId: TX, outingId: "x" })).toEqual({ status: "rejected", error: "invalid" });
  });
});
