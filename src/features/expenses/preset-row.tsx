"use client";
// 007 · PR C · T110 (FR-070–FR-072; ADR-019 §3 y §6; P-11; comp 07·14a, 07·14b y 07·14g). La fila opcional de Atajos en
// Anotar, debajo de la rejilla de categorías. Elegir un atajo rellena el borrador y nunca guarda: el aviso lo dice
// («Nada se guarda hasta que tú guardes»). Sin atajos del contexto, la fila no existe y Anotar es el de siempre (US-12):
// ningún paso nuevo. Los atajos llegan con el layout (I3 de la revisión del PR #167): la fila está desde el primer
// pintado y abrir Anotar no consulta nada. La fila es una barra de herramientas (APG toolbar) con un solo punto de
// tabulación (roving tabindex): las flechas, Inicio y Fin se mueven entre los atajos.
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import type { CapturePreset } from "@/domain/presets";
import { presetLine } from "@/features/presets/model";
import { copy } from "@/lib/copy/es";
import type { SheetMember } from "./shared-types";

type PresetRowProps = {
  /** Ya filtrados por el contexto de la hoja (presetsFor, P4). */
  presets: readonly CapturePreset[];
  /** El atajo elegido mientras el borrador sea el suyo; `null` en cuanto se edita a mano. */
  selectedId: string | null;
  onSelect: (preset: CapturePreset) => void;
  members: readonly SheetMember[];
  /** Mientras se guarda, la fila no cambia el borrador. */
  disabled?: boolean;
};

export function PresetRow({ presets, selectedId, onSelect, members, disabled = false }: PresetRowProps) {
  const labelId = useId();
  const noteId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  // Roving tabindex (APG toolbar): el punto de tabulación es el último atajo que tuvo el foco; antes de eso, el elegido o
  // el primero. Un id que ya no está en la lista (otro contexto) vuelve al elegido o al primero.
  const [focusedId, setFocusedId] = useState<string | null>(null);
  if (presets.length === 0) return null;
  const selected = presets.find((preset) => preset.id === selectedId) ?? null;
  const focusedIndex = presets.findIndex((preset) => preset.id === focusedId);
  const tabStop = focusedIndex >= 0 ? focusedIndex : Math.max(0, presets.findIndex((preset) => preset.id === selectedId));
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = presets.length - 1;
    const next = event.key === "ArrowRight" || event.key === "ArrowDown" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (index === 0 ? last : index - 1)
        : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (next === null) return;
    event.preventDefault();
    buttons.current[next]?.focus();
  };
  return (
    <div className="flex flex-col gap-2" data-preset-row="">
      <span id={labelId} className="text-[0.75rem] font-medium text-ink-secondary">{copy.presets.row.label}</span>
      <div role="toolbar" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {presets.map((preset, index) => {
          const active = preset.id === selectedId;
          return (
            <button
              key={preset.id}
              ref={(node) => { buttons.current[index] = node; }}
              type="button"
              disabled={disabled}
              tabIndex={index === tabStop ? 0 : -1}
              aria-pressed={active}
              aria-label={copy.presets.row.use(preset.name)}
              aria-describedby={active ? noteId : undefined}
              onClick={() => onSelect(preset)}
              onKeyDown={(event) => move(event, index)}
              onFocus={() => setFocusedId(preset.id)}
              className={`flex min-h-11 max-w-full min-w-0 items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-semibold text-ink motion-safe:transition-colors motion-safe:duration-[var(--duration-instant)] disabled:cursor-not-allowed disabled:opacity-60 max-md:scroll-mb-[7.5rem] ${active ? "bg-overlay shadow-[inset_0_0_0_1.5px_var(--color-text-primary)]" : "bg-sunken shadow-[var(--comp-field-inset)] hover:bg-raised"}`}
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
