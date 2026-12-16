// BottomSheet: el control recién tocado no queda tapado cuando el pie crece — capa: componentes (Vitest + RTL).
// Regresión del PR #207, en producción (Alejandro, iPhone 17 Pro Max, PWA, 16 dic 2026, literal: «cuando en la bottomsheet
// de anotar cambio entre solo tu y nosotros aparece lo del pago 50 y 50 y se tapan el switch de tu y nosotros»). Con la hoja
// en su alto máximo, tocar Nosotros hace crecer el pie fijo (aparece el resumen del reparto, B1) y el pie tapaba el selector,
// que está justo encima. jsdom no hace layout: los rectángulos se fijan a mano con las medidas del arnés a 390 × 844 con el
// teclado (área 96–508, pie de 80 a 154 px, selector de 44 px justo encima del pie). En iOS tocar un botón no lo enfoca, así
// que aquí nada se enfoca: la hoja tiene que recordar el toque, no el foco.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BottomSheet } from "./bottom-sheet";

let callbacks: (() => void)[] = [];
const resize = () => { for (const callback of callbacks) callback(); };
beforeEach(() => {
  callbacks = [];
  vi.stubGlobal("ResizeObserver", class { constructor(callback: () => void) { callbacks.push(callback); } observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 390, width: 390, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

function renderSheet() {
  render(
    <BottomSheet open onOpenChange={() => {}} title="Anotar gasto" bare>
      <form>
        <div role="radiogroup" aria-label="Contexto">
          <button type="button" role="radio" aria-checked="true">Solo tú</button>
          <button type="button" role="radio" aria-checked="false">Nosotros</button>
        </div>
        <label htmlFor="monto">Monto</label>
        <input id="monto" />
        <div data-sheet-dock="" style={{ position: "sticky" }}>
          <button type="button">Pagó Alejandro · 50/50</button>
          <button type="submit">Guardar</button>
        </div>
      </form>
    </BottomSheet>,
  );
  const group = screen.getByRole("radiogroup");
  const body = group.closest<HTMLElement>(".overflow-y-auto")!;
  const dock = document.querySelector<HTMLElement>("[data-sheet-dock]")!;
  vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect(96, 508));
  const dockRect = vi.spyOn(dock, "getBoundingClientRect").mockReturnValue(rect(428, 508));
  vi.spyOn(group, "getBoundingClientRect").mockReturnValue(rect(370, 414));
  body.scrollTop = 264;
  // Nosotros: el pie pasa de 80 a 154 px y crece hacia arriba; el selector, que no se movió, queda debajo (60 px tapados).
  const growDock = () => { dockRect.mockReturnValue(rect(354, 508)); resize(); };
  return { body, group, growDock };
}

describe("BottomSheet · el control recién tocado no queda tapado por el pie", () => {
  it("tocar Nosotros (sin foco, como en iOS) y que crezca el pie: la hoja sube lo justo para dejar el selector encima del pie", () => {
    const { body, growDock } = renderSheet();
    fireEvent.pointerDown(screen.getByRole("radio", { name: "Nosotros" }));
    growDock();
    // Visible hasta 508 − 154 − 12 = 342; el selector termina en 414: sube 72 (con 1cbee116 no se movía: 264).
    expect(body.scrollTop).toBe(264 + 72);
  });

  it("si la persona desplaza la hoja a mano después del toque, un cambio del pie no la mueve", () => {
    const { body, growDock } = renderSheet();
    fireEvent.pointerDown(screen.getByRole("radio", { name: "Nosotros" }));
    fireEvent.touchMove(body, { touches: [{ clientX: 0, clientY: 300 }], changedTouches: [{ clientX: 0, clientY: 300 }] });
    growDock();
    expect(body.scrollTop).toBe(264);
  });

  it("un toque en el pie (el resumen) no ancla nada", () => {
    const { body, growDock } = renderSheet();
    fireEvent.pointerDown(screen.getByRole("button", { name: /^Pagó/ }));
    growDock();
    expect(body.scrollTop).toBe(264);
  });

  it("si después se enfoca un campo, manda el campo: el selector ya no se busca", () => {
    const { body, growDock } = renderSheet();
    fireEvent.pointerDown(screen.getByRole("radio", { name: "Nosotros" }));
    const input = screen.getByLabelText("Monto");
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(150, 206));
    vi.spyOn(screen.getByText("Monto"), "getBoundingClientRect").mockReturnValue(rect(126, 146));
    input.focus();
    growDock();
    expect(body.scrollTop).toBe(264);
  });

  // Auditoría de UX (16 dic 2026): en 375, el campo enfocado quedaba bajo el pie cuando este crecía (Anotar, Editar gasto en
  // Nosotros). El campo enfocado también se recuerda.
  it("un campo enfocado al que el pie tapa al crecer: la hoja sube lo justo para dejarlo (con su etiqueta) encima del pie", async () => {
    const { body, growDock } = renderSheet();
    const input = screen.getByLabelText("Monto");
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(rect(380, 420));
    vi.spyOn(screen.getByText("Monto"), "getBoundingClientRect").mockReturnValue(rect(360, 376));
    fireEvent.pointerDown(input);
    fireEvent.focus(input);
    input.focus();
    await new Promise((done) => requestAnimationFrame(() => done(null)));
    body.scrollTop = 264;
    growDock();
    // Visible hasta 508 − 154 − 12 = 342; el campo termina en 420: sube 78 (con 1cbee116 no se movía).
    expect(body.scrollTop).toBe(264 + 78);
  });

  it("si el pie no tapa el selector, no se mueve nada", () => {
    const { body, group } = renderSheet();
    fireEvent.pointerDown(screen.getByRole("radio", { name: "Nosotros" }));
    vi.spyOn(group, "getBoundingClientRect").mockReturnValue(rect(200, 244));
    resize();
    expect(body.scrollTop).toBe(264);
  });
});
