"use client";
// Teclado sin saltos (PR 217): una BottomSheet real, con los campos de Anotar y Nueva meta (monto, texto, Segmented, fecha y
// pie con SheetDock), para probar el teclado en el iPhone sin sesión ni datos. No llama al servidor, no importa acciones de
// gastos ni metas y el botón del pie solo cierra. Muestra la medida del teclado guardada en el dispositivo y deja borrarla
// para repetir «la primera vez». Solo para la superficie interna.
import { useState, useSyncExternalStore } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { BottomSheet, SheetDock } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { forgetKeyboards, KEYBOARD_STORAGE_KEY, storedKeyboards } from "@/components/ui/keyboard-anticipation";
import { Segmented } from "@/components/ui/segmented";
import { copy } from "@/lib/copy/es";

// La medida la escribe la hoja al usar el teclado (sin avisar): se vuelve a leer al abrir y al cerrar la hoja, al borrarla y
// cuando otra pestaña la cambia. En el servidor no hay medida.
const CHANGED = "juntia:teclado-demo";
const changed = () => window.dispatchEvent(new Event(CHANGED));
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(CHANGED, notify);
  return () => { window.removeEventListener("storage", notify); window.removeEventListener(CHANGED, notify); };
}
function snapshot() {
  try { return globalThis.localStorage?.getItem(KEYBOARD_STORAGE_KEY) ?? null; } catch { return null; }
}

export function KeyboardSheetDemo() {
  const t = copy.internal.keyboard;
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState<"me" | "us">("me");
  // Prueba en el iPhone (22 dic 2026): «el boton de cerrar la hoja llega tarde», al abrir y al cerrar el teclado. Las dos
  // opciones llevan el pie fuera de `sticky` durante el movimiento y el cierre con «Listo»; solo cambia la duración, al subir y
  // al bajar: B es la de producción (200 ms, por delante del teclado), A (250 ms) va más pegada. Se elige aquí, solo en la galería.
  const [timing, setTiming] = useState<"lead" | "even">("lead");
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const stored = raw === null ? [] : storedKeyboards();
  const onOpenChange = (next: boolean) => { setOpen(next); changed(); };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="font-mono text-[length:var(--meta-mono-size)] text-ink-secondary">{t.timing}</span>
        <Segmented
          role="radiogroup"
          label={t.timing}
          value={timing}
          onValueChange={setTiming}
          options={[{ value: "even", label: t.timingEven }, { value: "lead", label: t.timingLead }]}
        />
      </div>
      <BottomSheet
        open={open}
        onOpenChange={onOpenChange}
        title={t.sheetTitle}
        confirmDiscard={false}
        keyboardTiming={timing}
        trigger={<Button type="button" icon="note-pencil">{t.open}</Button>}
      >
        <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); onOpenChange(false); }}>
          <AmountInput label={copy.primitives.amount} />
          <Input label={t.description} />
          <Segmented
            role="radiogroup"
            label={copy.context.label}
            value={context}
            onValueChange={setContext}
            options={[{ value: "me", label: copy.context.me }, { value: "us", label: copy.context.us }]}
          />
          <p className="flex min-h-[320px] items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-border px-4 text-center text-[0.8125rem] text-ink-secondary">{t.filler}</p>
          <Input label={t.note} />
          <Input label={t.date} type="date" />
          <SheetDock>
            <Button type="submit" size="lg" icon="check" className="w-full">{t.done}</Button>
          </SheetDock>
        </form>
      </BottomSheet>
      <div className="flex flex-col gap-2" aria-live="polite">
        <span className="font-mono text-[length:var(--meta-mono-size)] text-ink-secondary">{t.stored}</span>
        {stored.length === 0 ? (
          <p className="text-[0.875rem] text-ink-secondary">{t.none}</p>
        ) : (
          <ul className="flex flex-col gap-1 font-mono text-[0.875rem] tabular-nums">
            {stored.map(([key, height]) => <li key={key}>{t.entry(key, height)}</li>)}
          </ul>
        )}
      </div>
      <Button type="button" variant="secondary" icon="trash" onClick={() => { forgetKeyboards(); changed(); }}>{t.forget}</Button>
    </div>
  );
}
