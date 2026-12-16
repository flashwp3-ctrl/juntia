// BottomSheet: cambios de alto del contenido y del teclado — capa: componentes. Regresión del PR #207, en producción
// (Alejandro, PWA del iPhone 17 Pro Max, 16 dic 2026, literal: «brica la primera vez q aparece», «es como si se cerrara la
// modal y abriera la otra», «hay un salto horrible» al abrir el teclado). Antes, con 1cbee116, la hoja entera (con Guardar)
// se desplazaba lo que cambió y volvía con el spring, y el `bottom` del teclado seguía una transición CSS de 240 ms con otra
// curva. Ahora se interpola el ALTO del área de la hoja, de la medida de antes a la nueva, con el spring `sheet`
// (MOTION_SYSTEM: «Hoja + teclado, 0–320 ms, spring sheet»), y el `bottom` sube con el mismo spring. Con movimiento reducido,
// todo es inmediato. jsdom no hace layout: `offsetHeight` del área se fija a mano y `animate` de Motion se registra.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sheet as sheetSpring } from "@/lib/motion/tokens";
import { BottomSheet } from "./bottom-sheet";

type Options = { onUpdate?: (value: number) => void; onComplete?: () => void } & Record<string, unknown>;
type Call = { from: unknown; to: unknown; options: Options; motionValue: boolean };
const state = vi.hoisted(() => ({ animate: [] as Call[], reduced: false }));
vi.mock("motion/react", async (original) => {
  const actual = await original<typeof import("motion/react")>();
  return {
    ...actual,
    useReducedMotion: () => state.reduced,
    animate: (value: unknown, to: unknown, options: Options = {}) => {
      const motionValue = typeof value === "object" && value !== null && "get" in value;
      state.animate.push({ from: motionValue ? (value as { get: () => unknown }).get() : value, to, options, motionValue });
      return { stop: () => {} };
    },
  };
});

// La hoja crea más de un ResizeObserver (el alto y el control recién tocado): `observe` los llama a todos, como haría el
// navegador con un cambio de layout.
let callbacks: (() => void)[] = [];
const observe = () => { for (const callback of callbacks) callback(); };
let height = 300;
beforeEach(() => {
  state.animate = [];
  height = 300;
  callbacks = [];
  vi.stubGlobal("ResizeObserver", class { constructor(callback: () => void) { callbacks.push(callback); } observe() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) { return this.classList.contains("overflow-y-auto") ? height : 0; });
});
afterEach(() => { cleanup(); state.reduced = false; callbacks = []; vi.unstubAllGlobals(); vi.restoreAllMocks(); Reflect.deleteProperty(window, "visualViewport"); });

const renderSheet = () => render(<BottomSheet open onOpenChange={() => {}} title="Anotar gasto" bare><label htmlFor="monto">Monto</label><input id="monto" /></BottomSheet>);
const area = () => document.querySelector<HTMLElement>("[data-bottom-sheet] .overflow-y-auto")!;
const heights = () => state.animate.filter((call) => !call.motionValue);
const lifts = () => state.animate.filter((call) => call.motionValue);

describe("BottomSheet · cambios de alto: se interpola el alto, la hoja no se desplaza entera", () => {
  it("crece 120 px: el primer fotograma sigue en 300 px y el alto va de 300 a 420 con el spring de la hoja; al final, sin alto fijo", () => {
    renderSheet();
    const max = area().style.maxHeight;
    height = 420;
    observe();
    expect(heights()).toHaveLength(1);
    expect(heights()[0]).toMatchObject({ from: 300, to: 420, options: expect.objectContaining(sheetSpring) });
    // Con 1cbee116 se animaba la hoja entera (de 120 a 0), no el alto: el pie, con Guardar, bajaba y subía.
    expect(lifts()).toHaveLength(0);
    expect(area().style.height).toBe("300px");
    act(() => heights()[0].options.onUpdate!(360));
    expect(area().style.height).toBe("360px");
    act(() => heights()[0].options.onComplete!());
    expect(area().style.height).toBe("");
    expect(area().style.maxHeight).toBe(max);
  });

  it("se encoge (vuelta de «Cómo se pagó» a Anotar, Nosotros → Solo tú): el alto va de 300 a 200, sin saltos", () => {
    renderSheet();
    height = 200;
    observe();
    expect(heights()[0]).toMatchObject({ from: 300, to: 200 });
    expect(area().style.height).toBe("300px");
  });

  it("si el contenido vuelve a cambiar durante la interpolación, al terminar sigue hasta la medida nueva", () => {
    renderSheet();
    height = 420;
    observe();
    height = 480;
    observe(); // un fotograma de la propia interpolación: se ignora
    expect(heights()).toHaveLength(1);
    act(() => heights()[0].options.onComplete!());
    expect(heights()).toHaveLength(2);
    expect(heights()[1]).toMatchObject({ from: 420, to: 480 });
  });

  it("alternar varias veces (Solo tú ↔ Nosotros) no acumula alto: cada cambio va de la medida real a la nueva", () => {
    renderSheet();
    for (const [next, previous] of [[374, 300], [300, 374], [374, 300], [300, 374]]) {
      height = next;
      observe();
      expect(heights().at(-1)).toMatchObject({ from: previous, to: next });
      act(() => heights().at(-1)!.options.onComplete!());
      expect(area().style.height).toBe("");
    }
  });

  it("un cambio de menos de 2 px no anima nada", () => {
    renderSheet();
    height = 301;
    observe();
    expect(heights()).toHaveLength(0);
  });

  it("con movimiento reducido el cambio es inmediato", () => {
    state.reduced = true;
    renderSheet();
    height = 420;
    observe();
    expect(heights()).toHaveLength(0);
    expect(area().style.height).toBe("");
  });
});

describe("BottomSheet · al abrir el teclado, una sola transición", () => {
  type Listener = () => void;
  function fakeViewport() {
    const listeners = new Set<Listener>();
    const viewport = {
      height: 956, offsetTop: 0, scale: 1,
      addEventListener: (_: string, listener: Listener) => listeners.add(listener),
      removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
      set(next: number) { viewport.height = next; act(() => { for (const listener of listeners) listener(); }); },
    };
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(956);
    Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
    return viewport;
  }

  it("el borde inferior sube con el spring de la hoja (no con una transición CSS de otra curva) y el alto baja con el mismo spring", () => {
    const viewport = fakeViewport();
    height = 860;
    renderSheet();
    const sheetNode = document.querySelector<HTMLElement>("[data-bottom-sheet]")!;
    expect(sheetNode.style.bottom).toBe("0px");
    // Con 1cbee116: `transition: bottom 240ms cubic-bezier(…)`.
    expect(sheetNode.style.transition).toBe("");
    viewport.set(620); // teclado de 336 px: el alto máximo baja a 524
    height = 524;
    observe();
    // Dos interpolaciones numéricas con el mismo spring: el borde inferior (0 → 336) y el alto (860 → 524).
    expect(heights()).toHaveLength(2);
    const [lift, size] = heights();
    expect(lift).toMatchObject({ from: 0, to: 336, options: expect.objectContaining(sheetSpring) });
    expect(size).toMatchObject({ from: 860, to: 524, options: expect.objectContaining(sheetSpring) });
    expect(sheetNode.style.bottom).toBe("0px");
    // El borde superior no se mueve: lo que sube el borde inferior es lo que baja el alto, con el mismo spring.
    expect((lift.to as number) - (lift.from as number)).toBe((size.from as number) - (size.to as number));
    // Mientras tanto, el alto de antes no lo recorta el máximo nuevo.
    expect(area().style.maxHeight).toBe("none");
  });

  it("el campo enfocado se lleva a la vista una sola vez, al terminar la transición (no a mitad de camino)", () => {
    const viewport = fakeViewport();
    height = 860;
    renderSheet();
    const body = area();
    const input = screen.getByLabelText("Monto");
    input.focus();
    const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(96, 620));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(700, 756));
    vi.spyOn(screen.getByText("Monto"), "getBoundingClientRect").mockReturnValue(rect(680, 698));
    body.scrollTop = 0;
    // El teclado cambia el alto: la interpolación empieza antes de pintar (ResizeObserver) y el efecto del teclado llega después.
    height = 524;
    act(() => { viewport.height = 620; observe(); });
    viewport.set(620);
    expect(body.scrollTop).toBe(0);
    act(() => heights().find((call) => call.from === 860)!.options.onComplete!());
    // Visible hasta 620 − 12 = 608; el campo termina en 756: baja 148, una sola vez.
    expect(body.scrollTop).toBe(756 - 608);
  });

  it("con movimiento reducido el borde inferior se coloca sin transición", () => {
    state.reduced = true;
    const viewport = fakeViewport();
    renderSheet();
    viewport.set(620);
    expect(heights()).toHaveLength(0);
    expect(document.querySelector<HTMLElement>("[data-bottom-sheet]")!.style.bottom).toBe("336px");
  });
});
