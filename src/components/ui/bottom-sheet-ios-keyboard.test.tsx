// BottomSheet con el teclado de iOS, sin saltos — capa: componentes (Vitest + RTL). V3 de Alejandro (22 dic 2026), literal:
// «cuando se abre el teclado hay como unos saltos ya no tanto como antes pero ahi estan». Con dca630a2, en el arnés que
// reproduce la secuencia de iOS (docs/audits/2026-12-teclado-sin-saltos/), el borde superior subía, bajaba y volvía a subir
// (iOS desplazaba la página al enfocar y la hoja lo compensaba después), el campo llegaba a la vista de golpe al final y el
// spring de la hoja iba detrás del teclado. Esto NO es un iPhone: jsdom con el agente de usuario de iOS y un `visualViewport`
// simulado. Comprueba lo que la hoja hace; que se vea bien lo confirma el fundador en su iPhone.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keyboard as keyboardTween, sheet as sheetSpring } from "@/lib/motion/tokens";
import { BottomSheet } from "./bottom-sheet";

type Options = { onUpdate?: (value: number) => void; onComplete?: () => void } & Record<string, unknown>;
type Call = { from: unknown; to: unknown; options: Options };
const state = vi.hoisted(() => ({ animate: [] as Call[], reduced: false }));
vi.mock("motion/react", async (original) => {
  const actual = await original<typeof import("motion/react")>();
  return {
    ...actual,
    useReducedMotion: () => state.reduced,
    // Se registra y no avanza solo: cada prueba mueve los cuadros a mano.
    animate: (value: unknown, to: unknown, options: Options = {}) => {
      const motionValue = typeof value === "object" && value !== null && "get" in value;
      if (!motionValue) state.animate.push({ from: value, to, options });
      return { stop: () => {} };
    },
  };
});

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const LAYOUT = 956;

type Listener = () => void;
const listeners = new Set<Listener>();
const viewport = {
  height: LAYOUT, offsetTop: 0, scale: 1, width: undefined as number | undefined,
  addEventListener: (_: string, listener: Listener) => listeners.add(listener),
  removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
  set(next: number) { viewport.height = next; act(() => { for (const listener of listeners) listener(); }); },
};
let callbacks: (() => void)[] = [];
let height = 300;

let userAgent = IPHONE;
beforeEach(() => {
  userAgent = IPHONE;
  state.animate = [];
  state.reduced = false;
  height = 300;
  callbacks = [];
  listeners.clear();
  viewport.height = LAYOUT;
  viewport.offsetTop = 0;
  viewport.width = undefined;
  localStorage.clear();
  vi.spyOn(navigator, "userAgent", "get").mockImplementation(() => userAgent);
  vi.spyOn(window, "innerHeight", "get").mockReturnValue(LAYOUT);
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { callbacks.push(callback); }
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    if (!this.classList.contains("overflow-y-auto")) return 0;
    // Sin alto fijo, el contenido no pasa del máximo que la hoja escribió (como en bottom-sheet-height.test.tsx).
    const written = /, (\d+(?:\.\d+)?)px\)$/.exec(this.style.maxHeight);
    return this.style.height.endsWith("px") ? parseFloat(this.style.height) : written ? Math.min(height, Number(written[1])) : height;
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "visualViewport");
});

/** La memoria que deja una apertura anterior del teclado en este dispositivo (jsdom: 1024 px de ancho). */
const remember = (text: number, num = text - 45) => localStorage.setItem("juntia:teclado", JSON.stringify({ [`${window.innerWidth}x${LAYOUT}|text`]: text, [`${window.innerWidth}x${LAYOUT}|num`]: num }));
/** Lleva hasta el final la última subida hacia `to`. */
const complete = (to: number) => { const call = state.animate.findLast((entry) => entry.to === to)!; act(() => { call.options.onUpdate!(to); call.options.onComplete!(); }); };
const memory = () => JSON.parse(localStorage.getItem("juntia:teclado") ?? "{}") as Record<string, number>;

function renderSheet() {
  render(
    <BottomSheet open onOpenChange={() => {}} title="Anotar gasto" bare>
      <label htmlFor="monto">Monto</label>
      <input id="monto" inputMode="decimal" />
      <label htmlFor="descripcion">Descripción</label>
      <input id="descripcion" />
      <label htmlFor="fecha">Fecha</label>
      <input id="fecha" type="date" />
      <button type="button">Guardar</button>
    </BottomSheet>,
  );
  const sheet = document.querySelector<HTMLElement>("[data-bottom-sheet]")!;
  const body = document.querySelector<HTMLElement>("[data-bottom-sheet] .overflow-y-auto")!;
  return { sheet, body };
}

/** Un evento táctil en `element`, con un dedo en (x, y). */
function touch(element: Element, type: "touchstart" | "touchmove" | "touchend", x = 20, y = 20) {
  const event = new Event(type, { bubbles: true });
  Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : [{ clientX: x, clientY: y }] });
  act(() => { element.dispatchEvent(event); });
}
/** Un toque en `field`, como en iOS: `pointerdown` (táctil), `touchstart`, `touchend`, el foco y el `click`. Un campo ya
 *  enfocado no recibe `focus`. */
function tap(field: HTMLElement) {
  const down = new Event("pointerdown", { bubbles: true });
  Object.defineProperty(down, "pointerType", { value: "touch" });
  act(() => { field.dispatchEvent(down); });
  touch(field, "touchstart");
  touch(field, "touchend");
  act(() => field.focus());
  act(() => { fireEvent.click(field); });
}
const KEY_TEXT = () => `${window.innerWidth}x${LAYOUT}|text`;
const KEY_NUM = () => `${window.innerWidth}x${LAYOUT}|num`;
const lifts = (to: number) => state.animate.filter((call) => call.to === to);

describe("BottomSheet · iOS: la página no se desplaza al enfocar (React Aria, usePreventScroll)", () => {
  it("al pasar el foco a otro campo de la hoja, se vuelve a enfocar con preventScroll durante el blur del anterior", () => {
    renderSheet();
    const amount = screen.getByLabelText("Monto");
    const description = screen.getByLabelText("Descripción");
    act(() => amount.focus());
    const focus = vi.spyOn(description, "focus");
    act(() => { fireEvent.blur(amount, { relatedTarget: description }); });
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("con «Listo» (el foco sale sin destino), el foco pasa a la hoja sin desplazar: el próximo toque vuelve a ser un cambio de foco", async () => {
    const { sheet } = renderSheet();
    const amount = screen.getByLabelText("Monto");
    act(() => amount.focus());
    const focus = vi.spyOn(sheet, "focus");
    act(() => amount.blur());
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(sheet);
  });

  it("en Android no hace nada de esto (sin cambios)", () => {
    userAgent = ANDROID;
    renderSheet();
    const amount = screen.getByLabelText("Monto");
    const description = screen.getByLabelText("Descripción");
    act(() => amount.focus());
    const focus = vi.spyOn(description, "focus");
    act(() => { fireEvent.blur(amount, { relatedTarget: description }); });
    expect(focus).not.toHaveBeenCalled();
  });
});

describe("BottomSheet · iOS: la hoja sube al tocar el campo, con el último alto de teclado medido", () => {
  it("con una medida anterior, el borde inferior empieza a subir antes de que iOS avise del teclado (un solo movimiento, el tween del teclado)", () => {
    remember(336);
    renderSheet();
    tap(screen.getByLabelText("Descripción"));
    // Ningún evento del viewport todavía: la hoja ya va hacia 336 px.
    expect(viewport.height).toBe(LAYOUT);
    const lift = state.animate.find((call) => call.to === 336);
    expect(lift).toBeDefined();
    expect(lift!.options).toMatchObject(keyboardTween);
    // Llega la medida real, igual a la recordada: no hay un segundo movimiento.
    const before = state.animate.length;
    viewport.set(LAYOUT - 336);
    expect(state.animate.slice(before).filter((call) => call.to !== lift!.to)).toHaveLength(0);
  });

  it("el teclado numérico se recuerda aparte del de texto", () => {
    remember(336, 291);
    renderSheet();
    tap(screen.getByLabelText("Monto"));
    expect(state.animate.some((call) => call.to === 291)).toBe(true);
  });

  it("si el teclado real es más alto, manda la medida real y se recuerda", () => {
    remember(300);
    renderSheet();
    tap(screen.getByLabelText("Descripción"));
    viewport.set(LAYOUT - 346);
    expect(state.animate.at(-1)!.to).toBe(346);
    expect(memory()[`${window.innerWidth}x${LAYOUT}|text`]).toBe(346);
  });

  it("si llega primero una medida menor (sin la barra de sugerencias), la hoja no baja: espera la medida completa", () => {
    remember(336);
    renderSheet();
    tap(screen.getByLabelText("Descripción"));
    viewport.set(LAYOUT - 292);
    expect(state.animate.some((call) => call.to === 292)).toBe(false);
    viewport.set(LAYOUT - 336);
    expect(state.animate.some((call) => call.to === 292)).toBe(false);
  });

  it("sin teclado en 600 ms (un teclado físico), la hoja vuelve a bajar y la próxima vez no se anticipa", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    remember(336);
    renderSheet();
    const description = screen.getByLabelText("Descripción");
    tap(description);
    expect(state.animate.some((call) => call.to === 336)).toBe(true);
    complete(336);
    act(() => { vi.advanceTimersByTime(600); });
    expect(state.animate.at(-1)!.to).toBe(0);
    expect(memory()[`${window.innerWidth}x${LAYOUT}|text`]).toBe(0);
    state.animate = [];
    act(() => description.blur());
    tap(description);
    act(() => { vi.advanceTimersByTime(800); });
    expect(state.animate.filter((call) => call.to !== 0)).toHaveLength(0);
  });

  it("la primera vez (sin medida) no se anticipa: la hoja sube con el aviso del teclado, y la medida se recuerda", () => {
    renderSheet();
    tap(screen.getByLabelText("Descripción"));
    expect(state.animate.filter((call) => call.to !== 0)).toHaveLength(0);
    viewport.set(LAYOUT - 336);
    expect(state.animate.at(-1)!.to).toBe(336);
    expect(memory()[`${window.innerWidth}x${LAYOUT}|text`]).toBe(336);
  });

  it("sin toque (el foco al abrir la hoja) no se anticipa: en iOS ese foco no abre el teclado", () => {
    remember(336);
    renderSheet();
    const description = screen.getByLabelText("Descripción");
    act(() => description.focus());
    act(() => { fireEvent.click(description); });
    expect(state.animate.filter((call) => call.to !== 0)).toHaveLength(0);
  });

  it("un selector de fecha no anticipa el alto del teclado", () => {
    remember(336);
    renderSheet();
    tap(screen.getByLabelText("Fecha"));
    expect(state.animate.filter((call) => call.to !== 0)).toHaveLength(0);
  });

  it("si el foco sale del campo antes de que llegue el teclado, la hoja deja de esperarlo y baja", () => {
    remember(336);
    renderSheet();
    const description = screen.getByLabelText("Descripción");
    tap(description);
    expect(state.animate.some((call) => call.to === 336)).toBe(true);
    complete(336);
    act(() => { fireEvent.blur(description, { relatedTarget: screen.getByRole("button", { name: "Guardar" }) }); });
    expect(state.animate.at(-1)!.to).toBe(0);
  });

  it("en Android y escritorio no se anticipa y el borde sigue con el spring de la hoja (sin cambios)", () => {
    userAgent = ANDROID;
    remember(336);
    renderSheet();
    tap(screen.getByLabelText("Descripción"));
    expect(state.animate.filter((call) => call.to !== 0)).toHaveLength(0);
    viewport.set(LAYOUT - 336);
    expect(state.animate.at(-1)).toMatchObject({ to: 336, options: expect.objectContaining(sheetSpring) });
  });
});

describe("BottomSheet · iOS: el campo llega a la vista con el mismo movimiento, no al final", () => {
  it("el área se desplaza durante la subida del borde, a la par, y termina con el campo a la vista", () => {
    height = 860;
    const { body } = renderSheet();
    const input = screen.getByLabelText("Descripción");
    act(() => input.focus());
    const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(96, 956));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(700, 756));
    vi.spyOn(screen.getByText("Descripción"), "getBoundingClientRect").mockReturnValue(rect(680, 698));
    vi.spyOn(body, "scrollHeight", "get").mockReturnValue(2000);
    body.scrollTop = 0;
    // El teclado: el borde sube y el alto máximo baja a 620 − 96 = 524 (el alto va enganchado al borde).
    viewport.set(620);
    const lift = state.animate.find((call) => call.from === 0 && call.to === 336)!;
    expect(lift).toBeDefined();
    // Visible hasta 524 − 12 = 512 desde el borde del área (en 96): el campo termina en 756 − 96 = 660, baja 148.
    act(() => lift.options.onUpdate!(168));
    expect(body.scrollTop).toBeCloseTo(74, 0);
    act(() => lift.options.onUpdate!(336));
    expect(body.scrollTop).toBeCloseTo(148, 0);
    act(() => lift.options.onComplete!());
    expect(body.scrollTop).toBeCloseTo(148, 0);
  });

  it("si la persona desplaza el área durante el movimiento, la hoja deja de escribir el desplazamiento (no pelea con el dedo)", () => {
    height = 860;
    const { body } = renderSheet();
    const input = screen.getByLabelText("Descripción");
    act(() => input.focus());
    const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(96, 956));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(700, 756));
    vi.spyOn(screen.getByText("Descripción"), "getBoundingClientRect").mockReturnValue(rect(680, 698));
    vi.spyOn(body, "scrollHeight", "get").mockReturnValue(2000);
    body.scrollTop = 0;
    viewport.set(620);
    const lift = state.animate.find((call) => call.from === 0 && call.to === 336)!;
    act(() => lift.options.onUpdate!(168));
    expect(body.scrollTop).toBeCloseTo(74, 0);
    body.scrollTop = 20; // el dedo
    act(() => lift.options.onUpdate!(336));
    act(() => lift.options.onComplete!());
    expect(body.scrollTop).toBe(20);
  });
});

// Revisión independiente del PR 217 sobre fcc9a310. Las de los tres MAYOR fallan con fcc9a310.
describe("BottomSheet · iOS: revisión del PR 217", () => {
  it("MAYOR 1 · deslizar desde el campo ya enfocado (sin click) no levanta la hoja", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    remember(336, 291);
    renderSheet();
    const amount = screen.getByLabelText("Monto");
    act(() => amount.focus());
    touch(amount, "touchstart", 20, 20);
    touch(amount, "touchmove", 20, 80);
    touch(amount, "touchend");
    act(() => { vi.advanceTimersByTime(800); });
    expect(state.animate.filter((call) => call.to !== 0)).toHaveLength(0);
    expect(memory()[KEY_NUM()]).toBe(291);
  });

  it("MAYOR 1 · tocar el campo ya enfocado sí levanta la hoja (con el click del toque)", () => {
    remember(336, 291);
    renderSheet();
    const amount = screen.getByLabelText("Monto");
    act(() => amount.focus());
    tap(amount);
    expect(lifts(291)).toHaveLength(1);
  });

  it("MAYOR 2 · con el acceso a localStorage bloqueado (el getter lanza), la hoja sube igual con el teclado", () => {
    const own = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => { throw new DOMException("bloqueado", "SecurityError"); } });
    try {
      renderSheet();
      tap(screen.getByLabelText("Descripción"));
      viewport.set(LAYOUT - 336);
      expect(lifts(336)).toHaveLength(1);
    } finally {
      if (own) Object.defineProperty(globalThis, "localStorage", own);
      else Reflect.deleteProperty(globalThis, "localStorage");
    }
  });

  it("MAYOR 3 · un alto guardado imposible (900 en 956) no se usa", () => {
    remember(900);
    renderSheet();
    tap(screen.getByLabelText("Descripción"));
    expect(lifts(900)).toHaveLength(0);
  });

  it("MAYOR 3 · una medida imposible no se guarda", () => {
    renderSheet();
    tap(screen.getByLabelText("Descripción"));
    viewport.set(LAYOUT - 800);
    expect(memory()[KEY_TEXT()]).toBeUndefined();
  });

  it("MAYOR 3 · a mitad de un giro (el viewport visual con otro ancho) no se guarda", () => {
    renderSheet();
    tap(screen.getByLabelText("Descripción"));
    viewport.width = 600;
    viewport.set(LAYOUT - 336);
    expect(memory()[KEY_TEXT()]).toBeUndefined();
    viewport.width = window.innerWidth;
    viewport.set(LAYOUT - 337);
    expect(memory()[KEY_TEXT()]).toBe(337);
  });

  it("un botón tocado que después enfoca un campo (Guardar con errores) no anticipa", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    remember(336);
    renderSheet();
    const save = screen.getByRole("button", { name: "Guardar" });
    const description = screen.getByLabelText("Descripción");
    const down = new Event("pointerdown", { bubbles: true });
    Object.defineProperty(down, "pointerType", { value: "touch" });
    act(() => { save.dispatchEvent(down); });
    touch(save, "touchstart");
    touch(save, "touchend");
    act(() => description.focus());
    act(() => { fireEvent.click(save); });
    act(() => { vi.advanceTimersByTime(300); });
    expect(lifts(336)).toHaveLength(0);
  });

  it("de texto a numérico antes de que llegue el teclado: la medida se guarda con la clave del campo de ahora", () => {
    remember(336, 291);
    renderSheet();
    const description = screen.getByLabelText("Descripción");
    const amount = screen.getByLabelText("Monto");
    tap(description);
    act(() => { fireEvent.blur(description, { relatedTarget: amount }); });
    act(() => amount.focus());
    viewport.set(LAYOUT - 340);
    expect(memory()[KEY_NUM()]).toBe(340);
    expect(memory()[KEY_TEXT()]).toBe(336);
  });

  it("con «Reducir movimiento», la anticipación coloca la hoja de una vez, sin animación", () => {
    state.reduced = true;
    remember(336);
    const { sheet } = renderSheet();
    tap(screen.getByLabelText("Descripción"));
    expect(state.animate).toHaveLength(0);
    expect(sheet.style.bottom).toBe("336px");
  });

  it("al cruzar 768 px (pasa a diálogo) con la anticipación pendiente, deja de esperar el teclado: no guarda 0", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let wide = false;
    const media = new Set<() => void>();
    vi.stubGlobal("matchMedia", (query: string) => ({ get matches() { return wide && query === "(min-width: 768px)"; }, media: query, addEventListener: (_: string, l: () => void) => media.add(l), removeEventListener: (_: string, l: () => void) => media.delete(l) }));
    remember(336);
    render(<BottomSheet open onOpenChange={() => {}} title="Anotar" bare adaptive><label htmlFor="d">Descripción</label><input id="d" /></BottomSheet>);
    tap(screen.getByLabelText("Descripción"));
    expect(lifts(336)).toHaveLength(1);
    wide = true;
    act(() => { for (const listener of media) listener(); });
    expect(document.querySelector("[data-modal]")).not.toBeNull();
    act(() => { vi.advanceTimersByTime(800); });
    expect(memory()[KEY_TEXT()]).toBe(336);
  });

  it("al cerrar la hoja con la anticipación pendiente, no queda nada esperando: no guarda 0", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    remember(336);
    const ui = (open: boolean) => <BottomSheet open={open} onOpenChange={() => {}} title="Anotar" bare><label htmlFor="d">Descripción</label><input id="d" /></BottomSheet>;
    const { rerender } = render(ui(true));
    tap(screen.getByLabelText("Descripción"));
    expect(lifts(336)).toHaveLength(1);
    rerender(ui(false));
    act(() => { vi.advanceTimersByTime(800); });
    expect(memory()[KEY_TEXT()]).toBe(336);
  });
});

/** Una curva cubic-bezier(x1, y1, x2, y2) evaluada en x (0–1). */
function bezier([x1, y1, x2, y2]: readonly number[], x: number) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 50; i++) { const t = (lo + hi) / 2; const bx = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3; if (bx < x) lo = t; else hi = t; }
  const t = (lo + hi) / 2;
  return 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3;
}

describe("BottomSheet · iOS: prueba en el iPhone del 22 dic 2026 («el boton de cerrar la hoja llega tarde»)", () => {
  it("desde el segundo cuadro, el borde va a la par o por delante del teclado (la curva 7 de UIKit aproximada, 250 ms)", () => {
    // Apple no publica la curva del teclado; la aproximación de los foros de desarrolladores de Apple es
    // cubic-bezier(.38, .7, .125, 1) en 0,25 s. Con adc649d5 (ease-out cúbica en 250 ms) la hoja iba detrás desde los ~60 ms.
    const reference = [0.38, 0.7, 0.125, 1] as const;
    const lag: number[] = [];
    for (let ms = 33; ms <= 250; ms += 1) {
      const sheet = bezier(keyboardTween.ease, Math.min(1, ms / (keyboardTween.duration * 1000)));
      const keyboard = bezier(reference, ms / 250);
      if (sheet < keyboard - 0.005) lag.push(ms);
    }
    expect(lag).toEqual([]);
  });

  it("el área segura inferior baja con el borde, sin saltar a 0 en el primer cuadro, y queda en 0 al terminar", () => {
    const { sheet } = renderSheet();
    viewport.set(LAYOUT - 336);
    const lift = lifts(336).at(-1)!;
    // Con adc649d5, el render la ponía en 0 de golpe: el pie bajaba los 34 px del área segura hacia el teclado que subía.
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("calc(env(safe-area-inset-bottom) * 1.000)");
    act(() => lift.options.onUpdate!(168));
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("calc(env(safe-area-inset-bottom) * 0.500)");
    complete(336);
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("0px");
    // Al cerrar el teclado, vuelve con el borde y al final queda la de siempre.
    viewport.set(LAYOUT);
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("calc(env(safe-area-inset-bottom) * 0.000)");
    complete(0);
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("");
  });

  it("en Android, el área segura pasa a 0 con el teclado como siempre (sin cambios)", () => {
    userAgent = ANDROID;
    const { sheet } = renderSheet();
    viewport.set(LAYOUT - 336);
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("0px");
  });

  it("sube en 200 ms (la B, elegida en el iPhone: «Mejor la B»)", () => {
    renderSheet();
    viewport.set(LAYOUT - 336);
    expect(lifts(336).at(-1)!.options).toMatchObject({ duration: 0.2, ease: keyboardTween.ease });
  });
});

/** El teclado de texto abierto y la hoja ya sobre él, con el foco en la descripción. */
function withKeyboard() {
  const ui = renderSheet();
  const description = screen.getByLabelText("Descripción");
  act(() => description.focus());
  viewport.set(LAYOUT - 336);
  complete(336);
  state.animate = [];
  return { ...ui, description };
}
const flush = () => act(async () => {});

describe("BottomSheet · iOS: al cerrar el teclado, la hoja baja con él («el boton tarda en llegar abajo», 22 dic 2026)", () => {
  it("con «Listo» (el foco sale sin destino), la hoja empieza a bajar ya, sin esperar el aviso de iOS, y el aviso no la mueve otra vez", async () => {
    const { description } = withKeyboard();
    act(() => description.blur());
    await flush();
    // Con adc649d5 la hoja esperaba el `resize` del viewport visual.
    expect(lifts(0)).toHaveLength(1);
    expect(lifts(0)[0].options).toMatchObject({ duration: 0.2 });
    viewport.set(LAYOUT);
    expect(lifts(0)).toHaveLength(1);
    expect(state.animate).toHaveLength(1);
  });

  it("si en 600 ms el teclado sigue ahí, la hoja vuelve a subir sobre él (no queda tapada)", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { description } = withKeyboard();
    act(() => description.blur());
    await flush();
    expect(lifts(0)).toHaveLength(1);
    // A mitad de la bajada.
    act(() => lifts(0)[0].options.onUpdate!(200));
    act(() => { vi.advanceTimersByTime(650); });
    expect(state.animate.at(-1)!.to).toBe(336);
  });

  it("pasar de un campo a otro no baja la hoja", async () => {
    const { description } = withKeyboard();
    const amount = screen.getByLabelText("Monto");
    act(() => { fireEvent.blur(description, { relatedTarget: amount }); });
    await flush();
    expect(lifts(0)).toHaveLength(0);
  });

  it("con un toque en la hoja en curso (el botón o el segmentado con el teclado abierto) no se anticipa: el click no cae en otro control", async () => {
    const { description } = withKeyboard();
    touch(screen.getByRole("button", { name: "Guardar" }), "touchstart");
    act(() => description.blur());
    await flush();
    expect(lifts(0)).toHaveLength(0);
    // Espera el aviso de iOS, como antes.
    viewport.set(LAYOUT);
    expect(lifts(0)).toHaveLength(1);
  });

  it("al cerrar la hoja con el teclado abierto (PR 213), el blur del campo no anticipa: la hoja baja con su spring", async () => {
    const ui = (open: boolean) => <BottomSheet open={open} onOpenChange={() => {}} title="Anotar" bare><label htmlFor="d">Descripción</label><input id="d" /></BottomSheet>;
    const { rerender } = render(ui(true));
    const field = screen.getByLabelText("Descripción");
    act(() => field.focus());
    viewport.set(LAYOUT - 336);
    complete(336);
    state.animate = [];
    rerender(ui(false));
    act(() => field.blur());
    await flush();
    expect(lifts(0)).toHaveLength(1);
    expect(lifts(0)[0].options).toMatchObject(sheetSpring);
  });

  it("en Android no se anticipa el cierre (sin cambios)", async () => {
    userAgent = ANDROID;
    const { description } = withKeyboard();
    act(() => description.blur());
    await flush();
    expect(lifts(0)).toHaveLength(0);
  });
});

describe("BottomSheet · iOS: el pie se mueve con la hoja, sin depender de `sticky` («pasa siempre, también las siguientes veces», iPhone 17 Pro Max)", () => {
  function renderDocked() {
    render(
      <BottomSheet open onOpenChange={() => {}} title="Prueba" bare>
        <label htmlFor="nota">Nota</label>
        <input id="nota" />
        <div data-sheet-dock="" style={{ position: "sticky" }}><button type="button">Cerrar la hoja</button></div>
      </BottomSheet>,
    );
    const dock = document.querySelector<HTMLElement>("[data-sheet-dock]")!;
    const area = document.querySelector<HTMLElement>("[data-bottom-sheet] .overflow-y-auto")!;
    // El área visible acaba en 500 px; el pie, en su sitio del flujo, en 560.
    Object.defineProperty(area, "clientHeight", { configurable: true, value: 400 });
    vi.spyOn(area, "getBoundingClientRect").mockReturnValue({ top: 100, bottom: 500 } as DOMRect);
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue({ top: 500, bottom: 560 } as DOMRect);
    return { dock };
  }

  it("durante el movimiento queda relative y llevado al fondo visible del área, cuadro a cuadro; al terminar vuelve a sticky", async () => {
    const { dock } = renderDocked();
    viewport.set(LAYOUT - 336);
    await flush();
    // Con adc649d5 seguía siendo sticky durante todo el movimiento.
    expect(dock.style.position).toBe("relative");
    expect(dock.style.translate).toBe("0 -60px");
    act(() => lifts(336).at(-1)!.options.onUpdate!(168));
    expect(dock.style.translate).toBe("0 -60px");
    complete(336);
    expect(dock.style.position).toBe("");
    expect(dock.style.translate).toBe("");
  });

  it("en Android el pie no se toca (sin cambios)", async () => {
    userAgent = ANDROID;
    const { dock } = renderDocked();
    viewport.set(LAYOUT - 336);
    await flush();
    expect(dock.style.position).toBe("sticky");
    expect(dock.style.translate).toBe("");
  });
});

// Segunda revisión independiente del PR 217 (sobre d40ed23e). El BLOQUEA, el MAYOR y los NIT fallan con d40ed23e.
describe("BottomSheet · iOS: segunda revisión del PR 217", () => {
  const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
  function renderWithDock(dockKey = "a") {
    const ui = (key: string) => (
      <BottomSheet open onOpenChange={() => {}} title="Prueba" bare>
        <label htmlFor="nota">Nota</label>
        <input id="nota" />
        <div key={key} data-sheet-dock="" data-version={key} style={{ position: "sticky" }}><button type="button">Cerrar la hoja</button></div>
      </BottomSheet>
    );
    const result = render(ui(dockKey));
    const body = document.querySelector<HTMLElement>("[data-bottom-sheet] .overflow-y-auto")!;
    const sheet = document.querySelector<HTMLElement>("[data-bottom-sheet]")!;
    return { body, sheet, rerender: (key: string) => result.rerender(ui(key)) };
  }

  it("BLOQUEA · el campo termina por encima del pie, también con el pie fijado durante el movimiento (no debajo)", async () => {
    height = 860;
    const { body } = renderWithDock();
    const input = screen.getByLabelText("Nota");
    act(() => input.focus());
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(96, 956));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(700, 756));
    vi.spyOn(screen.getByText("Nota"), "getBoundingClientRect").mockReturnValue(rect(680, 698));
    vi.spyOn(document.querySelector<HTMLElement>("[data-sheet-dock]")!, "getBoundingClientRect").mockReturnValue(rect(868, 956));
    vi.spyOn(body, "scrollHeight", "get").mockReturnValue(2000);
    body.scrollTop = 0;
    viewport.set(620);
    // El pie se fija (relative) antes del primer cuadro; el desplazamiento se calcula en el primer cuadro.
    await flush();
    expect(document.querySelector<HTMLElement>("[data-sheet-dock]")!.style.position).toBe("relative");
    const lift = lifts(336).at(-1)!;
    act(() => lift.options.onUpdate!(168));
    act(() => lift.options.onUpdate!(336));
    act(() => lift.options.onComplete!());
    // Visible hasta 524 − 12 = 512, menos los 88 px del pie: el campo (660 desde el borde del área) baja 148 + 88 = 236.
    // Con d40ed23e el pie fijado no contaba y bajaba 148: el campo quedaba detrás del pie.
    expect(body.scrollTop).toBeCloseTo(236, 0);
  });

  it("MAYOR · el pie se mide con el área segura final para pasar al flujo (no con los 34 px que lleva al empezar)", () => {
    // 620 de visible − 96 − 398 de pie = 126 px libres: el pie sigue fijo. Con los 34 px del área segura, 92: pasaba al flujo y,
    // con la histéresis (136), se quedaba ahí.
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute("data-sheet-dock")) {
        const safe = this.closest<HTMLElement>("[data-bottom-sheet]")?.style.getPropertyValue("--sheet-safe-bottom") ?? "";
        return 398 + (safe === "0px" ? 0 : 34);
      }
      return this.classList.contains("overflow-y-auto") ? height : 0;
    });
    const { sheet } = renderWithDock();
    act(() => screen.getByLabelText("Nota").focus());
    viewport.set(620);
    expect(sheet.hasAttribute("data-dock-flow")).toBe(false);
    complete(336);
    expect(sheet.hasAttribute("data-dock-flow")).toBe(false);
  });

  it("NIT · una animación interrumpida no deja el área segura a medias si la siguiente sale sin animar («Reducir movimiento»)", () => {
    const { sheet } = renderWithDock();
    viewport.set(LAYOUT - 336);
    act(() => lifts(336).at(-1)!.options.onUpdate!(168));
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("calc(env(safe-area-inset-bottom) * 0.500)");
    state.reduced = true;
    viewport.set(LAYOUT - 290);
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("0px");
  });

  it("NIT · de un teclado a otro (336 → 290), el área segura sigue en 0: no salta al terminar", () => {
    const { sheet } = renderWithDock();
    viewport.set(LAYOUT - 336);
    complete(336);
    viewport.set(LAYOUT - 290);
    const lift = lifts(290).at(-1)!;
    act(() => lift.options.onUpdate!(313));
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("calc(env(safe-area-inset-bottom) * 0.000)");
  });

  it("NIT · «Listo» y enseguida otro campo, sin medida guardada: la hoja vuelve sobre el teclado sin esperar el plazo", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { description } = withKeyboard();
    localStorage.clear();
    act(() => description.blur());
    await flush();
    act(() => lifts(0)[0].options.onUpdate!(200));
    // iOS no llegó a esconder el teclado: el foco vuelve a un campo y el teclado sigue.
    tap(screen.getByLabelText("Monto"));
    expect(state.animate.at(-1)!.to).toBe(336);
  });

  it("revisión de 7456bad1 · con la hoja al fondo, medir con el área segura final no recorta el desplazamiento (no baja 34 px)", async () => {
    const { body, sheet } = renderWithDock();
    // jsdom no recorta `scrollTop`: aquí sí, como el navegador. Sin el área segura, el contenido es 34 px más corto.
    let top = 0;
    const max = () => (sheet.style.getPropertyValue("--sheet-safe-bottom") === "0px" ? 300 : 334);
    Object.defineProperty(body, "scrollTop", { configurable: true, get: () => (top = Math.min(top, max())), set: (value: number) => { top = Math.max(0, Math.min(value, max())); } });
    // Sin campo enfocado (el foco al abrir lo llevaría a la vista, y jsdom no tiene geometría): solo cuenta la medida del pie.
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await act(async () => { await new Promise((resolve) => requestAnimationFrame(() => resolve(null))); });
    // Medir el pie obliga al navegador a maquetar, y ahí recorta: aquí, leyendo `scrollTop`.
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute("data-sheet-dock")) { void body.scrollTop; return 80; }
      return this.classList.contains("overflow-y-auto") ? height : 0;
    });
    body.scrollTop = 334;
    viewport.set(LAYOUT - 336);
    await flush();
    // Con 7456bad1 quedaba en 300: el contenido bajaba 34 px en el primer cuadro y después volvía a subir.
    expect(body.scrollTop).toBe(334);
  });

  it("NIT · si el pie se sustituye a mitad del movimiento, el nuevo también se fija", async () => {
    const { rerender } = renderWithDock("a");
    viewport.set(LAYOUT - 336);
    await flush();
    expect(document.querySelector<HTMLElement>("[data-sheet-dock]")!.style.position).toBe("relative");
    rerender("b");
    act(() => lifts(336).at(-1)!.options.onUpdate!(168));
    const dock = document.querySelector<HTMLElement>("[data-sheet-dock]")!;
    expect(dock.dataset.version).toBe("b");
    expect(dock.style.position).toBe("relative");
    complete(336);
    expect(dock.style.position).toBe("");
  });
});
