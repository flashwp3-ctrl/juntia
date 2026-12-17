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
const state = vi.hoisted(() => ({ animate: [] as Call[], reduced: false, keepExit: false }));
vi.mock("motion/react", async (original) => {
  const actual = await original<typeof import("motion/react")>();
  const { useRef } = await import("react");
  // En jsdom la salida termina enseguida y el nodo se va. Con `keepExit`, como `AnimatePresence` en el navegador durante la
  // salida: se queda el último elemento (congelado) y los efectos de la hoja siguen corriendo con `open=false`.
  function KeepExit({ children }: { children?: import("react").ReactNode }) {
    const last = useRef(children);
    if (children) last.current = children;
    return <>{last.current}</>;
  }
  return {
    ...actual,
    AnimatePresence: (props: { children?: import("react").ReactNode }) => (state.keepExit ? <KeepExit>{props.children}</KeepExit> : <actual.AnimatePresence>{props.children}</actual.AnimatePresence>),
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
const observed = { observe: [] as Element[], unobserve: [] as Element[] };
let height = 300;
/** El máximo del área en px (jsdom no resuelve el `min(calc(…))` del máximo): el alto mínimo nunca pasa de él. */
let cap = Infinity;
beforeEach(() => {
  cap = Infinity;
  state.animate = [];
  height = 300;
  callbacks = [];
  observed.observe = [];
  observed.unobserve = [];
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { callbacks.push(callback); }
    observe(node: Element) { observed.observe.push(node); }
    unobserve(node: Element) { observed.unobserve.push(node); }
    disconnect() {}
  });
  // El área mide su contenido (`height`) o el alto fijo de la interpolación, y nunca menos que su alto mínimo: en CSS,
  // `min-height` manda sobre `height` (revisión del #210, B1: el doble anterior lo ignoraba). No modela `max-height`: jsdom
  // no resuelve el `min(calc(…))` del máximo; `cap` lo hace a mano solo para el alto mínimo, y el alto del contenido
  // (`height`) ya se fija con el máximo aplicado.
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    if (!this.classList.contains("overflow-y-auto")) return 0;
    const base = this.style.height.endsWith("px") ? parseFloat(this.style.height) : height;
    const min = /(\d+(?:\.\d+)?)px/.exec(this.style.minHeight);
    return Math.max(base, min ? Math.min(Number(min[1]), cap) : 0);
  });
});
afterEach(() => { cleanup(); Reflect.deleteProperty(HTMLElement.prototype, "setPointerCapture"); state.reduced = false; state.keepExit = false; callbacks = []; vi.unstubAllGlobals(); vi.restoreAllMocks(); Reflect.deleteProperty(window, "visualViewport"); });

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

describe("Revisión del PR 210: la retención, el máximo y el desplazamiento pendiente", () => {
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
  const Held = ({ hold = "anotar", open = true, extra = false }: { hold?: string; open?: boolean; extra?: boolean }) => (
    <BottomSheet open={open} onOpenChange={() => {}} title="Anotar gasto" bare holdKey={hold}>
      <label htmlFor="monto">Monto</label><input id="monto" />
      {extra ? <p>Pagó Sara · 50/50</p> : null}
    </BottomSheet>
  );

  it("B1 · con `holdKey`, al crecer el primer fotograma sigue en el alto de antes (el alto mínimo no lo anula) y al final se retiene el nuevo", () => {
    const { rerender } = render(<Held />);
    expect(area().style.minHeight).toContain("300px");
    height = 420;
    rerender(<Held extra />); // el render que hace crecer el contenido (Nosotros): la retención mide antes que el ResizeObserver
    observe();
    expect(heights().at(-1)).toMatchObject({ from: 300, to: 420 });
    // Con e8751857, la retención fijaba min-height: 420 px y la hoja saltaba a 420 aunque height fuera 300.
    expect(area().offsetHeight).toBe(300);
    act(() => heights().at(-1)!.options.onComplete!());
    expect(area().style.minHeight).toContain("420px");
    expect(area().offsetHeight).toBe(420);
  });

  it("B1 · con `holdKey`, al cerrar el teclado el alto crece interpolado mientras el borde baja (sin salto al alto nuevo)", () => {
    const viewport = fakeViewport();
    height = 860;
    render(<Held />);
    cap = 524;
    viewport.set(620);
    height = 524;
    observe();
    act(() => heights().find((call) => call.from === 860)!.options.onComplete!());
    act(() => heights().find((call) => call.from === 0 && call.to === 336)!.options.onComplete!());
    state.animate = [];
    // Se cierra el teclado: en el mismo layout cambian el máximo, la clave de la retención y el alto natural (860).
    cap = Infinity;
    height = 860;
    viewport.set(956);
    observe();
    expect(heights()).toEqual(expect.arrayContaining([expect.objectContaining({ from: 336, to: 0 }), expect.objectContaining({ from: 524, to: 860 })]));
    // Con e8751857: min-height 860 px y el área saltaba a 860 mientras el borde todavía bajaba.
    expect(area().offsetHeight).toBe(524);
  });

  it("N2 · si la clave de la retención cambia a mitad de la interpolación, al terminar se vuelve a fijar el alto mínimo", () => {
    const { rerender } = render(<Held />);
    height = 420;
    rerender(<Held extra />);
    observe();
    rerender(<Held hold="como-se-pago" extra />);
    expect(area().style.minHeight).toBe("");
    act(() => heights().at(-1)!.options.onComplete!());
    // Con e8751857 quedaba sin alto mínimo hasta el siguiente render.
    expect(area().style.minHeight).toContain("420px");
  });

  it("M2 · si el teclado cambia el máximo a mitad de la interpolación, el render no lo vuelve a escribir: se aplica al terminar", () => {
    const viewport = fakeViewport();
    height = 600;
    renderSheet();
    const before = area().style.maxHeight;
    height = 674;
    observe(); // Nosotros: empieza a crecer
    viewport.set(620); // y se enfoca el monto antes de que termine: el máximo baja
    // Con e8751857, el render escribía el máximo nuevo y la hoja se recortaba de golpe.
    expect(area().style.maxHeight).toBe("none");
    act(() => heights().find((call) => call.from === 600)!.options.onComplete!());
    expect(area().style.maxHeight).not.toBe("none");
    expect(area().style.maxHeight).not.toBe(before);
  });

  it("M1 · el desplazamiento pendiente se hace al terminar aunque la medida nueva no pueda interpolarse (un arrastre en curso)", async () => {
    Object.defineProperty(HTMLElement.prototype, "setPointerCapture", { configurable: true, value: () => {} });
    render(<BottomSheet open onOpenChange={() => {}} title="Anotar gasto" bare draggable><label htmlFor="monto">Monto</label><input id="monto" /></BottomSheet>);
    const body = area();
    const input = screen.getByLabelText("Monto");
    const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(96, 620));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(700, 756));
    vi.spyOn(screen.getByText("Monto"), "getBoundingClientRect").mockReturnValue(rect(680, 698));
    height = 420;
    observe();
    act(() => { input.focus(); });
    await act(() => new Promise((done) => requestAnimationFrame(() => done(null))));
    expect(body.scrollTop).toBe(0); // pendiente: se hace al terminar
    act(() => { document.querySelector("[data-sheet-handle]")!.dispatchEvent(Object.assign(new Event("pointerdown", { bubbles: true }), { button: 0, pointerId: 1, clientY: 10 })); });
    height = 480; // el contenido cambia otra vez, pero hay un arrastre: no se interpola
    act(() => heights().at(-1)!.options.onComplete!());
    // Con e8751857 quedaba pendiente (y se aplicaba a un control viejo en otra interpolación).
    expect(body.scrollTop).toBe(756 - 608);
  });

  it("N1 · al cerrar con el teclado abierto, el borde baja con el spring de la hoja (no salta a 0)", () => {
    const viewport = fakeViewport();
    const { rerender } = render(<Held />);
    viewport.set(620);
    const up = heights().find((call) => call.from === 0 && call.to === 336)!;
    act(() => { up.options.onUpdate!(336); up.options.onComplete!(); });
    state.animate = [];
    rerender(<Held open={false} />);
    expect(heights()).toEqual(expect.arrayContaining([expect.objectContaining({ from: 336, to: 0, options: expect.objectContaining(sheetSpring) })]));
  });

  // Segunda revisión del PR 210 (M1): al cerrar con el teclado, el teclado vuelve a 0 y el máximo crece; escribirlo en el
  // nodo que sale hacía saltar el borde superior unos 336 px hacia arriba mientras la hoja bajaba.
  it("al cerrar con el teclado abierto, el área que sale conserva su máximo, su alto mínimo y el borde baja con un solo spring", () => {
    state.keepExit = true;
    const viewport = fakeViewport();
    const { rerender } = render(<Held />);
    viewport.set(620);
    const node = area();
    const max = node.style.maxHeight;
    const min = node.style.minHeight;
    const up = heights().find((call) => call.from === 0 && call.to === 336)!;
    act(() => { up.options.onUpdate!(336); up.options.onComplete!(); });
    state.animate = [];
    rerender(<Held open={false} />);
    expect(node.isConnected).toBe(true);
    // La limpieza de la geometría del teclado ya volvió a 0 (un commit más): el máximo sería el de sin teclado.
    expect(node.style.maxHeight).toBe(max);
    expect(node.style.minHeight).toBe(min);
    // Un solo spring de 336 a 0: el commit del teclado a 0 no lo reinicia.
    expect(lifts().length + heights().filter((call) => call.to === 0).length).toBe(1);
  });

  it("al reabrir durante la salida, el borde queda donde va (no en un valor intermedio)", () => {
    state.keepExit = true;
    const viewport = fakeViewport();
    const { rerender } = render(<Held />);
    viewport.set(620);
    const up = heights().find((call) => call.from === 0 && call.to === 336)!;
    act(() => { up.options.onUpdate!(336); up.options.onComplete!(); });
    rerender(<Held open={false} />);
    const down = heights().find((call) => call.from === 336 && call.to === 0)!;
    act(() => down.options.onUpdate!(170));
    rerender(<Held />);
    expect(document.querySelector<HTMLElement>("[data-bottom-sheet]")!.style.bottom).toBe("0px");
  });

  it("como diálogo (al cruzar 768 px con la hoja abierta) no quedan el máximo ni el alto de la hoja", () => {
    let wide = false;
    const listeners = new Set<() => void>();
    vi.stubGlobal("matchMedia", (query: string) => ({ get matches() { return wide && query === "(min-width: 768px)"; }, media: query, addEventListener: (_: string, l: () => void) => listeners.add(l), removeEventListener: (_: string, l: () => void) => listeners.delete(l) }));
    render(<BottomSheet open onOpenChange={() => {}} title="Anotar" bare adaptive><p>Anotar</p></BottomSheet>);
    const node = area();
    expect(node.style.maxHeight).not.toBe("");
    wide = true;
    act(() => { for (const listener of listeners) listener(); });
    expect(document.querySelector("[data-modal]")).not.toBeNull();
    expect(node.style.maxHeight).toBe("");
    expect(node.style.height).toBe("");
  });

  it("N3 · el contenido reemplazado deja de observarse", async () => {
    const { rerender } = render(<BottomSheet open onOpenChange={() => {}} title="Anotar" bare><p key="a">Anotar</p></BottomSheet>);
    const first = area().firstElementChild!;
    expect(observed.observe).toContain(first);
    rerender(<BottomSheet open onOpenChange={() => {}} title="Anotar" bare><p key="b">Cómo se pagó</p></BottomSheet>);
    await act(async () => { await Promise.resolve(); });
    expect(observed.unobserve).toContain(first);
    expect(observed.observe).toContain(area().firstElementChild!);
  });
});
