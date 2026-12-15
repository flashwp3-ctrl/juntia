"use client";
// Retorno del foco al cerrar (base accesible de la 001: «al cerrar, el foco vuelve al elemento que tenía el foco al abrir»).
// Radix Dialog, al cerrar, cancela el retorno de su FocusScope y enfoca solo su `Dialog.Trigger`; sin `trigger` (la hoja se
// abre desde un botón propio con `open` controlado) el foco caía en <body> y el usuario de teclado o lector volvía al principio
// de la página (verificación por agentes, 15 dic 2026: «Omitir esta vez» y «Confirmar» de la 007, «Añadir un ajuste» de la 012).
// Se guarda el elemento enfocado justo antes del foco inicial y se le devuelve al cerrar, salvo que quien abre la hoja ya lo
// decida (`onCloseAutoFocus` con `preventDefault`) o que ese elemento ya no esté en el documento.
import { useRef } from "react";

export function useReturnFocus(onOpenAutoFocus?: (event: Event) => void, onCloseAutoFocus?: (event: Event) => void) {
  const returnTo = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus(event: Event) {
      const active = document.activeElement;
      returnTo.current = active instanceof HTMLElement && active !== document.body ? active : null;
      onOpenAutoFocus?.(event);
    },
    onCloseAutoFocus(event: Event) {
      onCloseAutoFocus?.(event);
      const target = returnTo.current;
      returnTo.current = null;
      if (event.defaultPrevented || !target?.isConnected) return;
      event.preventDefault();
      target.focus({ preventScroll: true });
    },
  };
}
