"use client";
// 006 PR B · marco de las hojas de Planes (06·2, 06·4): BottomSheet por debajo de 768 y Modal de 520 desde 768, en el mismo
// árbol (BottomSheet `adaptive`), como las hojas de metas. Título serif centrado y cierre a la derecha; con un resultado
// desconocido, cerrar pregunta antes (FR-093). Sin el verde de ahorro: el plan no es una meta (comp, «Reglas»).
import { useState, type ReactNode } from "react";
import { BottomSheet, SHEET_BARE_PB, SheetCloseButton } from "@/components/ui/bottom-sheet";
import { SheetTitle } from "@/components/ui/modal";
import { UnconfirmedClose } from "@/features/goals/goal-sheet-frame";

type Props = {
  title: string;
  onClose: (options?: { unconfirmed: boolean }) => void;
  /** `saved`: la escritura salió bien y la hoja sigue abierta con el resultado (Nueva recurrente creada): cerrar no pregunta
   *  por descartar (revisión del #211). */
  phase: "idle" | "pending" | "unknown" | "saved";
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
    <BottomSheet open onOpenChange={requestClose} closeGuarded={phase !== "idle"} title={title} bare adaptive>
      <div className={`flex flex-col gap-4 ${SHEET_BARE_PB}`}>
        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2">
          <span aria-hidden="true" />
          <SheetTitle>{title}</SheetTitle>
          <SheetCloseButton />
        </div>
        {children}
        <UnconfirmedClose open={confirming} onOpenChange={setConfirming} onRetry={onRetry} onClose={() => onClose({ unconfirmed: true })} />
      </div>
    </BottomSheet>
  );
}
