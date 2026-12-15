"use client";
// Retorno del foco al cerrar (base accesible de la 001: «al cerrar, el foco vuelve al elemento que tenía el foco al abrir»).
// Radix Dialog, al cerrar, cancela el retorno de su FocusScope y enfoca solo su `Dialog.Trigger`; sin `trigger` (la hoja se
// abre desde un botón propio con `open` controlado) el foco caía en <body> (verificación por agentes, 15 dic 2026: «Omitir esta
// vez» y «Confirmar» de la 007, «La versión N» de la 008, «Agregar a Patrimonio» de la 010, «Añadir un ajuste» de la 012).
//
// Pre-revisión del #200 (D7):
// - El destino se recuerda MIENTRAS la hoja está cerrada (escuchando `focusin`, sin contar el contenido de esta hoja), así que no
//   depende del montaje del FocusScope: cubre el doble montaje de StrictMode y las hojas cuyo contenido se enfoca solo.
// - Un cierre que llega con la hoja todavía abierta (el desmontaje falso de StrictMode) no mueve el foco.
// - El foco se da por puesto solo si el destino es de verdad `document.activeElement`.
// - Hojas encadenadas: si al cerrar sigue abierta otra hoja, el foco solo se mueve si el destino está dentro de ella; si no, esa
//   hoja hereda el destino y no se toca el foco.
// - Si el destino ya no está, o desaparece después (una acción con éxito refresca la lista), el foco va a la fila siguiente o
//   al título de la pantalla, nunca a <body> (como `features/activity/return-focus.tsx`). Solo actúa mientras nadie tiene el foco.
import { useEffect, useId, useLayoutEffect, useRef } from "react";

type Instance = { id: string; returnTo: HTMLElement | null };
const openInstances: Instance[] = [];

const ATTR = "data-return-focus";
const WATCH_MS = 5000;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

const unfocused = () => !document.activeElement || document.activeElement === document.body || document.activeElement === document.documentElement;
const inside = (node: Element, id: string) => node.closest(`[${ATTR}="${CSS.escape(id)}"]`) !== null;

function place(target: HTMLElement): boolean {
  target.focus();
  return document.activeElement === target;
}

/** La fila siguiente (o la anterior) al destino, si el destino está en una lista o tabla; luego el título de la pantalla. */
function fallbacks(target: HTMLElement | null): HTMLElement[] {
  const out: HTMLElement[] = [];
  const row = target?.isConnected ? target.closest<HTMLElement>("li, tr, [role=row]") : null;
  for (const sibling of [row?.nextElementSibling, row?.previousElementSibling]) {
    const candidate = sibling?.querySelector<HTMLElement>(FOCUSABLE);
    if (candidate) out.push(candidate);
  }
  return out;
}
function heading(): HTMLElement | null {
  const node = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("main h2");
  if (node && !node.hasAttribute("tabindex")) node.tabIndex = -1;
  return node;
}

/** Mientras nadie tenga el foco y el destino falte, lo lleva a un respaldo; deja de mirar a los 5 s o si el foco ya está en otra parte. */
function watch(target: HTMLElement | null, backups: HTMLElement[]) {
  const rescue = () => {
    if (target?.isConnected && document.activeElement === target) return false;
    if (!unfocused()) return true;
    for (const backup of backups) if (backup.isConnected && place(backup)) return true;
    const title = heading();
    return title ? place(title) : false;
  };
  if (!target?.isConnected && rescue()) return;
  const observer = new MutationObserver(() => { if (rescue()) stop(); });
  const timer = window.setTimeout(() => stop(), WATCH_MS);
  function stop() { observer.disconnect(); window.clearTimeout(timer); }
  observer.observe(document.body, { childList: true, subtree: true });
}

export function useReturnFocus(open: boolean, onOpenAutoFocus?: (event: Event) => void, onCloseAutoFocus?: (event: Event) => void) {
  const id = useId();
  // Una hoja que se monta ya abierta (`{show && <Modal open />}`) no pasa por «cerrada»: su destino es lo enfocado al montarla,
  // leído en el primer render, antes de que el contenido tome el foco.
  const self = useRef<Instance | null>(null);
  if (self.current === null) self.current = { id, returnTo: typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null };
  const isOpen = useRef(open);
  const mounted = useRef(false);
  // Al pasar de abierta a cerrada, el destino queda fijo hasta que el cierre se resuelve (o 2 s): lo que se enfoque mientras tanto
  // (la hoja siguiente de una cadena, la animación de salida) no lo reemplaza.
  const closing = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (isOpen.current && !open) {
      closing.current = window.setTimeout(() => { closing.current = null; }, 2000);
    }
    isOpen.current = open;
  }, [open]);
  const settle = () => { if (closing.current !== null) { window.clearTimeout(closing.current); closing.current = null; } };
  // StrictMode desmonta y vuelve a montar al instante; un desmontaje de verdad deja `mounted` en falso.
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  // Cerrada: recuerda lo último enfocado fuera de esta hoja.
  useEffect(() => {
    if (open) return;
    const remember = (node: EventTarget | null) => {
      if (closing.current !== null) return;
      if (node instanceof HTMLElement && node !== document.body && !inside(node, id)) self.current!.returnTo = node;
    };
    remember(document.activeElement);
    const onFocusIn = (event: FocusEvent) => remember(event.target);
    document.addEventListener("focusin", onFocusIn, true);
    return () => document.removeEventListener("focusin", onFocusIn, true);
  }, [open, id]);

  // Abierta: se anota entre las hojas abiertas (para las encadenadas).
  useEffect(() => {
    if (!open) return;
    const instance = self.current!;
    openInstances.push(instance);
    return () => { const at = openInstances.indexOf(instance); if (at >= 0) openInstances.splice(at, 1); };
  }, [open]);

  return {
    marker: { [ATTR]: id } as Record<string, string>,
    onOpenAutoFocus(event: Event) { onOpenAutoFocus?.(event); },
    onCloseAutoFocus(event: Event) {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented) return;
      // StrictMode desmonta y vuelve a montar el FocusScope con la hoja abierta: no es un cierre.
      if (isOpen.current && mounted.current) { event.preventDefault(); return; }
      settle();
      const target = self.current!.returnTo;
      const other = openInstances.filter((instance) => instance.id !== id).at(-1);
      if (other) {
        if (target?.isConnected && inside(target, other.id)) { if (place(target)) event.preventDefault(); return; }
        if (!other.returnTo?.isConnected || inside(other.returnTo, id)) other.returnTo = target;
        event.preventDefault();
        return;
      }
      const backups = fallbacks(target);
      if (target?.isConnected && place(target)) { event.preventDefault(); watch(target, backups); return; }
      event.preventDefault();
      watch(target, backups);
    },
  };
}
