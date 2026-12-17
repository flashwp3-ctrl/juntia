// BottomSheet con el teclado nativo, con un `visualViewport` simulado — capa: componentes (Vitest + RTL). Hallazgo de V3 en
// iPhone 17 Pro Max (15 dic 2026): con el teclado abierto, la parte de arriba de la hoja (el monto de Anotar) quedaba fuera
// de la vista. jsdom no hace layout: aquí se comprueba lo que la hoja escribe (bottom, alto máximo, safe area) y que lleva el
// campo enfocado a la vista; que se vea bien lo confirma el fundador en su iPhone.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BottomSheet, revealFocused, SheetDock } from "./bottom-sheet";

// Este archivo comprueba la geometría que la hoja alcanza (bottom, alto máximo, safe area): las transiciones (el spring del
// borde inferior y del alto) las fija bottom-sheet-height.test.tsx. Aquí `animate` llega directamente al valor final.
const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock("motion/react", async (original) => {
  const actual = await original<typeof import("motion/react")>();
  type Options = { onUpdate?: (value: unknown) => void; onComplete?: () => void };
  return {
    ...actual,
    useReducedMotion: () => motion.reduced,
    animate: (value: unknown, to: unknown, options: Options = {}) => {
      if (typeof value === "object" && value !== null && "set" in value) (value as { set: (next: unknown) => void }).set(to);
      else options.onUpdate?.(to);
      options.onComplete?.();
      return { stop: () => {} };
    },
  };
});

type Listener = () => void;
class FakeVisualViewport {
  height: number;
  offsetTop = 0;
  scale = 1;
  private listeners = new Set<Listener>();
  constructor(height: number) { this.height = height; }
  addEventListener(_: string, listener: Listener) { this.listeners.add(listener); }
  removeEventListener(_: string, listener: Listener) { this.listeners.delete(listener); }
  set(height: number, offsetTop: number) { this.height = height; this.offsetTop = offsetTop; act(() => { for (const listener of this.listeners) listener(); }); }
}

let viewport: FakeVisualViewport;
beforeEach(() => {
  vi.spyOn(window, "innerHeight", "get").mockReturnValue(956);
  viewport = new FakeVisualViewport(956);
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "visualViewport");
});

function sheetParts() {
  const sheet = document.querySelector<HTMLElement>("[data-bottom-sheet]")!;
  const body = screen.getByLabelText("Monto").closest<HTMLElement>(".overflow-y-auto")!;
  return { sheet, body };
}

/** `dock`: el pie fijo (sticky, como en la hoja móvil) o en el flujo (static, Anotar con el texto ampliado, M4). */
function renderSheet(dock: "sticky" | "static" = "sticky") {
  render(
    <BottomSheet open onOpenChange={() => {}} title="Anotar gasto" bare>
      <label htmlFor="monto">Monto</label>
      <input id="monto" />
      <div data-sheet-dock="" style={{ position: dock }}>
        <button type="button">Guardar</button>
      </div>
    </BottomSheet>,
  );
  return sheetParts();
}

describe("BottomSheet con el teclado (visualViewport simulado)", () => {
  it("sin teclado: apoyada abajo, alto máximo de la parada full y el safe area inferior de siempre", () => {
    const { sheet, body } = renderSheet();
    expect(sheet.style.bottom).toBe("0px");
    expect(body.style.maxHeight).toBe("min(100dvh - 96px, 860px)");
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("");
  });

  it("teclado con offsetTop 0: sobre el teclado y con el alto visible − 96; el safe area inferior queda debajo del teclado", () => {
    const { sheet, body } = renderSheet();
    viewport.set(576, 0);
    expect(sheet.style.bottom).toBe("380px");
    expect(body.style.maxHeight).toBe("min(100dvh - 476px, 480px)");
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("0px");
  });

  it("teclado con el viewport desplazado (iOS): el alto máximo sigue siendo lo visible − 96, no el layout − 96 − inset", () => {
    const { sheet, body } = renderSheet();
    viewport.set(576, 300);
    expect(sheet.style.bottom).toBe("80px");
    // Antes: calc(100dvh - 176px) = 780 px en un layout de 956, con el borde superior en y = 96 y lo visible desde y = 300.
    expect(body.style.maxHeight).toBe("min(100dvh - 176px, 480px)");
  });

  it("marca la hoja con data-keyboard mientras el teclado está abierto (M4: el resumen de Anotar se compacta)", () => {
    const { sheet } = renderSheet();
    expect(sheet.hasAttribute("data-keyboard")).toBe(false);
    viewport.set(576, 0);
    expect(sheet.hasAttribute("data-keyboard")).toBe(true);
    viewport.set(956, 0);
    expect(sheet.hasAttribute("data-keyboard")).toBe(false);
  });

  it("al cerrar el teclado vuelve a la geometría sin teclado", () => {
    const { sheet, body } = renderSheet();
    viewport.set(576, 300);
    viewport.set(956, 0);
    expect(sheet.style.bottom).toBe("0px");
    expect(body.style.maxHeight).toBe("min(100dvh - 96px, 860px)");
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("");
  });

  // Revisión de GPT del PR #207: el giro. En iOS, girar cambia el alto del layout y del viewport visual a la vez y dispara
  // `resize` en visualViewport; la hoja se recalcula con ese evento, con o sin teclado.
  const rotate = (layout: number, visible: number, offsetTop = 0) => {
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(layout);
    viewport.set(visible, offsetTop);
  };

  it("girar a horizontal sin teclado: apoyada abajo y con el alto máximo del alto visible nuevo − 96", () => {
    const { sheet, body } = renderSheet();
    rotate(440, 440);
    expect(sheet.style.bottom).toBe("0px");
    expect(body.style.maxHeight).toBe("min(100dvh - 96px, 344px)");
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("");
  });

  it("girar con el teclado abierto: en horizontal sigue sobre el teclado; de vuelta en vertical, también", () => {
    const { sheet, body } = renderSheet();
    viewport.set(576, 0);
    rotate(440, 240);
    expect(sheet.style.bottom).toBe("200px");
    expect(body.style.maxHeight).toBe("min(100dvh - 296px, 144px)");
    expect(sheet.style.getPropertyValue("--sheet-safe-bottom")).toBe("0px");
    rotate(956, 576);
    expect(sheet.style.bottom).toBe("380px");
    expect(body.style.maxHeight).toBe("min(100dvh - 476px, 480px)");
  });

  it("el cuerpo de la hoja respeta las áreas seguras laterales en horizontal", () => {
    const { body } = renderSheet();
    expect(body.className).toMatch(/pl-\[max\(1\.25rem,env\(safe-area-inset-left\)\)\]/);
    expect(body.className).toMatch(/pr-\[max\(1\.25rem,env\(safe-area-inset-right\)\)\]/);
  });
});

describe("revealFocused", () => {
  function rect(top: number, bottom: number) {
    return { top, bottom, height: bottom - top, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
  }

  it("desplaza el área de la hoja para mostrar el campo enfocado y su etiqueta, sin contar el pie fijo", () => {
    const { body } = renderSheet();
    const input = screen.getByLabelText("Monto");
    const label = screen.getByText("Monto");
    const dock = document.querySelector<HTMLElement>("[data-sheet-dock]")!;
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(400, 800));
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue(rect(700, 800));
    vi.spyOn(label, "getBoundingClientRect").mockReturnValue(rect(640, 660));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(664, 720));
    input.focus();
    body.scrollTop = 0;
    revealFocused(body);
    // Visible hasta 800 − 100 (pie) − 12 = 688: el campo termina en 720, así que baja 32.
    expect(body.scrollTop).toBe(32);
  });

  // PR #207, M4 (gestor, 16 dic 2026, opción (a)): con el texto ampliado el pie va en el flujo y no tapa nada. Un pie de 360 px
  // (el reparto completo al 200 %) restado del área de 400 dejaba el área visible por encima de su propio borde y la hoja se
  // desplazaba de más; en el flujo, el campo que ya se ve no se mueve, y uno que queda debajo sube lo justo.
  it("pie en el flujo (texto ampliado): no resta su alto, el campo visible no se mueve y uno de abajo sube lo justo", () => {
    const { body } = renderSheet("static");
    const input = screen.getByLabelText("Monto");
    const label = screen.getByText("Monto");
    const dock = document.querySelector<HTMLElement>("[data-sheet-dock]")!;
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(400, 800));
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue(rect(440, 800));
    vi.spyOn(label, "getBoundingClientRect").mockReturnValue(rect(640, 660));
    const field = vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(664, 720));
    input.focus();
    body.scrollTop = 0;
    revealFocused(body);
    expect(body.scrollTop).toBe(0);
    field.mockReturnValue(rect(780, 836));
    revealFocused(body);
    // Visible hasta 800 − 12 = 788: el campo termina en 836, así que baja 48.
    expect(body.scrollTop).toBe(48);
  });

  it("pie fijo con el mismo alto: sí lo resta (el campo queda encima del pie)", () => {
    const { body } = renderSheet("sticky");
    const input = screen.getByLabelText("Monto");
    const label = screen.getByText("Monto");
    const dock = document.querySelector<HTMLElement>("[data-sheet-dock]")!;
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(400, 800));
    vi.spyOn(dock, "getBoundingClientRect").mockReturnValue(rect(700, 800));
    vi.spyOn(label, "getBoundingClientRect").mockReturnValue(rect(640, 660));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(664, 720));
    input.focus();
    body.scrollTop = 0;
    revealFocused(body);
    expect(body.scrollTop).toBe(32);
  });

  it("sube para mostrar la etiqueta si quedó por encima del área", () => {
    const { body } = renderSheet();
    const input = screen.getByLabelText("Monto");
    const label = screen.getByText("Monto");
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(400, 800));
    vi.spyOn(label, "getBoundingClientRect").mockReturnValue(rect(380, 400));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(404, 460));
    input.focus();
    body.scrollTop = 100;
    revealFocused(body);
    expect(body.scrollTop).toBe(68);
  });

  // PR #207, M5 (pre-revisión del gestor, 16 dic 2026): con el teclado abierto, un cambio solo de offsetTop (iOS desplaza la
  // página) no devuelve la hoja al campo enfocado; abrir el teclado o cambiar el alto visible sí lo lleva a la vista.
  it("con el teclado abierto, un cambio solo de offsetTop no vuelve al campo; un cambio del alto visible sí", async () => {
    const { body } = renderSheet();
    const input = screen.getByLabelText("Monto");
    const label = screen.getByText("Monto");
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(400, 800));
    vi.spyOn(label, "getBoundingClientRect").mockReturnValue(rect(640, 660));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(664, 720));
    vi.spyOn(document.querySelector<HTMLElement>("[data-sheet-dock]")!, "getBoundingClientRect").mockReturnValue(rect(700, 800));
    viewport.set(576, 0);
    input.focus();
    await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    body.scrollTop = 0; // la persona desplazó la hoja
    viewport.set(576, 120);
    expect(body.scrollTop).toBe(0);
    viewport.set(500, 120);
    expect(body.scrollTop).toBeGreaterThan(0);
  });

  it("no mueve nada si el foco está en el pie (Guardar) o en un botón", () => {
    const { body } = renderSheet();
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(400, 800));
    screen.getByRole("button", { name: "Guardar" }).focus();
    body.scrollTop = 10;
    revealFocused(body);
    expect(body.scrollTop).toBe(10);
  });
});

// M2 del pase de Impeccable sobre 5ccaded4 (Alejandro, 17 dic 2026: «me voy con tus recoemdnaciones pero q se pruebe bien»): con
// el teclado, si el pie fijo no deja sitio para un campo con su etiqueta, la hoja lleva `data-dock-flow` y el pie vuelve al
// flujo (`in-data-[dock-flow]:!static`). El criterio (`dockInFlow`) lo fija keyboard-geometry.test.ts; aquí, que la hoja lo aplica.
describe("BottomSheet · el pie vuelve al flujo cuando el teclado no le deja sitio al campo (M2)", () => {
  function renderWithDock(dockHeight: number, layout = 956) {
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(layout);
    viewport.set(layout, 0);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute("data-sheet-dock") ? dockHeight : 0;
    });
    render(
      <BottomSheet open onOpenChange={() => {}} title="Editar presupuesto" bare>
        <label htmlFor="monto">Monto</label>
        <input id="monto" />
        <SheetDock><button type="button">Guardar</button></SheetDock>
      </BottomSheet>,
    );
    return document.querySelector<HTMLElement>("[data-bottom-sheet]")!;
  }

  it("375×667 con el teclado (área de 235 px, pie de 180): al flujo; al cerrar el teclado, fijo otra vez", () => {
    const sheet = renderWithDock(180, 667);
    expect(sheet.hasAttribute("data-dock-flow")).toBe(false);
    viewport.set(331, 0);
    expect(sheet.hasAttribute("data-dock-flow")).toBe(true);
    // El pie lleva la variante que lo saca del modo fijo.
    expect(document.querySelector("[data-sheet-dock]")!.className).toContain("in-data-[dock-flow]:!static");
    viewport.set(667, 0);
    expect(sheet.hasAttribute("data-dock-flow")).toBe(false);
  });

  it("con cinco avisos progresivos del teclado, entra una sola vez y no oscila", () => {
    const sheet = renderWithDock(180, 667);
    const states: boolean[] = [];
    for (const visible of [600, 533, 465, 398, 331]) { viewport.set(visible, 0); states.push(sheet.hasAttribute("data-dock-flow")); }
    // Sale al flujo cuando quedan menos de 120 px (465 − 96 − 180 = 189: fijo; 398 − 96 − 180 = 122: fijo; 331: al flujo).
    expect(states).toEqual([false, false, false, false, true]);
  });

  it("a 440×956 con el teclado (área de 524 px, pie de 188), el pie sigue fijo", () => {
    const sheet = renderWithDock(188, 956);
    viewport.set(620, 0);
    expect(sheet.hasAttribute("data-keyboard")).toBe(true);
    expect(sheet.hasAttribute("data-dock-flow")).toBe(false);
  });

  it("sin teclado, aunque el pie sea alto, sigue fijo", () => {
    const sheet = renderWithDock(195, 667);
    expect(sheet.hasAttribute("data-keyboard")).toBe(false);
    expect(sheet.hasAttribute("data-dock-flow")).toBe(false);
  });
});

// Revisión 2 del #213 (NIT 1; Alejandro pidió «q se pruebe bien»): con el teclado a 375 y el campo enfocado, el pie pasa al flujo y
// el campo se lleva a la vista UNA vez, sin contar el pie como tapado. Antes, el desplazamiento (un efecto pasivo) corría antes
// del render que pone `data-dock-flow`: con el pie todavía fijo, subía el campo de más (la etiqueta arriba del todo).
describe("BottomSheet · M2 con el campo enfocado: el pie al flujo y un solo desplazamiento, el justo", () => {
  const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 375, width: 375, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
  afterEach(() => { motion.reduced = false; document.getElementById("dock-css")?.remove(); });
  it.each([["sin «Reducir movimiento»", false], ["con «Reducir movimiento»", true]])("%s", (_, reduced) => {
    motion.reduced = reduced;
    // jsdom no carga Tailwind: el modo del pie, con las mismas reglas que SHEET_DOCK (fijo; en el flujo con data-dock-flow).
    const css = document.createElement("style");
    css.id = "dock-css";
    css.textContent = "[data-sheet-dock] { position: sticky } [data-dock-flow] [data-sheet-dock] { position: static }";
    document.head.appendChild(css);
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(667);
    viewport.set(667, 0);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute("data-sheet-dock") ? 180 : 0;
    });
    render(
      <BottomSheet open onOpenChange={() => {}} title="Editar presupuesto" bare>
        <label htmlFor="limite">Límite mensual</label>
        <input id="limite" />
        <SheetDock><button type="button">Guardar cambios</button></SheetDock>
      </BottomSheet>,
    );
    const body = screen.getByLabelText("Límite mensual").closest<HTMLElement>(".overflow-y-auto")!;
    const input = screen.getByLabelText("Límite mensual");
    // Con el teclado: el área de 96 a 331 (235 px) y el pie de 180 al fondo. La etiqueta y el campo, de 280 a 368.
    vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(96, 331));
    vi.spyOn(document.querySelector<HTMLElement>("[data-sheet-dock]")!, "getBoundingClientRect").mockReturnValue(rect(151, 331));
    vi.spyOn(screen.getByText("Límite mensual"), "getBoundingClientRect").mockReturnValue(rect(280, 306));
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(306, 368));
    const writes: number[] = [];
    let scroll = 0;
    Object.defineProperty(body, "scrollTop", { configurable: true, get: () => scroll, set: (value: number) => { writes.push(value); scroll = value; } });
    act(() => input.focus());
    writes.length = 0;
    viewport.set(331, 0);
    expect(document.querySelector("[data-bottom-sheet]")!.hasAttribute("data-dock-flow")).toBe(true);
    // Un solo desplazamiento de 49 px: el final del campo (368) a 12 px del borde inferior del área (331). Con el pie contado
    // como tapado eran 172 px: la etiqueta pegada arriba y el campo lejos del teclado.
    expect(writes).toEqual([49]);
  });
});
