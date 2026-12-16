"use client";
// 006 PR B · marco de las hojas de Planes (06·2, 06·4): BottomSheet por debajo de 768 y Modal de 520 desde 768, en el mismo
// árbol (BottomSheet `adaptive`), como las hojas de metas. Título serif centrado y cierre a la derecha; con un resultado
// desconocido, cerrar pregunta antes (FR-093). Sin el verde de ahorro: el plan no es una meta (comp, «Reglas»).
import { useState, type ReactNode } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { BottomSheet, SHEET_BARE_PB } from "@/components/ui/bottom-sheet";
import { SheetTitle } from "@/components/ui/modal";
import { UnconfirmedClose } from "@/features/goals/goal-sheet-frame";
import { copy } from "@/lib/copy/es";

type Props = {
  title: string;
  onClose: (options?: { unconfirmed: boolean }) => void;
  phase: "idle" | "pending" | "unknown";
  onRetry: () => void;
  children: ReactNode;
};

export function OutingSheetFrame({ title, onClose, phase, onRetry, children }: Props) {
  const [confirming, setConfirming] = useState(false);
  const requestClose = (next: boolean) => {
    if (next || phase === "pending") return;
    if (phase === "unknown") { setConfirming(true); return; }
    onClose();
  };
  return (
    <BottomSheet open onOpenChange={requestClose} title={title} bare adaptive>
      <div className={`flex flex-col gap-4 ${SHEET_BARE_PB}`}>
        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2">
          <span aria-hidden="true" />
          <SheetTitle>{title}</SheetTitle>
          <button type="button" onClick={() => requestClose(false)} aria-label={copy.primitives.close} className="grid size-11 place-items-center rounded-[13px] bg-raised text-ink shadow-raised hover:bg-sunken">
            <AppIcon name="x" weight="bold" size={16} />
          </button>
        </div>
        {children}
        <UnconfirmedClose open={confirming} onOpenChange={setConfirming} onRetry={onRetry} onClose={() => onClose({ unconfirmed: true })} />
      </div>
    </BottomSheet>
  );
}
