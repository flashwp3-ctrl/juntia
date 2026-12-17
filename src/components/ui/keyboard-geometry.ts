// Geometría del teclado nativo para BottomSheet (hallazgo de V3 en iPhone 17 Pro Max, 15 dic 2026; enmienda de ADR-026).
// Funciones puras, para probarlas con un `visualViewport` simulado sin navegador.
//
// En iOS (Safari e instalada) el teclado no encoge el layout viewport: encoge el viewport visual, y iOS además lo desplaza
// (`offsetTop`) para llevar el campo enfocado a la vista. Un elemento `fixed` se coloca contra el layout viewport. Antes, la
// hoja se pegaba al borde superior del teclado (`bottom: inset`) pero su alto máximo salía del layout viewport
// (`100dvh − 96 − inset`): su borde superior quedaba en y = 96 del layout viewport, y con `offsetTop` mayor que 96 la parte
// de arriba de la hoja (el monto de Anotar) quedaba por encima de lo visible. Ahora el alto máximo también se limita por el
// alto visible (`visible − 96`), así que el borde superior queda siempre 96 px por debajo del borde superior visible.

/** Lo que hace falta del viewport visual; `window.visualViewport` lo cumple. */
export type VisualViewportLike = { height: number; offsetTop: number; scale?: number };

export type KeyboardGeometry = {
  /** Distancia del borde inferior del layout viewport al borde inferior visible: el `bottom` de la hoja. */
  inset: number;
  /** Alto visible en px CSS, o `null` si no se puede medir (sin `visualViewport` o con zoom). */
  visible: number | null;
  /** El teclado tapa parte del layout viewport: el safe area inferior queda debajo del teclado y no se descuenta. */
  keyboard: boolean;
};

/** Margen sobre la hoja en su parada más alta (`full` = viewport − 96; COMPONENT_SPECIFICATIONS.md §BottomSheet). */
export const SHEET_TOP_GAP = 96;
/** Lo que el viewport visual puede perder sin que sea un teclado (barras del navegador, redondeos). */
const KEYBOARD_MIN = 100;
const NONE: KeyboardGeometry = { inset: 0, visible: null, keyboard: false };

/**
 * `layoutHeight`: el alto del layout viewport. Quien llama pasa `max(innerHeight, documentElement.clientHeight)`: en iOS
 * `innerHeight` no cambia con el teclado, pero si alguna versión lo hiciera seguir al viewport visual, `clientHeight` (el
 * bloque contenedor inicial) no se mueve con el teclado y el máximo de los dos sigue siendo el layout viewport.
 */
export function keyboardGeometry(layoutHeight: number, viewport: VisualViewportLike | null | undefined): KeyboardGeometry {
  if (!viewport || !(layoutHeight > 0) || !(viewport.height > 0)) return NONE;
  // Con zoom de pellizco el viewport visual es una ventana sobre la página, no el espacio libre: no se ajusta nada.
  if (viewport.scale !== undefined && Math.abs(viewport.scale - 1) > 0.01) return NONE;
  const offsetTop = Math.max(0, viewport.offsetTop);
  const inset = Math.max(0, Math.round(layoutHeight - viewport.height - offsetTop));
  return { inset, visible: Math.round(viewport.height), keyboard: layoutHeight - viewport.height > KEYBOARD_MIN };
}

/** El alto máximo de la hoja (CSS): el de la parada `full` sin teclado y, con el viewport visual medido, nunca más que lo visible − 96. */
export function sheetMaxHeight({ inset, visible }: Pick<KeyboardGeometry, "inset" | "visible">): string {
  const layout = `100dvh - ${SHEET_TOP_GAP + inset}px`;
  return visible === null ? `calc(${layout})` : `min(${layout}, ${Math.max(0, visible - SHEET_TOP_GAP)}px)`;
}

/**
 * M2 del pase de Impeccable sobre 5ccaded4 (Alejandro, 17 dic 2026, a la pregunta del gestor «¿Hago que el pie baje con el
 * contenido cuando el teclado deja poco espacio?»: «me voy con tus recoemdnaciones pero q se pruebe bien»). Con el teclado
 * abierto, el área de la hoja mide lo visible − 96. Si lo que queda por encima del pie fijo no alcanza para un campo con su
 * etiqueta y los márgenes con que se lleva a la vista (`revealDelta`, 12 + 12), el pie vuelve al flujo, al final del contenido.
 *
 * 120 px: el campo más alto de las hojas (el monto de Anotar, 62 px) + su etiqueta (~20 px) + 6 de separación + 24 de márgenes
 * = 112, redondeado a 120. A 375×667 con teclado, el área mide 235 px y el pie 136–195: quedan 40–99 px y el pie va al flujo.
 * A 440×956 con teclado, el área mide 524 px y el pie a lo sumo 188: quedan 336 y sigue fijo.
 */
export const DOCK_MIN_ROOM = 120;
/** Para volver a fijo hace falta un poco más que para salir (el pie no oscila si su alto cambia unos px al escribir). */
export const DOCK_HYSTERESIS = 16;

/** `true`: el pie va al flujo. Sin teclado, nunca (el texto ampliado lo resuelve su propia consulta de contenedor). */
export function dockInFlow({ keyboard, visible, dock, inFlow }: { keyboard: boolean; visible: number | null; dock: number; inFlow: boolean }): boolean {
  if (!keyboard || visible === null || dock <= 0) return false;
  const room = visible - SHEET_TOP_GAP - dock;
  return room < DOCK_MIN_ROOM + (inFlow ? DOCK_HYSTERESIS : 0);
}

/** Bordes verticales en px de pantalla (`getBoundingClientRect`). */
export type Span = { top: number; bottom: number };

/** Lo que tapa el área visible del contenedor desplazable: el pie fijo de la hoja (Guardar), si el campo no está dentro. */
export type RevealInput = { container: Span; target: Span; coveredBottom?: number; margin?: number };

/**
 * Cuánto desplazar el contenedor (positivo, hacia abajo) para que el objetivo (el campo enfocado y su etiqueta) quede entero
 * a la vista, con el mínimo movimiento (como `block: "nearest"`). Si no cabe, manda su borde superior: la etiqueta.
 */
export function revealDelta({ container, target, coveredBottom = 0, margin = 12 }: RevealInput): number {
  const top = container.top + margin;
  const bottom = container.bottom - coveredBottom - margin;
  if (target.top < top) return Math.round(target.top - top);
  if (target.bottom > bottom) return Math.round(Math.min(target.bottom - bottom, target.top - top));
  return 0;
}
