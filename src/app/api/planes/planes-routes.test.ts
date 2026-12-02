// @vitest-environment node
// 006 PR B · GET /api/planes/activos y /api/planes/gasto/{id}: 401 sin sesión, 400 con un id no válido, 200 con lo que da
// la lectura y `no-store`, y 500 sin datos ni mensaje técnico si la lectura falla.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
const session = vi.hoisted(() => ({ getSessionClaims: vi.fn() }));
vi.mock("@/lib/db/session", () => session);
const load = vi.hoisted(() => ({ activePickerPlans: vi.fn(), expensePlan: vi.fn() }));
vi.mock("@/features/outings/picker-load", () => load);
const { GET: activos } = await import("./activos/route");
const { GET: gasto } = await import("./gasto/[id]/route");

const ID = "7d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10";
const plan = { id: "c0000000-0000-4000-8000-000000000001", scope: "couple", name: "Cartagena", startsOn: null, endsOn: null, status: "active", createdAt: "" };
const params = (id: string) => ({ params: Promise.resolve({ id }) });
beforeEach(() => { vi.clearAllMocks(); session.getSessionClaims.mockResolvedValue({ sub: "u" }); });

describe("/api/planes", () => {
  it("sin sesión: 401 y sin cuerpo", async () => {
    session.getSessionClaims.mockResolvedValue(null);
    const response = await activos(new Request("http://x/api/planes/activos?contexto=us"));
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect((await gasto(new Request("http://x/api/planes/gasto/i?para=privado"), params(ID))).status).toBe(401);
  });

  it("activos: 200 con los planes y no-store", async () => {
    load.activePickerPlans.mockResolvedValue([plan]);
    const response = await activos(new Request("http://x/api/planes/activos?contexto=us"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, plans: [plan] });
    expect(load.activePickerPlans).toHaveBeenCalledWith(expect.anything(), "us");
  });

  it("400 sin un contexto o una finalidad válidos (tampoco claves del prototipo), sin leer nada", async () => {
    expect((await activos(new Request("http://x/api/planes/activos"))).status).toBe(400);
    expect((await activos(new Request("http://x/api/planes/activos?contexto=todos"))).status).toBe(400);
    for (const para of ["", "todo", "constructor", "toString"]) expect((await gasto(new Request(`http://x/?para=${para}`), params(ID))).status).toBe(400);
    expect(load.activePickerPlans).not.toHaveBeenCalled();
    expect(load.expensePlan).not.toHaveBeenCalled();
  });

  it("gasto: 400 con un id no válido, sin leer nada", async () => {
    expect((await gasto(new Request("http://x/api/planes/gasto/i?para=privado"), params("nope"))).status).toBe(400);
    expect(load.expensePlan).not.toHaveBeenCalled();
  });

  it("gasto: 200 con el plan actual y los activos; 500 sin datos si la lectura falla", async () => {
    load.expensePlan.mockResolvedValueOnce({ current: plan, plans: [plan] });
    expect(await (await gasto(new Request("http://x/api/planes/gasto/i?para=privado"), params(ID))).json()).toEqual({ ok: true, current: plan, plans: [plan] });
    expect(load.expensePlan).toHaveBeenCalledWith(expect.anything(), ID, "private");
    load.expensePlan.mockRejectedValueOnce(new Error("boom: detalle técnico"));
    const failed = await gasto(new Request("http://x/api/planes/gasto/i?para=privado"), params(ID));
    expect(failed.status).toBe(500);
    expect(await failed.text()).toBe("");
  });
});
