"use client";
// 007 · PR C · T110 (FR-073–FR-075; ADR-019 §4 y §5; comp 07·14e y 07·14f, [P]). «Mi cuenta › Atajos»: los atajos que
// quien mira ve (sus privados y los de la pareja; nunca los privados de la otra persona), con su marca «Privado» o «De la
// pareja», y «Nuevo atajo». Cada fila abre su edición, con «Eliminar atajo». Al llegar a un tope, el aviso dice cuál y
// «Nuevo atajo» se apaga si los dos están llenos (P1: se cuentan por separado). Dónde se gestionan los atajos es una
// propuesta del comp que se aprueba viendo esta pantalla (ADR-019, «Fuera de este ADR»; T113).
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { categoryLook } from "@/components/ui/category-icon";
import { PRESET_LIMIT, type CapturePreset } from "@/domain/presets";
import { useAnnotate } from "@/features/expenses/annotate-provider";
import { copy } from "@/lib/copy/es";
import { limits, presetLine } from "./model";
import { PresetFormSheet, type PresetFormMode } from "./preset-form-sheet";

const t = copy.presets.screen;

function CoupleBadge() {
  return (
    <span className="inline-flex h-6 items-center gap-[5px] self-start rounded-[8px] bg-sunken px-[9px] text-[0.6875rem] leading-none font-semibold tracking-[.06em] whitespace-nowrap text-ink">
      <AppIcon name="users-three" weight="bold" size={12} />
      {copy.presets.badge.couple}
    </span>
  );
}

export function PresetsScreen({ presets }: { presets: CapturePreset[] | null }) {
  const router = useRouter();
  const { couple, notify } = useAnnotate();
  const members = couple?.members ?? null;
  const [form, setForm] = useState<{ mode: PresetFormMode; key: number } | null>(null);
  const opened = useRef(0);
  const open = (mode: PresetFormMode) => setForm({ mode, key: ++opened.current });

  if (presets === null) {
    return <p role="alert" className="mt-[22px] rounded-[16px] bg-danger-subtle px-3.5 py-3 text-[0.875rem] font-medium text-ink">{t.loadError}</p>;
  }
  const full = limits(presets, PRESET_LIMIT);
  // Sin pareja activa, solo cuenta el tope privado.
  const blocked = full.me && (full.couple || members === null);
  const limitText = (blocked && full.couple ? t.limit.both : full.me ? t.limit.me : full.couple ? t.limit.couple : null)?.(PRESET_LIMIT) ?? null;

  return (
    <div className="mt-[22px] flex flex-col gap-4">
      {limitText ? (
        <p role="status" className="flex items-start gap-2.5 rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
          <AppIcon name="warning-circle" weight="bold" size={18} className="mt-px shrink-0 text-warning" />
          {limitText}
        </p>
      ) : null}
      {presets.length === 0 ? (
        <p className="text-[0.9375rem] leading-[1.5] text-pretty text-ink-secondary">{t.empty}</p>
      ) : (
        <ul aria-label={t.list} className="flex flex-col">
          {presets.map((preset, index) => (
            <li key={preset.id} className={index === presets.length - 1 ? "" : "border-b-[length:var(--border-hairline)] border-border"}>
              <button type="button" onClick={() => open({ kind: "edit", preset })}
                className="row-stack grid min-h-16 w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-left hover:bg-sunken/60">
                <span aria-hidden="true" className={`grid size-10 place-items-center rounded-[13px] ${categoryLook(preset.categoryId).tone}`}>
                  <AppIcon name={categoryLook(preset.categoryId).icon} weight="duotone" size={20} />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="sr-only">{t.edit}: </span>
                  <span className="truncate text-[0.9375rem] font-semibold text-ink">{preset.name}</span>
                  <span className="truncate text-[0.8125rem] text-ink-secondary">{presetLine(preset, members ?? [])}</span>
                </span>
                {preset.scope === "me" ? <Badge status="private" /> : <CoupleBadge />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button size="lg" icon="plus" className="w-full" disabled={blocked} onClick={() => open({ kind: "create" })}>{t.new}</Button>
      {form ? (
        <PresetFormSheet key={form.key} mode={form.mode} members={members} onClose={() => setForm(null)}
          onDone={(message) => { notify({ tone: "success", message }); router.refresh(); }} />
      ) : null}
    </div>
  );
}
