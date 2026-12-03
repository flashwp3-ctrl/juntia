// 006-T068 · F137-3 (revisión del #137) — capa: página del servidor (Vitest, sin DOM). Regla del comp 12: si la lectura de
// Planes llega después de que Inicio pinta, la tarjeta no aparece en esa visita y nunca empuja «Anotar gasto». La lectura
// corre en paralelo y no retrasa el héroe: Inicio se resuelve con lo demás aunque la de Planes no termine nunca. Sin umbral
// de tiempo ni caché: la tarjeta entra solo si su lectura ya terminó cuando el resto de Inicio está listo.
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OutingSummary } from "@/features/outings/model";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  context: vi.fn(async (): Promise<"me" | "us" | null> => "me"),
  plan: vi.fn(),
}));
vi.mock("@/lib/server-context", () => ({ serverContext: mocks.context }));
vi.mock("@/features/activity/load", () => ({ today: () => "2026-12-06", loadRows: vi.fn(async () => ({ ok: true, value: [] })) }));
vi.mock("@/features/couple/shared-load", () => ({
  activeCouple: vi.fn(async () => null),
  loadMeShared: vi.fn(async () => ({ ok: true, value: undefined })),
  loadCoupleHome: vi.fn(async () => ({ ok: false })),
}));
vi.mock("@/features/goals/load", () => ({ goalPeople: vi.fn(async () => []), loadHomeGoals: vi.fn(async () => ({ ok: true, value: undefined })) }));
vi.mock("@/features/outings/home-load", async (original) => ({ ...(await original<object>()), loadHomePlan: mocks.plan }));
const { default: HomePage } = await import("./page");

const cartagena = { id: "ctg", name: "Cartagena" } as OutingSummary;
// La vista de Yo que Inicio entrega a ContextView, y el plan que recibe.
const planOf = (page: ReactElement) => {
  const view = (page.props as { children: ReactElement[] }).children[1].props as { me: ReactElement<{ plan: OutingSummary | null }> };
  return view.me.props.plan;
};

beforeEach(() => { vi.clearAllMocks(); mocks.context.mockResolvedValue("me"); });

describe("Inicio no espera a la lectura de Planes (F137-3)", () => {
  it("con la lectura de Planes que no termina, Inicio se resuelve igual y sin tarjeta", async () => {
    mocks.plan.mockReturnValue(new Promise(() => {}));
    expect(planOf(await HomePage())).toBeNull();
    expect(mocks.plan).toHaveBeenCalledWith("me");
  });
  it("con la lectura ya terminada cuando el resto está listo, la tarjeta sale en la misma tanda que el héroe", async () => {
    mocks.plan.mockResolvedValue(cartagena);
    expect(planOf(await HomePage())).toBe(cartagena);
  });
  it("con la lectura más lenta que el resto de Inicio, no hay tarjeta en esa visita", async () => {
    let finish!: (plan: OutingSummary) => void;
    mocks.plan.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const page = HomePage();
    const resolved = await page;
    finish(cartagena);
    expect(planOf(resolved)).toBeNull();
  });
});
