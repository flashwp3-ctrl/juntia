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
import { dateLabel, parseRate, toPesos } from "@/features/credits/format";
import { WriteUnknown } from "@/features/shared/write-unknown";
import type { GroupKey } from "@/domain/cash-flow/liquidity";
import type { Adjustment, AdjustmentKind, Amount, OtherExpenses } from "@/domain/projections";
import { ADJUSTMENT_KINDS_BY_CONTEXT, type ViolationCode } from "@/domain/projections/validation";
import { copy } from "@/lib/copy/es";
import {
  declareBaseAssumptionsAction, deleteScenarioAction, setAssetPaymentMarkAction, type ProjectionWriteAction,
} from "./actions";
import type { ProjectionScreen } from "./model";
import { projectionErrorText, type ProjectionError, type ProjectionOutcome } from "./outcome";
import { useProjectionWrite, type ProjectionPayload } from "./use-projection-write";
import { NativeSelect } from "@/components/ui/native-select";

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
const GROUPS: readonly Exclude<GroupKey, "unspecified">[] = ["on_demand", "term", "restricted"];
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
        <NativeSelect value={defaultHorizon} onChange={(e) => setDefaultHorizon(Number(e.target.value))} disabled={busy} className={selectClass}>
          {[...Array(60).keys()].map((i) => i + 1).map((n) => <option key={n} value={n}>{c.horizon.months(n)}</option>)}
        </NativeSelect>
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
// Un ajuste del escenario (FR-061): el tipo y sus campos, con la tasa siempre como «la que supones». No escribe nada: solo
// arma el borrador. Lo que no se admite lo dice `check`, que usa la validación del dominio (la misma de la base).
// ---------------------------------------------------------------------------------------------------------------------
export type AdjustmentSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: "me" | "us";
  today: string;
  position: number;
  initial: Adjustment | null;
  catalog: ProjectionScreen["catalog"];
  /** A quién se refiere el porcentaje en Nosotros (la primera persona de la pareja). */
  firstName: string;
  check: (a: Adjustment) => ViolationCode | null;
  onSubmit: (a: Adjustment) => void;
};

export function AdjustmentSheet({ open, onOpenChange, initial, ...rest }: AdjustmentSheetProps) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={initial ? c.editor.edit : c.editor.addTitle} description={c.editor.addBody} adaptive>
      {open ? <AdjustmentPicker initial={initial} onCancel={() => onOpenChange(false)} {...rest} /> : null}
    </GuardedSheet>
  );
}

/** Los grupos del selector (12·2h y 12·2i). En Nosotros, un grupo sin tipos permitidos no sale. */
const groupTitle = "text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-secondary uppercase";
const KIND_GROUPS = [
  ["income", ["income_change", "income_new", "income_include_conditional"]],
  ["expense", ["expense_once", "expense_monthly"]],
  ["credit", ["credit_extra_payment", "credit_hypothetical", "invest"]],
  ["goals", ["goal_contribution", "asset_value"]],
  ["base", ["base_override"]],
] as const satisfies readonly (readonly [string, readonly AdjustmentKind[]])[];

type FieldsProps = Omit<AdjustmentSheetProps, "open" | "onOpenChange"> & { onCancel: () => void };

function AdjustmentPicker(props: FieldsProps) {
  const [kind, setKind] = useState<AdjustmentKind | null>(props.initial?.kind ?? null);
  if (kind !== null) return <AdjustmentFields {...props} kind={kind} />;
  return (
    <div className="flex flex-col gap-2">
      {KIND_GROUPS.map(([group, kinds]) => {
        const allowed = kinds.filter((k) => ADJUSTMENT_KINDS_BY_CONTEXT[props.context].includes(k));
        return allowed.length === 0 ? null : (
          <section key={group} aria-labelledby={`adjustment-group-${group}`} className="flex flex-col gap-1.5">
            <h3 id={`adjustment-group-${group}`} className={groupTitle}>{c.kindGroups[group]}</h3>
            <ul className="flex flex-col gap-1.5">
              {allowed.map((k) => (
                <li key={k}>
                  <button type="button" onClick={() => setKind(k)} className="flex min-h-12 w-full flex-col items-start gap-0.5 rounded-[14px] bg-raised px-3.5 py-2.5 text-left shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                    <span className="text-[0.8125rem] font-semibold text-ink">{c.kinds[k]}</span>
                    <span className="text-[0.75rem] leading-[1.4] text-pretty text-ink-secondary">{c.kindBody[k]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <SheetActions><Button variant="ghost" onClick={props.onCancel}>{c.editor.cancel}</Button></SheetActions>
    </div>
  );
}

const HAS_END: readonly AdjustmentKind[] = ["income_change", "income_include_conditional", "expense_monthly"];
const RATE_KINDS: readonly AdjustmentKind[] = ["credit_hypothetical", "asset_value", "invest"];
const SHARE_KINDS: readonly AdjustmentKind[] = ["expense_once", "expense_monthly", "credit_hypothetical"];

const errorText: Record<ViolationCode, string> = {
  invalid_name: c.editor.errors.name, invalid_label: c.editor.errors.name, invalid_horizon: c.editor.errors.date,
  too_many_adjustments: c.editor.limit(30), kind_not_allowed: c.errors.projectionInvalid, not_found: c.editor.errors.reference,
  date_past: c.editor.errors.date, invalid_date: c.editor.errors.date, invalid_amount: c.editor.errors.amount,
  invalid_rate: c.editor.errors.rate, invalid_installments: c.editor.errors.installments, invalid_override: c.editor.errors.override,
  invalid_share: c.editor.errors.share, overlap: c.editor.errors.overlap, duplicate_date: c.editor.errors.duplicate,
  monthly_prepayment_duplicate: c.editor.errors.monthly,
};

const digits = (s: string) => s.replace(/[^0-9]/g, "");
const amountNumber = (v: unknown) => (typeof v === "bigint" ? Number(v) : null);
const radio = "size-4 accent-[var(--color-action-primary)]";

function AdjustmentFields({ kind, context, today, position, initial, catalog, firstName, check, onSubmit, onCancel }: FieldsProps & { kind: AdjustmentKind }) {
  const same = (initial ?? {}) as Partial<Record<string, unknown>>;
  const text = (key: string) => (typeof same[key] === "string" ? (same[key] as string) : "");
  const amount0 = (typeof same.amount === "object" && same.amount !== null ? same.amount : null) as Amount | null;
  const override0 = initial?.kind === "base_override" ? initial.otherExpenses : null;
  const shown = amount0 ?? (override0 && override0.kind !== "none" ? override0 : null);

  const [startsOn, setStartsOn] = useState(text("startsOn") || today);
  const [endsOn, setEndsOn] = useState(text("endsOn"));
  const [label, setLabel] = useState(text("label"));
  const [ruleId, setRuleId] = useState(text("ruleId"));
  const [creditId, setCreditId] = useState(text("creditId"));
  const [goalId, setGoalId] = useState(text("goalId"));
  const [itemId, setItemId] = useState(text("itemId"));
  const [mode, setMode] = useState<"fixed" | "range">(shown?.kind === "range" ? "range" : "fixed");
  const [amount, setAmount] = useState<number | null>(shown?.kind === "fixed" ? Number(shown.amount) : amountNumber(same.amount));
  const [min, setMin] = useState<number | null>(shown?.kind === "range" ? Number(shown.min) : null);
  const [max, setMax] = useState<number | null>(shown?.kind === "range" ? Number(shown.max) : null);
  const [frequency, setFrequency] = useState<"once" | "monthly">(same.frequency === "monthly" ? "monthly" : "once");
  const [creditMode, setCreditMode] = useState<"term" | "payment">(same.creditMode === "payment" ? "payment" : "term");
  const [installments, setInstallments] = useState(typeof same.installments === "number" ? String(same.installments) : "");
  const [rate, setRate] = useState(typeof same.rateEaMillionths === "number" ? String(same.rateEaMillionths / 10_000).replace(".", ",") : "");
  const [share, setShare] = useState(typeof same.shareFirstMemberBp === "number" ? String(same.shareFirstMemberBp / 100) : "");
  const [goalNew, setGoalNew] = useState(initial?.kind === "goal_contribution" && initial.goalId === null);
  const [goalTarget, setGoalTarget] = useState<number | null>(amountNumber(same.goalTarget));
  const [itemNew, setItemNew] = useState(initial?.kind === "asset_value" && initial.itemId === null);
  const [other, setOther] = useState<"keep" | "none" | "fixed" | "range">(override0 === null ? "keep" : override0.kind);
  const [includeShare, setIncludeShare] = useState(initial?.kind === "base_override" && initial.includePartnerShare !== null ? (initial.includePartnerShare ? "yes" : "no") : "");
  const [error, setError] = useState<string | null>(null);

  const rules = catalog.rules.filter((r) => r.context === context && (
    kind === "expense_monthly" ? r.kind === "expense" : r.kind === "income" && (kind !== "income_include_conditional" || r.open === true)));
  const credits = catalog.credits.filter((r) => r.context === context || context === "me");
  const goals = catalog.goals.filter((r) => r.context === context || context === "me");
  const items = catalog.items.filter((r) => r.context === context);
  const options = (list: ProjectionScreen["catalog"]["rules"]) => list.map((r) => ({ value: r.id, label: r.name }));

  const newExpense = kind === "expense_monthly" && ruleId === "";
  const ranged = kind === "income_new" || kind === "expense_monthly";
  const usesAmount = kind !== "base_override";
  const monthlyExtras = frequency === "monthly" && (kind === "income_new" || kind === "goal_contribution");
  const hasEnd = HAS_END.includes(kind) || monthlyExtras;
  const hasInstallments = kind === "expense_once" || kind === "credit_hypothetical" || newExpense || monthlyExtras;

  /** Un importe escrito, fijo o por rango; null si falta. El cero solo pasa cuando quita algo registrado. */
  const written = (allowZero: boolean): Amount | null => {
    const fixed = toPesos(amount), low = toPesos(min), high = toPesos(max);
    if (mode === "range" && ranged) return low !== null && high !== null ? { kind: "range", min: low, max: high } : null;
    return fixed !== null && (fixed > 0n || allowZero) ? { kind: "fixed", amount: fixed } : null;
  };

  const build = (): Adjustment | string => {
    const base = { id: initial?.id ?? crypto.randomUUID(), position, startsOn };
    const ends = hasEnd && endsOn !== "" ? endsOn : null;
    const count = hasInstallments && installments !== "" ? Number(installments) : null;
    const percent = share.trim() === "" ? null : Number(share.replace(",", "."));
    if (percent !== null && !(percent >= 0 && percent <= 100)) return c.editor.errors.share;
    const shareBp = context === "us" && SHARE_KINDS.includes(kind) && percent !== null ? Math.round(percent * 100) : null;
    const rateValue = rate.trim() === "" ? null : parseRate(rate);
    if (rate.trim() !== "" && rateValue === null) return c.editor.errors.rate;
    const fixed = toPesos(amount);
    const missing = mode === "range" && ranged ? c.editor.errors.range : c.editor.errors.amount;
    switch (kind) {
      case "income_change":
        return ruleId === "" ? c.editor.errors.reference : fixed === null ? c.editor.errors.amount : { ...base, kind, ruleId, amount: fixed, endsOn: ends };
      case "income_new": {
        const value = written(false);
        return value === null ? missing : { ...base, kind, label, amount: value, frequency, endsOn: ends, installments: count };
      }
      case "income_include_conditional":
        return ruleId === "" ? c.editor.errors.reference : { ...base, kind, ruleId, amount: fixed, endsOn: ends };
      case "expense_once":
        return fixed === null ? c.editor.errors.amount : { ...base, kind, label, amount: fixed, installments: count, shareFirstMemberBp: shareBp };
      case "expense_monthly": {
        const value = written(!newExpense);
        return value === null ? missing : { ...base, kind, ruleId: newExpense ? null : ruleId, label: newExpense ? label : null, amount: value, endsOn: ends, installments: count, shareFirstMemberBp: shareBp };
      }
      case "credit_extra_payment":
        return creditId === "" ? c.editor.errors.reference : fixed === null ? c.editor.errors.amount : { ...base, kind, creditId, amount: fixed, frequency, creditMode };
      case "credit_hypothetical":
        return fixed === null ? c.editor.errors.amount : count === null ? c.editor.errors.installments
          : { ...base, kind, label, amount: fixed, rateEaMillionths: rateValue ?? 0, installments: count, shareFirstMemberBp: shareBp };
      case "goal_contribution": {
        if (fixed === null) return c.editor.errors.amount;
        if (!goalNew && goalId === "") return c.editor.errors.reference;
        const target = toPesos(goalTarget);
        if (goalNew && (label.trim() === "" || target === null)) return c.editor.errors.goal;
        return { ...base, kind, goalId: goalNew ? null : goalId, label: goalNew ? label : null, goalTarget: goalNew ? target : null, amount: fixed, frequency, endsOn: ends, installments: count };
      }
      case "asset_value":
        return !itemNew && itemId === "" ? c.editor.errors.reference : fixed === null ? c.editor.errors.amount
          : { ...base, kind, itemId: itemNew ? null : itemId, label: itemNew ? label : null, amount: fixed, rateEaMillionths: rateValue };
      case "invest":
        return fixed === null ? c.editor.errors.amount : { ...base, kind, amount: fixed, rateEaMillionths: rateValue };
      case "base_override": {
        const low = toPesos(min), high = toPesos(max);
        if (other === "fixed" && fixed === null) return c.editor.errors.amount;
        if (other === "range" && (low === null || high === null)) return c.editor.errors.range;
        const otherExpenses: OtherExpenses | null = other === "keep" ? null : other === "none" ? { kind: "none" }
          : other === "fixed" ? { kind: "fixed", amount: fixed! } : { kind: "range", min: low!, max: high! };
        return { ...base, kind, otherExpenses, includePartnerShare: includeShare === "" ? null : includeShare === "yes" };
      }
    }
  };

  const submit = () => {
    const value = build();
    if (typeof value === "string") return setError(value);
    const code = check(value);
    if (code !== null) return setError(code === "invalid_amount" && mode === "range" ? c.editor.errors.range : errorText[code]);
    onSubmit(value);
  };

  const amountFields = (single: string) => mode === "range" && (ranged || kind === "base_override") ? (
    <div className="grid gap-3 sm:grid-cols-2">
      <AmountInput label={c.editor.amountMin} value={min} onValueChange={setMin} />
      <AmountInput label={c.editor.amountMax} value={max} onValueChange={setMax} />
    </div>
  ) : <AmountInput label={single} value={amount} onValueChange={setAmount} />;

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary"><b className="text-ink">{c.kinds[kind]}.</b> {c.kindBody[kind]}</p>

      {kind === "income_change" || kind === "income_include_conditional" ? (
        <SelectField label={c.editor.rule} value={ruleId} onChange={setRuleId} empty={c.editor.choose} options={options(rules)} />
      ) : null}
      {kind === "expense_monthly" ? <SelectField label={c.editor.rule} value={ruleId} onChange={setRuleId} empty={c.editor.newExpense} options={options(rules)} /> : null}
      {kind === "credit_extra_payment" ? <SelectField label={c.editor.credit} value={creditId} onChange={setCreditId} empty={c.editor.choose} options={options(credits)} /> : null}

      {kind === "goal_contribution" ? (
        <>
          <label className={option}><input type="checkbox" checked={goalNew} onChange={() => setGoalNew((v) => !v)} className={radio} />{c.editor.goalNew}</label>
          {goalNew ? (
            <>
              <Input label={c.editor.label} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={c.editor.labelPlaceholder} inputClassName="text-base" />
              <AmountInput label={c.editor.goalTarget} value={goalTarget} onValueChange={setGoalTarget} />
            </>
          ) : <SelectField label={c.editor.goal} value={goalId} onChange={setGoalId} empty={c.editor.choose} options={options(goals)} />}
        </>
      ) : null}
      {kind === "asset_value" ? (
        <>
          <label className={option}><input type="checkbox" checked={itemNew} onChange={() => setItemNew((v) => !v)} className={radio} />{c.editor.itemNew}</label>
          {itemNew ? <Input label={c.editor.label} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={c.editor.labelPlaceholder} inputClassName="text-base" />
            : <SelectField label={c.editor.item} value={itemId} onChange={setItemId} empty={c.editor.choose} options={options(items)} />}
        </>
      ) : null}
      {kind === "income_new" || kind === "expense_once" || kind === "credit_hypothetical" || newExpense ? (
        <Input label={c.editor.label} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={c.editor.labelPlaceholder} inputClassName="text-base" />
      ) : null}

      {usesAmount ? (
        <>
          {ranged ? (
            <fieldset className="grid grid-cols-2 gap-2">
              <legend className={legend}>{c.editor.amount}</legend>
              <label className={option}><input type="radio" name="amount-mode" checked={mode === "fixed"} onChange={() => setMode("fixed")} className={radio} />{c.assumptions.other.fixed}</label>
              <label className={option}><input type="radio" name="amount-mode" checked={mode === "range"} onChange={() => setMode("range")} className={radio} />{c.assumptions.other.range}</label>
            </fieldset>
          ) : null}
          {amountFields(c.editor.amount)}
          {kind === "income_change" || (kind === "expense_monthly" && !newExpense) ? <p className="text-[0.75rem] text-ink-secondary">{c.editor.changeAmountHint}</p> : null}
        </>
      ) : null}

      {kind === "income_new" || kind === "credit_extra_payment" || kind === "goal_contribution" ? (
        <SelectField label={c.editor.frequency} value={frequency} onChange={(v) => setFrequency(v as "once" | "monthly")}
          options={[{ value: "once", label: c.editor.frequencyOnce }, { value: "monthly", label: c.editor.frequencyMonthly }]} />
      ) : null}
      {kind === "credit_extra_payment" ? (
        <SelectField label={c.editor.creditMode} value={creditMode} onChange={(v) => setCreditMode(v as "term" | "payment")}
          options={[{ value: "term", label: c.editor.creditModeTerm }, { value: "payment", label: c.editor.creditModePayment }]} />
      ) : null}

      <Input type="date" label={kind === "credit_hypothetical" ? c.editor.firstInstallment : c.editor.start} value={startsOn} min={today} onChange={(e) => setStartsOn(e.target.value)} inputClassName="text-base" />
      {hasEnd ? <Input type="date" label={c.editor.end} value={endsOn} min={startsOn} onChange={(e) => setEndsOn(e.target.value)} inputClassName="text-base" /> : null}
      {hasInstallments ? (
        <Input label={kind === "credit_hypothetical" ? c.editor.installments : c.editor.installmentsOptional} inputMode="numeric" value={installments} onChange={(e) => setInstallments(digits(e.target.value))}
          help={kind === "expense_once" ? c.editor.installmentsOnceHelp : undefined} inputClassName="text-base" />
      ) : null}
      {RATE_KINDS.includes(kind) ? <Input label={c.editor.rate} value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" help={c.editor.rateHelp} inputClassName="text-base" /> : null}
      {context === "us" && SHARE_KINDS.includes(kind) ? (
        <Input label={c.editor.shareOf(firstName)} value={share} onChange={(e) => setShare(e.target.value)} inputMode="decimal" help={c.editor.shareHelp} inputClassName="text-base" />
      ) : null}

      {kind === "base_override" ? (
        <fieldset className="flex flex-col gap-2">
          <legend className={legend}>{c.assumptions.other.legend}</legend>
          {(["keep", "none", "fixed", "range"] as const).map((k) => (
            <label key={k} className={option}>
              <input type="radio" name="override" checked={other === k} onChange={() => { setOther(k); if (k === "fixed" || k === "range") setMode(k); }} className={radio} />
              {k === "keep" ? c.editor.keepShare : k === "none" ? c.assumptions.other.none : k === "fixed" ? c.assumptions.other.fixed : c.assumptions.other.range}
            </label>
          ))}
          {other === "fixed" || other === "range" ? amountFields(c.editor.amount) : null}
          <SelectField label={c.assumptions.partner.legend} value={includeShare} onChange={setIncludeShare}
            options={[{ value: "", label: c.editor.keepShare }, { value: "yes", label: c.editor.otherInclude }, { value: "no", label: c.editor.otherNotInclude }]} />
        </fieldset>
      ) : null}

      {error ? <InlineNotice tone="danger" icon="warning-circle">{error}</InlineNotice> : null}
      <SheetActions>
        <Button variant="ghost" onClick={onCancel}>{c.editor.cancel}</Button>
        <Button type="submit" icon="check">{initial ? c.editor.updateAdjustment : c.editor.saveAdjustment}</Button>
      </SheetActions>
    </form>
  );
}

function SelectField({ label, value, onChange, options, empty }: { label: string; value: string; onChange: (v: string) => void; options: readonly { value: string; label: string }[]; empty?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{label}</span>
      <NativeSelect value={value} onChange={(e) => onChange(e.target.value)} className={selectClass}>
        {empty ? <option value="">{empty}</option> : null}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </NativeSelect>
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
