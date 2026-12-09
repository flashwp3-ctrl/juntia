"use client";
// 007 · PR C · T110 (FR-070–FR-072; ADR-019 §3 y §6; P-11; comp 07·14a, 07·14b y 07·14g). La fila opcional de Atajos en
// Anotar, debajo de la rejilla de categorías. Elegir un atajo rellena el borrador y nunca guarda: el aviso lo dice
// («Nada se guarda hasta que tú guardes»). Sin atajos del contexto, la fila no existe y Anotar es el de siempre (US-12):
// ningún paso nuevo. Los atajos se leen al abrir la hoja; si la lectura falla, tampoco hay fila.
import { useEffect, useId, useState } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import type { CapturePreset } from "@/domain/presets";
import { presetLine } from "@/features/presets/model";
import type { PresetSource } from "@/features/presets/http-source";
import { copy } from "@/lib/copy/es";
import type { SheetMember } from "./shared-types";

const NONE: CapturePreset[] = [];

/** Los atajos visibles para quien anota, leídos una vez al abrir la hoja. Una lectura fallida deja la lista vacía. */
export function usePresets(source: PresetSource | undefined, enabled: boolean) {
  const [presets, setPresets] = useState<CapturePreset[]>(NONE);
  useEffect(() => {
    if (!enabled || !source) return;
    let live = true;
    void source.load().then((result) => { if (live && result.ok && result.presets.length > 0) setPresets(result.presets); }, () => undefined);
    return () => { live = false; };
  }, [enabled, source]);
  return presets;
}

type PresetRowProps = {
  /** Ya filtrados por el contexto de la hoja (presetsFor, P4). */
  presets: readonly CapturePreset[];
  selectedId: string | null;
  onSelect: (preset: CapturePreset) => void;
  members: readonly SheetMember[];
  disabled?: boolean;
};

export function PresetRow({ presets, selectedId, onSelect, members, disabled = false }: PresetRowProps) {
  const labelId = useId();
  const noteId = useId();
  if (presets.length === 0) return null;
  const selected = presets.find((preset) => preset.id === selectedId) ?? null;
  return (
    <div className="flex flex-col gap-2" data-preset-row="">
      <span id={labelId} className="text-[0.75rem] font-medium text-ink-secondary">{copy.presets.row.label}</span>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {presets.map((preset) => {
          const active = preset.id === selectedId;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              aria-label={copy.presets.row.use(preset.name)}
              aria-describedby={active ? noteId : undefined}
              onClick={() => onSelect(preset)}
              className={`flex min-h-11 max-w-full min-w-0 items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-semibold text-ink motion-safe:transition-colors motion-safe:duration-[var(--duration-instant)] disabled:cursor-not-allowed max-md:scroll-mb-[7.5rem] ${active ? "bg-overlay shadow-[inset_0_0_0_1.5px_var(--color-text-primary)]" : "bg-sunken shadow-[var(--comp-field-inset)] hover:bg-raised"}`}
            >
              <AppIcon name="lightning" weight={active ? "fill" : "regular"} size={15} className="shrink-0" />
              <span className="truncate">{preset.name}</span>
            </button>
          );
        })}
      </div>
      {selected ? (
        <p id={noteId} aria-live="polite" className="text-[0.75rem] leading-[1.45] font-medium text-[var(--comp-field-muted-fg)]">
          {presetLine(selected, members)}. {copy.presets.row.notSaved}
        </p>
      ) : null}
    </div>
  );
}
