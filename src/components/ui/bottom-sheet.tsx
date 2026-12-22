"use client";
// FR-031a, FR-041; COMPONENT_SPECIFICATIONS.md §BottomSheet. La base accesible de la 001 (foco atrapado, Escape, control
// de cierre, retorno del foco y safe area) y, desde el PR D de la 002 (T081; FR-030, FR-031a de la 001), lo que añade el
// Expense Flow: dos paradas (la del contenido y `full` = viewport − 96), arrastre desde el asa (más de 120 px o más de
// 800 px/s hacia abajo pide cerrar; MOTION_SYSTEM.md §2) y el alto del teclado nativo con `visualViewport`. La
// confirmación de cambios sin guardar la decide quien abre la hoja: el arrastre y Escape pasan por `onOpenChange`.
// `adaptive` (refactorización del proveedor de Anotar, 10 nov 2026): por debajo de 768 px es esta hoja y desde 768 el diálogo
// de 520 px de §Modal (RESPONSIVE_SPECIFICATIONS.md, Sheets y diálogos), anclado arriba desde la decisión de los fundadores
// del 12 nov 2026 (antes, centrado), en el MISMO árbol: cruzar 768 px con la hoja abierta cambia solo la presentación, sin
// volver a montar el contenido (lo escrito, el foco, el cursor y el desplazamiento).
import * as Dialog from "@radix-ui/react-dialog";
import * as m from "motion/react-m";
import { AnimatePresence, animate, useMotionValue, useReducedMotion } from "motion/react";
import { flushSync } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { copy } from "@/lib/copy/es";
import { dialog, keyboard as keyboardMotion, sheet, sheetDismiss } from "@/lib/motion/tokens";
import { AppIcon } from "./app-icon";
import { DIALOG_FRAME_ANCHORED, DIALOG_PANEL_HEIGHT, SheetCloseContext, useDiscardGuard, useSheetClose } from "./modal";
import { dockInFlow, keyboardGeometry, revealDelta, SHEET_TOP_GAP, sheetMaxHeight, type KeyboardGeometry } from "./keyboard-geometry";
import { GESTURE_WINDOW_MS, isIOSWebKit, KEYBOARD_MIN_PX, KEYBOARD_TIMEOUT_MS, keyboardKind, memoryKey, opensKeyboard, plausibleKeyboard, recalledKeyboard, rememberKeyboard } from "./keyboard-anticipation";
import { useReturnFocus } from "./return-focus";
type BottomSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** Disparador opcional; al cerrar, el foco vuelve al elemento que tenía el foco al abrir. */
  trigger?: ReactNode;
  children?: ReactNode;
  closeLabel?: string;
  /** Para devolver el foco a un elemento propio al cerrar (Anotar abierto con N o tras cambiar de contenedor). */
  onCloseAutoFocus?: (event: Event) => void;
  /** Para llevar el foco inicial a un control propio (el monto de Anotar). */
  onOpenAutoFocus?: (event: Event) => void;
  /** Con cambios sin guardar, cerrar (Escape, la ×, el scrim o el arrastre) pide confirmación con el texto de Anotar. Por
   *  defecto, sí. `false` solo para una hoja que ya confirma por su cuenta (Anotar). */
  confirmDiscard?: boolean;
  /** Mientras es `true`, cerrar va directo a `onOpenChange` sin preguntar por descartar: manda la protección de la escritura
   *  del marco (en curso: no cierra; resultado desconocido: su propia confirmación). Revisión del PR 2 de anatomía. */
  closeGuarded?: boolean;
  /** Cuando cambia, lo escrito se descartó desde dentro (`GuardedSheet`: «Cargar lo vigente» vuelve a montar el formulario). */
  resetKey?: unknown;
  /** Sin título ni pie propios: el contenido trae `DialogTitle` y sus controles (hoja de Anotar, 02·5), y también su relleno inferior y el safe area (para fijar su pie al fondo). */
  bare?: boolean;
  /** Paradas y arrastre desde el asa (Expense Flow). */
  draggable?: boolean;
  /** Parada `full` pedida desde fuera (por ejemplo, al abrir los detalles de E2). */
  expanded?: boolean;
  /** Con `bare`: desde 768 px, el diálogo de 520 px de §Modal, anclado arriba, sin volver a montar el contenido al cruzar 768 (hoja de Anotar). */
  adaptive?: boolean;
  /** Como hoja, en la parada del contenido: mientras esta clave no cambie, la hoja no se acorta (crece si hace falta). Así lo
   *  que está arriba no se mueve cuando el contenido pierde alto (Gasto → Ingreso en Anotar; decisión del 12 nov 2026). */
  holdKey?: string;
  /** 010 · 10·2: como diálogo (desde 768 px), un panel ancho para una tabla de varias filas, en lugar de los 520 px de §Modal. */
  wide?: boolean;
};

const WIDE = "(min-width: 768px)";
function subscribeWide(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(WIDE);
  query.addEventListener?.("change", onChange);
  return () => query.removeEventListener?.("change", onChange);
}
const readWide = () => typeof window.matchMedia === "function" && window.matchMedia(WIDE).matches;
/** 768 px o más (md). En el servidor, la hoja. */
export function useWide() {
  return useSyncExternalStore(subscribeWide, readWide, () => false);
}

const standard = [0.2, 0, 0, 1] as const; // ease.standard, como §Modal
// La presentación de diálogo es la de `Modal` con `bare` (modal.tsx): las mismas clases y el mismo movimiento. Desde 768 px,
// anclado arriba (decisión de los fundadores del 12 nov 2026; ver `DIALOG_FRAME_ANCHORED`).
const DIALOG_FRAME = `${DIALOG_FRAME_ANCHORED} z-[var(--z-modal)]`;
const DIALOG_PANEL = `pointer-events-auto flex ${DIALOG_PANEL_HEIGHT} w-full flex-col overflow-y-auto rounded-[var(--radius-2xl)] bg-overlay text-ink shadow-overlay focus-visible:outline-none max-w-[520px] gap-3.5 px-[22px] pt-5 pb-[22px]`;
const DIALOG_PANEL_WIDE = DIALOG_PANEL.replace("max-w-[520px]", "max-w-[940px]");

/** El relleno inferior de una hoja: 20 px más el safe area, que no se descuenta con el teclado abierto (queda debajo de él).
 *  Las hojas `bare` lo usan en su propio pie o contenido. */
const SHEET_PB = "pb-[calc(20px+var(--sheet-safe-bottom,env(safe-area-inset-bottom)))]";
const SAFE_VAR = "--sheet-safe-bottom";
/** El área segura inferior que el render pide: 0 con el teclado (la hoja lleva `data-keyboard`), la de siempre sin él. */
const safeFinal = (frame: HTMLElement) => (frame.hasAttribute("data-keyboard") ? "0px" : "");
const setSafe = (frame: HTMLElement, value: string) => { if (value) frame.style.setProperty(SAFE_VAR, value); else frame.style.removeProperty(SAFE_VAR); };
/** Prueba en el iPhone (22 dic 2026): «pasa siempre, también las siguientes veces», también con la hoja anticipada, y también al
 *  cerrar el teclado. Mientras el borde se mueve en iOS, el pie (`data-sheet-dock`, `sticky` al fondo del área) deja de
 *  depender de `sticky`: queda `relative` en su sitio del flujo (el mismo que ocupa como `sticky`) y se lleva al fondo visible
 *  del área con `translate`, calculado en el mismo cuadro en que cambian el alto del área y su `scrollTop`. Así se mueve en
 *  la misma pasada que el resto, sin depender de cómo WebKit recoloca un `sticky` cuando el desplazamiento lo cambia el código.
 *  Al terminar vuelve a ser `sticky`, y queda donde estaba: es la misma posición. Si el pie está en el flujo
 *  (`data-dock-flow`), no se toca. */
function pinDock(frame: HTMLElement) {
  let dock: HTMLElement | null = null;
  const release = () => { if (dock) { dock.style.position = ""; dock.style.translate = ""; } dock = null; };
  // Si el pie se sustituye a mitad del movimiento (Anotar ↔ «Cómo se pagó»), se suelta el anterior y se fija el nuevo
  // (segunda revisión del PR 217, NIT).
  const take = () => {
    const now = frame.querySelector<HTMLElement>("[data-sheet-dock]");
    if (now === dock) return;
    release();
    if (now && getComputedStyle(now).position === "sticky") { dock = now; dock.style.position = "relative"; }
  };
  const place = () => {
    take();
    const area = dock?.closest<HTMLElement>(".overflow-y-auto");
    if (!dock || !area) return;
    dock.style.translate = "";
    const port = area.getBoundingClientRect().top + area.clientTop + area.clientHeight;
    const shift = Math.min(0, port - dock.getBoundingClientRect().bottom);
    dock.style.translate = shift ? `0 ${shift}px` : "";
  };
  place();
  return { place, release };
}
/** Mide con el área segura final (la que pide el render), no con la que va interpolando `lift`: el alto final de la hoja es el
 *  de cuando el teclado ya llegó. Síncrono: no se pinta en medio. */
function withFinalSafe<T>(frame: HTMLElement | null, measure: () => T): T {
  if (!frame) return measure();
  const now = frame.style.getPropertyValue(SAFE_VAR);
  const final = safeFinal(frame);
  if (now === final) return measure();
  // Con la hoja desplazada hasta el fondo, quitar el área segura acorta el contenido y el navegador recorta `scrollTop`: al
  // devolverla, el contenido quedaba 34 px más abajo en el primer cuadro (revisión de 7456bad1). Se guarda y se devuelve el
  // mismo valor, así que `scrollAt` no lo toma como un desplazamiento de la persona.
  const body = frame.querySelector<HTMLElement>("[data-sheet-body]");
  const top = body?.scrollTop ?? 0;
  setSafe(frame, final);
  try { return measure(); } finally { setSafe(frame, now); if (body && body.scrollTop !== top) body.scrollTop = top; }
}
/** El mismo relleno para el contenido de una hoja `bare` sin pie propio (los marcos de metas, de planes y de presupuesto):
 *  solo como hoja (por debajo de md), porque el diálogo de §Modal trae el suyo. Sin él, con `viewport-fit=cover` (enmienda de
 *  ADR-026, PR #207) el botón principal llegaba al borde de la pantalla, bajo el indicador de inicio (Alejandro, 16 dic 2026,
 *  iPhone 17 Pro Max: «el boton se corta en el bottom en casi todos»). Con el teclado, `--sheet-safe-bottom` es 0. */
export const SHEET_BARE_PB = "max-md:pb-[calc(20px+var(--sheet-safe-bottom,env(safe-area-inset-bottom)))] max-md:has-[[data-sheet-dock]]:!pb-0";

/**
 * PR 2 de anatomía (fundadores, 16 dic 2026, Alejandro: «voy con lo q me recomiendas»; auditoría de UX, C y J). La acción
 * principal de una hoja con formulario va en un pie fijo al fondo del área desplazable, como Guardar en Anotar: siempre a la
 * vista, también con el teclado abierto (la hoja se apoya en el borde visible, `visualViewport`) y en hojas largas. Lleva el
 * relleno inferior con el área segura (sin teclado) y, encima del botón, el resumen o el aviso que le corresponda. Desde 768 px
 * (diálogo) no es fijo y el relleno es el del panel. Cuando hay pie, el área (o el contenido `bare`) no suma su propio relleno.
 * Con el texto ampliado (el área, `@container/sheet`, mide 16 rem o menos), vuelve al flujo, como el pie de Anotar (M4 del #207):
 * fijo, con aviso, Cancelar y Guardar apilados, taparía casi todo el formulario. Con el teclado, si el pie no deja sitio para un
 * campo con su etiqueta (`dockInFlow`, keyboard-geometry.ts), también vuelve al flujo (`data-dock-flow` en la hoja; M2 del pase
 * de Impeccable sobre 5ccaded4).
 */
export const SHEET_DOCK = "@max-[16rem]/sheet:!static in-data-[dock-flow]:!static max-md:sticky max-md:bottom-0 max-md:mt-auto max-md:z-[1] max-md:-mx-5 max-md:bg-overlay max-md:px-5 max-md:pt-2 max-md:pb-[calc(20px+var(--sheet-safe-bottom,env(safe-area-inset-bottom)))]";

/** El pie fijo de una hoja (ver `SHEET_DOCK`): la acción principal y lo que va con ella. */
export function SheetDock({ children, className = "", inFlow = false }: { children: ReactNode; className?: string; inFlow?: boolean }) {
  // `inFlow`: el mismo formulario en una página (el alta de crédito), donde el pie fijo se pegaba al borde del viewport, sobre
  // la barra inferior, y dejaba su relleno de área segura como hueco al final (V3 de Alejandro, 17 dic 2026). Ahí las acciones
  // van en el flujo, al final del formulario.
  if (inFlow) return <div data-page-actions="" className={`flex flex-col gap-3 ${className}`}>{children}</div>;
  return <div data-sheet-dock="" className={`flex flex-col gap-3 ${SHEET_DOCK} ${className}`}>{children}</div>;
}

/** Las acciones de una hoja con formulario en su pie fijo: la principal al final (arriba en el móvil, a la derecha desde
 *  `sm`), y `notice` (el aviso de la escritura) encima de ellas, como el resumen sobre Guardar en Anotar. */
export function SheetActions({ children, notice }: { children: ReactNode; notice?: ReactNode }) {
  return (
    <SheetDock>
      {notice}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">{children}</div>
    </SheetDock>
  );
}

export { DISCARD_IGNORE, useSheetClose } from "./modal";

/** La × del encabezado de las hojas (fundadores, 16 dic 2026, opción (a)): 44 × 44, a la derecha, como en los marcos `bare`. */
/**
 * Foco inicial de una hoja sin `bare`: lo que hacía Radix en la base (FocusScope), sin contar la × del encabezado. Candidatos
 * en orden del documento con `tabIndex >= 0`, sin enlaces ni deshabilitados; prueba uno tras otro hasta que el foco cambie, y
 * selecciona el texto de los campos (en una edición, el monto precargado queda seleccionado).
 */
function focusFirstControl(event: Event) {
  const root = event.target;
  if (!(root instanceof HTMLElement)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      const element = node as HTMLElement;
      const hiddenInput = element.tagName === "INPUT" && (element as HTMLInputElement).type === "hidden";
      if ((element as HTMLButtonElement).disabled || element.hidden || hiddenInput) return NodeFilter.FILTER_SKIP;
      return element.tabIndex >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    },
  });
  const candidates: HTMLElement[] = [];
  while (walker.nextNode()) candidates.push(walker.currentNode as HTMLElement);
  const before = document.activeElement;
  for (const candidate of candidates) {
    if (candidate.tagName === "A" || candidate.hasAttribute("data-sheet-close")) continue;
    candidate.focus({ preventScroll: true });
    if (document.activeElement !== before) {
      if (candidate instanceof HTMLInputElement) candidate.select();
      event.preventDefault();
      return;
    }
  }
}

export function SheetCloseButton({ label = copy.primitives.close, onClose, busy = false }: { label?: string; onClose?: () => void; busy?: boolean }) {
  // Por la petición de cierre de la hoja o del diálogo que la contiene (descartar cambios), salvo un `onClose` explícito.
  const close = useSheetClose(onClose);
  return (
    <button type="button" data-sheet-close="" onClick={close} aria-label={label} aria-disabled={busy || undefined} className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-raised text-ink shadow-raised hover:bg-sunken aria-disabled:bg-sunken aria-disabled:text-ink-secondary aria-disabled:shadow-none focus-visible:outline-[length:var(--border-focus)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid">
      <AppIcon name="x" weight="bold" size={16} />
    </button>
  );
}

// En horizontal, con viewportFit "cover" (enmienda de ADR-026), la hoja de ancho completo no se mete bajo la isla dinámica.
const SHEET_PX = "pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]";

/** `pan`: lo que iOS desplazó el viewport visual (`offsetTop`), ya descontado de `inset`. */
type SheetKeyboard = KeyboardGeometry & { pan: number };
const NO_KEYBOARD: SheetKeyboard = { inset: 0, visible: null, keyboard: false, pan: 0 };
/** iOS (Safari o instalada): solo ahí se anticipa el teclado y se evita el desplazamiento de la página. Android y escritorio,
 *  sin cambios (teclado sin saltos, 22 dic 2026). */
const iosWebKit = () => typeof navigator !== "undefined" && isIOSWebKit(navigator);
const layoutHeight = () => Math.max(window.innerHeight, document.documentElement.clientHeight);
/** La geometría de un teclado de `height` px que todavía no llegó, sin desplazamiento de iOS (se evita, `usePreventScroll`). */
const anticipated = (layout: number, height: number): SheetKeyboard => ({ inset: height, visible: layout - height, keyboard: height > KEYBOARD_MIN_PX, pan: 0 });
type Anticipation = { key: string; height: number; timer: ReturnType<typeof setTimeout> };
/** La clave de memoria del campo enfocado ahora (si abre teclado). Revisión del PR 217 (NIT): al pasar de un campo de texto a uno
 *  numérico antes de que llegue el teclado, el alto se guardaba con la clave del primero. */
const focusedKey = (layout: number) => {
  const field = document.activeElement;
  const kind = opensKeyboard(field) ? keyboardKind(field) : null;
  return kind ? memoryKey(window.innerWidth, layout, kind) : null;
};
/** Una medida que se puede guardar: sin zoom y con el viewport visual del ancho del layout. A mitad de un giro, iOS da el alto
 *  de una orientación con el ancho de la otra (revisión del PR 217, MAYOR 3: se guardó 756 en 956). */
const steadyViewport = (viewport: VisualViewport) =>
  (viewport.scale === undefined || Math.abs(viewport.scale - 1) <= 0.01) && (viewport.width === undefined || Math.abs(viewport.width - window.innerWidth) <= 1);
/** El toque fue en `field` o en su etiqueta (y no en un botón que después enfoca el campo, como Guardar con errores). */
function hitsField(target: EventTarget | null, field: HTMLElement) {
  if (!(target instanceof Node)) return false;
  if (field === target || field.contains(target)) return true;
  const label = target instanceof Element ? target.closest("label") : target.parentElement?.closest("label");
  return label instanceof HTMLLabelElement && label.control === field;
}
/** Un toque en curso dentro de la hoja (iOS): dónde empezó, en qué y si el dedo ya se desplazó (un deslizamiento no es un toque). */
type Gesture = { at: number; x: number; y: number; target: EventTarget | null; moved: boolean };
const SLOP_PX = 10;

/**
 * El teclado nativo medido con `visualViewport` (keyboard-geometry.ts): el `bottom` de la hoja, el alto visible y si hay teclado.
 *
 * Teclado sin saltos (22 dic 2026). `anticipate(field)`: en iOS, al tocar un campo, la hoja sube YA con el último alto de
 * teclado medido en este dispositivo, orientación y tipo de teclado (keyboard-anticipation.ts), en vez de esperar al evento.
 * Cuando llega la medida real, manda ella (si es menor, solo al cumplirse el plazo: así un teclado que avisa primero sin la
 * barra de sugerencias y después con ella no hace bajar y volver a subir la hoja). Si en `KEYBOARD_TIMEOUT_MS` no llega
 * ningún teclado (un teclado físico), la hoja vuelve a bajar y se recuerda 0: la próxima vez no se anticipa. La primera vez,
 * sin medida, no se anticipa: la hoja sube con el evento, que WebKit emite al empezar la animación del teclado (React Aria).
 */
function useKeyboardGeometry(active: boolean) {
  const [geometry, setGeometry] = useState<SheetKeyboard>(NO_KEYBOARD);
  const now = useRef<SheetKeyboard>(NO_KEYBOARD);
  const pending = useRef<Anticipation | null>(null);
  // «Listo»: la hoja baja con el `blur`, sin esperar el aviso de iOS (prueba en el iPhone, 22 dic 2026). Plazo para volver.
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);
  const measureNow = useRef<(() => void) | null>(null);
  useEffect(() => {
    const viewport = typeof window !== "undefined" ? window.visualViewport : null;
    if (!active || !viewport) return;
    const ios = iosWebKit();
    const measure = () => {
      const layout = layoutHeight();
      const base = keyboardGeometry(layout, viewport);
      let next: SheetKeyboard = { ...base, pan: base.visible === null ? 0 : Math.max(0, Math.round(viewport.offsetTop)) };
      const height = base.visible === null ? 0 : Math.round(layout - viewport.height);
      let save: string | null = null;
      const waiting = pending.current;
      if (waiting) {
        // Llegó un teclado al menos tan alto como el anticipado: manda la medida y se recuerda (con la clave del campo de ahora).
        if (base.keyboard && height >= waiting.height - 4) { clearTimeout(waiting.timer); pending.current = null; save = focusedKey(layout) ?? waiting.key; }
        else next = anticipated(layout, waiting.height);
      } else if (closing.current !== null) {
        // Bajando con «Listo»: hasta que iOS avise de que el teclado se fue, la hoja sigue abajo (un `scroll` intermedio no la sube).
        if (base.keyboard) next = NO_KEYBOARD;
        else { clearTimeout(closing.current); closing.current = null; }
      } else if (ios && base.keyboard) save = focusedKey(layout);
      const prev = now.current;
      if (!(prev.inset === next.inset && prev.visible === next.visible && prev.keyboard === next.keyboard && prev.pan === next.pan)) {
        now.current = next;
        setGeometry(next);
      }
      // Después de colocar la hoja: guardar nunca la deja sin subir (MAYOR 2). Solo medidas creíbles y estables (MAYOR 3).
      if (save && steadyViewport(viewport) && plausibleKeyboard(height, layout)) rememberKeyboard(save, height);
    };
    measureNow.current = measure;
    // B1 del pase de Impeccable sobre 5ccaded4 (con «Reducir movimiento», liquidar y presupuesto-crear): `resize` y `scroll` del
    // viewport visual llegan antes del pintado, pero el render que mueve la hoja llegaba un cuadro después, y en ese cuadro
    // la hoja se veía desplazada lo que iOS movió la página (−4 px de borde superior con 72 px de desplazamiento). Ahora se
    // aplica antes de pintar.
    const update = () => flushSync(measure);
    measure();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      if (pending.current) { clearTimeout(pending.current.timer); pending.current = null; }
      if (closing.current !== null) { clearTimeout(closing.current); closing.current = null; }
      measureNow.current = null;
      now.current = NO_KEYBOARD;
      setGeometry(NO_KEYBOARD);
    };
  }, [active]);
  /** Sube la hoja con el último alto medido para este campo. `false`: no se anticipa (sin medida, ya hay teclado, zoom). */
  const anticipateNow = useCallback((field: HTMLElement) => {
    const viewport = window.visualViewport;
    const measure = measureNow.current;
    if (!measure || !viewport || pending.current || now.current.keyboard) return false;
    if (viewport.scale !== undefined && Math.abs(viewport.scale - 1) > 0.01) return false;
    const kind = keyboardKind(field);
    if (!kind) return false;
    const layout = layoutHeight();
    const key = memoryKey(window.innerWidth, layout, kind);
    const height = recalledKeyboard(key);
    // 0 (la última vez no salió teclado) o un alto imposible para este layout: no se anticipa (MAYOR 3).
    if (height === null || !plausibleKeyboard(height, layout)) return false;
    if (closing.current !== null) { clearTimeout(closing.current); closing.current = null; }
    const timer = setTimeout(() => {
      const waiting = pending.current;
      if (!waiting) return;
      pending.current = null;
      // No llegó ningún teclado: un teclado físico, o el sistema no lo abrió. La próxima vez no se anticipa.
      if (!keyboardGeometry(layoutHeight(), viewport).keyboard) rememberKeyboard(waiting.key, 0);
      flushSync(measure);
    }, KEYBOARD_TIMEOUT_MS);
    pending.current = { key, height, timer };
    flushSync(measure);
    return true;
  }, []);
  // Con el `click` del toque, no antes: tras `touchend` llegan `mousedown` (el foco), `mouseup` y `click` en el punto tocado,
  // a veces en otra tarea. Si la hoja ya se hubiera movido (con «Reducir movimiento», de golpe), caían en otro elemento: en el
  // arnés, el foco saltaba del monto al diálogo. En la captura del `click` su destino ya está fijado, y tiene que ser el campo o
  // su etiqueta. Tras un foco nuevo (el toque ya se confirmó con el foco), sin `click`, a los 150 ms. Sobre el campo ya
  // enfocado (`clickOnly`), solo con el `click`: un `touchend` también acaba un deslizamiento (revisión del PR 217, MAYOR 1).
  const anticipate = useCallback((field: HTMLElement, clickOnly = false) => {
    let done = false;
    const stop = () => { done = true; document.removeEventListener("click", go, true); clearTimeout(timer); };
    const go = (event?: Event) => {
      if (done) return;
      stop();
      if (event && !hitsField(event.target, field)) return;
      if (field.isConnected && document.activeElement === field) anticipateNow(field);
    };
    document.addEventListener("click", go, true);
    const timer = setTimeout(clickOnly ? stop : () => go(), clickOnly ? GESTURE_WINDOW_MS : 150);
  }, [anticipateNow]);
  /** El foco salió de los campos antes de que llegara el teclado: la hoja vuelve a lo medido, sin esperar el plazo. Sin
   *  `flushSync` (revisión del PR 217, NIT): corre en un `blur`, y un `blur` puede dispararse a mitad de un commit de React (al
   *  quitar el campo enfocado del árbol), donde `flushSync` no se puede llamar. Bajar la hoja un cuadro después no se nota. */
  const settle = useCallback(() => {
    const waiting = pending.current;
    const measure = measureNow.current;
    if (!waiting || !measure) return;
    clearTimeout(waiting.timer);
    pending.current = null;
    measure();
  }, []);
  /** «Listo» (el foco salió de los campos sin destino) con el teclado abierto: la hoja empieza a bajar ya, con el teclado,
   *  en vez de esperar el `resize` de iOS. Si en 600 ms el teclado sigue ahí, la hoja vuelve a subir sobre él (no queda
   *  tapada). En una microtarea: el `blur` puede llegar a mitad de un commit de React (ver `settle`), y `flushSync` coloca la
   *  hoja antes de pintar. */
  const anticipateClose = useCallback((stillClosing: () => boolean) => {
    queueMicrotask(() => {
      const viewport = window.visualViewport;
      const measure = measureNow.current;
      if (!measure || !viewport || pending.current || closing.current !== null || !now.current.keyboard || !stillClosing()) return;
      closing.current = setTimeout(() => { closing.current = null; flushSync(measure); }, KEYBOARD_TIMEOUT_MS);
      flushSync(measure);
    });
  }, []);
  /** El foco volvió a un campo antes de que el teclado se fuera: la hoja deja de esperar el cierre y vuelve a lo medido (si el
   *  teclado sigue ahí, sobre él), sin esperar el plazo (segunda revisión del PR 217, NIT). Sin `flushSync`, como `settle`. */
  const cancelClose = useCallback(() => {
    const measure = measureNow.current;
    if (closing.current === null || !measure) return;
    clearTimeout(closing.current);
    closing.current = null;
    measure();
  }, []);
  return { geometry, now, anticipate, settle, anticipateClose, cancelClose };
}

const EDITABLE = 'input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]';
/** Lleva el campo enfocado (con su etiqueta) a la vista dentro del área desplazable de la hoja, sin mover la página: con el
 *  teclado abierto el área visible de la hoja es más baja, y el campo puede quedar fuera de ella o debajo del pie fijo
 *  (`data-sheet-dock`, el de Guardar). */
export function revealFocused(container: HTMLElement, smooth = false) {
  const field = document.activeElement;
  if (!(field instanceof HTMLElement) || !container.contains(field) || !field.matches(EDITABLE)) return;
  revealElement(container, field, smooth);
}

/** `element` (con sus etiquetas, si es un campo) en px desde el borde superior del área, y lo que tapa el pie fijo. `null`
 *  si `element` está en el pie. Los bordes no dependen del alto del área: el contenido se coloca desde arriba. */
function revealGeometry(container: HTMLElement, element: HTMLElement) {
  const dock = container.querySelector<HTMLElement>("[data-sheet-dock]");
  if (dock?.contains(element)) return null;
  let { top, bottom } = element.getBoundingClientRect();
  const labels = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement ? element.labels : null;
  for (const label of labels ? [...labels] : []) {
    if (!container.contains(label)) continue;
    const rect = label.getBoundingClientRect();
    top = Math.min(top, rect.top);
    bottom = Math.max(bottom, rect.bottom);
  }
  const box = container.getBoundingClientRect();
  // El pie solo tapa el área si es fijo: con el texto ampliado va en el flujo (Anotar, M4 del PR #207) y no tapa nada. Fijo es
  // `sticky` o, durante el movimiento en iOS, `relative` (`pinDock`): antes solo contaba `sticky`, y el campo terminaba
  // debajo del pie (segunda revisión del PR 217, BLOQUEA). Su alto, con el área segura final: el campo se coloca para cuando
  // el teclado llegó, no con los 34 px que el pie todavía tiene al empezar.
  const covering = dock && getComputedStyle(dock).position !== "static";
  const covered = covering ? withFinalSafe(container.closest<HTMLElement>("[data-bottom-sheet]"), () => dock.getBoundingClientRect().height) : 0;
  return { top: top - box.top, bottom: bottom - box.top, covered };
}

/** Cuánto desplazar el área para ver `element` si el área midiera `height` px (la actual, sin `height`). 0 si ya se ve. */
function revealShift(container: HTMLElement, element: HTMLElement, height = container.getBoundingClientRect().height) {
  const geometry = revealGeometry(container, element);
  if (!geometry) return 0;
  return revealDelta({ container: { top: 0, bottom: height }, target: geometry, coveredBottom: geometry.covered });
}

/** Lleva `element` (con sus etiquetas, si es un campo) a la vista dentro del área desplazable de la hoja, por encima del pie
 *  fijo. No hace nada si `element` está en el pie o ya se ve entero. `smooth` (iOS, al pasar de un campo a otro con el teclado
 *  abierto): con desplazamiento suave, como el que hacía el sistema, en vez de un salto. */
export function revealElement(container: HTMLElement, element: HTMLElement, smooth = false) {
  const delta = revealShift(container, element);
  if (delta === 0) return;
  if (smooth && typeof container.scrollTo === "function") container.scrollTo({ top: container.scrollTop + delta, behavior: "smooth" });
  else container.scrollTop += delta;
}

// Lo que cuenta como «el control que la persona acaba de tocar». Un segmentado (o unas pestañas) cuenta entero.
const CONTROL = 'button, a[href], label, select, [role="button"], [role="radio"], [role="checkbox"], [role="switch"], [role="tab"], [role="option"]';
const CONTROL_GROUP = '[role="radiogroup"], [role="tablist"]';
/** El control tocado dentro del área de la hoja, fuera del pie; `null` si el toque no fue en un control o fue en el pie. */
/** Al terminar una interpolación: el control o el campo recordado y, si no hay, el campo enfocado. */
function revealAnchor(node: HTMLElement, control: HTMLElement | null) {
  if (control && control.isConnected && node.contains(control)) revealElement(node, control);
  else revealFocused(node);
}

/** Lo que `revealAnchor` llevaría a la vista: el control recordado o, si no, el campo enfocado. `null` si no hay ninguno. */
function revealTarget(node: HTMLElement, control: HTMLElement | null): HTMLElement | null {
  if (control && control.isConnected && node.contains(control)) return control;
  const field = document.activeElement;
  return field instanceof HTMLElement && node.contains(field) && field.matches(EDITABLE) ? field : null;
}

export function touchedControl(container: HTMLElement, target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const control = target.closest<HTMLElement>(CONTROL);
  if (!control || !container.contains(control)) return null;
  if (container.querySelector("[data-sheet-dock]")?.contains(control)) return null;
  const group = control.closest<HTMLElement>(CONTROL_GROUP);
  return group && container.contains(group) ? group : control;
}

export function BottomSheet({ open, onOpenChange, title, description, trigger, children, closeLabel = copy.primitives.close, onCloseAutoFocus, onOpenAutoFocus, bare = false, draggable = false, expanded: expandedProp = false, adaptive = false, holdKey, wide: widePanel = false, confirmDiscard = true, closeGuarded = false, resetKey }: BottomSheetProps) {
  const reduced = useReducedMotion();
  const wide = useWide();
  const asDialog = adaptive && wide;
  const [dragExpanded, setDragExpanded] = useState<boolean | null>(null);
  const expanded = dragExpanded ?? expandedProp;
  const drag = useMotionValue(0);
  const gesture = useRef<{ id: number; startY: number; lastY: number; lastT: number; velocity: number } | null>(null);
  const { geometry: keyboard, now: keyboardNow, anticipate, settle: settleKeyboard, anticipateClose, cancelClose } = useKeyboardGeometry(open);
  // Al pasar a diálogo (cruzar 768 px) con la hoja esperando el teclado, deja de esperarlo: el diálogo no se apoya en él.
  useEffect(() => { if (asDialog) settleKeyboard(); }, [asDialog, settleKeyboard]);
  const inset = keyboard.inset;
  // El spring mueve solo lo que tapa el teclado (`inset + pan`). Lo que iOS desplaza el viewport visual (`pan`) se resta
  // en cada cuadro, sin spring: no es un movimiento de la hoja, y con spring el borde superior salía por arriba (B1).
  const pan = keyboard.pan;
  const panNow = useRef(pan);
  // El borde inferior acompaña al teclado con el spring de la hoja (el mismo del alto, más abajo); con movimiento reducido o
  // al abrir, sin transición. Antes era una transición CSS de 240 ms, distinta del spring con que cambiaba el alto.
  // React escribe el `bottom` final; antes de pintar, este efecto lo devuelve al de antes y lo lleva al nuevo con el spring.
  const sheetNode = useRef<HTMLDivElement | null>(null);
  const lift = useRef<{ value: number; running: { stop: () => void } | null; open: boolean; target: number; follow: { update: (value: number) => void; done: () => void } | null; pin: { place: () => void; release: () => void } | null; safe: number | null; safeLast: number }>({ value: 0, running: null, open: false, target: 0, follow: null, pin: null, safe: null, safeLast: 1 });
  useLayoutEffect(() => {
    const node = sheetNode.current;
    const current = lift.current;
    // Al cerrar con el teclado abierto, la hoja sale y el borde baja a 0 con el mismo spring desde ese mismo commit, mientras
    // la hoja todavía está (revisión del #210, N1: saltaba a 0).
    // Durante la salida se conserva el desplazamiento de antes: el spring sigue en la misma escala (`inset + pan`) y la hoja baja
    // de forma continua. Si se pusiera en 0 en el commit del cierre, `place(from)` la subía de golpe lo desplazado (revisión 1
    // del #213, MAYOR 2).
    if (open) panNow.current = pan;
    const place = (value: number) => { if (node && !asDialog) node.style.bottom = `${Math.max(0, value - panNow.current)}px`; };
    const target = open ? inset + pan : 0;
    // Un commit siguiente de la salida (el teclado que vuelve a 0) no reinicia el spring que ya va a 0 (segunda revisión).
    if (!open && !current.open && current.running && current.target === 0) return;
    // Solo cambió el desplazamiento: el spring (si va) sigue igual y el borde se corrige ya.
    if (open && current.open && target === current.target) { place(current.value); return; }
    current.running?.stop();
    current.running = null;
    current.pin?.release();
    current.pin = null;
    // El alto que seguía al borde anterior se suelta aquí; si el alto máximo cambió en este commit, el efecto del alto lo
    // vuelve a enganchar a este spring (B1, más abajo).
    current.follow = null;
    const from = current.value;
    current.value = target;
    current.target = target;
    const opening = open && !current.open;
    current.open = open;
    // Al abrir, sin transición, y con el borde donde va (si se reabre durante la salida, no queda uno intermedio).
    if (opening) place(target);
    // La fracción del área segura que pide el render (0 con el teclado, 1 sin él). Si una animación anterior quedó a medias, la
    // variable vuelve a la del render al salir por aquí (segunda revisión del PR 217, NIT).
    const safeTo = node?.hasAttribute("data-keyboard") ? 0 : 1;
    // La del render anterior: de ahí parte si no hay una animación a medias.
    const safeLast = current.safeLast;
    current.safeLast = safeTo;
    const settleSafe = () => { if (node && current.safe !== null && current.safe !== safeTo) setSafe(node, safeFinal(node)); current.safe = null; };
    if (!node || opening || asDialog || reduced || from === target) { if (!opening) place(target); settleSafe(); return; }
    place(from);
    current.value = from;
    // Prueba en el iPhone (22 dic 2026, «el boton de cerrar la hoja llega tarde»): con el teclado, el render pone el área segura
    // inferior en 0 de golpe, y el pie (con el botón) bajaba unos 34 px hacia el teclado en el primer cuadro. En iOS, el área
    // segura baja con el borde, en la misma fracción: entera con la hoja abajo, 0 con la hoja sobre el teclado. Al terminar
    // queda la que pide el render. Android y escritorio, sin cambios.
    const ios = iosWebKit();
    // De la fracción en que va (la de la animación interrumpida, o la del render anterior) a la final, con el avance del borde.
    // Antes iba de «entera abajo» a «0 sobre el teclado» por el alto del borde, y con una barra de 60 px sin teclado (la final
    // es la entera) o de 336 a 290 px saltaba al terminar (segunda revisión del PR 217, NIT).
    const safeFrom = current.safe ?? safeLast;
    const safeAt = node && ios ? (value: number) => {
      const progress = Math.min(1, Math.max(0, (value - from) / (target - from)));
      current.safe = safeFrom + (safeTo - safeFrom) * progress;
      node.style.setProperty(SAFE_VAR, `calc(env(safe-area-inset-bottom) * ${current.safe.toFixed(3)})`);
    } : null;
    if (!safeAt) settleSafe();
    safeAt?.(from);
    // El alto y el desplazamiento del área se enganchan en el efecto del alto, después de este: el pie se coloca al final de
    // este commit, antes de pintar (una microtarea).
    if (ios && sheetNode.current) {
      const frame = sheetNode.current;
      queueMicrotask(() => { if (current.running && !current.pin) { current.pin = pinDock(frame); } current.pin?.place(); });
    }
    current.running = animate(from, target, {
      // Teclado sin saltos (22 dic 2026): en iOS, con la hoja abierta, el borde sube con el teclado con una salida rápida (token
      // `keyboard`, por delante de él): el spring `sheet` era más lento y el teclado tapaba el pie. Al cerrar, y en Android y
      // escritorio, el spring de siempre.
      ...(open && ios ? keyboardMotion : sheet),
      onUpdate: (value) => { current.value = value; place(value); safeAt?.(value); current.follow?.update(value); current.pin?.place(); },
      onComplete: () => { current.value = target; current.running = null; place(target); if (safeAt && node) setSafe(node, safeFinal(node)); current.safe = null; const follow = current.follow; current.follow = null; follow?.done(); current.pin?.release(); current.pin = null; },
    });
  }, [inset, pan, open, asDialog, reduced]);
  useEffect(() => () => { lift.current.running?.stop(); lift.current.pin?.release(); }, []);
  // Una nueva petición de parada desde fuera (o una nueva apertura) manda sobre la que dejó el arrastre.
  const request = `${expandedProp}-${open}`;
  const [lastRequest, setLastRequest] = useState(request);
  if (lastRequest !== request) { setLastRequest(request); setDragExpanded(null); }

  // Spring sheet desde el borde inferior; con movimiento reducido, solo opacidad (MOTION_SYSTEM.md §2).
  // Como diálogo, escala .98 → 1 con opacidad (§Modal).
  const motionProps = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12 } }
    : asDialog
      ? { initial: { opacity: 0, scale: dialog.initialScale }, animate: { opacity: 1, scale: dialog.finalScale }, exit: { opacity: 0, scale: dialog.initialScale }, transition: { duration: dialog.durationMs / 1000, ease: standard } }
      : { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" }, transition: sheet };
  const settle = () => (reduced ? drag.set(0) : void animate(drag, 0, sheet));

  // PR 2 de anatomía: con cambios sin guardar, cerrar pide confirmación (`useDiscardGuard`, en modal.tsx).
  const discard = useDiscardGuard({ open, onOpenChange, enabled: confirmDiscard, guarded: closeGuarded, resetKey });
  const { requestOpenChange, requestClose } = discard;
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { id: event.pointerId, startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, velocity: 0 };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = gesture.current;
    if (!state || state.id !== event.pointerId) return;
    const dt = event.timeStamp - state.lastT;
    if (dt > 0) state.velocity = ((event.clientY - state.lastY) / dt) * 1000;
    state.lastY = event.clientY; state.lastT = event.timeStamp;
    const dy = event.clientY - state.startY;
    // Hacia arriba ofrece resistencia; hacia abajo sigue al dedo.
    drag.set(dy < 0 ? dy * 0.25 : dy);
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = gesture.current;
    if (!state || state.id !== event.pointerId) return;
    gesture.current = null;
    const dy = event.clientY - state.startY;
    if (dy > sheetDismiss.distancePx || state.velocity > sheetDismiss.velocityPxPerS) requestOpenChange(false);
    else if (dy < -48) setDragExpanded(true);
    else if (dy > 48 && expanded) setDragExpanded(false);
    settle();
  };

  // El alto máximo descuenta el teclado y nunca pasa de lo visible − 96: en iOS el viewport visual se desplaza con el teclado
  // y, sin este límite, la parte de arriba de la hoja quedaba fuera de la vista (keyboard-geometry.ts).
  const max = sheetMaxHeight(keyboard);
  // `holdKey`: el alto más grande que tuvo el área de la hoja desde que se abrió con esta clave y esta parada, como alto mínimo
  // (nunca por encima del máximo de la parada, que ya descuenta el teclado). Se mide antes de pintar, así que no hay un
  // fotograma con la hoja corta. Como diálogo no hace falta: anclado arriba, el diálogo se acorta por abajo.
  const body = useRef<HTMLDivElement | null>(null);
  const held = useRef({ key: "", height: 0 });
  // El alto máximo (y el alto fijo de la parada completa) se escriben aquí y no desde el render: durante una interpolación
  // los controla ella, y un render a mitad de camino (el teclado que cambia el máximo) no debe pisarlos (revisión del #210,
  // M2). Al terminar, `release` escribe los vigentes. Va antes de la retención, que mide con el máximo ya aplicado.
  const resizing = useRef(false);
  const fixedHeight = useRef<string | undefined>(undefined);
  const maxHeight = useRef(max);
  // B1 del pase de Impeccable sobre 5ccaded4 (17 dic 2026): el alto que sigue al teclado. Lo da el efecto del alto (más abajo).
  const retarget = useRef<(() => boolean) | null>(null);
  const lastMax = useRef(max);
  useLayoutEffect(() => {
    fixedHeight.current = draggable && expanded ? max : undefined;
    maxHeight.current = max;
    const maxChanged = lastMax.current !== max;
    lastMax.current = max;
    const node = body.current;
    // Segunda revisión del #210 (M1): durante la salida, el área se queda como estaba. Al cerrar, el teclado vuelve a 0 y el
    // máximo crece: escribirlo hacía saltar el borde superior unos 336 px hacia arriba mientras la hoja bajaba.
    if (!node || !open) return;
    // Como diálogo, el panel manda: no quedan el máximo ni el alto de la hoja (al cruzar 768 px con la hoja abierta).
    if (asDialog) { node.style.maxHeight = ""; node.style.height = ""; return; }
    // B1 del pase de Impeccable sobre 5ccaded4 (17 dic 2026; «al abrir o cerrar el teclado, la hoja sale por arriba de la
    // pantalla», 20 de 28 hojas): iOS avisa del teclado en varios eventos de resize. Con cada uno, `lift` retargeteaba el
    // `bottom`, pero el alto máximo nuevo se ignoraba mientras el alto se interpolaba (y el alto arrancaba un cuadro tarde, en el
    // ResizeObserver): el borde inferior subía y el alto bajaba detrás, y el borde superior llegaba a −189 px en la auditoría (−171 a −194 px en el arnés). Ahora, cuando el
    // alto máximo cambia, el alto se mide aquí, en el mismo commit que `lift`, y va enganchado a su spring desde el valor que
    // tiene: lo que sube el borde inferior es lo que baja el alto, en cada cuadro, y el borde superior queda quieto.
    if (maxChanged && retarget.current?.()) return;
    if (resizing.current) return;
    node.style.maxHeight = max;
    node.style.height = fixedHeight.current ?? "";
  });
  const holding = holdKey !== undefined && open && !asDialog && !(draggable && expanded);
  // La clave lleva el máximo EFECTIVO (lo visible − 96, o el del layout sin medida), no la cadena de `max`: esa incluye `inset`,
  // que cambia cuando iOS desplaza el viewport visual aunque el máximo no cambie, y la retención de Anotar (Gasto → Ingreso) se
  // reiniciaba y la hoja se acortaba (revisión 2 del #213, NIT 6; anterior a este PR).
  const holdId = `${holdKey}|${keyboard.visible === null ? max : Math.max(0, keyboard.visible - SHEET_TOP_GAP)}`;
  useLayoutEffect(() => {
    const node = body.current;
    if (!node) return;
    // Durante la salida, la retención se queda (la hoja no se acorta de golpe mientras baja); al reabrir se vuelve a medir.
    if (!open) { held.current = { key: "", height: 0 }; return; }
    if (!holding) { held.current = { key: "", height: 0 }; node.style.minHeight = ""; return; }
    if (held.current.key !== holdId) { held.current = { key: holdId, height: 0 }; node.style.minHeight = ""; }
    // Mientras el alto se interpola, lo medido es un paso intermedio, no un alto de la hoja: no se retiene.
    if (resizing.current) return;
    held.current.height = Math.max(held.current.height, node.offsetHeight);
    node.style.minHeight = `min(${held.current.height}px, ${max})`;
  });
  // Con el teclado abierto o cambiando de alto, y al enfocar un campo, el campo enfocado (y su etiqueta) se lleva a la vista
  // dentro del área desplazable. Como diálogo no hace falta: el navegador lo hace con el panel. PR #207 (pre-revisión del
  // gestor, 16 dic 2026, M5): no con cada cambio de `inset`. Con el teclado abierto, iOS cambia `offsetTop` cuando la página se
  // desplaza, y la hoja volvía de golpe al campo aunque la persona la hubiera desplazado. Solo al abrir o cerrar el teclado y
  // cuando cambia el alto visible; el foco tiene su propio camino (onBodyFocus).
  // Regresión del PR #207 (16 dic 2026, «hay un salto horrible» al abrir el teclado): si el alto de la hoja se está
  // interpolando (el teclado cambió el alto máximo), el campo se lleva a la vista una sola vez, al terminar.
  useEffect(() => {
    const node = body.current;
    if (!node || !open || asDialog) return;
    if (resizing.current) revealAfter.current = true;
    else revealFocused(node);
  }, [asDialog, open, keyboard.keyboard, keyboard.visible]);
  // PR #207 (fundadores, 15 dic 2026: «cuando cambio a con una meta la altura cambia y todo hace salto»). La hoja se apoya
  // abajo, así que cuando su contenido cambia de alto (otra opción, otro paso, el teclado que cambia el alto máximo) el borde
  // superior saltaba. Ahora, antes de pintar, la hoja se desplaza lo que cambió (el borde superior queda donde estaba) y vuelve
  // a su sitio con el spring de la hoja: el borde superior acompaña el cambio. Vale para todas las hojas, sin medir cada caso.
  // Lo que queda por debajo mientras tanto lo cubre el relleno de la hoja (after: en el panel). Con movimiento reducido, como
  // diálogo o durante un arrastre, el cambio es inmediato.
  // Regresión del PR #207 (Alejandro, PWA, 16 dic 2026: «brica la primera vez q aparece», «es como si se cerrara la modal y
  // abriera la otra», «hay un salto horrible» con el teclado). Antes, la hoja entera (con Guardar) se desplazaba lo que cambió
  // y volvía con el spring: con un cambio grande (Anotar ↔ «Cómo se pagó») parecía cerrarse y abrirse, y con el teclado ese
  // desplazamiento se sumaba al `bottom` (otra curva) y el borde superior subía y bajaba. Ahora se interpola el ALTO del área
  // de la hoja, de la medida anterior a la nueva, con el spring `sheet` (MOTION_SYSTEM: «Hoja + teclado, 0–320 ms, spring
  // sheet»): la hoja, que se apoya abajo, crece o se encoge por arriba, y el pie no se mueve. Con el teclado, el `bottom` sube
  // con el mismo spring (`lift`), así que el borde superior queda quieto mientras la hoja se apoya en el teclado.
  const lastHeight = useRef(0);
  const revealAfter = useRef(false);
  const touched = useRef<HTMLElement | null>(null);
  // El portal de Radix monta el contenido después del primer render: el nodo llega por estado, no por la ref.
  const [bodyNode, setBodyNode] = useState<HTMLDivElement | null>(null);
  const bodyRef = useCallback((node: HTMLDivElement | null) => { body.current = node; setBodyNode(node); }, []);
  // M2 del pase de Impeccable sobre 5ccaded4 (Alejandro, 17 dic 2026: «me voy con tus recoemdnaciones pero q se pruebe bien»):
  // con el teclado, si el pie fijo no deja sitio para un campo con su etiqueta, vuelve al flujo (`dockInFlow`). El pie fijo ya
  // ocupa su sitio al final del contenido (`sticky`), así que pasar a `static` no cambia el alto del área ni mueve el borde
  // superior: solo deja de taparla. Se decide antes de pintar, con el alto visible del teclado (el final, no uno intermedio de
  // la interpolación) y el alto del pie, que se vuelve a medir si cambia (el resumen de Nosotros al escribir). Durante la
  // salida se queda como estaba.
  const [dockFlow, setDockFlow] = useState(false);
  const dockFlowNow = useRef(false);
  useLayoutEffect(() => {
    const node = bodyNode;
    if (!node || asDialog) { if (dockFlowNow.current) { dockFlowNow.current = false; sheetNode.current?.removeAttribute("data-dock-flow"); setDockFlow(false); } return; }
    if (!open) return;
    let observed: HTMLElement | null = null;
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => check(true));
    const check = (sync: boolean) => {
      const dock = node.querySelector<HTMLElement>("[data-sheet-dock]");
      if (dock !== observed && observer) { if (observed) observer.unobserve(observed); if (dock) observer.observe(dock); observed = dock; }
      // Con el área segura final: durante el movimiento en iOS el pie aún lleva parte de los 34 px y, con la histéresis, se
      // quedaba en el flujo (segunda revisión del PR 217, MAYOR).
      const height = dock ? withFinalSafe(sheetNode.current, () => dock.offsetHeight) : 0;
      const next = dockInFlow({ keyboard: keyboard.keyboard, visible: keyboard.visible, dock: height, inFlow: dockFlowNow.current });
      if (next === dockFlowNow.current) return;
      dockFlowNow.current = next;
      // El atributo se escribe ya en el nodo, además del estado: el desplazamiento al campo enfocado (`revealFocused`, un efecto
      // pasivo) corre antes del render del estado, y con el pie todavía fijo contaba su alto como tapado y subía el campo de más
      // (revisión 2 del #213, NIT 1; con «Reducir movimiento» o sin interpolación del alto).
      sheetNode.current?.toggleAttribute("data-dock-flow", next);
      if (sync) flushSync(() => setDockFlow(next));
      else setDockFlow(next);
    };
    // Si el pie se sustituye (Anotar ↔ «Cómo se pagó» con el teclado abierto), se mide el nuevo.
    const swapped = typeof MutationObserver === "undefined" ? null : new MutationObserver(() => { if (node.querySelector("[data-sheet-dock]") !== observed) check(true); });
    swapped?.observe(node, { childList: true, subtree: true });
    check(false);
    return () => { observer?.disconnect(); swapped?.disconnect(); };
  }, [bodyNode, open, asDialog, keyboard.keyboard, keyboard.visible]);
  useLayoutEffect(() => {
    const node = bodyNode;
    if (!node || !open || asDialog || typeof ResizeObserver === "undefined") { lastHeight.current = 0; return; }
    lastHeight.current = node.offsetHeight;
    const edge = lift.current;
    let running: { stop: () => void } | null = null;
    const release = () => {
      node.style.height = fixedHeight.current ?? "";
      node.style.maxHeight = maxHeight.current;
      // La retención (`holdKey`) se suspende durante la interpolación (min-height manda sobre height, y la hoja saltaba al
      // alto nuevo: revisión del #210, B1) y se vuelve a fijar aquí, midiendo el alto final (N2: también si la clave cambió).
      if (held.current.key) {
        node.style.minHeight = "";
        held.current.height = Math.max(held.current.height, node.offsetHeight);
        node.style.minHeight = `min(${held.current.height}px, ${maxHeight.current})`;
      }
    };
    const onResize = () => {
      // Los fotogramas de la propia interpolación también cambian el alto: se ignoran y, al terminar, se vuelve a medir.
      if (resizing.current) return;
      const from = lastHeight.current;
      const height = node.offsetHeight;
      lastHeight.current = height;
      if (from === 0 || Math.abs(height - from) < 2 || reduced || gesture.current || fixedHeight.current !== undefined) return;
      interpolate(from, height);
    };
    // B1: el alto máximo cambió (el teclado). Mide el alto nuevo con el máximo nuevo y lleva el alto hasta él desde el que tiene
    // ahora, también a mitad de una interpolación. `false`: no aplica (movimiento reducido, un gesto, la parada completa) y el
    // máximo se escribe como siempre.
    retarget.current = () => {
      if (reduced || gesture.current || fixedHeight.current !== undefined) {
        // Si el alto seguía al borde (`lift` ya lo soltó en este commit), termina aquí: sin spring que lo cierre, quedaría a medias.
        if (resizing.current && !running) finish();
        return false;
      }
      const from = node.offsetHeight;
      if (from === 0) return false;
      running?.stop();
      running = null;
      edge.follow = null;
      node.style.height = "";
      node.style.maxHeight = maxHeight.current;
      node.style.minHeight = held.current.key ? `min(${held.current.height}px, ${maxHeight.current})` : "";
      // Con el área segura final, no con la que `lift` va interpolando (iOS): si no, en una hoja más baja que su máximo, al
      // terminar faltarían o sobrarían esos px y el alto haría un segundo movimiento.
      const height = withFinalSafe(node.closest<HTMLElement>("[data-bottom-sheet]"), () => node.offsetHeight);
      lastHeight.current = height;
      // Sin cambio de alto: si el alto venía interpolándose o siguiendo al borde, termina aquí (con el desplazamiento pendiente,
      // una sola vez, M1); si no, no hay nada que hacer (revisión 1 del #213, NIT 1).
      if (Math.abs(height - from) < 2) { if (resizing.current) finish(); return true; }
      // El alto va con el MISMO spring que el borde inferior (el de `lift`, que arrancó en este mismo commit): en cada
      // cuadro, la fracción recorrida por el borde es la del alto. Dos springs separados se desfasaban (el del alto arrancaba
      // un poco después) y el borde superior subía decenas de px. Si el borde no se mueve, el alto lleva su propio spring.
      // Se engancha desde donde va el borde AHORA, no desde donde arrancó su spring: si iOS desplaza el viewport visual con el
      // spring en marcha, cambia el máximo pero `lift` no reinicia el spring, y la fracción contada desde su inicio hacía saltar
      // el alto (revisión 1 del #213, MAYOR 1).
      const base = edge.value;
      if (!edge.running || Math.abs(edge.target - base) < 1) { interpolate(from, height); return true; }
      resizing.current = true;
      node.style.maxHeight = "none";
      node.style.minHeight = "";
      node.style.height = `${from}px`;
      const span = edge.target - base;
      // Teclado sin saltos (22 dic 2026): en iOS, el campo tocado (o el control recordado) llega a la vista con el MISMO
      // movimiento, no al final (antes, unos 200 px de golpe cuando todo había parado). Se mide en el primer cuadro, cuando
      // ya corrieron los efectos de este commit (el pie que pasa al flujo, `dockFlow`): su posición desde el borde superior del
      // área no depende del alto, y el alto final ya se conoce. El desplazamiento pendiente de `finish` queda en 0.
      const anchor = iosWebKit() ? revealTarget(node, touched.current) : null;
      let scroll: { from: number; delta: number; written: number | null; dropped: boolean } | null = null;
      const scrollAt = (fraction: number) => {
        if (!anchor) return;
        if (!scroll) {
          const shift = revealShift(node, anchor, height);
          // Hacia abajo, nunca más de lo que el área podrá desplazarse con su alto final.
          scroll = { from: node.scrollTop, delta: shift > 0 ? Math.min(shift, Math.max(0, node.scrollHeight - height - node.scrollTop)) : shift, written: null, dropped: false };
        }
        if (scroll.dropped || scroll.delta === 0) return;
        // Si la persona desplazó el área durante el movimiento, el desplazamiento es suyo: no se le pelea (revisión del PR 217, NIT).
        if (scroll.written !== null && Math.abs(node.scrollTop - scroll.written) > 1) { scroll.dropped = true; return; }
        node.scrollTop = scroll.from + scroll.delta * fraction;
        scroll.written = node.scrollTop;
      };
      edge.follow = {
        update: (value) => { const fraction = (value - base) / span; node.style.height = `${from + (height - from) * fraction}px`; scrollAt(fraction); },
        done: () => { scrollAt(1); finish(); },
      };
      return true;
    };
    const interpolate = (from: number, height: number) => {
      resizing.current = true;
      // Antes de pintar: el primer fotograma sigue con el alto de antes. Sin el máximo mientras tanto (con el teclado, el
      // alto de antes puede ser mayor que el máximo nuevo; el `bottom` sube a la vez y el borde superior no se mueve).
      node.style.maxHeight = "none";
      node.style.minHeight = "";
      node.style.height = `${from}px`;
      running = animate(from, height, {
        ...sheet,
        onUpdate: (value) => { node.style.height = `${value}px`; },
        onComplete: () => {
          running = null;
          finish();
        },
      });
    };
    const finish = () => {
      release();
      resizing.current = false;
      // Si el contenido cambió durante la interpolación, se sigue hasta la medida nueva.
      if (Math.abs(node.offsetHeight - lastHeight.current) >= 2) onResize();
      // Si no arrancó otra interpolación (o `onResize` salió antes: un gesto, la parada completa), el desplazamiento
      // pendiente se hace ahora; nunca queda para otra (revisión del #210, M1).
      if (!resizing.current && revealAfter.current) { revealAfter.current = false; revealAnchor(node, touched.current); }
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(node);
    return () => { observer.disconnect(); retarget.current = null; edge.follow = null; running?.stop(); if (resizing.current) release(); resizing.current = false; revealAfter.current = false; };
  }, [bodyNode, open, asDialog, reduced]);
  // Regresión del PR #207 (Alejandro, iPhone 17 Pro Max, 16 dic 2026: «cuando en la bottomsheet de anotar cambio entre solo
  // tu y nosotros aparece lo del pago 50 y 50 y se tapan el switch de tu y nosotros»). Con la hoja en su alto máximo, el
  // contenido se desplaza y el pie fijo queda abajo; si lo que se toca hace crecer el pie (Nosotros trae el resumen del
  // reparto, B1), el pie crece hacia arriba y tapa lo que estaba justo encima, que es el control recién tocado. Ahora la hoja
  // recuerda ese control y, cuando el contenido cambia de alto, lo lleva a la vista por encima del pie (solo si quedó tapado
  // o fuera de la vista). No usa el foco para los controles: en iOS tocar un botón no lo enfoca. Al enfocar un campo, el
  // recordado pasa a ser el campo (auditoría de UX, 16 dic 2026: en 375, el campo quedaba bajo el pie cuando este crecía).
  // Se olvida al desplazar a mano (no se pelea con la persona) y al cerrar.
  // Teclado sin saltos: la hora del último toque en la hoja. Solo un foco que sigue a un toque abre el teclado en iOS; el foco
  // programático (al abrir la hoja, el monto de Anotar) no, y no se anticipa.
  const tapGesture = useRef<Gesture | null>(null);
  const onBodyPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    touched.current = touchedControl(event.currentTarget, event.target);
  };
  const forgetTouched = () => { touched.current = null; };
  useLayoutEffect(() => {
    const node = bodyNode;
    touched.current = null;
    if (!node || !open || asDialog || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const control = touched.current;
      if (!control || !control.isConnected || !node.contains(control)) return;
      // Mientras el alto se interpola, una sola vez al terminar.
      if (resizing.current) revealAfter.current = true;
      else revealElement(node, control);
    });
    // Se observa el contenido (el pie va dentro, en el flujo): crece cuando crece el pie. Si el contenido se reemplaza (otro
    // paso de la hoja), se observa el nuevo.
    const watched = new Set<Element>();
    const watch = () => {
      for (const child of watched) if (child.parentNode !== node) { observer.unobserve(child); watched.delete(child); }
      for (const child of node.children) if (!watched.has(child)) { observer.observe(child); watched.add(child); }
    };
    watch();
    const children = typeof MutationObserver === "undefined" ? null : new MutationObserver(watch);
    children?.observe(node, { childList: true });
    return () => { observer.disconnect(); children?.disconnect(); };
  }, [bodyNode, open, asDialog]);
  const onBodyFocus = () => {
    const node = body.current;
    const field = document.activeElement;
    if (field instanceof HTMLElement && field.matches(EDITABLE) && node?.contains(field)) touched.current = field;
    // Teclado sin saltos (iOS): tocar un campo con el teclado cerrado sube la hoja ya, con el último alto medido. El campo
    // llega a la vista en ese mismo movimiento (`retarget`).
    const ios = iosWebKit();
    // Solo si el foco sigue a un toque (no a un deslizamiento) en este campo o su etiqueta: un botón que enfoca un campo
    // (Guardar con errores, credit-form.tsx) no abre el teclado en iOS (revisión del PR 217, NIT).
    if (ios && node && !asDialog && opensKeyboard(field)) cancelClose();
    const tap = tapGesture.current;
    if (ios && node && !asDialog && opensKeyboard(field) && tap && !tap.moved && performance.now() - tap.at < GESTURE_WINDOW_MS && hitsField(tap.target, field)) anticipate(field);
    // Un solo desplazamiento (auditoría de UX: el de aquí y el del teclado se sumaban): si el alto se está interpolando, el
    // campo se lleva a la vista al terminar. En iOS, al pasar de un campo a otro con el teclado abierto, con desplazamiento
    // suave (antes lo hacía el sistema, moviendo la página; ahora se evita, más abajo).
    if (node && !asDialog) requestAnimationFrame(() => { if (resizing.current) revealAfter.current = true; else revealFocused(node, ios && !reduced); });
  };
  // Teclado sin saltos (22 dic 2026; React Aria, `usePreventScroll`, consultado ese día). En iOS, enfocar un campo desplaza la
  // página (el viewport visual) para llevarlo a la vista, también con la hoja fija, y la hoja lo compensaba después del evento:
  // subía, bajaba y volvía a subir. Ahora:
  // - al pasar el foco a un campo de la hoja, se vuelve a enfocar ese campo con `preventScroll` durante el `blur` del anterior
  //   (el foco del toque llega después y no cambia nada): iOS no desplaza la página y el cursor queda donde se tocó;
  // - con «Listo» (el foco sale sin destino), el foco pasa a la hoja, para que el próximo toque en un campo vuelva a ser un cambio
  //   de foco (React Aria hace lo mismo);
  // - tocar el campo ya enfocado con el teclado cerrado (el monto de Anotar al abrir) no cambia el foco: se anticipa igual,
  //   solo con el `click` del toque (un deslizamiento también acaba en `touchend`). Límite conocido (revisión del PR 217):
  //   ese campo no pasa por un `blur`, así que su foco no lleva `preventScroll` y iOS aún puede desplazar la página al
  //   mostrar el teclado. En el arnés no lo hace (el monto está arriba y ya se ve), pero no hay un arreglo pequeño y seguro:
  //   quitar y devolver el foco en el toque es la técnica de vaul, que pierde el cursor. [V] en el iPhone;
  // - si el foco sale de los campos antes de que llegue el teclado, la hoja deja de esperarlo.
  // Solo en iOS y como hoja; Android, escritorio y el diálogo, sin cambios.
  useEffect(() => {
    const node = bodyNode;
    const frame = sheetNode.current;
    if (!open || asDialog || !node || !frame || !iosWebKit()) return;
    const onBlur = (event: FocusEvent) => {
      const from = event.target;
      const next = event.relatedTarget;
      if (next instanceof HTMLElement && next !== from && node.contains(next) && opensKeyboard(next)) { next.focus({ preventScroll: true }); return; }
      if (!(from instanceof HTMLElement) || !node.contains(from) || !opensKeyboard(from)) return;
      settleKeyboard();
      // «Listo» (sin destino) con el teclado abierto: la hoja baja ya. No si hay un toque en la página en curso o reciente (el
      // botón o el segmentado tocados con el teclado abierto): moverla podría dejar el `click` sobre otro control; esos
      // esperan el aviso de iOS, como antes. Ni si el foco volvió a un campo o la hoja se está cerrando.
      const tap = tapGesture.current;
      if (next === null && keyboardNow.current.keyboard && !(tap && performance.now() - tap.at < GESTURE_WINDOW_MS)) {
        anticipateClose(() => lift.current.open && frame.isConnected && !(document.activeElement instanceof HTMLElement && node.contains(document.activeElement) && opensKeyboard(document.activeElement)));
      }
      if (next === null) requestAnimationFrame(() => {
        const active = document.activeElement;
        if (frame.isConnected && (!active || active === document.body)) frame.focus({ preventScroll: true });
      });
    };
    const onTouchStart = (event: TouchEvent) => {
      const point = event.touches[0];
      tapGesture.current = { at: performance.now(), x: point?.clientX ?? 0, y: point?.clientY ?? 0, target: event.target, moved: event.touches.length > 1 };
    };
    const onTouchMove = (event: TouchEvent) => {
      const tap = tapGesture.current;
      const point = event.touches[0];
      if (tap && (!point || event.touches.length > 1 || Math.hypot(point.clientX - tap.x, point.clientY - tap.y) > SLOP_PX)) tap.moved = true;
    };
    const onTouchEnd = (event: TouchEvent) => {
      const active = document.activeElement;
      if (!opensKeyboard(active) || !node.contains(active) || keyboardNow.current.keyboard) return;
      const tap = tapGesture.current;
      if (!tap || tap.moved || !hitsField(tap.target, active) || !hitsField(event.target, active)) return;
      anticipate(active, true);
    };
    document.addEventListener("blur", onBlur, true);
    node.addEventListener("touchstart", onTouchStart, { passive: true, capture: true });
    node.addEventListener("touchmove", onTouchMove, { passive: true, capture: true });
    node.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      document.removeEventListener("blur", onBlur, true);
      node.removeEventListener("touchstart", onTouchStart, { capture: true });
      node.removeEventListener("touchmove", onTouchMove, { capture: true });
      node.removeEventListener("touchend", onTouchEnd);
      tapGesture.current = null;
    };
  }, [open, asDialog, bodyNode, anticipate, settleKeyboard, anticipateClose, keyboardNow]);
  // Adaptable: el contenido de la hoja va siempre dentro del mismo marco (como diálogo, el de §Modal; como hoja, uno que no
  // pinta nada), así que el árbol de React es el mismo a los dos lados de 768 px.
  // Revisión del PR 2 de anatomía: con la × en el encabezado, el primer elemento enfocable de una hoja sin `bare` pasó a ser
  // la ×. El foco inicial va, como antes, al primer control del contenido; la × solo si no hay otro.
  const focus = useReturnFocus(open, onOpenAutoFocus ?? (bare ? undefined : focusFirstControl), onCloseAutoFocus);
  const framed = (node: ReactNode) => (adaptive ? <div className={asDialog ? DIALOG_FRAME : "contents"}>{node}</div> : node);
  return (
    <Dialog.Root open={open} onOpenChange={requestOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <m.div
                className={`fixed inset-0 bg-[var(--comp-scrim)] ${asDialog ? "z-[var(--z-modal)]" : "z-[var(--z-sheet)]"}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.12 : asDialog ? dialog.durationMs / 1000 : 0.18 }}
              />
            </Dialog.Overlay>
            {framed(
              <Dialog.Content asChild forceMount {...focus.marker} onCloseAutoFocus={focus.onCloseAutoFocus} onOpenAutoFocus={focus.onOpenAutoFocus} {...(description || bare ? {} : { "aria-describedby": undefined })}>
                <m.div
                  {...motionProps}
                  data-bottom-sheet={asDialog ? undefined : ""}
                  data-modal={asDialog ? "" : undefined}
                  data-stop={draggable && !asDialog ? (expanded ? "full" : "content") : undefined}
                  // PR #207, M4: con el teclado abierto, el contenido puede compactarse (el resumen del reparto de Anotar).
                  data-keyboard={!asDialog && keyboard.keyboard ? "" : undefined}
                  // M2 del pase de Impeccable: el pie fijo vuelve al flujo cuando el teclado no le deja sitio al campo.
                  data-dock-flow={!asDialog && dockFlow ? "" : undefined}
                  // El borde inferior acompaña al teclado con `lift`: el spring de la hoja; en iOS, el tween `keyboard` (teclado sin saltos),
                  // y el área segura inferior baja con él.
                  ref={sheetNode}
                  style={asDialog ? undefined : { bottom: inset, ...(keyboard.keyboard ? { ["--sheet-safe-bottom" as string]: "0px" } : {}) }}
                  // PR 212 (revisión, N2): el eje x cerrado también en el contenedor, por si el rebote lateral viniera del asa o la cabecera.
                  className={asDialog ? (widePanel ? DIALOG_PANEL_WIDE : DIALOG_PANEL) : "fixed inset-x-0 bottom-0 z-[var(--z-sheet)] overscroll-x-none text-ink focus-visible:outline-none"}
                >
                  {/* La entrada y la salida mueven el contenedor; el arrastre mueve la hoja dentro de él (dos valores de
                      movimiento distintos, sin mezclar porcentajes con píxeles). Como diálogo, estas dos capas no pintan nada. */}
                  <m.div style={asDialog ? undefined : { y: drag }} className={asDialog ? "contents" : "relative flex flex-col rounded-t-[30px] bg-overlay shadow-sheet after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-[50vh] after:bg-overlay after:content-['']"}>
                  {/* El asa es solo un gesto de puntero (decorativa para el lector): Escape y el botón de cerrar son la vía
                      de teclado. La franja entera de 28 px responde al arrastre. El diálogo no tiene asa. */}
                  {asDialog ? null : (
                    <div
                      aria-hidden="true"
                      data-sheet-handle=""
                      onPointerDown={draggable ? onPointerDown : undefined}
                      onPointerMove={draggable ? onPointerMove : undefined}
                      onPointerUp={draggable ? onPointerUp : undefined}
                      onPointerCancel={draggable ? () => { gesture.current = null; settle(); } : undefined}
                      className={`flex h-7 shrink-0 items-center justify-center rounded-t-[30px] ${draggable ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
                    >
                      <span className="h-[5px] w-9 rounded-full bg-border-emphasis" />
                    </div>
                  )}
                  <div
                    ref={bodyRef}
                    onFocus={asDialog ? undefined : onBodyFocus}
                    onPointerDownCapture={asDialog ? undefined : onBodyPointerDown}
                    onTouchMove={asDialog ? undefined : forgetTouched}
                    onWheel={asDialog ? undefined : forgetTouched}
                    {...discard.capture}
                    data-sheet-body={asDialog ? undefined : ""}
                    // Solo se desplaza en vertical. `overflow-y: auto` sola deja `overflow-x` en `auto`, y en el iPhone el área de la
                    // hoja rebotaba de lado con el dedo (rebote elástico), con el título y la × (PWA, 16 de diciembre de 2026; anterior
                    // al #211). `clip` (que con `overflow-y: auto` computa como `hidden`), `overscroll-behavior-x: none` y
                    // `touch-action: pan-y pinch-zoom` cierran ese eje; `pinch-zoom` conserva el zoom con dos dedos. Ningún control de
                    // las hojas usa gestos horizontales, y el arrastre para cerrar va en el asa (`touch-none`), no aquí.
                    className={asDialog ? "contents" : `@container/sheet flex min-h-0 flex-col overflow-x-clip overflow-y-auto overscroll-contain overscroll-x-none touch-pan-y touch-pinch-zoom ${SHEET_PX} ${bare ? "gap-3.5 pt-0" : `gap-4 pt-0 ${SHEET_PB} has-[[data-sheet-dock]]:!pb-0`}`}
                  >
                    <SheetCloseContext.Provider value={requestClose}>
                    {bare ? children : (
                      <>
                        {/* Fundadores, 16 dic 2026, opción (a): la × en el encabezado, a la derecha, como en los marcos `bare`;
                            ya no hay «Cerrar» al final (era el primitivo de la 001). */}
                        <div className="flex items-start justify-between gap-3">
                          <Dialog.Title className="min-w-0 pt-1.5 font-serif text-[length:var(--title-l-size)] leading-[var(--title-l-line)] font-medium tracking-[var(--title-l-tracking)]">{title}</Dialog.Title>
                          <SheetCloseButton label={closeLabel} />
                        </div>
                        {description ? <Dialog.Description className="text-[length:var(--body-m-size)] leading-[var(--body-m-line)] text-ink-secondary">{description}</Dialog.Description> : null}
                        {children}
                      </>
                    )}
                    {confirmDiscard ? discard.dialog : null}
                    </SheetCloseContext.Provider>
                  </div>
                  </m.div>
                </m.div>
              </Dialog.Content>,
            )}
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}
