"use client";
// 007 PR A2a · T059 · Editar una recurrencia (07·4). Se editan los datos, el reparto, el día dentro de su periodo, el número de
// ocurrencias y la fecha final (ADR-016 §3.4, «Qué es editable»). Contexto, tipo, meta y frecuencia se ven de solo lectura, con
// su motivo; la unidad, el intervalo y el origen solo cambian por «Cambiar frecuencia». Viaja solo lo que cambió, con la versión
// leída. La validación definitiva es la del servidor (JT407, JT110; ADR-002 sin cambios): aquí solo no se envía lo que no puede
// pasar, y nada se calcula con una entrada inválida.
// Ronda 2 del PR #147:
// - F147-3: el reparto por importe se edita (con importe fijo); las partes se validan antes de calcular nada, y si cambia el
//   importe de una regla con reparto por importe, las partes viejas ya no suman y hay que escribirlas de nuevo.
// - F147-4: «Qué cambia» calcula con el calendario resultante: el corte y el día de editCut (A1), con P7 (las fechas fijadas
//   mandan) y el día nuevo desde c + 2 cuando c + 1 ya está en su periodo; lo que se quita o se añade al cambiar N o la fecha
//   final; y las próximas fechas.
// - F147-5: la hoja guarda lo que la persona cambió, no una copia de todo. Tras un conflicto llega lo vigente: lo que no tocó
//   toma el valor nuevo, lo que tocó se conserva, las diferencias se nombran, y la siguiente escritura usa la versión nueva.
import Link from "next/link";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, useTransition } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { splitAmount } from "@/domain/allocations";
import { moneyFromPesos } from "@/domain/money";
import { lastPositionOnOrBefore, plannedDateOf, type Calendar, type DaySpec } from "@/domain/recurrences/calendar";
import { editCut } from "@/domain/recurrences/versions";
import { CATEGORY_CATALOG } from "@/domain/transactions";
import { SheetError } from "@/features/goals/goal-sheet-frame";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { recurrenceWriteStatusAction, updateRecurrenceAction, type UpdatedRule } from "./actions";
import { Choice, DateField, FieldError, NextDates, NumberField, SelectField, legendClass } from "./form-fields";
import { frequencyText, rejectionText, type DetailData } from "./model";
import { changeHref } from "./recurrence-detail";
import { CONDITION_MAX, NAME_MAX, nextPositions } from "./rule-input";
import { useOpenedToday } from "./use-opened-today";

const EXPENSE_CATEGORIES = CATEGORY_CATALOG.filter((c) => c.kind === "expense").map((c) => c.id);
const MAX_PESOS = 999_999_999;
const pesosOf = (minor: string | null | undefined) => (minor ? Number(BigInt(minor) / 100n) : null);
const minorOf = (pesos: number | null) => (pesos === null ? null : String(BigInt(pesos) * 100n));
const validPesos = (v: number | null): v is number => v !== null && Number.isInteger(v) && v >= 1 && v <= MAX_PESOS;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Payload = { idempotencyKey: string; ruleId: string; expectedVersion: number; changes: Record<string, unknown> };
type SplitMode = "equal" | "percent" | "amount";

/** Los campos de la hoja con los valores vigentes de la regla. */
function fieldsOf({ rule }: DetailData) {
  return {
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
    splitMode: (rule.splitMode ?? "equal") as SplitMode,
    percentFirst: rule.splitPercents?.[0] ?? (50 as number | null),
    parts: Object.fromEntries(Object.entries(rule.parts ?? {}).map(([id, m]) => [id, pesosOf(m)])) as Record<string, number | null>,
    day: rule.day.ref_day, weekday: rule.day.weekday ?? 1, first: rule.day.semimonth_days?.[0] ?? null, second: rule.day.semimonth_days?.[1] ?? null,
    count: rule.total, endDate: rule.endDate ?? "", onceDate: rule.day.once_date ?? rule.startDate,
  };
}
type Fields = ReturnType<typeof fieldsOf>;
type FieldErrors = Partial<Record<"name" | "amount" | "min" | "condition" | "percent" | "split" | "day" | "endDate", string>>;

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
  const [refreshing, startRefresh] = useTransition();
  const { rule, members } = data;
  // ADR-020: «hoy» se fija al abrir la hoja (useOpenedToday, sin romper la hidratación de la entrada directa).
  const today = useOpenedToday(data.today);
  const f = copy.recurrences.form;
  const e = copy.recurrences.edit;
  const initial = fieldsOf(data);
  // Lo que la persona cambió, por campo: lo demás sigue a lo vigente (F147-5).
  const [edits, setEdits] = useState<Partial<Fields>>({});
  const s: Fields = { ...initial, ...edits };
  const set = (patch: Partial<Fields>) => { setEdits((x) => ({ ...x, ...patch })); setNotice(null); };
  // Lo vigente cuando la persona empezó a editar: si cambia (tras un conflicto), se nombra qué cambió.
  const [base] = useState<Fields>(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());

  const run = useCallback((p: Payload) => updateRecurrenceAction(p), []);
  const check = useCallback((input: { action: string; idempotencyKey: string }) => recurrenceWriteStatusAction<UpdatedRule>(input), []);
  // Con otra versión no se guardó nada: se trae lo vigente en el acto; «Revisar y seguir editando» abre una intención nueva.
  const onRejected = useCallback((error: string) => {
    if (error === "versionConflict") { setConflict(true); startRefresh(() => router.refresh()); }
  }, [router]);
  const write = useWrite<Payload, UpdatedRule>({ action: "update_recurring_rule", run, check, onOk: () => onClose(), onRejected });
  const locked = write.locked || write.pending || conflict || refreshing;

  const ordered = useMemo(() => (members ? [...members].sort((a, b) => a.joinOrder - b.joinOrder) : []), [members]);
  const shared = rule.context === "us" && ordered.length === 2;
  const onceLocked = rule.unit === "once" && (data.facts.length > 0 || (rule.day.once_date ?? rule.startDate) <= today);
  const fixed = useMemo(() => new Map(data.facts.map((x) => [x.position, x.plannedDate])), [data.facts]);

  // Validación de los campos, antes de calcular nada con ellos (F147-3).
  const errors: FieldErrors = {};
  if (s.name.trim() === "" || [...s.name.trim()].length > NAME_MAX) errors.name = f.errors.name;
  if (s.amountKind === "fixed" && !validPesos(s.amount)) errors.amount = f.errors.amount;
  if (s.amountKind === "range") {
    if (!validPesos(s.min) || !validPesos(s.max)) errors.amount = f.errors.amount;
    else if (s.min >= s.max) errors.min = f.errors.rangeOrder;
  }
  if (rule.kind === "income" && s.certainty === "conditional" && (s.condition.trim() === "" || [...s.condition.trim()].length > CONDITION_MAX)) errors.condition = f.errors.condition;
  if (shared && s.splitMode === "percent" && (s.percentFirst === null || !Number.isInteger(s.percentFirst) || s.percentFirst < 0 || s.percentFirst > 100)) errors.percent = f.errors.percent;
  if (shared && s.splitMode === "amount") {
    const values = ordered.map((m) => s.parts[m.userId] ?? null);
    const sum = values.reduce<number>((t, v) => t + (v ?? 0), 0);
    if (s.amountKind !== "fixed" || values.some((v) => v === null || !Number.isInteger(v) || v < 0) || !validPesos(s.amount) || sum !== s.amount) errors.split = f.errors.split;
  }
  if (rule.unit === "month" && (s.day === null || s.day < 1 || s.day > 31)) errors.day = f.errors.day;
  if (rule.unit === "semimonth" && (s.first === null || s.first < 1 || s.first > 15 || s.second === null || s.second < 16 || s.second > 31)) errors.day = s.first === null || s.first < 1 || s.first > 15 ? f.errors.firstDay : f.errors.secondDay;

  // El mínimo de N y de la fecha final (§6.1): ni las que ya llegaron ni las que tienen algo registrado se quitan.
  const min = data.minCount;
  // Ronda 3 (F147-3/4): una regla con N exige un N entero; el campo vacío no la vuelve indefinida.
  const hasCount = rule.unit !== "once" && rule.total !== null;
  const countError = !hasCount ? null : s.count === null || !Number.isInteger(s.count) || s.count < 1 ? f.errors.count
    : min && s.count < min.min ? e.countError(min.min, min.reason) : null;
  const minEnd = [data.c > 0 ? fixed.get(data.c) ?? plannedDateOf(data.calendar, data.c) : null,
    ...data.facts.filter((x) => x.state === "confirmed" || x.state === "skipped").map((x) => x.plannedDate)].filter((x): x is string => Boolean(x)).sort().at(-1) ?? null;
  if (rule.endDate !== null && rule.unit !== "once" && s.endDate !== initial.endDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.endDate)) errors.endDate = f.errors.endDate;
    else if (minEnd && s.endDate < minEnd) errors.endDate = e.endDateError(shortDate(minEnd));
  }
  const invalid = Object.keys(errors).length > 0 || Boolean(countError);

  const splitParts = (): Record<string, string> | null => {
    try {
      if (s.splitMode === "amount") {
        const parts = splitAmount(moneyFromPesos(BigInt(s.amount!)), "amount", ordered, Object.fromEntries(ordered.map((m) => [m.userId, BigInt(s.parts[m.userId]!) * 100n])));
        return Object.fromEntries(parts.map((p) => [p.userId, p.amount.amountMinor.toString()]));
      }
      // Las partes sobre el importe o el máximo del rango, con el orden de ingreso (la base las vuelve a validar, JT110).
      const total = s.amountKind === "fixed" ? s.amount : s.max;
      if (!validPesos(total)) return null;
      const values = s.splitMode === "percent" ? { [ordered[0]!.userId]: s.percentFirst!, [ordered[1]!.userId]: 100 - s.percentFirst! } : {};
      const parts = splitAmount(moneyFromPesos(BigInt(total)), s.splitMode, ordered, values);
      return Object.fromEntries(parts.map((p) => [p.userId, p.amount.amountMinor.toString()]));
    } catch {
      return null;
    }
  };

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
    if (shared) {
      if (s.payerId !== initial.payerId) c.payer_user_id = s.payerId;
      if (s.responsibleId !== initial.responsibleId) c.responsible_user_id = s.responsibleId || null;
      const splitChanged = s.splitMode !== initial.splitMode || (s.splitMode === "percent" && s.percentFirst !== initial.percentFirst)
        || (s.splitMode === "amount" && !same(s.parts, initial.parts));
      if ((splitChanged || amountChanged) && !errors.amount && !errors.min && !errors.percent && !errors.split) {
        const parts = splitParts();
        if (parts) Object.assign(c, { split_mode: s.splitMode, split_percents: s.splitMode === "percent" ? [s.percentFirst, 100 - s.percentFirst!] : null, parts });
      }
    }
    if (rule.unit === "month" && s.day !== initial.day && !errors.day) c.day = { ref_day: s.day };
    if (rule.unit === "week" && s.weekday !== initial.weekday) c.day = { weekday: s.weekday };
    if (rule.unit === "semimonth" && (s.first !== initial.first || s.second !== initial.second) && !errors.day) c.day = { semimonth_days: [s.first, s.second] };
    if (hasCount && !countError && s.count !== initial.count) c.occurrence_count = s.count;
    if (rule.unit !== "once" && rule.endDate !== null && s.endDate !== initial.endDate) c.end_date = s.endDate;
    if (rule.unit === "once" && !onceLocked && s.onceDate !== initial.onceDate) c.once_date = s.onceDate;
    return c;
  };
  const pending = changes();
  const anyChange = Object.keys(pending).length > 0;

  // «Qué cambia» (07·4a) con el calendario que resulta (F147-4).
  const newDay = (pending.day as DaySpec | undefined) ?? null;
  const cut = editCut(data.calendar, fixed, today, newDay);
  // La vista previa sale de la misma propuesta que viaja.
  const count = "occurrence_count" in pending ? (pending.occurrence_count as number) : rule.total;
  const endDate = rule.endDate !== null && !errors.endDate ? s.endDate : rule.endDate;
  const resulting: Calendar = { ...data.calendar, days: newDay ? [...data.calendar.days, { from: cut.dayFrom, ...newDay }] : data.calendar.days, count, end_date: endDate };
  const dateAt = (p: number) => fixed.get(p) ?? plannedDateOf(resulting, p);
  const lastOf = (cal: Calendar) => cal.count != null ? cal.count : cal.end_date ? lastPositionOnOrBefore({ ...cal, count: null }, cal.end_date) : null;
  const before = lastOf(data.calendar);
  const after = lastOf(resulting);
  const removed = before !== null && after !== null && after < before ? [after + 1, before] as const : null;
  const added = before !== null && after !== null && after > before ? [before + 1, after] as const : null;
  const keptSkips = data.facts.filter((x) => x.state === "skipped" && x.position > cut.c && (after === null || x.position <= after));
  const upcoming = rule.unit === "once" ? [] : nextPositions(resulting, today, 3, fixed).map((x) => x.date);
  const showPreview = anyChange && rule.unit !== "once";

  // Lo vigente que cambió desde que la persona empezó (F147-5): por campo, con su rótulo.
  const LABELS: Record<keyof Fields, string> = {
    name: f.name, amountKind: f.amount, amount: f.amount, min: f.amount, max: f.amount, categoryId: f.category, incomeType: f.incomeType,
    certainty: f.certainty, condition: f.condition, fundingMode: f.funding, payerId: f.payer, responsibleId: f.responsible, splitMode: f.split,
    percentFirst: f.split, parts: f.split, day: f.day, weekday: f.day, first: f.day, second: f.day, count: f.countLabel, endDate: f.endDateLabel, onceDate: f.date,
  };
  const changedNow = [...new Set((Object.keys(initial) as (keyof Fields)[]).filter((k) => !same(base[k], initial[k])).map((k) => LABELS[k]))];

  const submit = () => {
    if (locked) return;
    if (invalid) { setShown(true); if (errors.name) setNotice(errors.name); return; }
    if (!anyChange) { setNotice(e.noChanges); return; }
    void write.submit({ idempotencyKey: key, ruleId: rule.id, expectedVersion: rule.version, changes: pending });
  };
  /** «Revisar y seguir editando»: una intención nueva sobre lo vigente, que ya llegó (o está llegando) con router.refresh. */
  const review = () => { setConflict(false); setKey(crypto.randomUUID()); write.reset(); };
  const rejected = write.state.phase === "rejected" && !conflict ? write.state.error : null;
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";
  const err = (k: keyof FieldErrors) => (shown ? errors[k] : undefined);
  const amountInput = (label: string, value: number | null, onChange: (v: number | null) => void, error?: string) => (
    <AmountInput label={label} value={value} disabled={locked} error={error} className="w-full" fieldClassName="w-full" onValueChange={onChange} />
  );

  return (
    <OutingSheetFrame title={e.title(rule.name)} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <form noValidate onSubmit={(ev) => { ev.preventDefault(); ev.stopPropagation(); submit(); }} className="flex flex-col gap-4">
        <ReadOnly label={e.context} value={rule.context === "us" ? e.contextUs : e.contextMe} help={e.contextHelp} />
        <ReadOnly label={e.kind} value={copy.recurrences.kind[rule.kind]} />
        {rule.kind === "goal_contribution" && data.goalName ? <ReadOnly label={f.goal} value={data.goalName} help={e.goalHelp} /> : null}
        <ReadOnly label={e.frequency} value={frequencyText(rule)}
          end={<Link href={changeHref(rule.id)} className="shrink-0 text-[0.8125rem] font-semibold text-ink underline underline-offset-2">{copy.recurrences.detail.changeFrequency}</Link>} />

        {!conflict && changedNow.length > 0 ? (
          <p role="status" className="flex items-start gap-2.5 rounded-[14px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
            <AppIcon name="arrow-clockwise" weight="bold" size={17} className="mt-px shrink-0 text-warning" />{e.currentChanged(changedNow.join(", "))}
          </p>
        ) : null}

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
                <Input label={f.condition} value={s.condition} maxLength={CONDITION_MAX} disabled={locked} help={f.conditionHelp} error={err("condition")}
                  onChange={(ev) => set({ condition: ev.target.value })} />
                <Choice legend={f.amount} value={s.amountKind} disabled={locked} onChange={(amountKind) => set({ amountKind })}
                  options={[{ value: "fixed", label: f.incomeAmount.fixed }, { value: "range", label: f.incomeAmount.range }, { value: "unknown", label: f.incomeAmount.unknown }]} />
              </>
            ) : null}
          </>
        ) : null}
        {rule.kind === "expense" ? (
          <Choice legend={f.amount} value={s.amountKind === "range" ? "range" : "fixed"} disabled={locked}
            onChange={(amountKind) => set({ amountKind, ...(amountKind === "range" && s.splitMode === "amount" ? { splitMode: "equal" as const } : {}) })}
            options={[{ value: "fixed", label: f.fixed }, { value: "range", label: f.estimated }]} />
        ) : null}
        {s.amountKind === "fixed" ? amountInput(f.amount, s.amount, (amount) => set({ amount }), err("amount")) : null}
        {s.amountKind === "range" ? (
          <div className="grid grid-cols-2 gap-3">{amountInput(f.min, s.min, (min) => set({ min }), err("min") ?? err("amount"))}{amountInput(f.max, s.max, (max) => set({ max }))}</div>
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
        {shared ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label={f.responsible} value={s.responsibleId} disabled={locked} onChange={(responsibleId) => set({ responsibleId })}>
                {ordered.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
              </SelectField>
              <SelectField label={f.payer} value={s.payerId} disabled={locked} onChange={(payerId) => set({ payerId })}>
                {ordered.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
              </SelectField>
            </div>
            <Choice legend={f.split} value={s.splitMode} disabled={locked} onChange={(splitMode) => set({ splitMode })}
              options={[{ value: "equal", label: f.splitEven }, { value: "percent", label: f.splitPercent }, { value: "amount", label: f.splitAmount, disabled: s.amountKind !== "fixed" }]} />
            {s.splitMode === "percent" ? <NumberField label={f.percentMine(ordered[0]!.name)} value={s.percentFirst} min={0} max={100} disabled={locked}
              error={err("percent")} onChange={(percentFirst) => set({ percentFirst })} /> : null}
            {s.splitMode === "amount" ? (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-3">
                  {ordered.map((m) => <div key={m.userId}>{amountInput(f.partOf(m.name), s.parts[m.userId] ?? null, (v) => set({ parts: { ...s.parts, [m.userId]: v } }))}</div>)}
                </div>
                {errors.split && (shown || !same(s.amount, initial.amount)) ? <FieldError>{errors.split}</FieldError> : null}
              </div>
            ) : null}
          </>
        ) : null}

        {rule.unit === "month" ? <NumberField label={f.dayOfMonth} value={s.day} min={1} max={31} disabled={locked} help={f.dayHelp} error={err("day")} onChange={(day) => set({ day })} /> : null}
        {rule.unit === "week" ? (
          <SelectField label={f.weekday} value={String(s.weekday)} disabled={locked} onChange={(w) => set({ weekday: Number(w) })}>
            {copy.recurrences.frequency.weekdays.map((w, i) => <option key={w} value={i + 1}>{w}</option>)}
          </SelectField>
        ) : null}
        {rule.unit === "semimonth" ? (
          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-2 gap-3">
              <NumberField label={f.firstDay} value={s.first} min={1} max={15} disabled={locked} help={f.firstDayHelp} onChange={(first) => set({ first })} />
              <NumberField label={f.secondDay} value={s.second} min={16} max={31} disabled={locked} help={f.secondDayHelp} onChange={(second) => set({ second })} />
            </div>
            {err("day") ? <FieldError>{err("day")}</FieldError> : null}
          </div>
        ) : null}
        {rule.unit === "once" ? (
          <DateField label={f.date} value={s.onceDate} disabled={locked || onceLocked} min={today} help={onceLocked ? e.onceLocked : e.onceEditable} onChange={(onceDate) => set({ onceDate })} />
        ) : null}
        {rule.total !== null && rule.unit !== "once" ? (
          <NumberField label={f.countLabel} value={s.count} min={min?.min ?? 1} disabled={locked} error={countError ?? undefined}
            help={min ? e.countHelp(min.min, min.reason) : undefined} onChange={(count) => set({ count })} />
        ) : null}
        {rule.endDate !== null && rule.unit !== "once" ? (
          <DateField label={f.endDateLabel} value={s.endDate} min={today} disabled={locked} error={errors.endDate} onChange={(endDate) => set({ endDate })} />
        ) : null}

        {showPreview ? (
          <div className="flex flex-col gap-1.5 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">
            <p className={legendClass.replace("pb-2", "")}>{e.changes}</p>
            {after === null || cut.effectiveFrom <= after ? <p>{e.appliesFrom(cut.effectiveFrom, shortDate(dateAt(cut.effectiveFrom)))}</p> : null}
            {newDay && cut.dayFrom === cut.c + 2 && (after === null || cut.dayFrom <= after) ? <p>{e.dayFromNext(cut.dayFrom, shortDate(dateAt(cut.dayFrom)), cut.c + 1)}</p> : null}
            {removed ? <p className="flex items-start gap-1.5 font-medium text-[var(--comp-danger-text-fg)]"><AppIcon name="minus-circle" weight="bold" size={15} className="mt-px shrink-0 text-danger" />{e.removed(removed[0], removed[1])}</p> : null}
            {added ? <p>{e.added(added[0], added[1])}</p> : null}
            {keptSkips.map((x) => <p key={x.position} className="text-ink">{e.keptSkip(x.position)}</p>)}
          </div>
        ) : null}
        {showPreview && upcoming.length > 0 ? <NextDates dates={upcoming} /> : null}

        {conflict ? (
          <div role="alert" className="flex flex-col gap-2.5 rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] font-medium text-ink">
            <span className="flex items-start gap-2.5"><AppIcon name="warning" weight="bold" size={18} className="mt-px shrink-0 text-warning" />{e.conflictSelf}</span>
            <Button variant="secondary" icon="arrow-clockwise" className="self-start" disabled={refreshing} onClick={review}>{e.review}</Button>
          </div>
        ) : null}
        {notice ? <FieldError>{notice}</FieldError> : null}
        <SheetDock>
          {rejected ? <SheetError id="recurrence-edit-error">{rejectionText(rejected)}</SheetError> : null}
          {conflict ? null : write.state.phase === "unknown" ? (
            <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
          ) : (
            <Button type="submit" size="lg" className="w-full" disabled={Boolean(countError) || refreshing} loading={write.pending} loadingLabel={e.submitting}>{e.submit}</Button>
          )}
        </SheetDock>
      </form>
    </OutingSheetFrame>
  );
}
