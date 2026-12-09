// F165-1a (revisión de GPT del #165) — capa: página del servidor renderizada en jsdom, con las lecturas simuladas. Si se llega a
// Metas con un origen de vuelta y Metas no monta GoalsScreen (LoadError, UsUnavailable o el esqueleto del contexto), nadie lo
// consume: al salir de /metas tiene que descartarse, para que la visita siguiente a Metas no salte el foco. Y el esqueleto de
// la ruta (loading.tsx) sostiene el mismo origen mientras espera (F165-1).
import { act, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContextProvider } from "@/components/shell/context-selector";
import { AccountProvider } from "@/features/account/account-context";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import { GoalReturnWait, rememberOrigin, takeReturnFocus } from "@/features/goals/goal-journey";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  context: vi.fn(async (): Promise<"me" | "us" | null> => "me"),
  couple: vi.fn(async (): Promise<unknown> => null),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => "/metas", useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/lib/server-context", () => ({ serverContext: mocks.context }));
vi.mock("@/features/activity/load", () => ({ today: () => "2026-12-09" }));
vi.mock("@/features/couple/shared-load", () => ({ activeCouple: mocks.couple }));
vi.mock("@/features/goals/load", () => ({ goalPeople: vi.fn(async () => []), loadGoalsScreen: vi.fn(async () => ({ ok: false })) }));
vi.mock("@/features/goals/goal-actions", () => ({ goalActions: {} }));
const { default: GoalsPage } = await import("./page");
const { default: GoalsLoading } = await import("./loading");

const JAPAN = "44444444-4444-4444-8444-444444444444";
const idle = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() };
const shell = (node: ReactElement) => (
  <AccountProvider displayName="Sara" theme="system"><ContextProvider><AnnotateProvider actions={idle}>{node}</AnnotateProvider></ContextProvider></AccountProvider>
);
const nextTask = () => act(() => new Promise<void>((resolve) => { window.setTimeout(resolve, 0); }));

beforeEach(() => { takeReturnFocus(); window.history.replaceState(null, "", "/metas"); });
afterEach(() => { window.history.replaceState(null, "", "/"); takeReturnFocus(); });

describe("Metas sin GoalsScreen no deja vivo el origen de vuelta (F165-1a)", () => {
  it.each([
    ["LoadError (Yo, lectura fallida)", "me" as const, null],
    ["UsUnavailable (Nosotros sin pareja activa)", "us" as const, null],
    ["el esqueleto del contexto (sin cookie)", null, null],
  ])("con %s: al salir a Inicio el origen se descarta y la siguiente visita a Metas no salta el foco", async (_label, context, couple) => {
    mocks.context.mockResolvedValue(context);
    mocks.couple.mockResolvedValue(couple);
    // × o Escape desde una meta, y la navegación llega a /metas.
    rememberOrigin(JAPAN, true);
    const page = render(shell(await GoalsPage()));
    await nextTask();
    expect(document.querySelector("[data-goal-return]")).toBeNull();
    // Sale a Inicio sin que ninguna pantalla de Metas lo haya consumido.
    window.history.replaceState(null, "", "/");
    page.unmount();
    await nextTask();
    // La visita siguiente a Metas no tiene a qué volver.
    expect(takeReturnFocus()).toBeNull();
  });

  it("mientras sigue en /metas, el origen se conserva (GoalsScreen puede llegar después, al resolverse el contexto)", async () => {
    mocks.context.mockResolvedValue(null);
    rememberOrigin(JAPAN, true);
    const page = render(shell(await GoalsPage()));
    await nextTask();
    page.unmount();
    await nextTask();
    expect(takeReturnFocus()).toEqual({ goalId: JAPAN, keyboard: true });
  });

  it("el esqueleto de la ruta (loading.tsx) pinta GoalReturnWait", () => {
    const children = (GoalsLoading().props as { children: ReactElement[] }).children;
    expect(children.some((child) => child?.type === GoalReturnWait)).toBe(true);
  });
});
