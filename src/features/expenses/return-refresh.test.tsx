// ADR-020, «Evolución» (decisión de los fundadores del 5 dic 2026) — capa: componentes (Vitest + RTL, reloj falso). El
// listener de Q16 en AnnotateProvider refresca al volver a la app solo si la pantalla actual se mostró hace la ventana de la
// caché de cliente (30 s) o más: la última navegación, el último cambio Yo/Nosotros o el último refresco. `router.refresh()`
// vacía toda la caché; una vuelta corta justo después de navegar no debe borrar lo ya visto, y una pantalla vieja sí se
// refresca al volver, aunque haya estado oculta poco tiempo (Q16).
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../../next.config";
import { initialReturnState, onReturnEvent, ROUTER_CACHE_MS, ROUTER_CACHE_SECONDS } from "@/lib/router-cache";
import { AnnotateProvider } from "./annotate-provider";
import type { ExpenseActions } from "./types";

const refresh = vi.fn();
const route = { pathname: "/", search: "" };
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(route.search),
  useRouter: () => ({ push: vi.fn(), refresh, replace: vi.fn() }),
  usePathname: () => route.pathname,
}));

let visibility: DocumentVisibilityState = "visible";
beforeEach(() => {
  refresh.mockClear();
  Object.assign(route, { pathname: "/", search: "" });
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T15:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const actions = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() } as unknown as ExpenseActions;
const ui = (context: "me" | "us" = "me") => <AnnotateProvider actions={actions} today="2026-12-05" context={context}><p>Inicio</p></AnnotateProvider>;
const mount = () => render(ui());
const setVisibility = (value: DocumentVisibilityState) => act(() => { visibility = value; document.dispatchEvent(new Event("visibilitychange")); });
const advance = (ms: number) => vi.setSystemTime(Date.now() + ms);
const away = (ms: number) => { setVisibility("hidden"); advance(ms); setVisibility("visible"); };
const pagehide = () => act(() => { window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })); });
const pageshow = (persisted: boolean) => act(() => { window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted })); });

describe("refresco al volver a la app (Q16, ADR-020)", () => {
  it("pantalla recién mostrada, oculta 29 s → vuelve sin refrescar: lo ya visto sigue en la caché", () => {
    mount();
    away(29_000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("oculta 30 s o más → refresca una vez al volver; el refresco cuenta como pantalla nueva", () => {
    mount();
    away(ROUTER_CACHE_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
    away(5_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    away(45_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("pantalla visible 60 s, oculta 5 s → refresca al volver (lo que anotó la pareja aparece)", () => {
    mount();
    advance(60_000);
    away(5_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("navega (ruta o búsqueda) tras 60 s y se oculta 5 s → no refresca: la pantalla actual es nueva", () => {
    const view = mount();
    advance(60_000);
    route.pathname = "/actividad";
    view.rerender(ui());
    away(5_000);
    expect(refresh).not.toHaveBeenCalled();
    advance(60_000);
    route.search = "mes=2026-11";
    view.rerender(ui());
    away(5_000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("cambiar Yo/Nosotros (ContextView refresca sin cambiar la ruta) cuenta como pantalla nueva", () => {
    const view = mount();
    advance(60_000);
    view.rerender(ui("us"));
    away(5_000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("sin un `hidden` previo (montaje inicial) → no refresca", () => {
    mount();
    advance(60_000);
    setVisibility("visible");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("bfcache: `pageshow` persistido decide con la misma regla y no refresca dos veces la misma vuelta", () => {
    mount();
    pagehide();
    advance(5_000);
    pageshow(true);
    setVisibility("visible");
    expect(refresh).not.toHaveBeenCalled();
    pagehide();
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

  it("la regla pura: el umbral es exactamente la ventana, medida desde la pantalla mostrada", () => {
    const shown = onReturnEvent(initialReturnState, "shown", 0).state;
    const hidden = onReturnEvent(shown, "hide", 1_000).state;
    expect(onReturnEvent(hidden, "visible", ROUTER_CACHE_MS - 1).refresh).toBe(false);
    expect(onReturnEvent(hidden, "visible", ROUTER_CACHE_MS).refresh).toBe(true);
  });
});
