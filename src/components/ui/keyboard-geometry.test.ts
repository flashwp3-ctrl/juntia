// Geometría del teclado de BottomSheet con un `visualViewport` simulado (hallazgo de V3 en iPhone 17 Pro Max, enmienda de
// ADR-026). Las cifras son las de un iPhone de 956 px CSS de alto con el teclado (≈ 380 px con la barra de sugerencias).
// No sustituyen la comprobación en el teléfono: fijan la fórmula.
import { describe, expect, it } from "vitest";
import { keyboardGeometry, revealDelta, SHEET_TOP_GAP, sheetMaxHeight } from "./keyboard-geometry";

const LAYOUT = 956;
const VISIBLE = 576; // 956 − 380 del teclado

/** El borde superior y el inferior de la hoja en el layout viewport, con su alto máximo resuelto (sin `dvh`: 100dvh = LAYOUT). */
function sheetEdges(layout: number, offsetTop: number, visible: number) {
  const g = keyboardGeometry(layout, { height: visible, offsetTop, scale: 1 });
  const fromLayout = layout - SHEET_TOP_GAP - g.inset;
  const maxHeight = g.visible === null ? fromLayout : Math.min(fromLayout, g.visible - SHEET_TOP_GAP);
  const bottom = layout - g.inset;
  return { g, top: bottom - maxHeight, bottom, visibleTop: offsetTop, visibleBottom: offsetTop + visible };
}

describe("keyboardGeometry", () => {
  it("sin teclado: sin inset, el alto visible y sin teclado", () => {
    expect(keyboardGeometry(LAYOUT, { height: LAYOUT, offsetTop: 0, scale: 1 })).toEqual({ inset: 0, visible: LAYOUT, keyboard: false });
  });

  it("sin visualViewport o con medidas vacías: nada que ajustar (la hoja usa el alto del layout)", () => {
    expect(keyboardGeometry(LAYOUT, null)).toEqual({ inset: 0, visible: null, keyboard: false });
    expect(keyboardGeometry(0, { height: VISIBLE, offsetTop: 0 })).toEqual({ inset: 0, visible: null, keyboard: false });
    expect(keyboardGeometry(LAYOUT, { height: 0, offsetTop: 0 })).toEqual({ inset: 0, visible: null, keyboard: false });
  });

  it("teclado con offsetTop 0 (Android, o iOS antes de desplazar): la hoja se apoya en el teclado", () => {
    expect(keyboardGeometry(LAYOUT, { height: VISIBLE, offsetTop: 0, scale: 1 })).toEqual({ inset: 380, visible: VISIBLE, keyboard: true });
  });

  it("teclado con el viewport visual desplazado (iOS): el inset descuenta el desplazamiento", () => {
    expect(keyboardGeometry(LAYOUT, { height: VISIBLE, offsetTop: 300, scale: 1 })).toEqual({ inset: 80, visible: VISIBLE, keyboard: true });
    // Desplazado del todo: el borde inferior visible es el del layout.
    expect(keyboardGeometry(LAYOUT, { height: VISIBLE, offsetTop: 380, scale: 1 })).toEqual({ inset: 0, visible: VISIBLE, keyboard: true });
  });

  it("un offsetTop negativo (rebote) no agranda el inset por encima del teclado", () => {
    expect(keyboardGeometry(LAYOUT, { height: VISIBLE, offsetTop: -20, scale: 1 }).inset).toBe(380);
  });

  it("una pérdida pequeña de alto (barras del navegador) no cuenta como teclado", () => {
    expect(keyboardGeometry(LAYOUT, { height: LAYOUT - 60, offsetTop: 0, scale: 1 }).keyboard).toBe(false);
  });

  it("con zoom de pellizco no se ajusta nada", () => {
    expect(keyboardGeometry(LAYOUT, { height: 400, offsetTop: 200, scale: 2 })).toEqual({ inset: 0, visible: null, keyboard: false });
  });
});

describe("sheetMaxHeight", () => {
  it("sin medida del viewport visual, la parada full de siempre: 100dvh − 96 − inset", () => {
    expect(sheetMaxHeight({ inset: 0, visible: null })).toBe("calc(100dvh - 96px)");
  });

  it("con medida, nunca más que lo visible − 96", () => {
    expect(sheetMaxHeight({ inset: 80, visible: VISIBLE })).toBe("min(100dvh - 176px, 480px)");
  });

  it("un alto visible menor que el margen no da un alto negativo", () => {
    expect(sheetMaxHeight({ inset: 0, visible: 50 })).toBe("min(100dvh - 96px, 0px)");
  });
});

describe("la hoja queda entera dentro de lo visible (el fallo de V3)", () => {
  // Antes: alto máximo = layout − 96 − inset, así que el borde superior quedaba siempre en y = 96 del layout viewport. Con
  // offsetTop 300 (iOS lleva el campo a la vista), lo visible empieza en 300: los 204 px de arriba de la hoja (el monto)
  // quedaban fuera.
  it.each([
    ["sin teclado", 0, LAYOUT],
    ["teclado, offsetTop 0", 0, VISIBLE],
    ["teclado, offsetTop 300", 300, VISIBLE],
    ["teclado, desplazado del todo", 380, VISIBLE],
  ])("%s: el borde superior queda 96 px por debajo del borde visible y el inferior sobre el teclado", (_, offsetTop, visible) => {
    const edges = sheetEdges(LAYOUT, offsetTop, visible);
    expect(edges.top).toBe(edges.visibleTop + SHEET_TOP_GAP);
    expect(edges.bottom).toBe(edges.visibleBottom);
  });

  it("la fórmula anterior dejaba el borde superior fuera de la vista con el viewport desplazado", () => {
    const inset = keyboardGeometry(LAYOUT, { height: VISIBLE, offsetTop: 300, scale: 1 }).inset;
    const before = LAYOUT - inset - (LAYOUT - SHEET_TOP_GAP - inset);
    expect(before).toBeLessThan(300);
  });
});

describe("revealDelta", () => {
  const container = { top: 400, bottom: 800 };

  it("un campo ya visible no mueve nada", () => {
    expect(revealDelta({ container, target: { top: 450, bottom: 500 } })).toBe(0);
  });

  it("un campo por encima del área sube lo justo (con el margen) para mostrar su etiqueta", () => {
    expect(revealDelta({ container, target: { top: 300, bottom: 380 } })).toBe(-112);
  });

  it("un campo por debajo del área baja lo justo", () => {
    expect(revealDelta({ container, target: { top: 820, bottom: 870 } })).toBe(82);
  });

  it("el pie fijo (Guardar) cuenta como tapado", () => {
    expect(revealDelta({ container, target: { top: 650, bottom: 700 }, coveredBottom: 120 })).toBe(32);
  });

  it("si el campo no cabe, manda su borde superior (la etiqueta)", () => {
    expect(revealDelta({ container, target: { top: 500, bottom: 1200 } })).toBe(88);
  });
});
