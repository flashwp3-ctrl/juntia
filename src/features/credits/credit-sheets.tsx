"use client";
// 009 PR B · T024, T025, T028 a T030 (FR-030 a FR-034, FR-052, FR-075, FR-076, FR-090; K-4; comps 09·1). Las hojas del
// detalle: registrar un abono (sin modo preseleccionado; rechaza importes mayores que el saldo y fechas futuras), el saldo
// del extracto (con o sin punto de partida), el vínculo con la recurrencia de la cuota, la responsabilidad acordada y las
// confirmaciones de anular y archivar. Cada escritura sigue el protocolo de la 008: ok, rechazo o desconocido, con
// «Reintentar» (misma clave) y «Comprobar estado».
import { useMemo, useRef, useState, type ReactNode } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Input } from "@/components/ui/input";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { creditBalanceAt, simulateCredit, type InstallmentRow, type PrepaymentMode } from "@/domain/credits";
import type { CreditRecord } from "@/lib/db/credits";
import { copy } from "@/lib/copy/es";
import { archiveCreditAction, recordCreditEventAction, setCreditSharesAction, updateCreditAction, voidCreditEventAction, type CreditWriteAction } from "./actions";
import { cop, monthYear, signed, toPesos } from "./format";
import type { LinkOption } from "./load";
import type { CreditModel, Member } from "./model";
import { creditErrorText, type CreditError, type CreditOutcome, type CreditSaved } from "./outcome";
import { useCreditWrite, type CreditPayload } from "./use-credit-write";
import { ConflictReload, GuardedSheet, useSheetBusy, useSheetReload } from "./guarded-sheet";

const c = copy.credits;
const newKey = () => crypto.randomUUID();

/** Las condiciones de un crédito como las pide `updateCreditAction` (pesos enteros en texto), con cambios encima. */
export function termsPayload(credit: CreditRecord, over: Partial<{ recurringRuleId: string | null }> = {}) {
  return {
    name: credit.name, legalHolder: credit.legalHolder, startKind: credit.startKind, startDate: credit.startDate,
    principal: (credit.principalMinor / 100n).toString(), rateEaMillionths: credit.rateEaMillionths,
    installment: (credit.installmentMinor / 100n).toString(), termMonths: credit.termMonths, firstDueDate: credit.firstDueDate,
    payDay: credit.payDay, recurringRuleId: credit.recurringRuleId, insurance: (credit.insuranceMinor / 100n).toString(), ...over,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// La escritura de una hoja: el estado del envío y su pie (desconocido o rechazo).
// ---------------------------------------------------------------------------------------------------------------------
type WriteOpts = { action: CreditWriteAction; run: (p: CreditPayload) => Promise<CreditOutcome>; onSaved: (value: CreditSaved) => void; onConflict: () => void };
function useSheetWrite({ action, run, onSaved, onConflict }: WriteOpts) {
  const [error, setError] = useState<CreditError | null>(null);
  const write = useCreditWrite({
    action, run,
    onOk: (value) => { setError(null); onSaved(value); },
    onRejected: (e) => { setError(e); if (e === "creditVersionConflict") onConflict(); },
  });
  useSheetBusy(write.pending || write.locked);
  return { ...write, error, clear: () => { setError(null); write.reset(); } };
}

function WriteFeedback({ write, draft = false }: { write: ReturnType<typeof useSheetWrite>; draft?: boolean }) {
  const s = write.state;
  const reload = useSheetReload();
  if (s.phase === "unknown") return <WriteUnknown checking={s.checking} notFound={s.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />;
  if (write.error === "creditVersionConflict" && draft && reload) return <ConflictReload onReload={reload} />;
  if (write.error) return <InlineNotice tone="danger" icon="warning-circle">{write.error === "creditVersionConflict" ? c.notices.conflict : creditErrorText(write.error)}</InlineNotice>;
  return null;
}


function SheetActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">{children}</div>;
}

type SheetBase = { open: boolean; onOpenChange: (open: boolean) => void; credit: CreditRecord; onSaved: (message: string) => void; onConflict: () => void };

// ---------------------------------------------------------------------------------------------------------------------
// T024 · Registrar un abono. Sin modo elegido de antemano (FR-030); el importe no puede superar el saldo en esa fecha y la
// fecha no puede ser futura (FR-031). Desde el simulador llega con importe y fecha (K-4), nunca con el modo.
// ---------------------------------------------------------------------------------------------------------------------
type Prefill = { amount: bigint | null; date: string | null };
export function PrepaymentSheet({ open, onOpenChange, credit, model, prefill, onSaved, onConflict }: SheetBase & { model: CreditModel; prefill: Prefill }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.prepaymentSheet.title} description={c.prepaymentSheet.description} adaptive>
      {open ? <PrepaymentForm credit={credit} model={model} prefill={prefill} onSaved={onSaved} onConflict={onConflict} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function PrepaymentForm({ credit, model, prefill, onSaved, onConflict, onCancel }: { credit: CreditRecord; model: CreditModel; prefill: Prefill; onSaved: (m: string) => void; onConflict: () => void; onCancel: () => void }) {
  const today = model.today;
  const [amount, setAmount] = useState<number | null>(prefill.amount === null ? null : Number(prefill.amount));
  const [date, setDate] = useState(prefill.date && prefill.date <= today ? prefill.date : today);
  const [mode, setMode] = useState<PrepaymentMode | null>(null);
  const [tried, setTried] = useState(false);
  // B11: «Abono registrado.» lleva el saldo tras el abono que la hoja ya mostraba en su vista previa (sin calcular nada nuevo).
  const savedAfter = useRef<bigint | null>(null);
  const write = useSheetWrite({ action: "record_credit_event", run: recordCreditEventAction, onSaved: () => onSaved(savedAfter.current === null ? c.prepaymentSheet.saved : c.prepaymentSheet.savedWith(cop(savedAfter.current))), onConflict });

  const terms = model.terms;
  const value = toPesos(amount);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const owed = validDate ? creditBalanceAt(terms, model.events, date).balance : null;
  const future = validDate && date > today;
  const before = validDate && model.anchorDate !== null && date < model.anchorDate;
  const over = value !== null && owed !== null && value > owed;
  const settles = value !== null && owed !== null && value === owed && value > 0n;
  const amountError = tried && (value === null || value <= 0n) ? c.prepaymentSheet.amountRequired : over ? c.prepaymentSheet.overBalance(cop(owed!)) : undefined;
  const dateError = !validDate && tried ? c.form.required : future ? copy.credits.errors.creditEventInFuture : before ? copy.credits.errors.creditEventBeforeAnchor : undefined;

  const preview = useMemo(() => {
    if (value === null || value <= 0n || over || future || before || !validDate || mode === null) return null;
    const sim = simulateCredit(terms, model.events, { kind: "single", date, amount: value }, today);
    const scenario = mode === "term" ? sim.term : sim.installment;
    // El saldo tras el abono, con el motor (creditBalanceAt), sobre los eventos más el abono que se va a registrar.
    const after = creditBalanceAt(terms, [...model.events, { id: "preview", createdAt: `${today}T23:59:59Z`, kind: "prepayment", date, amount: value, mode }], date).balance;
    return { after, end: scenario.summary.estimatedEndDate, installment: scenario.summary.installmentCi };
  }, [value, over, future, before, validDate, mode, terms, model, date, today]);

  const submit = () => {
    setTried(true);
    if (value === null || value <= 0n || over || future || before || !validDate || mode === null) return;
    savedAfter.current = preview?.after ?? null;
    void write.submit({ idempotencyKey: newKey(), creditId: credit.id, expectedVersion: credit.version, event: { kind: "prepayment", effectiveDate: date, amount: value.toString(), mode } });
  };

  const options: { value: PrepaymentMode; title: string; body: string }[] = [
    { value: "term", title: c.prepaymentSheet.termTitle, body: c.prepaymentSheet.termBody },
    { value: "installment", title: c.prepaymentSheet.installmentTitle, body: c.prepaymentSheet.installmentBody },
  ];
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <AmountInput label={c.prepaymentSheet.amount} value={amount} onValueChange={setAmount} error={amountError} disabled={write.locked} />
      <Input type="date" label={c.prepaymentSheet.date} value={date} max={today} min={model.anchorDate ?? credit.startDate} onChange={(e) => setDate(e.target.value)} error={dateError} disabled={write.locked} inputClassName="text-base" />
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-2 text-[length:var(--label-m-size)] font-semibold text-ink">{c.prepaymentSheet.mode}</legend>
        {options.map((o) => (
          <label key={o.value} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-[16px] px-3.5 py-3 shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-action-primary)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-focus-ring)]`}>
            <input type="radio" name="prepayment-mode" value={o.value} checked={mode === o.value} onChange={() => setMode(o.value)} disabled={write.locked} className="mt-1 size-4 shrink-0 accent-[var(--color-action-primary)]" />
            <span className="flex flex-col gap-0.5">
              <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{o.title}</span>
              <span className="text-[length:var(--body-s-size)] leading-[1.45] text-ink-secondary">{o.body}</span>
            </span>
          </label>
        ))}
        {tried && mode === null ? <p role="alert" className="text-[length:var(--body-s-size)] font-medium text-danger">{c.prepaymentSheet.modeRequired}</p> : null}
      </fieldset>
      {settles ? <InlineNotice icon="info">{c.prepaymentSheet.settles}</InlineNotice> : null}
      {preview && !settles ? (
        <p aria-live="polite" className="text-[length:var(--body-s-size)] leading-[1.5] text-pretty text-ink-secondary">
          {c.prepaymentSheet.preview(cop(preview.after))}{" "}
          {mode === "term" && preview.end ? c.prepaymentSheet.previewTerm(monthYear(preview.end)) : null}
          {mode === "installment" ? c.prepaymentSheet.previewInstallment(cop(preview.installment + (model.hasInsurance ? currentInsurance(model) : 0n))) : null}
        </p>
      ) : null}
      <WriteFeedback write={write} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
        <Button type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked}>{c.prepaymentSheet.save}</Button>
      </SheetActions>
    </form>
  );
}

/** Seguros vigentes hoy, para sumar a la cuota de capital e interés en la vista previa. */
function currentInsurance(model: CreditModel): bigint {
  return model.next?.insurance ?? 0n;
}

// ---------------------------------------------------------------------------------------------------------------------
// T029 · Saldo del extracto (FR-040, FR-041): se compara con lo calculado; como punto de partida, la tabla vuelve a empezar.
// ---------------------------------------------------------------------------------------------------------------------
export function StatementSheet({ open, onOpenChange, credit, model, onSaved, onConflict }: SheetBase & { model: CreditModel }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.statementSheet.title} description={c.statementSheet.description} adaptive>
      {open ? <StatementForm credit={credit} model={model} onSaved={onSaved} onConflict={onConflict} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function StatementForm({ credit, model, onSaved, onConflict, onCancel }: { credit: CreditRecord; model: CreditModel; onSaved: (m: string) => void; onConflict: () => void; onCancel: () => void }) {
  const today = model.today;
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [anchor, setAnchor] = useState(false);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const remainingAt = validDate ? model.installments.filter((r: InstallmentRow) => r.dueDate > date).length : 0;
  const [remaining, setRemaining] = useState<string>("");
  const [tried, setTried] = useState(false);
  const write = useSheetWrite({ action: "record_credit_event", run: recordCreditEventAction, onSaved: () => onSaved(c.statementSheet.saved), onConflict });

  const value = toPesos(amount);
  // K-1: un extracto en $0 salda el crédito solo como punto de partida; con importe 0 el ancla va siempre.
  const zero = value === 0n;
  const isAnchor = anchor || zero;
  const future = validDate && date > today;
  const before = validDate && model.anchorDate !== null && date < model.anchorDate;
  const calculated = validDate && !future ? creditBalanceAt(model.terms, model.events, date).balance : null;
  const months = remaining.trim() === "" ? remainingAt : Number(remaining);
  const monthsOk = Number.isInteger(months) && months >= 1 && months <= 480;
  // Con saldo 0 no quedan cuotas: el contrato pide 1 a 480 y el motor lo da por saldado igual.
  const sentMonths = zero ? Math.min(480, Math.max(1, months || 1)) : months;
  const amountError = tried && value === null ? c.form.required : undefined;
  const dateError = future ? copy.credits.errors.creditEventInFuture : before ? copy.credits.errors.creditEventBeforeAnchor : tried && !validDate ? c.form.required : undefined;

  const submit = () => {
    setTried(true);
    if (value === null || !validDate || future || before || (isAnchor && !zero && !monthsOk)) return;
    void write.submit({
      idempotencyKey: newKey(), creditId: credit.id, expectedVersion: credit.version,
      event: { kind: "statement", effectiveDate: date, amount: value.toString(), isAnchor, ...(isAnchor ? { remainingMonths: sentMonths } : {}) },
    });
  };
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <AmountInput label={c.statementSheet.amount} value={amount} onValueChange={setAmount} error={amountError} disabled={write.locked} />
      <Input type="date" label={c.statementSheet.date} value={date} max={today} onChange={(e) => setDate(e.target.value)} error={dateError} disabled={write.locked} inputClassName="text-base" />
      {calculated !== null && value !== null ? (
        <p aria-live="polite" className="text-[length:var(--body-s-size)] leading-[1.5] text-pretty text-ink-secondary">
          {c.statementSheet.calculated(cop(calculated))}{" "}
          {value === calculated ? c.statementSheet.same : c.statementSheet.difference(signed(value - calculated))}
        </p>
      ) : null}
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[16px] px-3.5 py-3 shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)]">
        <input type="checkbox" checked={isAnchor} onChange={(e) => setAnchor(e.target.checked)} disabled={write.locked || zero} className="mt-1 size-4 shrink-0 accent-[var(--color-action-primary)]" />
        <span className="flex flex-col gap-0.5">
          <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.statementSheet.anchor}</span>
          <span className="text-[length:var(--body-s-size)] leading-[1.45] text-ink-secondary">{c.statementSheet.anchorHelp}</span>
        </span>
      </label>
      {zero ? <InlineNotice tone="success" icon="check-circle">{c.statementSheet.zero}</InlineNotice> : null}
      {isAnchor && !zero ? (
        <Input label={c.statementSheet.remaining} inputMode="numeric" value={remaining} placeholder={String(remainingAt)} onChange={(e) => setRemaining(e.target.value.replace(/\D/g, ""))}
          error={tried && !monthsOk ? c.form.termInvalid : undefined} disabled={write.locked} inputClassName="text-base" />
      ) : null}
      <WriteFeedback write={write} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
        <Button type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked}>{c.statementSheet.save}</Button>
      </SheetActions>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// T028 · Vincular o quitar la recurrencia de la cuota (FR-052): solo recurrencias de gasto del mismo contexto.
// ---------------------------------------------------------------------------------------------------------------------
export function LinkSheet({ open, onOpenChange, options, ...rest }: SheetBase & { options: readonly LinkOption[] | null }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.linkSheet.title} description={c.linkSheet.description} adaptive>
      {open ? <LinkForm {...rest} options={options} /> : null}
    </GuardedSheet>
  );
}

function LinkForm({ credit, options, onSaved, onConflict }: Omit<SheetBase, "open" | "onOpenChange"> & { options: readonly LinkOption[] | null }) {
  const [choice, setChoice] = useState<string | null>(credit.recurringRuleId);
  // El mensaje sale del ruleId que se envió, no del estado: el cierre de onSaved se crea antes de que `choice` cambie.
  const sent = useRef<string | null>(null);
  const write = useSheetWrite({
    action: "update_credit", run: updateCreditAction, onConflict,
    onSaved: () => onSaved(sent.current === null ? c.linkSheet.removed : c.linkSheet.saved),
  });
  const send = (ruleId: string | null) => {
    sent.current = ruleId;
    setChoice(ruleId);
    void write.submit({ idempotencyKey: newKey(), creditId: credit.id, expectedVersion: credit.version, terms: termsPayload(credit, { recurringRuleId: ruleId }) });
  };
  const list = options ?? [];
  return (
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (choice) send(choice); }}>
        {list.length === 0 ? <InlineNotice icon="info">{c.linkSheet.none}</InlineNotice> : (
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">{c.linkSheet.title}</legend>
            {list.map((o) => (
              <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[16px] px-3.5 py-3 shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-action-primary)]">
                <input type="radio" name="link-rule" value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} disabled={write.locked} className="size-4 shrink-0 accent-[var(--color-action-primary)]" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[length:var(--label-m-size)] font-semibold text-ink">{o.name}</span>
                  <span className="text-[length:var(--body-s-size)] text-ink-secondary">{o.amountMinor === null ? c.linkSheet.variable : c.linkSheet.amount(cop(o.amountMinor / 100n))}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <WriteFeedback write={write} />
        <SheetActions>
          {credit.recurringRuleId ? <Button variant="ghost" icon="link-break" onClick={() => send(null)} disabled={write.locked || write.pending}>{c.linkSheet.unlink}</Button> : null}
          <Button type="submit" icon="link" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked || choice === null || choice === credit.recurringRuleId}>{c.linkSheet.save}</Button>
        </SheetActions>
      </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// T030 · La responsabilidad acordada (FR-075, FR-076): enteros que suman 100; informativa, sin deudas en Balance.
// ---------------------------------------------------------------------------------------------------------------------
export function SharesSheet({ open, onOpenChange, ...rest }: SheetBase & { model: CreditModel; members: readonly Member[] }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.shares.sheetTitle} description={c.shares.sheetBody} adaptive>
      {open ? <SharesForm {...rest} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function SharesForm({ credit, model, members, onSaved, onConflict, onCancel }: Omit<SheetBase, "open" | "onOpenChange"> & { model: CreditModel; members: readonly Member[]; onCancel: () => void }) {
  // F181-01: el borrador vale para la versión sobre la que se abrió; tras un refresh no se reenvía con la nueva.
  const [openedVersion] = useState(credit.version);
  const initial = Object.fromEntries(members.map((m) => [m.userId, String(model.shares?.find((s) => (s.person === "me") === m.isMe)?.percent ?? 50)]));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [tried, setTried] = useState(false);
  const write = useSheetWrite({ action: "set_credit_shares", run: setCreditSharesAction, onSaved: () => onSaved(c.shares.saved), onConflict });
  const nums = members.map((m) => Number(values[m.userId] ?? ""));
  const valid = nums.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) && nums.reduce((s, n) => s + n, 0) === 100;
  const submit = () => {
    setTried(true);
    if (!valid) return;
    void write.submit({ idempotencyKey: newKey(), creditId: credit.id, expectedVersion: openedVersion, shares: Object.fromEntries(members.map((m, i) => [m.userId, nums[i]])) });
  };
  return (
      <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {members.map((m) => (
          <Input key={m.userId} label={c.shares.percentLabel(m.name)} inputMode="numeric" value={values[m.userId] ?? ""} inputClassName="text-base"
            onChange={(e) => setValues((v) => ({ ...v, [m.userId]: e.target.value.replace(/\D/g, "").slice(0, 3) }))} disabled={write.locked} />
        ))}
        {tried && !valid ? <p role="alert" className="text-[length:var(--body-s-size)] font-medium text-danger">{c.shares.sumError}</p> : null}
        <WriteFeedback write={write} draft />
        <SheetActions>
          <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
          <Button type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked}>{c.shares.save}</Button>
        </SheetActions>
      </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Confirmaciones: anular un abono (FR-032) y archivar (FR-004).
// ---------------------------------------------------------------------------------------------------------------------
export function ConfirmSheet({ open, onOpenChange, kind, subject = null, ...rest }: SheetBase & { kind: "void" | "archive"; eventId?: string | null; subject?: { amount: string; date: string } | null }) {
  const isVoid = kind === "void";
  const voidBody = subject ? c.confirm.voidBodyOf(subject.amount, subject.date) : c.confirm.voidBody;
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={isVoid ? c.confirm.voidTitle : c.confirm.archiveTitle} description={isVoid ? voidBody : c.confirm.archiveBody} adaptive>
      {open ? <ConfirmBody {...rest} kind={kind} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function ConfirmBody({ credit, kind, eventId, onSaved, onConflict, onCancel }: Omit<SheetBase, "open" | "onOpenChange"> & { kind: "void" | "archive"; eventId?: string | null; onCancel: () => void }) {
  const isVoid = kind === "void";
  const write = useSheetWrite({
    action: isVoid ? "void_credit_event" : "archive_credit", run: isVoid ? voidCreditEventAction : archiveCreditAction, onConflict,
    onSaved: () => onSaved(isVoid ? c.confirm.voided : c.confirm.archived),
  });
  const confirm = () => void write.submit({ idempotencyKey: newKey(), creditId: credit.id, expectedVersion: credit.version, ...(isVoid ? { eventId } : {}) });
  return (
      <div className="flex flex-col gap-4">
        <WriteFeedback write={write} />
        <SheetActions>
          <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
          <Button variant="danger" icon={isVoid ? "x" : "archive"} onClick={confirm} loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked}>
            {isVoid ? c.confirm.voidAction : c.confirm.archiveAction}
          </Button>
        </SheetActions>
      </div>
  );
}

