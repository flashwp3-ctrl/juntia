"use client";
// 009 PR B · F181-01 y F181-02 (revisión de GPT; FR-074, FR-090). La hoja de las escrituras de Créditos:
// - mientras el envío está en curso o su resultado es desconocido, no se cierra por ninguna vía (Cancelar, la X, Escape,
//   el clic fuera o el arrastre pasan por `onOpenChange`), como Anotar (`requestClose`): cerrar desmontaría el formulario
//   y con él la clave y la carga del reintento, y el mismo abono podría registrarse otra vez con una clave nueva;
// - tras un conflicto de versión (JT702), «Cargar lo vigente» vuelve a montar el formulario con los datos nuevos: el
//   borrador viejo nunca se reenvía con la versión nueva.
import { createContext, Fragment, useCallback, useContext, useEffect, useState, type ComponentProps } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy/es";

type Guard = { setBusy: (busy: boolean) => void; reload: () => void };
const GuardContext = createContext<Guard | null>(null);

export function GuardedSheet({ open, onOpenChange, children, ...rest }: ComponentProps<typeof BottomSheet>) {
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);
  const reload = useCallback(() => setGeneration((g) => g + 1), []);
  const guarded = (next: boolean) => {
    if (!next && busy) return;
    onOpenChange(next);
  };
  return (
    <BottomSheet {...rest} open={open} onOpenChange={guarded} closeGuarded={busy} resetKey={generation}>
      <GuardContext.Provider value={{ setBusy, reload }}>
        <Fragment key={generation}>{children}</Fragment>
      </GuardContext.Provider>
    </BottomSheet>
  );
}

/** El formulario de la hoja avisa si su escritura está en curso o desconocida; al desmontarse, deja de bloquear. */
export function useSheetBusy(busy: boolean) {
  const guard = useContext(GuardContext);
  const setBusy = guard?.setBusy;
  useEffect(() => { setBusy?.(busy); }, [setBusy, busy]);
  useEffect(() => () => setBusy?.(false), [setBusy]);
}

/** «Cargar lo vigente» tras un conflicto: vuelve a montar el formulario con los datos que ya trajo el servidor. */
export function useSheetReload(): (() => void) | null {
  return useContext(GuardContext)?.reload ?? null;
}

/** F181-01: tras JT702, un borrador abierto sobre otra versión no se reenvía; se descarta y se carga lo vigente. */
export function ConflictReload({ onReload }: { onReload: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-2.5 rounded-[16px] bg-danger-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
      <span className="text-pretty">{copy.credits.notices.conflictDraft}</span>
      <Button variant="secondary" icon="arrow-clockwise" className="self-start" onClick={onReload}>{copy.credits.notices.reload}</Button>
    </div>
  );
}
