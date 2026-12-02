"use client";
// 006 PR B · T054 · El plan en Anotar (06·5; FR-050, FR-051; Q18). Una fila opcional bajo «Hoy · Nosotros», nunca un paso:
// sin planes activos compatibles no aparece (cero costo para el gasto habitual); con un plan cuyas fechas incluyen hoy
// (todayInBogota), «¿Es de {plan}?» va en la misma fila y no viene seleccionado. Tocar la fila abre «Plan del gasto» dentro
// de la hoja, con «Crear plan» al final: crear vuelve a Anotar con el plan puesto y el monto intacto.
import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useWrite } from "@/features/shared/use-write";
import type { WriteOutcome, WriteStatusOutcome } from "@/features/shared/write-result";
import { AppIcon } from "@/components/ui/app-icon";
import { todayInBogota } from "@/domain/transactions";
import { copy } from "@/lib/copy/es";
import { dateRange } from "./format";
import { pickerState, type PickerPlan, type ViewContext } from "./model";

// La hoja de crear se carga al pedirla: Anotar no arrastra sus escrituras hasta que alguien crea un plan desde aquí.
const OutingFormSheet = dynamic(() => import("./outing-form-sheet").then((m) => m.OutingFormSheet), { ssr: false });

/** F130-5: los planes que Anotar ofrece en ese contexto (el servidor filtra). */
export type OutingPickerSource = { load: (context: ViewContext) => Promise<{ ok: true; plans: PickerPlan[] } | { ok: false }> };

// F130-8: en la hoja móvil, «Guardar» va fijo al fondo; con el foco del teclado (o al llevarlo a la vista) un chip deja
// por debajo un margen mayor que ese pie, así nunca queda tapado a medias por él.
const chip = "flex h-11 items-center gap-2 rounded-[14px] bg-sunken px-3 text-[0.875rem] font-medium text-ink shadow-[var(--comp-field-inset)] max-md:scroll-mb-[7.5rem]";

/** Los planes activos que quien anota ve, leídos al abrir la hoja; si la lectura falla, la fila no aparece. */
const NONE: PickerPlan[] = [];
/**
 * Sin planes, la respuesta no vuelve a pintar la hoja: la hoja abierta no se mueve (routes.a11y, «rectángulos distintos del
 * aviso»: un repintado tras abrir la redondeaba 0,41 px). Con planes, la fila aparece, que es un cambio real.
 */
export function usePickerPlans(source: OutingPickerSource | undefined, enabled: boolean, context: ViewContext) {
  const [plans, setPlans] = useState<PickerPlan[]>(NONE);
  useEffect(() => {
    if (!enabled || !source) return;
    let live = true;
    const settle = (next: PickerPlan[]) => { if (live) setPlans((current) => (current.length === 0 && next.length === 0 ? current : next)); };
    void source.load(context).then((result) => settle(result.ok ? result.plans : NONE), () => settle(NONE));
    return () => { live = false; };
  }, [enabled, source, context]);
  return { plans, add: (plan: PickerPlan) => setPlans((current) => [...current, plan]) };
}

export function usePicker(plans: readonly PickerPlan[], context: ViewContext) {
  return pickerState(plans, context, todayInBogota());
}

/** `inline`: sus chips entran en la fila de chips de Anotar como elementos propios (F130-8: 06·5b a 390). */
type RowProps = { selected: PickerPlan | null; suggestion: PickerPlan | null; onOpen: () => void; onSuggest: (plan: PickerPlan) => void; onClear: () => void; locked?: boolean; inline?: boolean };

export function PlanRow({ selected, suggestion, onOpen, onSuggest, onClear, locked = false, inline = false }: RowProps) {
  return (
    <div className={inline ? "contents" : "flex min-w-0 max-w-full items-center gap-2"} data-outing-row="">
      <button type="button" onClick={onOpen} disabled={locked} aria-label={copy.outings.picker.rowLabel(selected?.name ?? null)} className={`${chip} min-w-0 max-w-full justify-start hover:bg-raised disabled:cursor-not-allowed`}>
        <AppIcon name="bookmark-simple" size={17} className="shrink-0 text-ink-secondary" />
        <span className="shrink-0 text-ink-secondary">{copy.outings.picker.label}</span>
        <span aria-hidden="true" className="text-ink-secondary">·</span>
        <span className={`truncate ${selected ? "font-semibold" : "text-ink-secondary"}`}>{selected?.name ?? copy.outings.picker.none}</span>
        <AppIcon name="caret-right" size={14} className="ml-auto shrink-0 text-ink-secondary" />
      </button>
      {selected && !locked ? (
        <button type="button" onClick={onClear} aria-label={copy.outings.picker.clear} className={`${chip} w-11 justify-center px-0 hover:bg-raised`}>
          <AppIcon name="x" weight="bold" size={14} />
        </button>
      ) : suggestion ? (
        <button type="button" onClick={() => onSuggest(suggestion)} className={`${chip} min-w-0 max-w-[55%] shrink bg-raised font-semibold shadow-raised hover:bg-sunken`}>
          <span className="truncate">{copy.outings.picker.suggestion(suggestion.name)}</span>
        </button>
      ) : null}
    </div>
  );
}

type ListProps = {
  context: ViewContext; options: readonly PickerPlan[]; suggestion: PickerPlan | null; selected: PickerPlan | null;
  onPick: (plan: PickerPlan | null) => void; onBack: () => void; onCreated: (plan: PickerPlan) => void; footer?: string;
};

/** 06·5c · «Plan del gasto»: Sin plan, los planes activos del contexto y «Crear plan» al final. */
export function PlanList({ context, options, suggestion, selected, onPick, onBack, onCreated, footer }: ListProps) {
  const [creating, setCreating] = useState(false);
  const name = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2">
        <button type="button" onClick={onBack} aria-label={copy.outings.picker.back} className="grid size-11 place-items-center rounded-[13px] bg-raised text-ink shadow-raised hover:bg-sunken">
          <AppIcon name="arrow-left" weight="bold" size={16} />
        </button>
        <h2 className="text-center font-serif text-[length:var(--title-m-size)] font-medium text-ink">{copy.outings.picker.listTitle}</h2>
        <span />
      </div>
      <fieldset className="flex flex-col divide-y divide-border-subtle rounded-[var(--radius-lg)] bg-raised px-3 shadow-raised">
        <legend className="sr-only">{copy.outings.picker.listTitle}</legend>
        {[null, ...options].map((plan) => (
          <label key={plan?.id ?? "none"} className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-ink-secondary">
              <AppIcon name={plan ? (plan.scope === "couple" ? "users-three" : "lock-simple") : "minus"} size={15} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[length:var(--body-m-size)] font-semibold text-ink">{plan?.name ?? copy.outings.picker.none}</span>
              {plan ? (
                <span className="truncate text-[length:var(--label-s-size)] text-ink-secondary">
                  {dateRange(plan.startsOn, plan.endsOn)}{suggestion?.id === plan.id ? ` · ${copy.outings.picker.inDates}` : ""}
                </span>
              ) : null}
            </span>
            <input type="radio" name={name} checked={(selected?.id ?? null) === (plan?.id ?? null)} onChange={() => onPick(plan)} className="size-5 shrink-0 accent-[var(--color-text-primary)]" />
          </label>
        ))}
      </fieldset>
      <button type="button" onClick={() => setCreating(true)} className="inline-flex min-h-11 items-center gap-2 self-start px-1 text-[length:var(--label-m-size)] font-semibold text-ink">
        <AppIcon name="plus" weight="bold" size={16} />{copy.outings.picker.create}
      </button>
      <p className="text-[length:var(--label-s-size)] text-ink-secondary">{footer ?? copy.outings.picker.footer[context]}</p>
      {creating ? (
        <OutingFormSheet mode={{ kind: "create", scope: context === "us" ? "couple" : "me", fixedScope: true }} onClose={() => setCreating(false)}
          // F130-6: solo se asocia si el plan creado vale en el contexto de la hoja; si no (no debería, con el alcance fijo),
          // se crea igual pero el gasto sigue sin plan, y el importe y lo escrito quedan intactos.
          onDone={(saved) => (saved.scope === (context === "us" ? "couple" : "me")) && onCreated({ id: saved.id, scope: saved.scope, name: saved.name, startsOn: null, endsOn: null, status: saved.status, createdAt: new Date().toISOString() })} />
      ) : null}
    </div>
  );
}

/** 06·5e · Al pasar a un contexto donde el plan no vale, se quita y se avisa, con «Deshacer». */
export function PlanDropped({ plan, onUndo }: { plan: PickerPlan; onUndo: () => void }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-[14px] bg-sunken px-3.5 py-2.5 text-[0.8125rem] font-medium text-ink">
      <AppIcon name="info" size={17} className="mt-px shrink-0 text-ink-secondary" />
      <span className="flex-1">{copy.outings.picker.contextChanged(plan.name)}</span>
      <button type="button" onClick={onUndo} className="shrink-0 font-semibold underline underline-offset-2">{copy.outings.picker.undo}</button>
    </div>
  );
}

export type ExpensePlanSource = {
  load: (input: { transactionId: string; purpose: "private" | "shared" | "move" }) => Promise<{ ok: true; current: PickerPlan | null; plans: PickerPlan[] } | { ok: false }>;
  set: (input: { idempotencyKey: string; transactionId: string; outingId: string | null }) => Promise<WriteOutcome<{ transactionId: string; outingId: string | null }>>;
  check: (input: { action: string; idempotencyKey: string }) => Promise<WriteStatusOutcome<{ transactionId: string; outingId: string | null }>>;
};

/**
 * 06·5f y 06·9b · El campo «Plan» de Editar gasto (FR-052). Elegir guarda en el acto, con su propia escritura
 * (set_expense_outing), sin esperar a «Guardar cambios»: el contrato la tiene aparte. Un privado puede ir a un plan suyo o
 * de la pareja (Q6); un compartido, solo a uno de la pareja. Con el plan cerrado, el campo se bloquea y dice cómo seguir.
 */
export function useExpensePlan(source: ExpensePlanSource | undefined, transactionId: string | null, kind: "private" | "shared") {
  const [current, setCurrent] = useState<PickerPlan | null>(null);
  const [plans, setPlans] = useState<PickerPlan[] | null>(null);
  const [previous, setPrevious] = useState<PickerPlan | null>(null);
  // El plan de antes de la última elección: si el servidor la rechaza, el campo vuelve a él (un ref: el rechazo llega
  // en un callback creado antes de la elección).
  const before = useRef<PickerPlan | null>(null);
  useEffect(() => {
    if (!source || !transactionId) return;
    let live = true;
    void source.load({ transactionId, purpose: kind }).then((result) => {
      if (!live || !result.ok) return;
      setCurrent(result.current);
      setPlans(result.plans);
    }, () => undefined);
    return () => { live = false; };
  }, [source, transactionId, kind]);
  const run = useCallback((payload: { idempotencyKey: string; transactionId: string; outingId: string | null }) => source!.set(payload), [source]);
  const check = useCallback((input: { action: string; idempotencyKey: string }) => source!.check(input), [source]);
  const onRejected = useCallback(() => setCurrent(before.current), []);
  const write = useWrite({ action: "set_expense_outing", run, check, onRejected });
  const options = (plans ?? []).filter((p) => p.status === "active" && (kind === "private" || p.scope === "couple"));
  const pick = (plan: PickerPlan | null) => {
    // F130-2: con una escritura en curso o de resultado desconocido, no hay otra elección (ni cambio optimista).
    if (!transactionId || write.pending || write.locked || (plan?.id ?? null) === (current?.id ?? null)) return;
    before.current = current;
    setPrevious(current);
    setCurrent(plan);
    void write.submit({ idempotencyKey: crypto.randomUUID(), transactionId, outingId: plan?.id ?? null });
  };
  return { ready: plans !== null, current, options, closed: current?.status === "closed", pick, write, previous };
}
