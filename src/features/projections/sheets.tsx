"use client";
// 012 PR B · T022 y T023 (FR-012, FR-020, FR-060 a FR-069, FR-082; F181-01, F181-02). Las hojas de Proyecciones: los
// supuestos de la base, la marca C-10 del inmueble, un ajuste del escenario y el borrado del escenario. Todas van en
// `GuardedSheet` de la 009, importado sin modificarlo: no se cierran con una escritura pendiente o de resultado
// desconocido, y «Reintentar» reenvía la misma carga con la misma clave. Cada borrador se envía con lo que se vio AL ABRIR
// (la declaración vigente, la versión de la marca y la del escenario); un cambio de otro lado llega como conflicto y
// «Cargar lo vigente» descarta el borrador y vuelve a montar la hoja con los datos nuevos.
import { useState, type ReactNode } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Input } from "@/components/ui/input";
import { GuardedSheet, useSheetBusy, useSheetReload } from "@/features/credits/guarded-sheet";
import { cop, dateLabel, parseRate, rateLabel, toPesos } from "@/features/credits/format";
import { WriteUnknown } from "@/features/shared/write-unknown";
import type { Adjustment, AdjustmentKind, Amount, GroupKey, OtherExpenses } from "@/domain/projections";
import { ADJUSTMENT_KINDS_BY_CONTEXT } from "@/domain/projections/validation";
import { copy } from "@/lib/copy/es";
import {
  declareBaseAssumptionsAction, deleteScenarioAction, saveScenarioAction, setAssetPaymentMarkAction, type ProjectionWriteAction,
} from "./actions";
import { decodeAdjustment, encodeAdjustment, kindAllowed, type EncodedAdjustment } from "./adjustment";
import type { ProjectionScreen } from "./model";
import { projectionErrorText, type ProjectionError, type ProjectionOutcome } from "./outcome";
import { useProjectionWrite, type ProjectionPayload } from "./use-projection-write";

const c = copy.projections;
const newKey = () => crypto.randomUUID();
const CONFLICTS: ReadonlySet<ProjectionError> = new Set(["projectionVersionConflict", "projectionAssumptionsConflict"]);

type WriteOpts = { action: ProjectionWriteAction; run: (p: ProjectionPayload) => Promise<ProjectionOutcome>; onSaved: () => void; onConflict?: () => void; stamp: unknown };
function useSheetWrite({ action, run, onSaved, onConflict, stamp }: WriteOpts) {
  const [error, setError] = useState<ProjectionError | null>(null);
  const [conflictStamp, setConflictStamp] = useState<{ at: unknown } | null>(null);
  const write = useProjectionWrite({
    action, run,
    onOk: () => { setError(null); onSaved(); },
    onRejected: (r) => { setError(r.error); if (CONFLICTS.has(r.error)) { setConflictStamp({ at: stamp }); onConflict?.(); } },
  });
  useSheetBusy(write.pending || write.locked);
  return { ...write, error, fresh: conflictStamp !== null && conflictStamp.at !== stamp };
}

function ConflictReload({ text, action, onReload, ready }: { text: string; action: string; onReload: () => void; ready: boolean }) {
  return (
    <div role="alert" className="flex flex-col gap-2.5 rounded-[16px] bg-danger-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
      <span className="text-pretty">{text}</span>
      <Button size="sm" variant="secondary" icon="arrow-clockwise" className="self-start" onClick={onReload} loading={!ready} loadingLabel={c.reloading}>{action}</Button>
    </div>
  );
}

function WriteFeedback({ write, conflict }: { write: ReturnType<typeof useSheetWrite>; conflict: { text: string; action: string } }) {
  const s = write.state;
  const reload = useSheetReload();
  if (s.phase === "unknown") return <WriteUnknown checking={s.checking} notFound={s.notFound} message={s.notice ? `${projectionErrorText(s.notice)} ${copy.writes.unknown}` : undefined} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />;
  if (write.error && CONFLICTS.has(write.error) && reload) return <ConflictReload text={conflict.text} action={conflict.action} onReload={reload} ready={write.fresh} />;
  if (write.error) return <InlineNotice tone="danger" icon="warning-circle">{projectionErrorText(write.error)}</InlineNotice>;
  return null;
}

function SheetActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:flex-wrap sm:justify-end">{children}</div>;
}

type Base = { open: boolean; onOpenChange: (open: boolean) => void; onSaved: (message: string) => void; onConflict?: () => void; stamp: unknown };

const legend = "pb-2 text-[length:var(--label-m-size)] font-semibold text-ink";
const option = "flex min-h-11 items-center gap-2 rounded-[14px] px-3 py-2 text-[0.8125rem] font-medium text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-text-primary)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink";
const selectClass = "min-h-12 w-full rounded-[var(--radius-md)] bg-raised px-3 text-base text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]";

// ---------------------------------------------------------------------------------------------------------------------
// Supuestos de la base (FR-012, FR-020, FR-068, FR-082).
// ---------------------------------------------------------------------------------------------------------------------
const GROUPS: readonly GroupKey[] = ["on_demand", "term", "restricted"];
type ExpensesKind = "none" | "fixed" | "range";

export function AssumptionsSheet({ open, onOpenChange, screen, ...rest }: Base & { screen: ProjectionScreen }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.assumptions.sheetTitle} description={c.assumptions.sheetBody} adaptive>
      {open ? <AssumptionsForm screen={screen} {...rest} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function AssumptionsForm({ screen, onSaved, onConflict, onCancel, stamp }: { screen: ProjectionScreen; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void; stamp: unknown }) {
  const [expectedCurrentId] = useState(screen.assumptions?.id ?? null);
  const current = screen.base.assumptions;
  const [groups, setGroups] = useState<readonly GroupKey[]>(current.startGroups ?? []);
  const [expenses, setExpenses] = useState<ExpensesKind>(current.otherExpenses.kind);
  const currentAmount = current.otherExpenses.kind === "fixed" ? Number(current.otherExpenses.amount) : null;
  const currentMin = current.otherExpenses.kind === "range" ? Number(current.otherExpenses.min) : null;
  const currentMax = current.otherExpenses.kind === "range" ? Number(current.otherExpenses.max) : null;
  const [amount, setAmount] = useState<number | null>(currentAmount);
  const [min, setMin] = useState<number | null>(currentMin);
  const [max, setMax] = useState<number | null>(currentMax);
  const [share, setShare] = useState<boolean | null>(current.includePartnerShare);
  const [defaultHorizon, setDefaultHorizon] = useState(screen.defaultHorizonMonths);
  const [tried, setTried] = useState(false);
  const write = useSheetWrite({ action: "projection_declare_base_assumptions", run: declareBaseAssumptionsAction, onSaved: () => onSaved(c.assumptions.saved), onConflict, stamp });
  const busy = write.pending || write.locked;
  const fixed = toPesos(amount), low = toPesos(min), high = toPesos(max);
  const amountError = tried && expenses === "fixed" && (fixed === null || fixed < 1n) ? c.editor.errors.amount : undefined;
  const rangeError = tried && expenses === "range" && (low === null || high === null || low < 1n || high <= low) ? c.editor.errors.range : undefined;
  const toggle = (g: GroupKey) => setGroups((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));
  const submit = () => {
    setTried(true);
    const otherExpenses: OtherExpenses | null = expenses === "none" ? { kind: "none" }
      : expenses === "fixed" ? (fixed !== null && fixed > 0n ? { kind: "fixed", amount: fixed } : null)
        : low !== null && high !== null && low > 0n && high > low ? { kind: "range", min: low, max: high } : null;
    if (otherExpenses === null) return;
    void write.submit({
      idempotencyKey: newKey(), context: screen.context, expectedCurrentId, otherExpenses: encodeExpenses(otherExpenses),
      startGroups: screen.context === "me" ? groups : null, includePartnerShare: screen.context === "me" ? share : null, defaultHorizonMonths: defaultHorizon,
    });
  };
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <fieldset className="flex flex-col gap-1">
        <legend className={legend}>{c.assumptions.startGroups.legend}</legend>
        {GROUPS.map((g) => (
          <label key={g} className={option}>
            <input type="checkbox" checked={groups.includes(g)} onChange={() => toggle(g)} disabled={busy || screen.context !== "me"} className="size-4 accent-[var(--color-action-primary)]" />
            {c.assumptions.startGroups[g]}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className={legend}>{c.assumptions.other.legend}</legend>
        {(["none", "fixed", "range"] as const).map((k) => (
          <label key={k} className={option}>
            <input type="radio" name="other-expenses" checked={expenses === k} onChange={() => setExpenses(k)} disabled={busy} className="size-4 accent-[var(--color-action-primary)]" />
            {k === "none" ? c.assumptions.other.none : k === "fixed" ? c.assumptions.other.fixed : c.assumptions.other.range}
          </label>
        ))}
        {expenses === "fixed" ? <AmountInput label={c.assumptions.other.amount} value={amount} onValueChange={setAmount} error={amountError} disabled={busy} /> : null}
        {expenses === "range" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <AmountInput label={c.assumptions.other.min} value={min} onValueChange={setMin} error={rangeError} disabled={busy} />
            <AmountInput label={c.assumptions.other.max} value={max} onValueChange={setMax} error={rangeError} disabled={busy} />
          </div>
        ) : null}
        <p className="text-[0.75rem] text-ink-secondary">{c.assumptions.other.from}</p>
      </fieldset>
      {screen.context === "me" ? (
        <fieldset className="flex flex-col gap-1">
          <legend className={legend}>{c.assumptions.partner.legend}</legend>
          <label className={option}><input type="checkbox" checked={share === true} onChange={() => setShare((s) => (s === true ? false : true))} disabled={busy} className="size-4 accent-[var(--color-action-primary)]" />{c.assumptions.partner.include}</label>
        </fieldset>
      ) : null}
      <label className="flex flex-col gap-1.5">
        <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.assumptions.defaultHorizon}</span>
        <select value={defaultHorizon} onChange={(e) => setDefaultHorizon(Number(e.target.value))} disabled={busy} className={selectClass}>
          {Array.from({ length: 60 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{c.horizon.months(n)}</option>)}
        </select>
      </label>
      {screen.assumptions ? <p className="text-[0.75rem] text-ink-secondary">{c.assumptions.current} · {c.assumptions.declaredBy(screen.assumptions.author === "me" ? screen.names.me : screen.names.partner, dateLabel(screen.assumptions.declaredOn))}</p> : null}
      <WriteFeedback write={write} conflict={{ text: c.errors.projectionAssumptionsConflict, action: c.editor.review }} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>{c.editor.cancel}</Button>
        <Button type="submit" icon="check" loading={write.pending} loadingLabel={c.assumptions.saving} disabled={busy}>{c.assumptions.save}</Button>
      </SheetActions>
    </form>
  );
}

function encodeExpenses(a: OtherExpenses) {
  return a.kind === "none" ? { kind: "none" as const }
    : a.kind === "fixed" ? { kind: "fixed" as const, amount: a.amount.toString() }
      : { kind: "range" as const, min: a.min.toString(), max: a.max.toString() };
}

// ---------------------------------------------------------------------------------------------------------------------
// La marca C-10: una recurrencia de gasto fija paga un bien.
// ---------------------------------------------------------------------------------------------------------------------
export type MarkTarget = ProjectionScreen["markOptions"][number];
export function MarkSheet({ open, onOpenChange, screen, target, ...rest }: Base & { screen: ProjectionScreen; target: MarkTarget | null }) {
  return (
    <GuardedSheet open={open && target !== null} onOpenChange={onOpenChange} title={c.markSheet.title} description={c.markSheet.body} adaptive>
      {open && target ? <MarkForm screen={screen} target={target} {...rest} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function MarkForm({ screen, target, onSaved, onConflict, onCancel, stamp }: { screen: ProjectionScreen; target: MarkTarget; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void; stamp: unknown }) {
  const existing = screen.marks.find((m) => m.ruleId === target.ruleId) ?? null;
  const [expectedVersion] = useState(existing?.version ?? null);
  const [itemId, setItemId] = useState(existing?.itemId ?? "");
  const write = useSheetWrite({ action: "projection_set_asset_mark", run: setAssetPaymentMarkAction, onSaved: () => onSaved(itemId === "" ? c.markSheet.unmarked : c.markSheet.saved), onConflict, stamp });
  const busy = write.pending || write.locked;
  const send = (item: string | null) => void write.submit({ idempotencyKey: newKey(), ruleId: target.ruleId, itemId: item, expectedVersion });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink">{c.markSheet.rule}: <b>{target.ruleName}</b></p>
      {target.items.length === 0 ? <InlineNotice icon="info">{c.markSheet.none}</InlineNotice> : (
        <fieldset className="flex flex-col gap-1">
          <legend className={legend}>{c.markSheet.item}</legend>
          {target.items.map((i) => (
            <label key={i.id} className={option}>
              <input type="radio" name="mark-item" checked={itemId === i.id} onChange={() => setItemId(i.id)} disabled={busy} className="size-4 accent-[var(--color-action-primary)]" />
              {i.name}
            </label>
          ))}
          <label className={option}>
            <input type="radio" name="mark-item" checked={itemId === ""} onChange={() => setItemId("")} disabled={busy} className="size-4 accent-[var(--color-action-primary)]" />
            {c.base.us.markNone}
          </label>
        </fieldset>
      )}
      <WriteFeedback write={write} conflict={{ text: c.markSheet.conflict, action: c.editor.review }} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>{c.editor.cancel}</Button>
        {existing ? <Button variant="danger" icon="link-break" disabled={busy} onClick={() => send(null)}>{c.base.us.unmark}</Button> : null}
        <Button icon="check" loading={write.pending} loadingLabel={c.markSheet.saving} disabled={busy || target.items.length === 0} onClick={() => send(itemId === "" ? null : itemId)}>{c.markSheet.save}</Button>
      </SheetActions>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Un ajuste del escenario (FR-061): el tipo y sus campos, con la tasa siempre como «la que supones».
// ---------------------------------------------------------------------------------------------------------------------
export type AdjustmentSheetProps = Base & {
  context: "me" | "us";
  today: string;
  position: number;
  initial: Adjustment | null;
  kind: AdjustmentKind | null;
  onAdd: (a: Adjustment) => void;
  onUpdate: (a: Adjustment) => void;
};

export function AdjustmentSheet({ open, onOpenChange, context, today, position, initial, kind, onAdd, onUpdate, onCancel: _cancel, ...rest }: AdjustmentSheetProps & { onCancel?: () => void }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={initial ? c.editor.edit : c.editor.addTitle} description={c.editor.addBody} adaptive>
      {open ? <AdjustmentForm context={context} today={today} position={position} initial={initial} chosen={kind} onAdd={onAdd} onUpdate={onUpdate} onCancel={() => onOpenChange(false)} {...rest} /> : null}
    </GuardedSheet>
  );
}

type FormKind = AdjustmentKind | null;

function AdjustmentForm({ context, today, position, initial, chosen, onAdd, onUpdate, onCancel }: {
  context: "me" | "us"; today: string; position: number; initial: Adjustment | null; chosen: FormKind; onAdd: (a: Adjustment) => void; onUpdate: (a: Adjustment) => void; onCancel: () => void;
}) {
  const [kind, setKind] = useState<FormKind>(initial?.kind ?? chosen);
  if (kind === null) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.editor.addBody}</p>
        <ul className="flex flex-col gap-1.5">
          {ADJUSTMENT_KINDS_BY_CONTEXT[context].map((k) => (
            <li key={k}>
              <button type="button" onClick={() => setKind(k)} className="flex min-h-12 w-full flex-col items-start gap-0.5 rounded-[14px] bg-raised px-3.5 py-2.5 text-left shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                <span className="text-[0.8125rem] font-semibold text-ink">{c.kinds[k]}</span>
                <span className="text-[0.75rem] leading-[1.4] text-pretty text-ink-secondary">{c.kindBody[k]}</span>
              </button>
            </li>
          ))}
        </ul>
        <SheetActions><Button variant="ghost" onClick={onCancel}>{c.editor.cancel}</Button></SheetActions>
      </div>
    );
  }
  return <AdjustmentFields kind={kind} context={context} today={today} position={position} initial={initial} onAdd={onAdd} onUpdate={onUpdate} onCancel={onCancel} />;
}

function AdjustmentFields({ kind, context, today, position, initial, onAdd, onUpdate, onCancel }: {
  kind: AdjustmentKind; context: "me" | "us"; today: string; position: number; initial: Adjustment | null; onAdd: (a: Adjustment) => void; onUpdate: (a: Adjustment) => void; onCancel: () => void;
}) {
  const same = initial?.kind === kind ? initial : null;
  const init = (key: string): string => {
    const v = (same as Record<string, unknown> | null)?.[key];
    return typeof v === "string" ? v : "";
  };
  const initAmount = (key: string): number | null => {
    const v = (same as Record<string, unknown> | null)?.[key];
    return typeof v === "bigint" ? Number(v) : null;
  };
  const [startsOn, setStartsOn] = useState(init("startsOn") || today);
  const [endsOn, setEndsOn] = useState(init("endsOn"));
  const [label, setLabel] = useState(init("label"));
  const [ruleId, setRuleId] = useState(init("ruleId"));
  const [creditId, setCreditId] = useState(init("creditId"));
  const [goalId, setGoalId] = useState(init("goalId"));
  const [itemId, setItemId] = useState(init("itemId"));
  const amount0 = same && "amount" in same ? same.amount : null;
  const [mode, setMode] = useState<"fixed" | "range">(amount0?.kind === "range" ? "range" : "fixed");
  const [amount, setAmount] = useState<number | null>(amount0?.kind === "fixed" ? Number(amount0.amount) : null);
  const [min, setMin] = useState<number | null>(amount0?.kind === "range" ? Number(amount0.min) : null);
  const [max, setMax] = useState<number | null>(amount0?.kind === "range" ? Number(amount0.max) : null);
  const [frequency, setFrequency] = useState<"once" | "monthly">(same && "frequency" in same ? same.frequency : "once");
  const [creditMode, setCreditMode] = useState<"term" | "payment">("term");
  const [installments, setInstallments] = useState<string>(same && "installments" in same && same.installments !== null ? String(same.installments) : "");
  const [rate, setRate] = useState(same && "rateEaMillionths" in same && same.rateEaMillionths !== null ? String(same.rateEaMillionths / 10_000) : "");
  const [share, setShare] = useState<string>(same && "shareFirstMemberBp" in same && same.shareFirstMemberBp !== null ? String(same.shareFirstMemberBp) : "");
  const [goalNew, setGoalNew] = useState(same?.kind === "goal_contribution" ? same.goalId === null : false);
  const [goalTarget, setGoalTarget] = useState<number | null>(same?.kind === "goal_contribution" && same.goalTarget !== null ? Number(same.goalTarget) : null);
  const [itemNew, setItemNew] = useState(same?.kind === "asset_value" ? same.itemId === null : false);
  const [other, setOther] = useState<"keep" | "none" | "fixed" | "range">(same?.kind === "base_override" && same.otherExpenses !== null ? same.otherExpenses.kind === "fixed" ? "fixed" : "range" : "keep");
  const [includeShare, setIncludeShare] = useState<"" | "yes" | "no">(same?.kind === "base_override" && same.includePartnerShare !== null ? same.includePartnerShare ? "yes" : "no" : "");
  const [tried, setTried] = useState(false);

  const fixed = toPesos(amount), low = toPesos(min), high = toPesos(max);
  const amountValue = (): Amount | null => mode === "fixed" ? (fixed !== null && fixed > 0n ? { kind: "fixed", amount: fixed } : null) : low !== null && high !== null && low > 0n && high > low ? { kind: "range", min: low, max: high } : null;
  const rateValue = rate.trim() === "" ? null : parseRate(rate);
  const installmentsValue = installments.trim() === "" ? null : Number(installments);
  const shareValue = share === "" ? null : Number(share);
  const sharePart = context === "us" ? shareValue : null;
  const amountError = tried && ["income_new", "expense_once", "credit_extra_payment", "credit_hypothetical", "goal_contribution", "asset_value", "invest"].includes(kind) && mode === "fixed" && (fixed === null || fixed < 1n) ? c.editor.errors.amount : undefined;
  const rangeError = tried && mode === "range" && (low === null || high === null || low < 1n || high <= low) ? c.editor.errors.range : undefined;
  const rateError = tried && rate.trim() !== "" && rateValue === null ? c.editor.errors.rate : undefined;
  const dateError = tried && startsOn < today ? c.editor.errors.date : undefined;

  const build = (): Adjustment | null => {
    if (startsOn < today) return null;
    const base = { id: same?.id ?? crypto.randomUUID(), position, startsOn };
    const ends = endsOn === "" ? null : endsOn;
    switch (kind) {
      case "income_change": return toPesos(amount) === null ? null : { ...base, kind, ruleId, amount: toPesos(amount)!, endsOn: ends };
      case "income_new": {
        const value = amountValue();
        return value === null ? null : { ...base, kind, label, amount: value, frequency, endsOn: ends, installments: frequency === "monthly" ? installmentsValue : null };
      }
      case "income_include_conditional": return { ...base, kind, ruleId, amount: toPesos(amount), endsOn: ends };
      case "expense_once": return toPesos(amount) === null ? null : { ...base, kind, label, amount: toPesos(amount)!, installments: installmentsValue, shareFirstMemberBp: sharePart };
      case "expense_monthly": {
        if (ruleId === "") {
          const value = amountValue();
          return value === null ? null : { ...base, kind, ruleId: null, label, amount: value, endsOn: ends, installments: installmentsValue, shareFirstMemberBp: sharePart };
        }
        const value = amountValue();
        return value === null ? null : { ...base, kind, ruleId, label: null, amount: value, endsOn: ends, installments: null, shareFirstMemberBp: sharePart };
      }
      case "credit_extra_payment": return toPesos(amount) === null ? null : { ...base, kind, creditId, amount: toPesos(amount)!, frequency, creditMode };
      case "credit_hypothetical": return toPesos(amount) === null || rateValue === null || !installmentsValue ? null : { ...base, kind, label, amount: toPesos(amount)!, rateEaMillionths: rateValue, installments: installmentsValue, shareFirstMemberBp: sharePart };
      case "goal_contribution": {
        const value = toPesos(amount);
        if (value === null) return null;
        if (goalNew) return { ...base, kind, goalId: null, label, goalTarget: toPesos(goalTarget), amount: value, frequency, endsOn: ends, installments: installmentsValue };
        return { ...base, kind, goalId, label: null, goalTarget: null, amount: value, frequency, endsOn: ends, installments: installmentsValue };
      }
      case "asset_value": return toPesos(amount) === null ? null : { ...base, kind, itemId: itemNew ? null : itemId, label: itemNew ? label : null, amount: toPesos(amount)!, rateEaMillionths: rateValue };
      case "invest": return toPesos(amount) === null ? null : { ...base, kind, amount: toPesos(amount)!, rateEaMillionths: rateValue };
      case "base_override": {
        const otherExpenses: OtherExpenses | null = other === "keep" ? null : other === "none" ? { kind: "none" } : other === "fixed" ? (fixed !== null && fixed > 0n ? { kind: "fixed", amount: fixed } : null) : low !== null && high !== null && low > 0n && high > low ? { kind: "range", min: low, max: high } : null;
        const includePartnerShare = includeShare === "" ? null : includeShare === "yes";
        return otherExpenses === null && includePartnerShare === null ? null : { ...base, kind, otherExpenses, includePartnerShare };
      }
      default: return null;
    }
  };

  const submit = () => {
    setTried(true);
    const value = build();
    if (value === null) return;
    if (initial) onUpdate(value); else onAdd(value);
  };

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.kindBody[kind]}</p>
      <Input type="date" label={c.editor.start} value={startsOn} min={today} onChange={(e) => setStartsOn(e.target.value)} error={dateError} inputClassName="text-base" />
      {HAS_END.includes(kind) ? <Input type="date" label={c.editor.end} value={endsOn} min={startsOn} onChange={(e) => setEndsOn(e.target.value)} help={endsOn === "" ? undefined : undefined} inputClassName="text-base" /> : null}

      {(kind === "income_change" || kind === "income_include_conditional" || kind === "expense_monthly") ? (
        <SelectField label={c.editor.rule} value={ruleId} onChange={setRuleId} empty={kind === "expense_monthly" ? c.editor.noReferences : undefined}
          options={screenRules(kind, context).map((r) => ({ value: r.id, label: r.name }))} />
      ) : null}
      {kind === "expense_monthly" && ruleId === "" ? <Input label={c.editor.label} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={c.editor.labelPlaceholder} inputClassName="text-base" /> : null}

      {(kind === "income_new" || kind === "expense_once" || kind === "credit_extra_payment" || kind === "credit_hypothetical" || kind === "goal_contribution" || kind === "asset_value" || kind === "invest" || kind === "income_change" || kind === "expense_monthly") ? (
        <>
          {AMOUNT_MODE.includes(kind) ? (
            <fieldset className="flex flex-col gap-2">
              <legend className={legend}>{c.editor.amount}</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className={option}><input type="radio" name="amount-mode" checked={mode === "fixed"} onChange={() => setMode("fixed")} className="size-4 accent-[var(--color-action-primary)]" />{c.assumptions.other.fixed}</label>
                <label className={option}><input type="radio" name="amount-mode" checked={mode === "range"} onChange={() => setMode("range")} className="size-4 accent-[var(--color-action-primary)]" />{c.assumptions.other.range}</label>
              </div>
            </fieldset>
          ) : null}
          {mode === "fixed" ? <AmountInput label={kind === "income_change" ? c.editor.amount : c.editor.amount} value={amount} onValueChange={setAmount} error={amountError} /> : (
            <div className="grid gap-3 sm:grid-cols-2">
              <AmountInput label={c.editor.amountMin} value={min} onValueChange={setMin} error={rangeError} />
              <AmountInput label={c.editor.amountMax} value={max} onValueChange={setMax} error={rangeError} />
            </div>
          )}
        </>
      ) : null}

      {kind === "expense_monthly" && ruleId !== "" ? <p className="text-[0.75rem] text-ink-secondary">{c.editor.amount} · 0 {c.editor.remove.toLowerCase()}</p> : null}

      {kind === "income_new" || kind === "expense_once" || kind === "credit_hypothetical" || kind === "expense_monthly" ? (
        LABEL_KINDS.includes(kind) && (kind !== "expense_monthly" || ruleId === "") ? <Input label={c.editor.label} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={c.editor.labelPlaceholder} inputClassName="text-base" /> : null
      ) : null}

      {kind === "income_new" || kind === "credit_extra_payment" || kind === "goal_contribution" ? (
        <SelectField label={c.editor.frequency} value={frequency} onChange={(v) => setFrequency(v as "once" | "monthly")}
          options={[{ value: "once", label: c.editor.frequencyOnce }, { value: "monthly", label: c.editor.frequencyMonthly }]} />
      ) : null}

      {kind === "credit_extra_payment" ? (
        <>
          <SelectField label={c.editor.credit} value={creditId} onChange={setCreditId} options={CATALOG.credits.map((r) => ({ value: r.id, label: r.name }))} />
          <SelectField label={c.editor.creditMode} value={creditMode} onChange={(v) => setCreditMode(v as "term" | "payment")}
            options={[{ value: "term", label: c.editor.creditModeTerm }, { value: "payment", label: c.editor.creditModePayment }]} />
        </>
      ) : null}

      {kind === "goal_contribution" ? (
        <>
          <label className={option}><input type="checkbox" checked={goalNew} onChange={() => setGoalNew((v) => !v)} className="size-4 accent-[var(--color-action-primary)]" />{c.editor.goalNew}</label>
          {goalNew ? (
            <>
              <Input label={c.editor.label} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={c.editor.labelPlaceholder} inputClassName="text-base" />
              <AmountInput label={c.editor.goalTarget} value={goalTarget} onValueChange={setGoalTarget} />
            </>
          ) : <SelectField label={c.editor.goal} value={goalId} onChange={setGoalId} options={CATALOG.goals.map((r) => ({ value: r.id, label: r.name }))} />}
        </>
      ) : null}

      {kind === "asset_value" ? (
        <>
          <label className={option}><input type="checkbox" checked={itemNew} onChange={() => setItemNew((v) => !v)} className="size-4 accent-[var(--color-action-primary)]" />{c.editor.itemNew}</label>
          {itemNew ? <Input label={c.editor.label} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={c.editor.labelPlaceholder} inputClassName="text-base" /> : <SelectField label={c.editor.item} value={itemId} onChange={setItemId} options={CATALOG.items.map((r) => ({ value: r.id, label: r.name }))} />}
        </>
      ) : null}

      {RATE_KINDS.includes(kind) ? (
        <Input label={c.editor.rate} value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" help={c.editor.rateHelp} error={rateError} inputClassName="text-base" />
      ) : null}

      {INSTALLMENT_KINDS.includes(kind) ? (
        <label className="flex flex-col gap-1.5">
          <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.editor.installments}</span>
          <input inputMode="numeric" value={installments} onChange={(e) => setInstallments(e.target.value.replace(/[^0-9]/g, ""))} className={selectClass} />
        </label>
      ) : null}

      {context === "us" && SHARE_KINDS.includes(kind) ? (
        <SelectField label={c.editor.person} value={share} onChange={setShare}
          options={[{ value: "", label: c.editor.personEven }, { value: "6000", label: `${c.editor.personFirst} · ${c.editor.share(60, 40)}` }]} />
      ) : null}

      {kind === "base_override" ? (
        <fieldset className="flex flex-col gap-2">
          <legend className={legend}>{c.assumptions.other.legend}</legend>
          {(["keep", "none", "fixed", "range"] as const).map((k) => (
            <label key={k} className={option}>
              <input type="radio" name="override" checked={other === k} onChange={() => setOther(k)} className="size-4 accent-[var(--color-action-primary)]" />
              {k === "keep" ? c.editor.noOther : k === "none" ? c.assumptions.other.none : k === "fixed" ? c.assumptions.other.fixed : c.assumptions.other.range}
            </label>
          ))}
          {other === "fixed" ? <AmountInput label={c.editor.amount} value={amount} onValueChange={setAmount} error={amountError} /> : null}
          {other === "range" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <AmountInput label={c.editor.amountMin} value={min} onValueChange={setMin} error={rangeError} />
              <AmountInput label={c.editor.amountMax} value={max} onValueChange={setMax} error={rangeError} />
            </div>
          ) : null}
          <SelectField label={c.assumptions.partner.legend} value={includeShare} onChange={setIncludeShare}
            options={[{ value: "", label: c.editor.noOther }, { value: "yes", label: c.assumptions.partner.include }, { value: "no", label: c.assumptions.other.none }]} />
        </fieldset>
      ) : null}

      <SheetActions>
        <Button variant="ghost" onClick={onCancel}>{c.editor.cancel}</Button>
        <Button type="submit" icon="check">{initial ? c.editor.updateAdjustment : c.editor.saveAdjustment}</Button>
      </SheetActions>
    </form>
  );
}

/** Las listas del catálogo llegan por el contexto de la hoja; se leen de una vez para no repetir props por campo. */
let CATALOG: ProjectionScreen["catalog"] = { rules: [], credits: [], goals: [], items: [] };
function screenRules(_kind: AdjustmentKind, _context: "me" | "us") { return CATALOG.rules; }
export function setAdjustmentCatalog(catalog: ProjectionScreen["catalog"]) { CATALOG = catalog; }

const HAS_END: readonly AdjustmentKind[] = ["income_change", "income_new", "income_include_conditional", "expense_monthly", "goal_contribution"];
const AMOUNT_MODE: readonly AdjustmentKind[] = ["income_new", "expense_monthly"];
const LABEL_KINDS: readonly AdjustmentKind[] = ["income_new", "expense_once", "expense_monthly"];
const RATE_KINDS: readonly AdjustmentKind[] = ["credit_hypothetical", "asset_value", "invest"];
const INSTALLMENT_KINDS: readonly AdjustmentKind[] = ["income_new", "expense_once", "expense_monthly", "credit_hypothetical", "goal_contribution"];
const SHARE_KINDS: readonly AdjustmentKind[] = ["expense_once", "expense_monthly", "credit_hypothetical"];
const KIND_HINT: Partial<Record<AdjustmentKind, boolean>> = {};

function SelectField({ label, value, onChange, options, empty }: { label: string; value: string; onChange: (v: string) => void; options: readonly { value: string; label: string }[]; empty?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={selectClass}>
        {empty ? <option value="">{empty}</option> : null}
        {!empty && options.length > 0 && value === "" ? <option value="">{c.editor.noReferences}</option> : null}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Borrar un escenario (FR-067).
// ---------------------------------------------------------------------------------------------------------------------
export function DeleteScenarioSheet({ open, onOpenChange, screen, scenarioId, ...rest }: Base & { screen: ProjectionScreen; scenarioId: string | null }) {
  const scenario = scenarioId === null ? null : screen.scenarios.find((s) => s.id === scenarioId) ?? null;
  return (
    <GuardedSheet open={open && scenario !== null} onOpenChange={onOpenChange} title={c.scenarios.deleteTitle} description={scenario ? c.scenarios.deleteBody(scenario.name) : ""} adaptive>
      {open && scenario ? <DeleteScenarioBody scenario={scenario} {...rest} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function DeleteScenarioBody({ scenario, onSaved, onConflict, onCancel, stamp }: { scenario: { id: string; version: number }; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void; stamp: unknown }) {
  const [expectedVersion] = useState(scenario.version);
  const write = useSheetWrite({ action: "projection_delete_scenario", run: deleteScenarioAction, onSaved: () => onSaved(c.scenarios.deleted), onConflict, stamp });
  const busy = write.pending || write.locked;
  return (
    <div className="flex flex-col gap-4">
      <WriteFeedback write={write} conflict={{ text: c.errors.projectionVersionConflict, action: c.editor.review }} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>{c.editor.cancel}</Button>
        <Button variant="danger" icon="trash" loading={write.pending} loadingLabel={c.scenarios.deleting} disabled={busy}
          onClick={() => void write.submit({ idempotencyKey: newKey(), scenarioId: scenario.id, expectedVersion })}>{c.scenarios.deleteAction}</Button>
      </SheetActions>
    </div>
  );
}
