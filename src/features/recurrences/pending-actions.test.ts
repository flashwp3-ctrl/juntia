// 007 PR B1 · revisión de GPT de #160 (F160-1) — capa: unidad (Vitest, proyecto components). Descartar el módulo de Inicio no
// tiene tope de longitud: ni R11 ni C-8 lo ponen y `home_pending_module` puede devolver más de 5000 entradas. La acción pasa la
// lista entera a la base, que guarda solo la intersección con lo que esa persona ve (15f). Lo que no es una lista, o un contexto
// que no es Yo ni Nosotros, sigue sin llegar a la base. Datos ficticios.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ calls: [] as { context: string; entries: readonly unknown[] }[] }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("./pending-load", () => ({ readPendingPage: vi.fn() }));
vi.mock("@/lib/db/recurrences", async (original) => ({
  ...(await original<object>()),
  dismissHomePending: vi.fn(async (_c: unknown, context: string, entries: readonly unknown[]) => {
    db.calls.push({ context, entries });
    return { own: 0, couple: 0, entries: [], show: false };
  }),
}));

const { dismissHomePendingAction } = await import("./pending-actions");

const entry = (i: number) => ({ rule_id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, position: 1 + (i % 12) });

beforeEach(() => { db.calls = []; });

describe("F160-1: descartar el módulo de Inicio no tiene tope de longitud", () => {
  it("un conjunto válido de más de 5000 entradas llega entero a la base y no se rechaza por su longitud", async () => {
    const entries = [...Array(6000).keys()].map(entry);
    await expect(dismissHomePendingAction("me", entries)).resolves.toEqual({ ok: true });
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]!.context).toBe("me");
    expect(db.calls[0]!.entries).toHaveLength(6000);
  });

  it("lo que no es una lista, o un contexto ajeno, sigue sin llegar a la base", async () => {
    await expect(dismissHomePendingAction("me", { 0: entry(0) })).resolves.toEqual({ ok: false });
    await expect(dismissHomePendingAction("ellos", [entry(0)])).resolves.toEqual({ ok: false });
    expect(db.calls).toHaveLength(0);
  });
});
