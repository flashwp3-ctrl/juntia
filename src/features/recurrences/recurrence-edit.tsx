"use client";
// 007 PR A2a · T059 · Editar una recurrencia (07·4). Se editan los datos, el día dentro de su periodo, el número de ocurrencias y
// la fecha final (ADR-016 §3.4, «Qué es editable»). Contexto, tipo, meta y frecuencia se ven de solo lectura, con su motivo; la
// unidad, el intervalo y el origen solo cambian por «Cambiar frecuencia». La vista previa nombra lo que se quita en tinta de
// peligro y lo que no cambia en texto secundario; el mínimo de N lo pone el último hecho o la última que llegó (§6.1, P7).
// Viaja solo lo que cambió, con la versión leída: con otra versión, el conflicto no guarda nada y se revisa con lo vigente.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { splitAmount } from "@/domain/allocations";
import { moneyFromPesos } from "@/domain/money";
import { plannedDateOf } from "@/domain/recurrences/calendar";
import { CATEGORY_CATALOG, openedToday } from "@/domain/transactions";
import { SheetError } from "@/features/goals/goal-sheet-frame";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { recurrenceWriteStatusAction, updateRecurrenceAction, type UpdatedRule } from "./actions";
import { Choice, DateField, FieldError, NumberField, SelectField, legendClass } from "./form-fields";
import { frequencyText, rejectionText, type DetailData } from "./model";
import { changeHref } from "./recurrence-detail";
import { CONDITION_MAX, NAME_MAX } from "./rule-input";

const EXPENSE_CATEGORIES = CATEGORY_CATALOG.filter((c) => c.kind === "expense").map((c) => c.id);
const pesosOf = (minor: string | null) => (minor ? Number(BigInt(minor) / 100n) : null);
const minorOf = (pesos: number | null) => (pesos === null ? null : String(BigInt(pesos) * 100n));

type Payload = { idempotencyKey: string; ruleId: string; expectedVersion: number; changes: Record<string, unknown> };

function ReadOnly({ label, value, help, end }: { label: string; value: string; help?: string; end?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{label}</span>
        <span className="inline-flex items-center gap-1 text-[0.75rem] text-ink-secondary"><AppIcon name="lock-simple" size={13} />{copy.recurrences.edit.readOnly}</span>
      </div>
      <div className="flex min-h-12 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border px-3 text-[length:var(--body-m-size)] text-ink-secondary">
        <span>{value}</span>{end}
      </div>
      {help ? <p className="text-[0.75rem] text-ink-secondary">{help}</p> : null}
    </div>
  );
}

export function RecurrenceEditSheet({ data, onClose }: { data: DetailData; onClose: () => void }) {
  const router = useRouter();
  const { rule, members } = data;
  // ADR-020: «hoy» se fija al abrir la hoja, nunca el de una pantalla servida desde la caché de cliente (openedToday).
  const [today] = useState(() => openedToday(data.today));
  const f = copy.recurrences.form;
  const e = copy.recurrences.edit;
  const initial = {
    name: rule.name,
    amountKind: rule.amount.kind,
    amount: rule.amount.kind === "fixed" ? pesosOf(rule.amount.minor) : null,
    min: rule.amount.kind === "range" ? pesosOf(rule.amount.min) : null,
    max: rule.amount.kind === "range" ? pesosOf(rule.amount.max) : null,
    categoryId: rule.categoryId ?? "other",
    incomeType: rule.incomeType ?? "usual",
    certainty: rule.certainty ?? "fixed",
    condition: rule.condition ?? "",
    fundingMode: rule.fundingMode ?? "reserved",
    payerId: rule.payerId ?? "",
    responsibleId: rule.responsibleId ?? "",
    splitMode: (rule.splitMode ?? "equal") as "equal" | "percent" | "amount",
    percentFirst: rule.splitPercents?.[0] ?? 50,
    day: rule.day.ref_day, weekday: rule.day.weekday ?? 1, first: rule.day.semimonth_days?.[0] ?? null, second: rule.day.semimonth_days?.[1] ?? null,
    count: rule.total, endDate: rule.endDate ?? "", onceDate: rule.day.once_date ?? rule.startDate,
  };
  const [s, setS] = useState(initial);
  const set = (patch: Partial<typeof initial>) => { setS((x) => ({ ...x, ...patch })); setNotice(null); };
  const [notice, setNotice] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());

  const run = useCallback((p: Payload) => updateRecurrenceAction(p), []);
  const check = useCallback((input: { action: string; idempotencyKey: string }) => recurrenceWriteStatusAction<UpdatedRule>(input), []);
  const onRejected = useCallback((error: string) => { if (error === "versionConflict") { setConflict(true); router.refresh(); } }, [router]);
  const write = useWrite<Payload, UpdatedRule>({ action: "update_recurring_rule", run, check, onOk: () => onClose(), onRejected });
  const locked = write.locked || write.pending || conflict;

  // El mínimo de N (§6.1): ni las que ya llegaron ni las que tienen algo registrado se quitan.
  const min = data.minCount;
  const countError = min && s.count !== null && s.count < min.min ? e.countError(min.min, min.reason) : null;
  const ordered = members ? [...members].sort((a, b) => a.joinOrder - b.joinOrder) : [];
  const onceLocked = rule.unit === "once" && (data.facts.length > 0 || (rule.day.once_date ?? rule.startDate) <= today);

  const changes = (): Record<string, unknown> => {
    const c: Record<string, unknown> = {};
    if (s.name.trim() !== initial.name) c.name = s.name.trim();
    const amountChanged = s.amountKind !== initial.amountKind || s.amount !== initial.amount || s.min !== initial.min || s.max !== initial.max;
    if (amountChanged) Object.assign(c, { amount_kind: s.amountKind, amount_minor: s.amountKind === "fixed" ? minorOf(s.amount) : null,
      amount_min_minor: s.amountKind === "range" ? minorOf(s.min) : null, amount_max_minor: s.amountKind === "range" ? minorOf(s.max) : null });
    if (rule.kind === "expense" && s.categoryId !== initial.categoryId) c.category_id = s.categoryId;
    if (rule.kind === "income") {
      if (s.incomeType !== initial.incomeType) c.income_type = s.incomeType;
      if (s.certainty !== initial.certainty) c.certainty = s.certainty;
      const condition = s.certainty === "conditional" ? s.condition.trim() : null;
      if (condition !== (rule.condition ?? null)) c.condition_text = condition;
    }
    if (rule.kind === "goal_contribution" && s.fundingMode !== initial.fundingMode) c.funding_mode = s.fundingMode;
    if (rule.context === "us" && ordered.length === 2) {
      if (s.payerId !== initial.payerId) c.payer_user_id = s.payerId;
      if (s.responsibleId !== initial.responsibleId) c.responsible_user_id = s.responsibleId || null;
      const splitChanged = s.splitMode !== initial.splitMode || (s.splitMode === "percent" && s.percentFirst !== initial.percentFirst);
      if (splitChanged || amountChanged) {
        // Las partes sobre el importe o el máximo del rango, con el orden de ingreso (la base las vuelve a validar, JT110).
        const base = s.amountKind === "fixed" ? s.amount : s.max;
        if (base !== null && s.splitMode !== "amount") {
          const values = s.splitMode === "percent" ? { [ordered[0]!.userId]: s.percentFirst, [ordered[1]!.userId]: 100 - s.percentFirst } : {};
          const parts = splitAmount(moneyFromPesos(BigInt(base)), s.splitMode, ordered, values);
          Object.assign(c, { split_mode: s.splitMode, split_percents: s.splitMode === "percent" ? [s.percentFirst, 100 - s.percentFirst] : null,
            parts: Object.fromEntries(parts.map((p) => [p.userId, p.amount.amountMinor.toString()])) });
        }
      }
    }
    if (rule.unit === "month" && s.day !== initial.day) c.day = { ref_day: s.day };
    if (rule.unit === "week" && s.weekday !== initial.weekday) c.day = { weekday: s.weekday };
    if (rule.unit === "semimonth" && (s.first !== initial.first || s.second !== initial.second)) c.day = { semimonth_days: [s.first, s.second] };
    if (rule.unit !== "once" && rule.total !== null && s.count !== initial.count) c.occurrence_count = s.count;
    if (rule.unit !== "once" && rule.endDate !== null && s.endDate !== initial.endDate) c.end_date = s.endDate;
    if (rule.unit === "once" && !onceLocked && s.onceDate !== initial.onceDate) c.once_date = s.onceDate;
    return c;
  };
  const pending = changes();
  const anyChange = Object.keys(pending).length > 0;

  const submit = () => {
    if (conflict || countError) return;
    if (s.name.trim() === "") { setNotice(f.errors.name); return; }
    if (Object.keys(pending).length === 0) { setNotice(e.noChanges); return; }
    void write.submit({ idempotencyKey: key, ruleId: rule.id, expectedVersion: rule.version, changes: pending });
  };
  const review = () => { setS(initial); setConflict(false); setKey(crypto.randomUUID()); write.reset(); router.refresh(); };
  const rejected = write.state.phase === "rejected" && !conflict ? write.state.error : null;
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";

  // «Qué cambia» (07·4a): desde la c + 1; lo que se quita o se añade al cambiar N; las omitidas después del corte no cambian.
  const next = data.c + 1;
  const total = rule.total;
  const removed = total !== null && s.count !== null && !countError && s.count < total ? [s.count + 1, total] as const : null;
  const added = total !== null && s.count !== null && s.count > total ? [total + 1, s.count] as const : null;
  const keptSkips = data.facts.filter((x) => x.state === "skipped" && x.position > data.c && (s.count === null || x.position <= s.count));
  const showPreview = anyChange && rule.unit !== "once";
  const amountInput = (label: string, value: number | null, onChange: (v: number | null) => void) => (
    <AmountInput label={label} value={value} disabled={locked} className="w-full" fieldClassName="w-full" onValueChange={onChange} />
  );

  return (
    <OutingSheetFrame title={e.title(rule.name)} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <form noValidate onSubmit={(ev) => { ev.preventDefault(); ev.stopPropagation(); submit(); }} className="flex flex-col gap-4">
        <ReadOnly label={e.context} value={rule.context === "us" ? e.contextUs : e.contextMe} help={e.contextHelp} />
        <ReadOnly label={e.kind} value={copy.recurrences.kind[rule.kind]} />
        {rule.kind === "goal_contribution" && data.goalName ? <ReadOnly label={f.goal} value={data.goalName} help={e.goalHelp} /> : null}
        <ReadOnly label={e.frequency} value={frequencyText(rule)}
          end={<Link href={changeHref(rule.id)} className="shrink-0 text-[0.8125rem] font-semibold text-ink underline underline-offset-2">{copy.recurrences.detail.changeFrequency}</Link>} />

        <Input label={f.name} value={s.name} maxLength={NAME_MAX} disabled={locked} help={f.counter([...s.name].length, NAME_MAX)} onChange={(ev) => set({ name: ev.target.value })} />
        {rule.kind === "income" ? (
          <>
            <Choice legend={f.incomeType} value={s.incomeType} disabled={locked} onChange={(incomeType) => set({ incomeType })}
              options={[{ value: "usual", label: copy.recurrences.incomeType.usual }, { value: "extraordinary", label: copy.recurrences.incomeType.extraordinary }]} />
            <Choice legend={f.certainty} value={s.certainty} disabled={locked}
              onChange={(certainty) => set({ certainty, amountKind: certainty === "estimated" ? "range" : certainty === "fixed" ? "fixed" : s.amountKind })}
              options={(["fixed", "estimated", "conditional"] as const).map((x) => ({ value: x, label: copy.recurrences.certainty[x] }))} />
            {s.certainty === "conditional" ? (
              <>
                <Input label={f.condition} value={s.condition} maxLength={CONDITION_MAX} disabled={locked} help={f.conditionHelp} onChange={(ev) => set({ condition: ev.target.value })} />
                <Choice legend={f.amount} value={s.amountKind} disabled={locked} onChange={(amountKind) => set({ amountKind })}
                  options={[{ value: "fixed", label: f.incomeAmount.fixed }, { value: "range", label: f.incomeAmount.range }, { value: "unknown", label: f.incomeAmount.unknown }]} />
              </>
            ) : null}
          </>
        ) : null}
        {rule.kind === "expense" ? (
          <Choice legend={f.amount} value={s.amountKind === "range" ? "range" : "fixed"} disabled={locked} onChange={(amountKind) => set({ amountKind })}
            options={[{ value: "fixed", label: f.fixed }, { value: "range", label: f.estimated }]} />
        ) : null}
        {s.amountKind === "fixed" ? amountInput(f.amount, s.amount, (amount) => set({ amount })) : null}
        {s.amountKind === "range" ? (
          <div className="grid grid-cols-2 gap-3">{amountInput(f.min, s.min, (min) => set({ min }))}{amountInput(f.max, s.max, (max) => set({ max }))}</div>
        ) : null}
        {s.amountKind === "unknown" ? <p className="text-[0.8125rem] text-ink-secondary">{f.unknownNotice}</p> : null}
        {rule.kind === "expense" ? (
          <SelectField label={f.category} value={s.categoryId} disabled={locked} onChange={(categoryId) => set({ categoryId })}>
            {EXPENSE_CATEGORIES.map((id) => <option key={id} value={id}>{copy.categories[id]}</option>)}
          </SelectField>
        ) : null}
        {rule.kind === "goal_contribution" ? (
          <Choice legend={f.funding} value={s.fundingMode} disabled={locked} onChange={(fundingMode) => set({ fundingMode })}
            options={[{ value: "reserved", label: copy.recurrences.detail.funding.reserved }, { value: "transferred_declared", label: copy.recurrences.detail.funding.transferred_declared }]} />
        ) : null}
        {rule.context === "us" && ordered.length === 2 ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label={f.responsible} value={s.responsibleId} disabled={locked} onChange={(responsibleId) => set({ responsibleId })}>
                {ordered.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
              </SelectField>
              <SelectField label={f.payer} value={s.payerId} disabled={locked} onChange={(payerId) => set({ payerId })}>
                {ordered.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
              </SelectField>
            </div>
            <Choice legend={f.split} value={s.splitMode === "amount" ? "amount" : s.splitMode} disabled={locked} onChange={(splitMode) => set({ splitMode })}
              options={[{ value: "equal", label: f.splitEven }, { value: "percent", label: f.splitPercent }, { value: "amount", label: f.splitAmount, disabled: true }]} />
            {s.splitMode === "percent" ? <NumberField label={f.percentMine(ordered[0]!.name)} value={s.percentFirst} min={1} max={99} disabled={locked}
              onChange={(percentFirst) => set({ percentFirst: percentFirst ?? 50 })} /> : null}
          </>
        ) : null}

        {rule.unit === "month" ? <NumberField label={f.dayOfMonth} value={s.day} min={1} max={31} disabled={locked} help={f.dayHelp} onChange={(day) => set({ day })} /> : null}
        {rule.unit === "week" ? (
          <SelectField label={f.weekday} value={String(s.weekday)} disabled={locked} onChange={(w) => set({ weekday: Number(w) })}>
            {copy.recurrences.frequency.weekdays.map((w, i) => <option key={w} value={i + 1}>{w}</option>)}
          </SelectField>
        ) : null}
        {rule.unit === "semimonth" ? (
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={f.firstDay} value={s.first} min={1} max={15} disabled={locked} help={f.firstDayHelp} onChange={(first) => set({ first })} />
            <NumberField label={f.secondDay} value={s.second} min={16} max={31} disabled={locked} help={f.secondDayHelp} onChange={(second) => set({ second })} />
          </div>
        ) : null}
        {rule.unit === "once" ? (
          <DateField label={f.date} value={s.onceDate} disabled={locked || onceLocked} min={today} help={onceLocked ? e.onceLocked : e.onceEditable} onChange={(onceDate) => set({ onceDate })} />
        ) : null}
        {rule.total !== null && rule.unit !== "once" ? (
          <NumberField label={f.countLabel} value={s.count} min={min?.min ?? 1} disabled={locked} error={countError ?? undefined}
            help={min ? e.countHelp(min.min, min.reason) : undefined} onChange={(count) => set({ count })} />
        ) : null}
        {rule.endDate !== null && rule.unit !== "once" ? <DateField label={f.endDateLabel} value={s.endDate} min={today} disabled={locked} onChange={(endDate) => set({ endDate })} /> : null}

        {showPreview ? (
          <div className="flex flex-col gap-1.5 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">
            <p className={legendClass.replace("pb-2", "")}>{e.changes}</p>
            <p>{e.appliesFrom(next, shortDate(plannedDateOf(data.calendar, next)))}</p>
            {removed ? <p className="flex items-start gap-1.5 font-medium text-[var(--comp-danger-text-fg)]"><AppIcon name="minus-circle" weight="bold" size={15} className="mt-px shrink-0 text-danger" />{e.removed(removed[0], removed[1])}</p> : null}
            {added ? <p>{e.added(added[0], added[1])}</p> : null}
            {keptSkips.map((x) => <p key={x.position} className="text-ink-secondary">{e.keptSkip(x.position)}</p>)}
          </div>
        ) : null}

        {conflict ? (
          <div role="alert" className="flex flex-col gap-2.5 rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] font-medium text-ink">
            <span className="flex items-start gap-2.5"><AppIcon name="warning" weight="bold" size={18} className="mt-px shrink-0 text-warning" />{e.conflictSelf}</span>
            <Button variant="secondary" icon="arrow-clockwise" className="self-start" onClick={review}>{e.review}</Button>
          </div>
        ) : null}
        {notice ? <FieldError>{notice}</FieldError> : null}
        {rejected ? <SheetError id="recurrence-edit-error">{rejectionText(rejected)}</SheetError> : null}
        {conflict ? null : write.state.phase === "unknown" ? (
          <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
        ) : (
          <Button type="submit" size="lg" className="w-full" disabled={Boolean(countError)} loading={write.pending} loadingLabel={e.submitting}>{e.submit}</Button>
        )}
      </form>
    </OutingSheetFrame>
  );
}
