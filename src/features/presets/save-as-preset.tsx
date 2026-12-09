"use client";
// 007 · PR C · T110 (FR-073; ADR-019 §5; comp 07·14d, [P] en su ubicación). «Guardar como atajo» en el detalle de un
// gasto o un ingreso: abre la hoja con el movimiento como origen. La copia la hace el servidor con la lista cerrada; el
// importe empieza vacío (P2) y el contexto en «Solo yo» (P3). El movimiento no cambia. La hoja se carga al tocar.
import { lazy, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAnnotate } from "@/features/expenses/annotate-provider";
import { copy } from "@/lib/copy/es";
import type { PresetSourceMovement } from "./preset-form-sheet";

const PresetFormSheet = lazy(() => import("./preset-form-sheet").then((m) => ({ default: m.PresetFormSheet })));

export function SaveAsPreset({ movement }: { movement: PresetSourceMovement }) {
  const { couple, notify } = useAnnotate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="lg" icon="lightning" className="w-full" onClick={() => setOpen(true)}>{copy.presets.form.fromTitle}</Button>
      {open ? (
        <Suspense fallback={null}>
          <PresetFormSheet mode={{ kind: "fromTransaction", movement }} members={couple?.members ?? null} onClose={() => setOpen(false)}
            onDone={(message) => notify({ tone: "success", message })} />
        </Suspense>
      ) : null}
    </>
  );
}
