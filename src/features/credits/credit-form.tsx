"use client";
// 009 PR B · T022 (FR-010 a FR-013, FR-020 a FR-025, FR-043; C-5; plan R4). Registrar o editar un crédito: desde el
// desembolso o desde el saldo de hoy (lo anterior queda sin desglosar), la tasa E.A. como en el extracto, la cuota del banco
// o el número de cuotas (uno de los dos basta; el otro se calcula), seguros opcionales al crear y el día de pago. Una cuota
// que no cubre el interés del primer mes se rechaza aquí, antes de enviar, con el mismo motor que usa la base.
import { useRouter } from "next/navigation";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { useEffect, useRef, useState } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { creditViolations, deriveTermMonths, monthlyRateE18, theoreticalInstallment, type CreditEvent, type CreditTerms } from "@/domain/credits";
import type { CreditRecord } from "@/lib/db/credits";
import { markFocusOnArrival } from "@/lib/a11y/focus-on-arrival";
import { copy } from "@/lib/copy/es";
import { createCreditAction, updateCreditAction } from "./actions";
import { creditPath } from "./credit-ui";
import { parseRate, rateText, toPesos } from "./format";
import { creditErrorText, type CreditError } from "./outcome";
import { useCreditWrite } from "./use-credit-write";
import { ConflictReload, GuardedSheet, useSheetBusy, useSheetReload } from "./guarded-sheet";

const c = copy.credits;
const f = c.form;
type StartKind = "anchor" | "disbursement";
type Errors = Partial<Record<"name" | "principal" | "startDate" | "rate" | "installment" | "term" | "insurance" | "firstDue" | "payDay" | "form", string>>;

export type CreditDraft = {
  name: string; startKind: StartKind; principal: number | null; startDate: string; rate: string; installment: number | null;
  term: string; insurance: number | null; firstDue: string; payDay: string; holder: string;
};

export function emptyDraft(): CreditDraft {
  return { name: "", startKind: "anchor", principal: null, startDate: "", rate: "", installment: null, term: "", insurance: null, firstDue: "", payDay: "", holder: "" };
}

function draftOf(credit: CreditRecord): CreditDraft {
  return {
    name: credit.name, startKind: credit.startKind, principal: Number(credit.principalMinor / 100n), startDate: credit.startDate,
    rate: rateText(credit.rateEaMillionths), installment: Number(credit.installmentMinor / 100n), term: String(credit.termMonths),
    insurance: credit.insuranceMinor > 0n ? Number(credit.insuranceMinor / 100n) : null, firstDue: credit.firstDueDate, payDay: String(credit.payDay), holder: credit.legalHolder ?? "",
  };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Las condiciones completas de un borrador, o los errores por campo. Puro: lo usan el formulario y las pruebas. Con la
 * cuota y sin plazo, el plazo sale de la cuota (§3.6); con el plazo y sin cuota, la cuota teórica más los seguros.
 */
export function validateDraft(d: CreditDraft, today: string, events: readonly CreditEvent[] = []): { ok: true; terms: CreditTerms } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  const principal = toPesos(d.principal);
  const installmentIn = toPesos(d.installment);
  const insurance = toPesos(d.insurance) ?? 0n;
  const rate = parseRate(d.rate);
  const termIn = d.term.trim() === "" ? null : Number(d.term);
  const payDay = Number(d.payDay || (DATE.test(d.firstDue) ? d.firstDue.slice(8, 10) : ""));

  if (d.name.trim() === "") errors.name = f.required;
  if (principal === null || principal <= 0n) errors.principal = f.required;
  if (!DATE.test(d.startDate)) errors.startDate = f.required;
  else if (d.startDate > today) errors.startDate = f.futureStart;
  if (d.rate.trim() === "") errors.rate = f.required;
  else if (rate === null) errors.rate = f.rateInvalid;
  if (termIn !== null && (!Number.isInteger(termIn) || termIn < 1 || termIn > 480)) errors.term = f.termInvalid;
  if (installmentIn === null && termIn === null) errors.installment = f.oneOf;
  if (!DATE.test(d.firstDue)) errors.firstDue = f.required;
  // M3: el día de pago es opcional (vacío, sale de la fecha de la cuota). Vacío y sin fecha, el error va solo en la fecha.
  if (d.payDay.trim() !== "" || DATE.test(d.firstDue)) { if (!Number.isInteger(payDay) || payDay < 1 || payDay > 31) errors.payDay = f.payDayInvalid; }
  if (Object.keys(errors).length > 0 || principal === null || rate === null) return { ok: false, errors };

  const rateE18 = monthlyRateE18(rate);
  let installment = installmentIn ?? 0n;
  let term = termIn ?? 0;
  if (installmentIn !== null && termIn === null) {
    const derived = deriveTermMonths(principal, rateE18, installmentIn, insurance);
    if (!derived.ok) {
      return { ok: false, errors: derived.code === "installment_below_interest" ? { installment: f.neverEnds } : derived.code === "term_exceeds_max" ? { installment: f.tooLong } : { insurance: f.insuranceOver } };
    }
    term = derived.termMonths;
  } else if (installmentIn === null && termIn !== null) {
    installment = theoreticalInstallment(principal, termIn, rateE18) + insurance;
  }
  if (insurance > installment) return { ok: false, errors: { insurance: f.insuranceOver } };

  const terms: CreditTerms = { startKind: d.startKind, startDate: d.startDate, principal, rateEaMillionths: rate, installment, termMonths: term, firstDueDate: d.firstDue, payDay, insurance };
  const v = creditViolations(terms, events, { today })[0];
  if (v) {
    if (v.code === "first_due_mismatch") return { ok: false, errors: { firstDue: f.firstDueMismatch } };
    if (v.code === "installment_below_interest") return { ok: false, errors: { installment: f.neverEnds } };
    if (v.code === "insurance_exceeds_installment") return { ok: false, errors: { insurance: f.insuranceOver } };
    if (v.code === "invalid_terms") return { ok: false, errors: { term: f.termInvalid } };
    return { ok: false, errors: { form: creditErrorText(v.code === "prepayment_exceeds_balance" ? "creditPrepaymentExceedsBalance" : v.code === "future_event" ? "creditEventInFuture" : "creditEventBeforeAnchor") } };
  }
  return { ok: true, terms };
}

type FormProps = {
  context: "me" | "us";
  today: string;
  credit?: CreditRecord | null;
  /** Al editar, los eventos del crédito: la tabla nueva se valida con ellos (§4; FR-034), como lo hará la base. */
  events?: readonly CreditEvent[];
  onSaved: (message: string, creditId: string) => void;
  onConflict?: () => void;
  onCancel?: () => void;
  /** En una página (el alta en /plan/creditos/nuevo), las acciones van en el flujo, al final del formulario; en la hoja, en
   *  su pie fijo (decisión 51). */
  page?: boolean;
};

export function CreditForm({ context, today, credit: current = null, events = [], onSaved, onConflict, onCancel, page = false }: FormProps) {
  // F181-01 (FR-074): el borrador se abre sobre una versión y se envía con ella. Tras router.refresh() las propiedades traen
  // la versión nueva, pero el borrador sigue siendo el de la vieja: reenviarlo con la nueva pisaría lo que cambió la pareja
  // (el seguro, por ejemplo). Con la versión de apertura, la base rechaza (JT702) y la hoja pide cargar lo vigente.
  const [credit] = useState(current);
  const editing = credit !== null;
  const reload = useSheetReload();
  const [d, setD] = useState<CreditDraft>(() => (credit ? draftOf(credit) : emptyDraft()));
  const [errors, setErrors] = useState<Errors>({});
  // M9: al fallar la validación, el foco va al primer campo inválido en el orden del formulario (el visual).
  const formRef = useRef<HTMLFormElement>(null);
  const [focusInvalid, setFocusInvalid] = useState(0);
  useEffect(() => {
    if (focusInvalid === 0) return;
    formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
  }, [focusInvalid]);
  const [rejected, setRejected] = useState<CreditError | null>(null);
  const write = useCreditWrite({
    action: editing ? "update_credit" : "create_credit",
    run: editing ? updateCreditAction : createCreditAction,
    onOk: (v) => onSaved(editing ? f.savedEdit : f.saved, v.creditId),
    onRejected: (e) => { setRejected(e); if (e === "creditVersionConflict") onConflict?.(); },
  });
  const set = <K extends keyof CreditDraft>(key: K, value: CreditDraft[K]) => { setD((x) => ({ ...x, [key]: value })); setErrors((e) => ({ ...e, [key === "firstDue" ? "firstDue" : key]: undefined, form: undefined })); };
  const anchor = d.startKind === "anchor";
  useSheetBusy(write.pending || write.locked);

  const submit = () => {
    setRejected(null);
    const result = validateDraft(d, today, events);
    if (!result.ok) { setErrors(result.errors); setFocusInvalid((n) => n + 1); return; }
    const t = result.terms;
    const terms = {
      name: d.name.trim(), legalHolder: d.holder.trim() === "" ? null : d.holder.trim(), startKind: t.startKind, startDate: t.startDate,
      principal: t.principal.toString(), rateEaMillionths: t.rateEaMillionths, installment: t.installment.toString(), termMonths: t.termMonths,
      firstDueDate: t.firstDueDate, payDay: t.payDay, recurringRuleId: credit?.recurringRuleId ?? null, insurance: (t.insurance ?? 0n).toString(),
    };
    const key = crypto.randomUUID();
    void write.submit(editing
      ? { idempotencyKey: key, creditId: credit.id, expectedVersion: credit.version, terms }
      : { idempotencyKey: key, context, terms });
  };

  const s = write.state;
  return (
    <form ref={formRef} className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {!editing ? <p className="text-[0.8125rem] leading-[1.45] text-ink-secondary">{context === "us" ? f.contextUs : f.contextMe}</p> : null}
      <Input label={f.name} placeholder={f.namePlaceholder} value={d.name} maxLength={80} onChange={(e) => set("name", e.target.value)} error={errors.name} disabled={write.locked} inputClassName="text-base" />
      <div className="flex flex-col gap-2">
        <span id="credit-start" className="text-[length:var(--label-m-size)] font-semibold text-ink">{f.start}</span>
        <Segmented role="radiogroup" label={f.start} stretch value={d.startKind} onValueChange={(v) => set("startKind", v)} disabled={write.locked}
          options={[{ value: "anchor", label: f.startAnchor }, { value: "disbursement", label: f.startDisbursement }]} />
        <p className="text-[0.75rem] leading-[1.4] text-pretty text-ink-secondary">{anchor ? f.startAnchorHelp : f.startDisbursementHelp}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <AmountInput label={anchor ? f.balance : f.principal} value={d.principal} onValueChange={(v) => set("principal", v)} error={errors.principal} disabled={write.locked} />
        <Input type="date" label={anchor ? f.balanceDate : f.principalDate} value={d.startDate} max={today} onChange={(e) => set("startDate", e.target.value)} error={errors.startDate} disabled={write.locked} inputClassName="text-base" />
      </div>
      <Input label={f.rate} help={f.rateHelp} inputMode="decimal" value={d.rate} onChange={(e) => set("rate", e.target.value)} error={errors.rate} disabled={write.locked} inputClassName="text-base" />
      <div className="grid gap-4 sm:grid-cols-2">
        <AmountInput label={f.installment} help={f.installmentHelp} value={d.installment} onValueChange={(v) => set("installment", v)} error={errors.installment} disabled={write.locked} />
        <Input label={anchor ? f.termRemaining : f.term} help={f.termHelp} inputMode="numeric" value={d.term} onChange={(e) => set("term", e.target.value.replace(/\D/g, "").slice(0, 3))} error={errors.term} disabled={write.locked} inputClassName="text-base" />
      </div>
      <AmountInput label={f.insurance} value={d.insurance} onValueChange={(v) => set("insurance", v)} error={errors.insurance} disabled={write.locked} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input type="date" label={anchor ? f.nextDue : f.firstDue} value={d.firstDue} onChange={(e) => set("firstDue", e.target.value)} error={errors.firstDue} disabled={write.locked} inputClassName="text-base" />
        <Input label={f.payDay} help={f.payDayHelp} inputMode="numeric" value={d.payDay} placeholder={DATE.test(d.firstDue) ? String(Number(d.firstDue.slice(8, 10))) : undefined}
          onChange={(e) => set("payDay", e.target.value.replace(/\D/g, "").slice(0, 2))} error={errors.payDay} disabled={write.locked} inputClassName="text-base" />
      </div>
      <Input label={f.holder} help={f.holderHelp} value={d.holder} maxLength={120} onChange={(e) => set("holder", e.target.value)} disabled={write.locked} inputClassName="text-base" />
      {errors.form ? <InlineNotice tone="danger" icon="warning-circle">{errors.form}</InlineNotice> : null}
      {s.phase === "unknown" ? <WriteUnknown checking={s.checking} notFound={s.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} /> : null}
      {/* V3 de Alejandro (17 dic 2026): el pie fijo de las hojas (#211) en la página se pegaba al borde del viewport, sobre la
          barra inferior y tapando «Cuota del banco», y al final dejaba su relleno de área segura como un hueco de ~100 px. */}
      <SheetDock inFlow={page}>
        {rejected === "creditVersionConflict" && editing && reload ? <ConflictReload onReload={reload} />
          : rejected ? <InlineNotice tone="danger" icon="warning-circle">{rejected === "creditVersionConflict" ? c.notices.conflict : creditErrorText(rejected)}</InlineNotice> : null}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
          {onCancel ? <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button> : null}
          <Button size="lg" type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked}>{editing ? f.saveEdit : f.save}</Button>
        </div>
      </SheetDock>
    </form>
  );
}

/** La edición dentro del detalle, en una hoja (09·1). */
export function CreditFormSheet({ open, onOpenChange, ...props }: Omit<FormProps, "page"> & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={props.credit ? f.editTitle : f.createTitle} adaptive expanded>
      {open ? <CreditForm {...props} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

/** El alta en su propia ruta: al guardar, va al detalle del crédito nuevo. */
export function NewCreditForm({ context, today }: { context: "me" | "us"; today: string }) {
  const router = useRouter();
  return <CreditForm context={context} today={today} onSaved={(_, id) => { markFocusOnArrival(); router.push(creditPath(id)); }} onCancel={() => router.back()} page />;
}

