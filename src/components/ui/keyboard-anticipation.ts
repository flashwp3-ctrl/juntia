// El teclado de iOS en las hojas, sin saltos (V3 de Alejandro, 22 dic 2026: «cuando se abre el teclado hay como unos saltos
// ya no tanto como antes pero ahi estan»; a la pregunta del gestor «¿Dejamos el arreglo del teclado para después de T092?»:
// «Arréglalo antes»). Lo que la hoja necesita para anticiparse al teclado en vez de corregir después: saber si está en iOS,
// qué campos abren el teclado y el último alto de teclado medido en este dispositivo y orientación.
//
// Fuentes (consultadas el 22 dic 2026; no se agregan dependencias):
// - React Aria, `packages/react-aria/src/utils/keyboard.tsx` y `runAfterKeyboard.ts` (adobe/react-spectrum): «WebKit only
//   fires a single resize event at the start of an opening transition», a veces antes del evento de foco, y un teclado que no
//   cambia la geometría en 600 ms se da por ausente (`KEYBOARD_TIMEOUT`). La lista de tipos de `<input>` que no abren teclado
//   es la suya (`nonTextInputTypes`).
// - React Aria, `packages/react-aria/src/overlays/usePreventScroll.ts`: en iOS, enfocar un campo desplaza la página para
//   llevarlo a la vista, incluso con elementos fijos; lo evita volviendo a enfocar el campo con `preventScroll` durante el
//   `blur` del anterior, y lleva el campo a la vista dentro de su contenedor desplazable. Juntia toma solo esa parte. En qué
//   difiere (revisión del PR 217): React Aria, además, bloquea `touchmove` fuera de las áreas desplazables, sustituye
//   `HTMLElement.prototype.focus` para que todo foco vaya con `preventScroll`, y con «Listo» mueve el foco al contenedor
//   dentro del mismo `blur`. Juntia no bloquea `touchmove` (la hoja ya contiene su desplazamiento y el zoom con dos dedos debe
//   seguir), no toca el prototipo (solo se ocupa de los campos de la hoja) y con «Listo» mueve el foco a la hoja en el cuadro
//   siguiente, cuando ya se sabe que no fue a otro campo. vaul (`src/use-prevent-scroll.ts`) usa la técnica anterior
//   (cancelar `touchend` y enfocar a mano), que pierde la posición del cursor: no se usa.
//
// Lo que se guarda: en `localStorage` del dispositivo, bajo «juntia:teclado», un objeto con el alto del teclado en px por
// tamaño de pantalla y tipo de teclado, por ejemplo {"390x844|text": 336, "390x844|num": 291}. 0 quiere decir que la última
// vez no salió teclado (uno físico). No identifica a nadie, no sale del dispositivo y no se borra al cerrar sesión: no es un
// dato de la cuenta sino del teléfono. La hoja de prueba de /interno/primitivos lo muestra y lo borra.

/** Lo que hace falta de `navigator`. */
export type NavigatorLike = { userAgent: string; platform?: string; maxTouchPoints?: number };

/** iPhone, iPod o iPad (también el iPad que se presenta como Mac): WebKit con el teclado de iOS, en Safari o instalada. */
export function isIOSWebKit(nav: NavigatorLike | undefined): boolean {
  if (!nav) return false;
  if (/iP(hone|od|ad)/.test(nav.userAgent)) return true;
  return nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1;
}

// Tipos de <input> que no abren el teclado (React Aria, `nonTextInputTypes`).
const NON_TEXT = new Set(["checkbox", "radio", "range", "color", "file", "image", "button", "submit", "reset"]);
// Abren un selector, no el teclado de texto: su alto no es el del teclado y no se anticipa.
const PICKERS = new Set(["date", "datetime-local", "month", "time", "week"]);

/** El campo abre el teclado del sistema (como `willOpenKeyboard` de React Aria). Un `<select>` no. */
export function opensKeyboard(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  if (element instanceof HTMLTextAreaElement) return !element.disabled && !element.readOnly;
  if (element instanceof HTMLInputElement) return !element.disabled && !element.readOnly && !NON_TEXT.has(element.type);
  return element.isContentEditable === true;
}

/** El teclado que abre: numérico (`inputmode` numeric, decimal o tel; `type` number o tel) o de texto. `null`: un selector. */
export function keyboardKind(element: HTMLElement): "num" | "text" | null {
  if (element instanceof HTMLInputElement && PICKERS.has(element.type)) return null;
  const mode = element.getAttribute("inputmode");
  if (mode === "numeric" || mode === "decimal" || mode === "tel") return "num";
  if (element instanceof HTMLInputElement && (element.type === "number" || element.type === "tel")) return "num";
  return "text";
}

/** Un teclado que no cambia la geometría en este tiempo no está (React Aria, `KEYBOARD_TIMEOUT`): la hoja vuelve a bajar. */
export const KEYBOARD_TIMEOUT_MS = 600;
/** Una anticipación solo sigue a un toque reciente: el foco programático (al abrir la hoja) no abre el teclado en iOS. */
export const GESTURE_WINDOW_MS = 1000;
/** Menos que esto no es un teclado (como `KEYBOARD_MIN` de keyboard-geometry.ts y `KEYBOARD_HEIGHT` de React Aria). */
export const KEYBOARD_MIN_PX = 100;
/** Más que esta fracción del alto del layout no es un teclado: un dato corrupto o una medida rara (revisión del PR 217,
 *  MAYOR 3: con 900 guardado en 956 la hoja subía a 900). El revisor propuso cerca del 65 %, pero en horizontal no alcanza:
 *  un teclado de iPhone en vertical ocupa cerca del 40 % (336 de 844), y en horizontal, con las sugerencias y la barra de
 *  formulario de Safari (unos 244 px), llega a cerca del 72 % en Safari con sus barras (340) y al 76 % en un iPhone SE (320).
 *  Por eso 80 %. La mezcla de orientaciones a mitad de un giro (756 en 956) no la detiene este tope sino el ancho
 *  (`steadyViewport` en bottom-sheet.tsx). Las cifras en horizontal son estimaciones: [V] en el iPhone. */
export const KEYBOARD_MAX_FRACTION = 0.8;

/** Un alto de teclado creíble para un layout de `layout` px: más de `KEYBOARD_MIN_PX` y no más del 80 %. */
export function plausibleKeyboard(height: number, layout: number): boolean {
  return Number.isFinite(height) && height > KEYBOARD_MIN_PX && height <= layout * KEYBOARD_MAX_FRACTION;
}

/** La clave de la memoria: el tamaño del layout viewport (cambia con la orientación) y el tipo de teclado. */
export function memoryKey(width: number, height: number, kind: "num" | "text"): string {
  return `${Math.round(width)}x${Math.round(height)}|${kind}`;
}

/** Dónde se guarda la medida (`localStorage` del propio dispositivo). */
export const KEYBOARD_STORAGE_KEY = "juntia:teclado";
const STORAGE = KEYBOARD_STORAGE_KEY;
type Memory = Record<string, number>;

/** El almacenamiento, leído dentro de un `try`: con el acceso bloqueado, el getter de `localStorage` lanza `SecurityError`
 *  (revisión del PR 217, MAYOR 2: como parámetro por defecto se evaluaba fuera del `try` y cortaba la medida del teclado). */
function local(storage: Storage | undefined): Storage | undefined {
  return storage ?? globalThis.localStorage;
}

function read(storage: Storage | undefined): Memory {
  try {
    const parsed: unknown = JSON.parse(local(storage)?.getItem(STORAGE) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Memory) : {};
  } catch {
    return {};
  }
}

/** El último alto de teclado medido con esta clave; 0 si la última vez no salió (un teclado físico); `null` sin medida. Quien
 *  lo usa comprueba que sea creíble para el layout de ahora (`plausibleKeyboard`). */
export function recalledKeyboard(key: string, storage?: Storage): number | null {
  const value = read(storage)[key];
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

/** Todas las medidas guardadas, por clave (la hoja de prueba de /interno/primitivos las muestra). */
export function storedKeyboards(storage?: Storage): [string, number][] {
  return Object.entries(read(storage)).filter((entry): entry is [string, number] => typeof entry[1] === "number");
}

/** Borra las medidas: la próxima apertura del teclado vuelve a ser «la primera vez». */
export function forgetKeyboards(storage?: Storage) {
  try { local(storage)?.removeItem(STORAGE); } catch { /* sin almacenamiento: no hay nada que borrar */ }
}

/** Guarda el alto medido (en este dispositivo: no sale de él y no identifica a nadie). Sin almacenamiento, no hace nada.
 *  Guarda lo que mide: quien llama descarta antes las medidas imposibles (`plausibleKeyboard`); 0 es «no salió teclado». */
export function rememberKeyboard(key: string, height: number, storage?: Storage) {
  try {
    const memory = read(storage);
    const value = Math.max(0, Math.round(height));
    if (memory[key] === value) return;
    memory[key] = value;
    local(storage)?.setItem(STORAGE, JSON.stringify(memory));
  } catch {
    // Almacenamiento lleno o bloqueado (navegación privada): la hoja sigue sin anticiparse.
  }
}
