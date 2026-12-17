// Geometría del teclado de BottomSheet con un `visualViewport` simulado (hallazgo de V3 en iPhone 17 Pro Max, enmienda de
// ADR-026). Las cifras son las de un iPhone de 956 px CSS de alto con el teclado (≈ 380 px con la barra de sugerencias).
// No sustituyen la comprobación en el teléfono: fijan la fórmula.
import { describe, expect, it } from "vitest";
import { dockInFlow, keyboardGeometry, revealDelta, SHEET_TOP_GAP, sheetMaxHeight } from "./keyboard-geometry";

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

// M2 del pase de Impeccable sobre 5ccaded4 (Alejandro, 17 dic 2026: «me voy con tus recoemdnaciones pero q se pruebe bien»). A
// 375×667 con el teclado, el área de la hoja mide 235 px y el pie fijo 148–195: el campo enfocado quedaba 8–36 px debajo.
describe("dockInFlow · el pie fijo vuelve al flujo cuando el teclado no deja sitio para un campo con su etiqueta", () => {
  it("el umbral, en los dos sentidos, con histéresis", () => {
    const visible = 96 + 300; // área de 300 px
    // Sale al flujo si quedan menos de 120 px por encima del pie…
    expect(dockInFlow({ keyboard: true, visible, dock: 181, inFlow: false })).toBe(true); // quedan 119
    expect(dockInFlow({ keyboard: true, visible, dock: 180, inFlow: false })).toBe(false); // quedan 120
    // …y vuelve a fijo solo con 120 + 16: un pie que crece o se encoge unos px al escribir no oscila.
    expect(dockInFlow({ keyboard: true, visible, dock: 170, inFlow: true })).toBe(true); // quedan 130
    expect(dockInFlow({ keyboard: true, visible, dock: 164, inFlow: true })).toBe(false); // quedan 136
  });

  it("sin teclado, sin medida del viewport o sin pie, sigue fijo", () => {
    expect(dockInFlow({ keyboard: false, visible: 331, dock: 195, inFlow: false })).toBe(false);
    expect(dockInFlow({ keyboard: false, visible: 331, dock: 195, inFlow: true })).toBe(false);
    expect(dockInFlow({ keyboard: true, visible: null, dock: 195, inFlow: false })).toBe(false);
    expect(dockInFlow({ keyboard: true, visible: 331, dock: 0, inFlow: false })).toBe(false);
  });

  it("a 440×956 con el teclado (área de 524 px), el pie más alto (188 px) sigue fijo", () => {
    expect(dockInFlow({ keyboard: true, visible: 620, dock: 188, inFlow: false })).toBe(false);
  });

  // Los cinco casos de M2 de la auditoría, a 375×667 con el teclado (alto visible 331): el alto del pie, el del campo enfocado
  // (`focus`, medido) y su etiqueta (20 px + 6 de separación). El campo se lleva a la vista con `revealDelta`, como la hoja.
  const LABEL = 26;
  const cases = [
    { sheet: "Anotar, Nosotros", dock: 148, field: 62 },
    { sheet: "Anotar, Nosotros (porcentaje)", dock: 148, field: 62 },
    { sheet: "Editar gasto, Nosotros", dock: 148, field: 62 },
    { sheet: "Patrimonio, revisar", dock: 195, field: 24 },
    { sheet: "Presupuesto, editar («Límite mensual»)", dock: 180, field: 51 },
  ];
  it.each(cases)("$sheet: el pie va al flujo y el campo con su etiqueta queda entero a la vista (antes, debajo del pie)", ({ dock, field }) => {
    const visible = 331;
    const container = { top: 96, bottom: 96 + visible - SHEET_TOP_GAP }; // el área: 235 px
    const inFlow = dockInFlow({ keyboard: true, visible, dock, inFlow: false });
    expect(inFlow).toBe(true);
    // El campo, abajo del área (donde lo dejaba el contenido) y con su etiqueta encima.
    const target = { top: container.bottom - 40, bottom: container.bottom - 40 + LABEL + field };
    const shown = (covered: number) => {
      const delta = revealDelta({ container, target, coveredBottom: covered });
      return { top: target.top - delta, bottom: target.bottom - delta, limit: container.bottom - covered };
    };
    // Con el pie fijo (como en 5ccaded4), el final del campo queda debajo del pie.
    const fixed = shown(dock);
    expect(fixed.bottom).toBeGreaterThan(fixed.limit);
    // En el flujo, el pie no tapa: la etiqueta y el campo, enteros entre el borde de arriba y el de abajo del área.
    const flow = shown(0);
    expect(flow.top).toBeGreaterThanOrEqual(container.top);
    expect(flow.bottom).toBeLessThanOrEqual(flow.limit);
  });
});
