"use client";
// FR-031, FR-031a; COMPONENT_SPECIFICATIONS.md §Modal y §BottomSheet («desde md, diálogo centrado de 520 px»; desde el 12
// nov 2026, anclado arriba salvo las confirmaciones); RESPONSIVE_SPECIFICATIONS.md, Sheets y diálogos. `role="dialog"` por defecto; P0-1, PR D (T081, T082): `alertdialog`
// para lo destructivo (§Modal: «role="alertdialog" para las destructivas. El foco inicial va en Cancelar»), y `bare`
// para la hoja de Anotar, que dibuja su propio encabezado (02·5) con el título del diálogo.
import * as Dialog from "@radix-ui/react-dialog";
import * as m from "motion/react-m";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { copy } from "@/lib/copy/es";
import { sheetTitleSize } from "@/lib/text-fit";
import { dialog } from "@/lib/motion/tokens";
import { Button } from "./button";
import { useReturnFocus } from "./return-focus";

type ModalProps = {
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
  /** Para llevar el foco inicial a un control propio (el monto de Anotar, Cancelar de una confirmación). */
  onOpenAutoFocus?: (event: Event) => void;
  role?: "dialog" | "alertdialog";
  /** Acciones propias en lugar del botón de cerrar (la destructiva al final). */
  actions?: ReactNode;
  /** Sin título ni pie propios: el contenido trae `DialogTitle` y sus controles (hoja de Anotar, 02·5). */
  bare?: boolean;
  /** Ancho máximo: 520 (hoja como diálogo) por defecto; 440 para una confirmación (§Modal, 400–480). */
  size?: "sheet" | "confirm";
  /** PR #207: cuando el diálogo terminó de salir (para cerrar después la hoja de debajo: useCloseThen). */
  onExitComplete?: () => void;
  /** PR 2 de anatomía: con cambios sin guardar, cerrar pide confirmación (ver `useDiscardGuard`). Por defecto, no: el Modal
   *  también es la confirmación y el diálogo de escritorio de hojas sin formulario. Lo activan las variantes de escritorio de
   *  las hojas con formulario (Registrar liquidación, Mover, Invitar). */
  confirmDiscard?: boolean;
  /** Ver `useDiscardGuard`: mientras una escritura está en curso o es desconocida, manda la protección de quien lo abrió. */
  closeGuarded?: boolean;
};

const standard = [0.2, 0, 0, 1] as const; // ease.standard

// Decisión de los fundadores del 12 nov 2026: desde 768 px el diálogo se ancla ARRIBA, centrado en horizontal, a
// `max(48px, 8dvh)` más el inset seguro superior. Así la hoja de Anotar en Gasto (688 px, el diálogo más alto de uso diario)
// cabe entera sin desplazarse desde unos 765 px de alto de ventana (un portátil de 1366 × 768), y a 1440 × 900 queda a 72 px
// del borde, 34 px más arriba que centrada. Si su contenido cambia de alto (Gasto → Ingreso, un aviso de error, «Tu
// cambio»), crece o se acorta por abajo y lo que está arriba no se mueve; si no cabe, se desplaza por dentro, sin pasar de
// 16 px (más el inset inferior) del borde inferior. Por debajo de 768 y en las confirmaciones (`size="confirm"`), centrado.
// El anclaje vive en este contenedor fijo, no en el panel, para que la escala de la entrada no se mezcle con la posición.
export const DIALOG_FRAME_ANCHORED = "pointer-events-none fixed inset-0 grid place-items-center p-4 [--dialog-top:calc(max(48px,8dvh)_+_env(safe-area-inset-top))] md:items-start md:pt-[var(--dialog-top)] md:pb-[calc(16px+env(safe-area-inset-bottom))]";
export const DIALOG_PANEL_HEIGHT = "max-h-[calc(100dvh-32px)] md:max-h-[calc(100dvh_-_var(--dialog-top)_-_16px_-_env(safe-area-inset-bottom))]";
const DIALOG_FRAME_CENTERED = "pointer-events-none fixed inset-0 grid place-items-center p-4";
const titleClass = "font-serif text-[length:var(--title-l-size)] leading-[var(--title-l-line)] font-medium tracking-[var(--title-l-tracking)]";

export const DialogTitle = Dialog.Title;

/**
 * PR #207 (fundadores, 15 dic 2026: «cuando le doy descartar se cierra por detras la modal de anotar y despues la modal de
 * descartar»). Una confirmación encima de una hoja o de un diálogo se cierra primero y, cuando terminó de salir, se cierra la
 * capa de debajo: nunca queda a la vista un diálogo flotando sobre nada. El foco vuelve al disparador original con el retorno
 * del foco de la hoja. Uso: `const after = useCloseThen()`; en el botón, `after.closeThen(() => setConfirming(false), onClose)`;
 * y `onClosed={after.onClosed}` en el ConfirmDialog. (Vive aquí, y `confirm-dialog.tsx` lo reexporta, para que el Modal lo use
 * sin un import circular.)
 */
export function useCloseThen() {
  const queued = useRef<(() => void) | null>(null);
  const closeThen = useCallback((close: () => void, next: () => void) => { queued.current = next; close(); }, []);
  const onClosed = useCallback(() => { const next = queued.current; queued.current = null; next?.(); }, []);
  return { closeThen, onClosed };
}

/** Cerrar desde dentro de la hoja o del diálogo (la ×): pasa por la misma petición que Escape, el scrim y el arrastre. */
export const SheetCloseContext = createContext<(() => void) | null>(null);
/** Un `onClose` explícito gana; si no hay, la petición de cierre de la hoja o del diálogo que la contiene. */
export function useSheetClose(onClose?: () => void): () => void {
  const context = useContext(SheetCloseContext);
  return onClose ?? context ?? (() => {});
}

/** Lo que cuenta como un cambio de la persona en el formulario (además de escribir en un campo). */
const CHOICE = '[role="radio"], [role="checkbox"], [role="switch"], [role="option"], [aria-pressed]';
/** Un campo que no es parte de lo que se guarda (el buscador de Vincular): escribir ahí no cuenta como un cambio. */
export const DISCARD_IGNORE = { "data-discard-ignore": "" } as const;

/**
 * PR 2 de anatomía (fundadores, 16 dic 2026, Alejandro: «voy con lo q me recomiendas»; maestro §15.10, decisión 52.3): con
 * cambios sin guardar, cerrar por cualquier vía (Escape, la ×, el scrim, el arrastre) pide confirmación, como en Anotar y con
 * su mismo texto. Lo usan BottomSheet y Modal (las variantes de escritorio de Registrar liquidación, Mover e Invitar).
 * - Un cambio es escribir en un campo o elegir una opción (radio, casilla, interruptor, segmentado). Las hojas sin formulario
 *   (confirmaciones, historiales) nunca quedan con cambios. No compara con los valores iniciales.
 * - Enviar no deja la hoja limpia: si la validación o el servidor rechazan el envío, lo escrito sigue protegido. Si la escritura
 *   sale bien, la cierra quien la abrió (con `open`), sin pasar por aquí.
 * - Mientras una escritura está en curso o tiene resultado desconocido (`guarded`), manda la protección de quien la abrió.
 * - `resetKey`: cuando cambia, lo escrito se descartó desde dentro («Cargar lo vigente» vuelve a montar el formulario).
 */
export function useDiscardGuard({ open, onOpenChange, enabled, guarded, resetKey }: { open: boolean; onOpenChange: (open: boolean) => void; enabled: boolean; guarded: boolean; resetKey?: unknown }) {
  const dirty = useRef(false);
  // La confirmación pertenece a una apertura: si la hoja se cierra desde fuera con ella abierta, no reaparece al reabrir.
  const session = useMemo(() => ({ open, resetKey }), [open, resetKey]);
  const [discardingIn, setDiscardingIn] = useState<object | null>(null);
  const discarding = open && discardingIn === session;
  const setDiscarding = (next: boolean) => setDiscardingIn(next ? session : null);
  const after = useCloseThen();
  const safe = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { dirty.current = false; }, [open, resetKey]);
  const ignored = (target: EventTarget | null) => target instanceof Element && target.closest("[data-discard-ignore]") !== null;
  const markDirty = (event: { target: EventTarget | null }) => { if (!ignored(event.target)) dirty.current = true; };
  const onClick = (event: { target: EventTarget | null }) => {
    if (event.target instanceof Element && event.target.closest(CHOICE) && !ignored(event.target)) dirty.current = true;
  };
  const requestOpenChange = (next: boolean) => {
    if (!next && enabled && !guarded && dirty.current) { setDiscarding(true); return; }
    onOpenChange(next);
  };
  const requestClose = () => requestOpenChange(false);
  const capture = { onInputCapture: markDirty, onChangeCapture: markDirty, onClickCapture: onClick };
  const dialog = (
    <Modal
      open={discarding}
      onOpenChange={setDiscarding}
      role="alertdialog"
      size="confirm"
      title={copy.annotate.discard.edit}
      description={copy.annotate.discard.description}
      onOpenAutoFocus={(event) => { event.preventDefault(); safe.current?.focus(); }}
      onExitComplete={after.onClosed}
      actions={(
        <>
          <Button ref={safe} variant="ghost" onClick={() => setDiscarding(false)}>{copy.annotate.discard.keep}</Button>
          <Button variant="danger" onClick={() => after.closeThen(() => setDiscarding(false), () => { dirty.current = false; onOpenChange(false); })}>{copy.annotate.discard.confirm}</Button>
        </>
      )}
    />
  );
  return { requestOpenChange, requestClose, capture, dialog };
}

/**
 * 005 · PR B (corrección 5, FR-042): el título centrado de las hojas con la × a la derecha (02·5 y las que la siguen), en la
 * columna central de una rejilla `2.75rem · 1fr · 2.75rem`. Con el texto al 200 % su palabra más larga («Editar», «Invitar»,
 * «Exportar») no cabía en esa columna y quedaba bajo la ×. Como el título de las tarjetas de meta (F79-2), no pasa del tamaño en
 * que cabe entera su palabra más larga; a la escala normal ese tope no se alcanza y mide 23 px como antes. PR del paso 4b: el ancho
 * de cada palabra sale de la tabla de Brygada 1918 500 medida sobre la fuente real, con el tracking del título; continuación (Linux):
 * cada palabra, con una reserva de 0,6 px por letra para el redondeo por glifo, debe caber en la columna (`sheetTitleSize`).
 *
 * F120-1 (adaptación de la cabecera autorizada el 28 nov 2026 y enfoque aprobado, «Sí, aprobado»; maestro, decisión 30): con el
 * texto ampliado, el título ya no se achica entre los controles. La cabecera que lo contiene se marca como contenedor
 * `@container/sheethead` y, cuando mide menos de 16.5rem (solo con el texto ampliado: al 100 % mide 17.5rem o más; al 200 %, 14.88rem
 * como mucho), el título baja a su propia fila, la 2, a todo el ancho, y crece hasta el tope (1,4375rem, 46 px al 200 %) en varias
 * líneas si hace falta. Los controles se quedan en la fila 1: la cabecera fija su último hijo, la ×, en la columna 3
 * (`[&>:last-child]:col-start-3`). El DOM, el orden de teclado y el único `Dialog.Title` no cambian. La reserva por letra sigue como
 * red de seguridad: a 320 al 200 %, «presupuesto» y «liquidación» no caben a 46 px en una línea y manda la fórmula.
 */
export function SheetTitle({ children }: { children: string }) {
  return (
    <div className="@container min-w-0 @max-[16.5rem]/sheethead:col-span-3 @max-[16.5rem]/sheethead:row-start-2">
      <Dialog.Title className="text-center font-serif text-[length:var(--title-size)] leading-[1.04] font-medium tracking-[-0.015em] text-balance" style={{ "--title-size": sheetTitleSize(children) } as CSSProperties}>{children}</Dialog.Title>
    </div>
  );
}
export const DialogDescription = Dialog.Description;

export function Modal({ open, onOpenChange, title, description, trigger, children, closeLabel = copy.primitives.close, onCloseAutoFocus, onOpenAutoFocus, role = "dialog", actions, bare = false, size = "sheet", onExitComplete, confirmDiscard = false, closeGuarded = false }: ModalProps) {
  const reduced = useReducedMotion();
  const seconds = dialog.durationMs / 1000;
  // Escala .98 → 1 con opacidad (MOTION_SYSTEM.md, Cuenta); con movimiento reducido, solo opacidad.
  const motionProps = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12 } }
    : { initial: { opacity: 0, scale: dialog.initialScale }, animate: { opacity: 1, scale: dialog.finalScale }, exit: { opacity: 0, scale: dialog.initialScale }, transition: { duration: seconds, ease: standard } };
  const confirm = size === "confirm";
  const focus = useReturnFocus(open, onOpenAutoFocus, onCloseAutoFocus);
  const discard = useDiscardGuard({ open, onOpenChange, enabled: confirmDiscard, guarded: closeGuarded });
  return (
    <Dialog.Root open={open} onOpenChange={discard.requestOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <AnimatePresence onExitComplete={onExitComplete}>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <m.div
                className={`fixed inset-0 bg-[var(--comp-scrim)] ${confirm ? "z-[var(--z-toast)]" : "z-[var(--z-modal)]"}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.12 : seconds }}
              />
            </Dialog.Overlay>
            {/* La posición vive en un contenedor fijo para que la escala no se mezcle con el transform de posición. Una
                confirmación sube sobre la hoja que la abrió (descartar cambios) y sobre los avisos, y se queda centrada: tiene
                alto fijo, y si aparece su aviso de error, centrada sus botones bajan la mitad de lo que bajarían anclada arriba. */}
            <div className={`${confirm ? `${DIALOG_FRAME_CENTERED} z-[var(--z-toast)]` : `${DIALOG_FRAME_ANCHORED} z-[var(--z-modal)]`}`}>
              <Dialog.Content
                asChild
                forceMount
                role={role}
                {...focus.marker}
                onCloseAutoFocus={focus.onCloseAutoFocus}
                onOpenAutoFocus={focus.onOpenAutoFocus}
                {...(description || bare ? {} : { "aria-describedby": undefined })}
              >
                <m.div
                  {...motionProps}
                  data-modal=""
                  {...(confirmDiscard ? discard.capture : {})}
                  className={`pointer-events-auto flex ${confirm ? "max-h-[calc(100dvh-32px)]" : DIALOG_PANEL_HEIGHT} w-full flex-col overflow-y-auto rounded-[var(--radius-2xl)] bg-overlay text-ink shadow-overlay focus-visible:outline-none ${confirm ? "max-w-[440px] gap-3 p-[22px]" : bare ? "max-w-[520px] gap-3.5 px-[22px] pt-5 pb-[22px]" : "max-w-[520px] gap-3 p-[22px]"}`}
                >
                  <SheetCloseContext.Provider value={discard.requestClose}>
                  {bare ? children : (
                    <>
                      <Dialog.Title className={confirm ? "font-serif text-[1.5625rem] leading-[1.04] font-medium tracking-[-0.015em]" : titleClass}>{title}</Dialog.Title>
                      {description ? <Dialog.Description className={confirm ? "text-[0.875rem] leading-[1.5] text-pretty text-ink-secondary" : "text-[length:var(--body-m-size)] leading-[var(--body-m-line)] text-ink-secondary"}>{description}</Dialog.Description> : null}
                      {children}
                      <div className="flex flex-wrap justify-end gap-2 pt-1">
                        {actions ?? (
                          <Dialog.Close asChild>
                            <Button variant="ghost">{closeLabel}</Button>
                          </Dialog.Close>
                        )}
                      </div>
                    </>
                  )}
                  {confirmDiscard ? discard.dialog : null}
                  </SheetCloseContext.Provider>
                </m.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}
