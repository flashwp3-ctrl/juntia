"use client";
// 008 PR B · T048, T053, T057, T059, T061 (contracts/ui.md, «Edición»; comps 08·3, 08·6, 08·7, 08·9). La edición de la
// distribución completa del alcance (ADR-021 §6.1): pantalla a 390 y en línea a 1440 con la misma acción (D-13). Crear es
// siempre la vigente desde el mes en curso (34.17); un mes futuro siempre se guarda como ajuste (34.14) y el mes en curso
// pregunta «Solo este mes» o «Desde este mes» (D-12). La clave nace por intento y se repite solo al reintentar (FR-062). Un
// conflicto (JT601) lee la versión nueva y deja elegir: aplicar lo mío, revisar lo suyo o descartar (D-16). Ningún importe
// se calcula aquí salvo «Sin asignar» mientras se escribe, que sale del dominio (D-9).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { AmountInput as BaseAmountInput } from "@/components/ui/amount-input";
import { AppIcon } from "@/components/ui/app-icon";
import { BottomSheet, SheetDock } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { addMonths } from "@/domain/distribution";
import type { DistributionScreen } from "@/lib/db/distribution";
import { copy } from "@/lib/copy/es";
import { markFocusOnArrival } from "@/lib/a11y/focus-on-arrival";
import { shortDate } from "@/lib/format";
import { checkDistributionWriteAction, readDistributionAction, readDistributionHistoryAction, saveDistributionAction, type DistributionWriteInput, type DistributionWriteKind } from "./actions";
import { IntentionCard, UnassignedMe, UnassignedUs } from "./distribution-parts";
import { DISTRIBUTION_PATH } from "./distribution-states";
import {
  applyMine, diffDrafts, draftFromScreen, isDraftValid, liveUnassigned, lowerMonth, money, monthKind, monthParam, otherErrors,
  partnerOf, payloadFromDraft, upperMonth, type Draft, type DistributionData, type FieldChange, type GoalLine, type SaveScope,
} from "./model";
import { rejectionMessage } from "./outcome";
import { useDistributionWrite } from "./use-distribution-write";

const c = copy.distribution;
const newKey = () => crypto.randomUUID();
export type SavedKind = "created" | "from" | "only" | "adjustment" | "cleared" | "reviewed";

type Conflict =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "ready"; fresh: DistributionScreen; freshDraft: Draft; author: "me" | "partner" };

type Props = {
  data: DistributionData;
  variant: "page" | "inline";
  /** En línea (1440): al guardar o cancelar, la vista vuelve con el aviso. */
  onDone?: (saved: SavedKind | null) => void;
};

/** Lo que el editor hará al guardar: crear la vigente, un ajuste del mes futuro o preguntar en el mes en curso. */
function modeOf(screen: DistributionScreen): "create" | "future" | "current" {
  if (!screen.rule) return "create";
  return monthKind(screen) === "future" ? "future" : "current";
}

/** 08·3: los importes de la distribución usan el campo compacto del comp (texto de cuerpo), no el héroe de Anotar. */
function AmountInput(props: ComponentProps<typeof BaseAmountInput>) {
  return <BaseAmountInput {...props} fieldClassName="min-h-12! py-0! [&>span:first-child]:text-[length:var(--body-m-size)]!"
    inputClassName="text-base! font-medium! leading-normal! tracking-normal! tabular-nums" />;
}

export function DistributionEditor({ data, variant, onDone }: Props) {
  const router = useRouter();
  const [screen, setScreen] = useState(data.screen);
  const [seen, setSeen] = useState(() => draftFromScreen(data.screen));
  const [draft, setDraft] = useState(seen);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [scope, setScope] = useState<SaveScope | null>(null);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [preview, setPreview] = useState(false);
  const [monthChanged, setMonthChanged] = useState(false);
  const [tried, setTried] = useState(false);
  const lastScope = useRef<SaveScope>("standing");
  // La vista ya no se vuelve a montar con cada versión (pre-revisión del PR 176, punto 5): si llega otra pantalla por props
  // y no hay nada escrito, conflicto ni guardado en curso, el editor en línea la toma. Con cambios, lo escrito se conserva
  // y el guardado va por el conflicto de D-16.
  const [fromProps, setFromProps] = useState(data.screen);
  if (fromProps !== data.screen) {
    setFromProps(data.screen);
    if (JSON.stringify(draft) === JSON.stringify(seen) && !conflict && !scopeOpen && !monthChanged) {
      setScreen(data.screen);
      setSeen(draftFromScreen(data.screen));
      setDraft(draftFromScreen(data.screen));
    }
  }
  const ctx = screen.context;
  const mode = modeOf(screen);
  const month = mode === "create" ? screen.current_month : screen.month;
  const formId = useId();
  /** Al cerrar la hoja o el diálogo, el foco vuelve a su disparador (T064): Radix no lo encuentra porque no hay Trigger. */
  // Si al cerrarse ya hay un aviso con el foco (el conflicto de JT601 puede llegar antes que el cierre), no se lo quita.
  const returnFocus = (which: "choose" | "save") => {
    if (document.activeElement?.closest("[role=alert]")) return;
    document.getElementById(formId)?.querySelector<HTMLElement>(`[data-return="${which}"]`)?.focus();
  };

  const saved = (input: DistributionWriteInput): SavedKind =>
    mode === "create" ? "created" : input.kind === "adjustment" ? (monthKind(screen) === "current" ? "only" : "adjustment") : "from";
  const onOk = (_: unknown, input: DistributionWriteInput) => {
    const kind = saved(input);
    // El foco llega al mes de la vista (focus-on-arrival), también tras «Aplicar lo mío», que guarda por aquí.
    if (variant === "page") { markFocusOnArrival(); router.push(`${DISTRIBUTION_PATH}?mes=${monthParam(screen.month)}&listo=${kind}`); }
    else { router.refresh(); onDone?.(kind); }
  };
  // JT601: leer la versión nueva y lo cambiado (D-16); JT602: volver a leer y decirlo.
  const readConflict = (fresh: DistributionScreen) =>
    readDistributionHistoryAction({ context: ctx, cursor: null }).catch(() => ({ status: "error" as const })).then((history) => {
      const author = history.status === "ok" ? (history.page.entries.find((e) => e.kind === "operation")?.author ?? "me") : "me";
      setConflict({ phase: "ready", fresh, freshDraft: draftFromScreen(fresh), author: ctx === "me" ? "me" : author });
    });
  const onRejected = (error: string) => {
    if (error === "distributionMonthChanged") {
      // Pre-revisión del PR #176 (hallazgo 2): la pantalla nueva (mes en curso y versión) es la base del siguiente guardado;
      // lo escrito se conserva (contracts/ui.md, «Mes cambiado»: vuelve a leer y lo dice). F176-01: si la relectura trae
      // otra versión, alguien guardó entretanto y va al conflicto de D-16 con el borrador y su referencia original; adoptar
      // la versión nueva con el borrador viejo pisaría esos cambios sin pasar por JT601.
      const seenVersion = screen.version;
      void readDistributionAction({ context: ctx, month: screen.month }).then((fresh) => {
        if (fresh.status !== "ok") { setMonthChanged(true); return; }
        if (fresh.screen.version !== seenVersion) { setConflict({ phase: "loading" }); void readConflict(fresh.screen); return; }
        setMonthChanged(true);
        setScreen(fresh.screen);
        setSeen(draftFromScreen(fresh.screen));
      }).catch(() => setMonthChanged(true));
      router.refresh();
      return;
    }
    if (error !== "distributionVersionConflict") return;
    setConflict({ phase: "loading" });
    void readDistributionAction({ context: ctx, month: screen.month }).catch(() => ({ status: "error" as const })).then((fresh) => {
      if (fresh.status !== "ok") { setConflict({ phase: "failed" }); return; }
      void readConflict(fresh.screen);
    });
  };
  const write = useDistributionWrite({ run: saveDistributionAction, check: checkDistributionWriteAction, onOk, onRejected });
  const state = write.state;

  const goalName = useCallback((id: string) => data.goals.find((g) => g.id === id)?.name ?? screen.goals.find((g) => g.id === id)?.name ?? "", [data.goals, screen.goals]);
  const errors = otherErrors(draft);

  const send = useCallback((target: SaveScope, body: Draft, from: DistributionScreen) => {
    lastScope.current = target;
    setMonthChanged(false);
    const kind: DistributionWriteKind = target;
    void write.submit({
      kind, idempotencyKey: newKey(), context: ctx, expectedVersion: from.version, seenMonth: from.current_month,
      month: mode === "create" ? from.current_month : from.month,
      payload: payloadFromDraft(body, from, target, data.coupleActive),
    });
  }, [write, ctx, mode, data.coupleActive]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (write.pending || write.locked || !isDraftValid(draft)) return;
    if (mode === "create") send("standing", draft, screen);
    else if (mode === "future") send("adjustment", draft, screen);
    else { setScope(null); setScopeOpen(true); }
  };

  const applyMineOnFresh = () => {
    if (conflict?.phase !== "ready") return;
    const merged = applyMine(seen, draft, conflict.freshDraft, ctx);
    setScreen(conflict.fresh);
    setSeen(conflict.freshDraft);
    setDraft(merged);
    setConflict(null);
    write.reset();
    send(lastScope.current, merged, conflict.fresh);
  };
  const discardMine = () => {
    if (conflict?.phase !== "ready") return;
    setScreen(conflict.fresh);
    setSeen(conflict.freshDraft);
    setDraft(conflict.freshDraft);
    setConflict(null);
    write.reset();
    router.refresh();
  };

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setGoal = (goalId: string, patch: Partial<GoalLine>) => setDraft((d) => ({ ...d, goals: d.goals.map((g) => (g.goalId === goalId ? { ...g, ...patch } : g)) }));
  const live = liveUnassigned(draft, screen, data.coupleActive);
  const pending = write.pending;
  const title = mode === "future" ? c.editor.adjustmentTitle(lowerMonth(month)) : c.editor.title(lowerMonth(month));
  const saveLabel = mode === "future" ? c.editor.saveAdjustment(lowerMonth(month)) : c.editor.save;
  const base = screen.rule?.base;
  const baseHelp = mode === "create" || !base || base.state === "none" || !base.written_on
    ? c.editor.baseHelpNew
    : mode === "future" && (screen.rule?.kind === "standing" || base.state === "inherited") && !draft.baseTouched
      ? c.editor.baseHelpInherited(shortDate(base.written_on))
      : c.editor.baseHelp(shortDate(base.written_on));
  const showShared = ctx === "me" && data.coupleActive;
  const partnerName = partnerOf(screen) ?? "";

  const cancel = variant === "page" ? (
    <Link href={`${DISTRIBUTION_PATH}?mes=${monthParam(screen.month)}`} className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border-[length:var(--border-strong)] border-border px-[14px] text-[length:var(--label-m-size)] font-semibold text-ink">{c.editor.cancel}</Link>
  ) : <Button variant="ghost" onClick={() => onDone?.(null)}>{c.editor.cancel}</Button>;

  return (
    <form id={formId} aria-label={title} onSubmit={submit} noValidate className="flex flex-col gap-5">
      {/* En la página, el h1 es el título; las tarjetas del resumen llevan h3: este h2 mantiene el orden (axe, heading-order). */}
      {variant === "page" ? <h2 className="sr-only">{title}</h2> : null}
      {mode === "future" ? (
        <p className="flex items-start gap-2.5 rounded-[16px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
          <AppIcon name="calendar-blank" weight="bold" size={20} className="shrink-0 text-ink-secondary" />
          <span>{c.editor.future(upperMonth(month), lowerMonth(month))}</span>
        </p>
      ) : null}

      {ctx === "me" ? (
        <AmountInput label={c.editor.base} placeholder={c.editor.basePlaceholder} help={baseHelp} value={draft.base}
          onValueChange={(value) => set({ base: value, baseTouched: true })} />
      ) : <IntentionCard screen={screen} />}

      <div className="flex flex-col gap-1.5">
        {"me" in live ? <UnassignedMe amount={live.me} /> : <UnassignedUs result={live.us} partnerName={partnerName} />}
        {"me" in live && live.me === null ? null : <p className="text-[length:var(--label-s-size)] text-ink-secondary">{c.editor.unsavedLive}</p>}
        <LiveAnnouncement text={announcementOf(live)} />
      </div>


      <Section legend={c.editor.sections.day_to_day}>
        <AmountInput label={c.editor.amount} placeholder={c.editor.noAllocation} value={draft.dayToDay} onValueChange={(value) => set({ dayToDay: value })} />
      </Section>
      <Section legend={c.editor.sections.commitments}>
        <AmountInput label={c.editor.amount} placeholder={c.editor.noAllocation} value={draft.commitments} onValueChange={(value) => set({ commitments: value })}
          help={ctx === "me" ? c.editor.commitmentsHelp : c.editor.commitmentsHelpUs} />
      </Section>

      <Section legend={ctx === "me" ? c.editor.sections.goalsMe : c.editor.sections.goalsUs}>
        <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.editor.goalsHelp}</p>
        {draft.goals.map((line) => (
          <GoalRow key={line.goalId} line={line} name={goalName(line.goalId)} hasDate={hasDate(data, screen, line.goalId)} onChange={(patch) => setGoal(line.goalId, patch)} />
        ))}
        <Button variant="secondary" icon="flag" className="h-auto! min-h-11 max-w-full self-start py-2 text-left whitespace-normal! leading-tight!" data-return="choose" onClick={() => setGoalsOpen(true)}>{ctx === "me" ? c.editor.chooseMe : c.editor.chooseUs}</Button>
      </Section>

      {showShared ? (
        <Section legend={c.editor.sections.shared}>
          <AmountInput label={c.editor.sharedLabel} placeholder={c.editor.noAllocation} help={c.editor.sharedHelp} value={draft.shared} onValueChange={(value) => set({ shared: value })} />
        </Section>
      ) : null}

      <Section legend={c.editor.sections.other}>
        <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.editor.otherHelp}</p>
        {(draft.others.length > 0 ? draft.others : [{ label: "", amount: null }]).map((line, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Input label={c.editor.otherName} placeholder={c.editor.otherPlaceholder} value={line.label} maxLength={60}
              error={(tried || line.label.length > 0) ? (errors[i] ?? undefined) : undefined}
              onChange={(event) => setDraft((d) => ({ ...d, others: withLine(d.others, i, { label: event.target.value }) }))} />
            <AmountInput label={c.editor.amount} placeholder={c.editor.noAllocation} value={line.amount}
              onValueChange={(value) => setDraft((d) => ({ ...d, others: withLine(d.others, i, { amount: value }) }))} />
          </div>
        ))}
      </Section>

      <Feedback state={state} conflict={conflict} monthChanged={monthChanged} ctx={ctx} partnerName={partnerName}
        seen={seen} draft={draft} goalName={goalName} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()}
        onApply={applyMineOnFresh} onReview={() => setPreview(true)} onDiscard={discardMine} />

      <div role="status" aria-busy={pending} className="min-h-0 text-[length:var(--body-s-size)] font-medium text-ink">
        {pending ? c.editor.savingNote : null}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        {cancel}
        <Button type="submit" data-return="save" icon="floppy-disk" loading={pending} loadingLabel={c.editor.saving} disabled={write.locked}>{saveLabel}</Button>
      </div>

      <ScopeDialog open={scopeOpen} onOpenChange={setScopeOpen} screen={screen} value={scope} onValue={setScope} onClosed={() => returnFocus("save")}
        onSave={() => { if (!scope) return; setScopeOpen(false); send(scope, draft, screen); }} />
      <GoalsSheet open={goalsOpen} onOpenChange={setGoalsOpen} data={data} ctx={ctx} draft={draft} onClosed={() => returnFocus("choose")}
        onToggle={(goalId, on) => setDraft((d) => ({ ...d, goals: on ? [...d.goals, { goalId, amount: null, provision: false, savedProvision: false }] : d.goals.filter((g) => g.goalId !== goalId) }))} />
      {conflict?.phase === "ready" ? <PreviewDialog open={preview} onOpenChange={setPreview} fresh={conflict.fresh} goalName={goalName} /> : null}
    </form>
  );
}

/** Lo que el lector oye de «Sin asignar» mientras se escribe: solo la cifra y su estado, no la tarjeta entera. */
function announcementOf(live: ReturnType<typeof liveUnassigned>): string {
  if ("me" in live) {
    if (live.me === null) return "";
    if (live.me < 0n) return c.unassigned.over.me(money(-live.me));
    if (live.me === 0n) return c.unassigned.done.title;
    return c.editor.liveAnnounce(c.unassigned.label, money(live.me));
  }
  const us = live.us;
  if (us.state === "no_figures") return c.unassigned.noFigures.title;
  if (us.amountMinor < 0n) return c.unassigned.over.us(money(-us.amountMinor));
  if (us.amountMinor === 0n && !us.partial) return c.unassigned.done.title;
  return c.editor.liveAnnounce(us.partial ? c.unassigned.partialLabel : c.unassigned.label, money(us.amountMinor));
}

/** Tras la última tecla, el lector espera este tiempo antes de oír el nuevo «Sin asignar» (verificación por agentes, M8). */
const ANNOUNCE_DELAY_MS = 800;

/** Región viva, cortés y con retardo: no anuncia al abrir el editor, solo cuando lo escrito cambia la cifra. */
function LiveAnnouncement({ text }: { text: string }) {
  const [spoken, setSpoken] = useState("");
  const initial = useRef(text);
  const changed = useRef(false);
  useEffect(() => {
    if (!changed.current && text === initial.current) return;
    changed.current = true;
    const timer = setTimeout(() => setSpoken(text), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return <p aria-live="polite" aria-atomic="true" data-live-unassigned="" className="sr-only">{spoken}</p>;
}

const withLine = (lines: Draft["others"], i: number, patch: Partial<Draft["others"][number]>) => {
  const base = lines.length > 0 ? lines : [{ label: "", amount: null }];
  return base.map((line, j) => (j === i ? { ...line, ...patch } : line));
};

function hasDate(data: DistributionData, screen: DistributionScreen, goalId: string): boolean {
  const option = data.goals.find((g) => g.id === goalId);
  if (option) return option.targetMonth !== null;
  return screen.goals.find((g) => g.id === goalId)?.has_target_month ?? false;
}

function Section({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2.5">
      <legend className="float-left w-full pb-0.5 text-[length:var(--label-s-size)] font-semibold tracking-[0.02em] text-ink-secondary uppercase">{legend}</legend>
      {children}
    </fieldset>
  );
}

/** Una meta del borrador: su importe y «Meta | Provisión» (D-8; D-A: la marca guardada sin fecha se conserva y no vuelve). */
function GoalRow({ line, name, hasDate, onChange }: { line: GoalLine; name: string; hasDate: boolean; onChange: (patch: Partial<GoalLine>) => void }) {
  const group = useId();
  const reason = useId();
  const provisionLocked = !hasDate && !line.provision;
  const lostDate = !hasDate && line.savedProvision;
  return (
    <div className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-border p-3">
      <AmountInput label={c.editor.amountOf(name)} placeholder={c.editor.noAllocation} value={line.amount} onValueChange={(value) => onChange({ amount: value })} />
      <div role="radiogroup" aria-label={c.editor.kind(name)} aria-describedby={provisionLocked ? reason : undefined} className="flex flex-wrap gap-2">
        {([["goal", c.editor.goal], ["provision", c.editor.provision]] as const).map(([value, text]) => {
          const checked = value === "provision" ? line.provision : !line.provision;
          const disabled = value === "provision" && provisionLocked;
          return (
            <label key={value} className={`inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] px-3 text-[length:var(--label-m-size)] font-semibold ${checked ? "bg-raised text-ink shadow-raised" : "text-ink-secondary"} ${disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}>
              <input type="radio" name={group} value={value} checked={checked} disabled={disabled} className="size-4 accent-[var(--color-primary)]"
                onChange={() => onChange({ provision: value === "provision" })} />
              {text}
            </label>
          );
        })}
      </div>
      {lostDate ? <p className="inline-flex items-center gap-1 text-[length:var(--label-s-size)] font-medium text-ink"><AppIcon name="info" weight="bold" size={13} />{c.destinations.noDate}</p> : null}
      {provisionLocked ? <p id={reason} className="text-[length:var(--label-s-size)] text-ink-secondary">{c.editor.provisionNeedsDate}</p> : null}
    </div>
  );
}

function GoalsSheet({ open, onOpenChange, data, ctx, draft, onToggle, onClosed }: { open: boolean; onOpenChange: (open: boolean) => void; onClosed: () => void; data: DistributionData; ctx: "me" | "us"; draft: Draft; onToggle: (goalId: string, on: boolean) => void }) {
  return (
    // Elegir metas aplica cada casilla al borrador del editor (no hay nada que descartar al cerrar).
    <BottomSheet confirmDiscard={false} open={open} onOpenChange={onOpenChange} title={ctx === "me" ? c.editor.chooseMe : c.editor.chooseUs} description={ctx === "me" ? c.editor.chooseHelpMe : c.editor.chooseHelpUs}
      onCloseAutoFocus={(event) => { event.preventDefault(); onClosed(); }}>
      {data.goals.length === 0 ? <p className="text-[length:var(--body-s-size)] text-ink-secondary">{c.editor.noGoals}</p> : (
        <ul className="flex flex-col">
          {data.goals.map((goal) => {
            const chosen = draft.goals.some((g) => g.goalId === goal.id);
            const inactive = goal.status !== "active";
            const status = goal.status === "completed" ? c.editor.goalCompleted : goal.status === "archived" ? c.editor.goalArchived : goal.targetMonth ? c.editor.goalActive(shortDate(goal.targetMonth)) : c.editor.goalNoDate;
            return (
              <li key={goal.id} className="border-b border-border last:border-b-0">
                <label className={`flex min-h-14 items-center gap-3 py-2 ${inactive && !chosen ? "cursor-not-allowed" : "cursor-pointer"}`}>
                  <input type="checkbox" checked={chosen} disabled={inactive && !chosen} onChange={(event) => onToggle(goal.id, event.target.checked)} className="size-5 shrink-0 accent-[var(--color-primary)]" />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[length:var(--body-m-size)] font-semibold [overflow-wrap:anywhere] text-ink">{goal.name}</span>
                    <span className="text-[length:var(--label-s-size)] text-ink-secondary">{status}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {/* «Listo» sigue visible al final (la opción (a) solo quita «Cerrar»); la × del encabezado se llama «Cerrar». */}
      <SheetDock><Button size="lg" variant="secondary" className="w-full" onClick={() => onOpenChange(false)}>{c.editor.done}</Button></SheetDock>
    </BottomSheet>
  );
}

function ScopeDialog({ open, onOpenChange, screen, value, onValue, onSave, onClosed }: { open: boolean; onOpenChange: (open: boolean) => void; onClosed: () => void; screen: DistributionScreen; value: SaveScope | null; onValue: (value: SaveScope) => void; onSave: () => void }) {
  const name = useId();
  const ids = { onlyT: useId(), onlyB: useId(), fromT: useId(), fromB: useId() };
  const month = lowerMonth(screen.month);
  const next = upperMonth(addMonths(screen.month, 1));
  const replaces = value === "standing" && screen.rule?.kind === "adjustment" && screen.rule.month === screen.month;
  const option = (scope: SaveScope, titleId: string, bodyId: string, title: string, body: string) => (
    <label className={`flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] p-3 ${value === scope ? "bg-saving-subtle" : "bg-sunken"}`}>
      <input type="radio" name={name} checked={value === scope} onChange={() => onValue(scope)} aria-labelledby={titleId} aria-describedby={bodyId} className="mt-1 size-4 shrink-0 accent-[var(--color-primary)]" />
      <span className="flex flex-col gap-0.5">
        <span id={titleId} className="text-[length:var(--body-m-size)] font-semibold text-ink">{title}</span>
        <span id={bodyId} className="text-[length:var(--body-s-size)] text-pretty text-ink">{body}</span>
      </span>
    </label>
  );
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={c.scope.title} description={c.scope.description(month)}
      onCloseAutoFocus={(event) => { event.preventDefault(); onClosed(); }}
      actions={<><Button variant="ghost" onClick={() => onOpenChange(false)}>{c.scope.cancel}</Button><Button disabled={value === null} onClick={onSave}>{c.scope.save}</Button></>}>
      <div role="radiogroup" aria-label={c.scope.label} className="flex flex-col gap-2">
        {option("adjustment", ids.onlyT, ids.onlyB, c.scope.only.title, c.scope.only.body(month, next))}
        {option("standing", ids.fromT, ids.fromB, c.scope.from.title, c.scope.from.body(month))}
      </div>
      {replaces ? <p className="text-[length:var(--body-s-size)] font-medium text-ink">{c.scope.replaces(upperMonth(screen.month))}</p> : null}
    </Modal>
  );
}

function PreviewDialog({ open, onOpenChange, fresh, goalName }: { open: boolean; onOpenChange: (open: boolean) => void; fresh: DistributionScreen; goalName: (id: string) => string }) {
  const names = c.destinations.names;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={c.conflict.previewTitle(fresh.version ?? 0)} closeLabel={c.conflict.close}>
      <dl className="flex flex-col">
        {fresh.allocations.map((a, i) => (
          <div key={i} className="flex items-baseline justify-between gap-3 border-b border-border py-2 last:border-b-0">
            <dt className="text-[length:var(--body-s-size)] text-ink">{a.destination === "goal" ? goalName(a.goal_id!) : a.destination === "other" ? (a.label ?? names.other) : names[a.destination]}</dt>
            <dd className="text-[length:var(--body-s-size)] font-semibold text-ink tabular-nums">{money(a.amount_minor)}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

type FeedbackProps = {
  state: ReturnType<typeof useDistributionWrite>["state"]; conflict: Conflict | null; monthChanged: boolean; ctx: "me" | "us"; partnerName: string;
  seen: Draft; draft: Draft; goalName: (id: string) => string; onRetry: () => void; onCheck: () => void; onApply: () => void; onReview: () => void; onDiscard: () => void;
};

/** Los resultados de guardar: desconocido (Reintentar con la misma clave), rechazo, mes nuevo (JT602) y conflicto (JT601, D-16). */
function Feedback({ state, conflict, monthChanged, ctx, partnerName, seen, draft, goalName, onRetry, onCheck, onApply, onReview, onDiscard }: FeedbackProps) {
  if (state.phase === "unknown") return <WriteUnknown checking={state.checking} notFound={state.notFound} onRetry={onRetry} onCheck={onCheck} />;
  if (monthChanged) return <Alert>{c.notice.monthChanged}</Alert>;
  if (conflict) return <ConflictPanel conflict={conflict} ctx={ctx} partnerName={partnerName} seen={seen} draft={draft} goalName={goalName} onApply={onApply} onReview={onReview} onDiscard={onDiscard} />;
  if (state.phase === "rejected" && state.error !== "distributionVersionConflict" && state.error !== "distributionMonthChanged") {
    return <Alert>{c.editor.rejected(rejectionMessage(state.error, state.detail))}</Alert>;
  }
  return null;
}

function Alert({ children, focus = false }: { children: ReactNode; focus?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focus) ref.current?.focus(); }, [focus]);
  return (
    <div ref={ref} role="alert" tabIndex={focus ? -1 : undefined} className="flex items-start gap-2.5 rounded-[16px] bg-danger-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink focus-visible:outline-none">
      <AppIcon name="warning" weight="bold" size={20} className="shrink-0 text-danger" />
      <span className="min-w-0 text-pretty">{children}</span>
    </div>
  );
}

function Changes({ title, changes }: { title: string; changes: FieldChange[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1.5 rounded-[var(--radius-md)] bg-raised p-3">
      <h3 id={id} className="text-[length:var(--label-s-size)] font-semibold text-ink-secondary">{title}</h3>
      {changes.length === 0 ? <p className="text-[length:var(--body-s-size)] text-ink-secondary">{c.conflict.none}</p> : (
        <ul className="flex flex-col gap-1">
          {changes.map((change) => (
            <li key={change.key} className="flex flex-wrap items-baseline justify-between gap-x-3 text-[length:var(--body-s-size)]">
              <span className="font-medium [overflow-wrap:anywhere] text-ink">{change.label}</span>
              <span className="text-ink-secondary tabular-nums">
                {change.before === null ? `${c.conflict.added}: ${change.after}` : change.after === null ? `${c.conflict.removed}: ${change.before}` : c.conflict.change(change.before, change.after)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ConflictPanel({ conflict, ctx, partnerName, seen, draft, goalName, onApply, onReview, onDiscard }: Omit<FeedbackProps, "state" | "monthChanged" | "onRetry" | "onCheck"> & { conflict: Conflict }) {
  const changes = useMemo(() => (conflict.phase === "ready" ? {
    theirs: diffDrafts(seen, conflict.freshDraft, ctx, goalName),
    mine: diffDrafts(seen, draft, ctx, goalName),
  } : null), [conflict, seen, draft, ctx, goalName]);
  if (conflict.phase === "loading") return <p role="status" className="text-[length:var(--body-s-size)] text-ink-secondary">{c.conflict.loading}</p>;
  if (conflict.phase === "failed") return <Alert>{c.conflict.failed}</Alert>;
  const partner = conflict.author === "partner";
  const version = conflict.fresh.version ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <Alert focus>
        <span className="block">{partner ? c.conflict.partner(partnerName) : c.conflict.self}</span>
        <span className="block font-normal">{c.conflict.kept}</span>
      </Alert>
      <Changes title={partner ? c.conflict.theirsPartner(partnerName, version) : c.conflict.theirsSelf(version)} changes={changes!.theirs} />
      <Changes title={c.conflict.mine} changes={changes!.mine} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={onApply}>{c.conflict.apply(version)}</Button>
        <Button variant="secondary" onClick={onReview}>{partner ? c.conflict.reviewPartner(partnerName) : c.conflict.reviewSelf}</Button>
        <Button variant="ghost" onClick={onDiscard}>{c.conflict.discard}</Button>
      </div>
    </div>
  );
}

