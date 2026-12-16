// BottomSheet: cambios de alto del contenido — capa: componentes. PR #207 (fundadores, 15 dic 2026: «cuando cambio a con una
// meta la altura cambia y todo hace salto»). Al cambiar el alto, la hoja se desplaza lo que cambió antes de pintar (el borde
// superior queda donde estaba) y vuelve a su sitio con el spring de la hoja; con movimiento reducido, nada se anima.
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BottomSheet } from "./bottom-sheet";

const state = vi.hoisted(() => ({ animate: [] as { value: { get: () => unknown }; at: unknown; to: unknown }[], reduced: false }));
vi.mock("motion/react", async (original) => {
  const actual = await original<typeof import("motion/react")>();
  return {
    ...actual,
    useReducedMotion: () => state.reduced,
    animate: (value: { get: () => unknown }, to: unknown) => { state.animate.push({ value, at: value.get(), to }); return { stop: () => {} }; },
  };
});

let observe: (() => void) | null = null;
let height = 300;
beforeEach(() => {
  state.animate = [];
  height = 300;
  vi.stubGlobal("ResizeObserver", class { constructor(callback: () => void) { observe = callback; } observe() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) { return this.classList.contains("overflow-y-auto") ? height : 0; });
});
afterEach(() => { state.reduced = false; observe = null; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const renderSheet = () => render(<BottomSheet open onOpenChange={() => {}} title="Anotar gasto" bare><p>contenido</p></BottomSheet>);

describe("BottomSheet · cambios de alto", () => {
  it("si el contenido crece 120 px, la hoja parte 120 px más abajo (el borde superior no salta) y sube a su sitio", () => {
    renderSheet();
    observe?.();
    height = 420;
    observe?.();
    expect(state.animate).toHaveLength(1);
    expect(state.animate[0]).toMatchObject({ at: 120, to: 0 });
  });

  it("si el contenido se acorta, parte más arriba y baja a su sitio", () => {
    renderSheet();
    height = 200;
    observe?.();
    expect(state.animate[0]).toMatchObject({ at: -100, to: 0 });
  });

  it("un cambio de menos de 2 px no anima nada", () => {
    renderSheet();
    height = 301;
    observe?.();
    expect(state.animate).toHaveLength(0);
  });

  it("con movimiento reducido el cambio es inmediato", () => {
    state.reduced = true;
    renderSheet();
    height = 420;
    observe?.();
    expect(state.animate).toHaveLength(0);
  });

  it("el borde inferior acompaña al teclado con una transición, salvo con movimiento reducido", () => {
    const { unmount } = renderSheet();
    expect(document.querySelector<HTMLElement>("[data-bottom-sheet]")!.style.transition).toContain("bottom 240ms");
    unmount();
    state.reduced = true;
    renderSheet();
    expect(document.querySelector<HTMLElement>("[data-bottom-sheet]")!.style.transition).toBe("");
  });
});
