// ADR-020, «Evolución» (decisión de los fundadores del 5 dic 2026) — capa: componentes (Vitest + RTL, reloj falso). El
// listener de Q16 en AnnotateProvider refresca al volver a la app solo si el documento estuvo oculto la ventana de la caché
// de cliente (30 s) o más. `router.refresh()` vacía toda la caché: una vuelta corta no debe borrar lo ya visto.
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../../next.config";
import { initialReturnState, onReturnEvent, ROUTER_CACHE_MS, ROUTER_CACHE_SECONDS } from "@/lib/router-cache";
import { AnnotateProvider } from "./annotate-provider";
import type { ExpenseActions } from "./types";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh, replace: vi.fn() }), usePathname: () => "/" }));

let visibility: DocumentVisibilityState = "visible";
beforeEach(() => {
  refresh.mockClear();
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T15:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const actions = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() } as unknown as ExpenseActions;
const mount = () => render(<AnnotateProvider actions={actions} today="2026-12-05"><p>Inicio</p></AnnotateProvider>);
const setVisibility = (value: DocumentVisibilityState) => act(() => { visibility = value; document.dispatchEvent(new Event("visibilitychange")); });
const advance = (ms: number) => vi.setSystemTime(Date.now() + ms);
const pageshow = (persisted: boolean) => act(() => { window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted })); });

describe("refresco al volver a la app (Q16, ADR-020)", () => {
  it("oculto 29 s → vuelve sin refrescar: lo ya visto sigue en la caché", () => {
    mount();
    setVisibility("hidden");
    advance(29_000);
    setVisibility("visible");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("oculto 30 s o más → refresca una vez al volver", () => {
    mount();
    setVisibility("hidden");
    advance(ROUTER_CACHE_MS);
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledTimes(1);
    setVisibility("hidden");
    advance(45_000);
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("sin un `hidden` previo (montaje inicial) → no refresca", () => {
    mount();
    setVisibility("visible");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("bfcache: `pageshow` persistido decide con la misma regla y no refresca dos veces la misma vuelta", () => {
    mount();
    act(() => { window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })); });
    advance(5_000);
    pageshow(true);
    setVisibility("visible");
    expect(refresh).not.toHaveBeenCalled();
    act(() => { window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })); });
    advance(31_000);
    setVisibility("visible");
    pageshow(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("bfcache sin hora de ocultación fiable → refresca (lo seguro); un `pageshow` no persistido no cuenta", () => {
    mount();
    pageshow(false);
    expect(refresh).not.toHaveBeenCalled();
    pageshow(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("una sola fuente para la ventana", () => {
  it("next.config.ts usa la misma constante que el refresco", () => {
    expect(nextConfig.experimental?.staleTimes?.dynamic).toBe(ROUTER_CACHE_SECONDS);
    expect(ROUTER_CACHE_MS).toBe(ROUTER_CACHE_SECONDS * 1000);
  });

  it("la regla pura: el umbral es exactamente la ventana", () => {
    const hidden = onReturnEvent(initialReturnState, "hide", 0).state;
    expect(onReturnEvent(hidden, "visible", ROUTER_CACHE_MS - 1).refresh).toBe(false);
    expect(onReturnEvent(hidden, "visible", ROUTER_CACHE_MS).refresh).toBe(true);
  });
});
