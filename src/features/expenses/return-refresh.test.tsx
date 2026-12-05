// ADR-020, «Evolución» (decisión de los fundadores del 5 dic 2026) — capa: componentes (Vitest + RTL, reloj falso). El
// listener de Q16 en AnnotateProvider no refresca en cada vuelta a la app (`router.refresh()` vacía toda la caché de
// cliente). Heurística: refresca si la pantalla actual se mostró hace la ventana de la caché (30 s) o más, o si la app estuvo
// oculta ese tiempo o más. «Mostrada» = la última navegación, el último cambio Yo/Nosotros o el último refresco propio; un
// render cualquiera o un router nuevo no la reinician. Cada ocultación abre un ciclo que se decide una sola vez.
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../../next.config";
import { initialReturnState, onReturnEvent, RETURN_PAIR_MS, ROUTER_CACHE_MS, ROUTER_CACHE_SECONDS } from "@/lib/router-cache";
import { AnnotateProvider } from "./annotate-provider";
import type { ExpenseActions } from "./types";

const refresh = vi.fn();
const stableRouter = { push: vi.fn(), refresh, replace: vi.fn() };
const route = { pathname: "/", search: "", freshRouter: false };
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(route.search),
  // Estable, como el de Next; `freshRouter` simula una identidad nueva en cada render.
  useRouter: () => (route.freshRouter ? { ...stableRouter } : stableRouter),
  usePathname: () => route.pathname,
}));

let visibility: DocumentVisibilityState = "visible";
beforeEach(() => {
  refresh.mockClear();
  Object.assign(route, { pathname: "/", search: "", freshRouter: false });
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
  it("pantalla recién mostrada, oculta 29 s → vuelve sin refrescar", () => {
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

  it("vueltas cortas sucesivas sin navegar: cada una se decide por la edad de la pantalla", () => {
    mount();
    away(5_000);
    away(5_000);
    expect(refresh).not.toHaveBeenCalled();
    advance(20_000);
    away(1_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("visible 60 s, un render sin navegar, oculta 5 s → refresca: un render no reinicia el reloj", () => {
    const view = mount();
    advance(60_000);
    view.rerender(ui());
    away(5_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("un router con identidad nueva en cada render tampoco reinicia el reloj", () => {
    route.freshRouter = true;
    const view = mount();
    advance(60_000);
    view.rerender(ui());
    away(5_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("navega a otra ruta tras 60 s y se oculta 5 s → no refresca: la pantalla actual es nueva", () => {
    const view = mount();
    advance(60_000);
    route.pathname = "/actividad";
    view.rerender(ui());
    away(5_000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("cambia solo la búsqueda tras 60 s y se oculta 5 s → no refresca", () => {
    const view = mount();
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

  it("ocultación larga durante la cual cambia la pantalla → refresca igual: 30 s oculta bastan", () => {
    const view = mount();
    setVisibility("hidden");
    advance(40_000);
    route.pathname = "/metas";
    view.rerender(ui());
    advance(2_000);
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("sin un `hidden` previo (montaje inicial) → `visible` no refresca", () => {
    mount();
    advance(60_000);
    setVisibility("visible");
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("bfcache (`pageshow` persistido)", () => {
  it("`pageshow` antes de `visible`: la misma regla, una sola decisión por vuelta", () => {
    mount();
    pagehide();
    advance(5_000);
    pageshow(true);
    setVisibility("visible");
    expect(refresh).not.toHaveBeenCalled();
    pagehide();
    advance(31_000);
    pageshow(true);
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("`visible` antes de `pageshow`: el par de la misma restauración no refresca dos veces", () => {
    mount();
    pagehide();
    advance(5_000);
    setVisibility("visible");
    pageshow(true);
    expect(refresh).not.toHaveBeenCalled();
    pagehide();
    advance(31_000);
    setVisibility("visible");
    pageshow(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("tras una vuelta ordinaria, una restauración posterior sin ocultación registrada → refresca (conservador)", () => {
    mount();
    away(5_000);
    expect(refresh).not.toHaveBeenCalled();
    advance(10_000);
    pageshow(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("sin ocultación registrada y `visible` primero → el `pageshow` de esa restauración refresca", () => {
    mount();
    advance(60_000);
    setVisibility("visible");
    pageshow(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("sin hora de ocultación fiable → refresca una vez; un `pageshow` no persistido no cuenta", () => {
    mount();
    pageshow(false);
    expect(refresh).not.toHaveBeenCalled();
    pageshow(true);
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("una sola fuente para la ventana", () => {
  it("next.config.ts usa la misma constante que el refresco", () => {
    expect(nextConfig.experimental?.staleTimes?.dynamic).toBe(ROUTER_CACHE_SECONDS);
    expect(ROUTER_CACHE_MS).toBe(ROUTER_CACHE_SECONDS * 1000);
  });

  it("la regla pura: bordes exactos de la edad de la pantalla, del tiempo oculta y del par de bfcache", () => {
    const shown = onReturnEvent(initialReturnState, "shown", 0).state;
    const hidden = onReturnEvent(shown, "hide", 1_000).state;
    expect(onReturnEvent(hidden, "visible", ROUTER_CACHE_MS - 1).refresh).toBe(false);
    expect(onReturnEvent(hidden, "visible", ROUTER_CACHE_MS).refresh).toBe(true);
    const reshown = onReturnEvent(hidden, "shown", 20_000).state;
    expect(onReturnEvent(reshown, "visible", 1_000 + ROUTER_CACHE_MS - 1).refresh).toBe(false);
    expect(onReturnEvent(reshown, "visible", 1_000 + ROUTER_CACHE_MS).refresh).toBe(true);
    const decided = onReturnEvent(hidden, "visible", 5_000).state;
    expect(onReturnEvent(decided, "pageshow-persisted", 5_000 + RETURN_PAIR_MS - 1).refresh).toBe(false);
    expect(onReturnEvent(decided, "pageshow-persisted", 5_000 + RETURN_PAIR_MS).refresh).toBe(true);
  });
});
