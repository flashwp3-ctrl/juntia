"use client";
// T081, T082 / FR-039; COMPONENT_SPECIFICATIONS.md §Modal y §SensitiveActionConfirmation (02·1): `alertdialog`, la
// consecuencia en una frase, el foco inicial en la opción segura, Escape cancela y la acción va al final. Lo usan la
// confirmación de cambios sin guardar de la hoja (FR-031a de la 001) y el diálogo de eliminar.
import { useCallback, useRef, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  /** Botón seguro, que recibe el foco inicial. */
  cancel: (ref: React.RefObject<HTMLButtonElement | null>) => ReactNode;
  confirm: ReactNode;
  children?: ReactNode;
  onCloseAutoFocus?: (event: Event) => void;
  /** Cuando el diálogo terminó de salir: lo usa useCloseThen. */
  onClosed?: () => void;
};

/**
 * PR #207 (fundadores, 15 dic 2026: «cuando le doy descartar se cierra por detras la modal de anotar y despues la modal de
 * descartar»). Una confirmación encima de una hoja o de un diálogo se cierra primero y, cuando terminó de salir, se cierra la
 * capa de debajo: nunca queda a la vista un diálogo flotando sobre nada. El foco vuelve al disparador original con el retorno
 * del foco de la hoja. Uso: `const after = useCloseThen()`; en el botón, `after.closeThen(() => setConfirming(false), onClose)`;
 * y `onClosed={after.onClosed}` en el ConfirmDialog.
 */
export function useCloseThen() {
  const queued = useRef<(() => void) | null>(null);
  const closeThen = useCallback((close: () => void, next: () => void) => { queued.current = next; close(); }, []);
  const onClosed = useCallback(() => { const next = queued.current; queued.current = null; next?.(); }, []);
  return { closeThen, onClosed };
}

export function ConfirmDialog({ open, onOpenChange, title, description, cancel, confirm, children, onCloseAutoFocus, onClosed }: ConfirmDialogProps) {
  const safe = useRef<HTMLButtonElement | null>(null);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      role="alertdialog"
      size="confirm"
      title={title}
      description={description}
      onOpenAutoFocus={(event) => { event.preventDefault(); safe.current?.focus(); }}
      onCloseAutoFocus={onCloseAutoFocus}
      onExitComplete={onClosed}
      actions={<>{cancel(safe)}{confirm}</>}
    >
      {children}
    </Modal>
  );
}
