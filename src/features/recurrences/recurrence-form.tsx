"use client";
// 007 PR A2a · T058 · Crear una recurrencia (07·2): BottomSheet por debajo de 768 y Modal de 520 desde 768. Primero el tipo y
// después sus campos. «Solo yo» viene marcado: compartir es una decisión explícita y no se cambia después. En Nosotros solo
// hay gasto: el ingreso y el aporte aparecen apagados con su explicación (07·2g). El ingreso ofrece las combinaciones de
// importe según su certeza, y el desconocido solo en un condicional (ADR-017 §1); el aporte es siempre fijo y solo a metas
// activas (ADR-018 §1). Con fecha inicial pasada, el aviso de C-8 antes de crear; después, el número que devuelve el servidor
// (T055). La clave de idempotencia nace al abrir la hoja. «Hoy» se fija al abrir la hoja con `openedToday` (ADR-020), por
// useOpenedToday: la entrada directa hidrata con la fecha del servidor.
import { useCallback, useMemo, useState } from "react";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORY_CATALOG, todayInBogota } from "@/domain/transactions";
import { SheetError } from "@/features/goals/goal-sheet-frame";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { createRecurrenceAction, recurrenceWriteStatusAction, type CreatedRule } from "./actions";
import { Choice, FieldError, FrequencyFields, NextDates, Notice, SelectField } from "./form-fields";
import { rejectionText } from "./model";
import { useOpenedToday } from "./use-opened-today";
import { amountModeOf, calendarOf, CONDITION_MAX, draftErrors, emptyDraft, NAME_MAX, nextDates, pastNotice, payloadOf, type FieldErrors, type RuleDraft, type RulePayload } from "./rule-input";

export type CoupleMember = { userId: string; name: string; isMe: boolean; joinOrder: number };
export type GoalOption = { id: string; name: string; shared: boolean };

const EXPENSE_CATEGORIES = CATEGORY_CATALOG.filter((c) => c.kind === "expense").map((c) => c.id);

type Props = {
  context: "me" | "us";
  /** La pareja activa, o `null` sin pareja: entonces «La pareja» no se puede elegir. */
  members: CoupleMember[] | null;
  /** Solo metas activas (ADR-018 §1). */
  goals: GoalOption[];
  onClose: () => void;
  /** «Hoy» con el que pintó el servidor (la entrada directa hidrata con él). Sin él, el del dispositivo al abrir la hoja. */
  today?: string;
};

export function RecurrenceFormSheet({ context, members, goals, onClose, today: renderedToday }: Props) {
  const f = copy.recurrences.form;
  // ADR-020: «hoy» se fija al abrir la hoja, nunca el de una pantalla servida desde la caché de cliente; y la entrada directa a
  // /plan/recurrentes/nueva hidrata con la fecha del servidor antes de pasar a la del dispositivo (useOpenedToday, F147-8).
  const [rendered] = useState(() => renderedToday ?? todayInBogota());
  const today = useOpenedToday(rendered);
  const me = members?.find((m) => m.isMe) ?? null;
  const [draft, setDraft] = useState<RuleDraft>(() => {
    const base = emptyDraft(today, context === "us" && members ? "us" : "me");
    return me ? { ...base, payerId: me.userId, responsibleId: me.userId } : base;
  });
  const [dateTouched, setDateTouched] = useState(false);
  // Si «hoy» cambia al hidratar (medianoche), la fecha inicial y el día por omisión lo siguen mientras la persona no los toque.
  const [seenToday, setSeenToday] = useState(today);
  if (seenToday !== today) {
    setSeenToday(today);
    if (!dateTouched) {
      const fresh = emptyDraft(today, "me");
      setDraft((d) => ({ ...d, start: fresh.start, day: fresh.day, weekday: fresh.weekday }));
    }
  }
  const [shown, setShown] = useState<FieldErrors>({});
  const [created, setCreated] = useState<CreatedRule | null>(null);
  const [key] = useState(() => crypto.randomUUID());
  const set = useCallback((patch: Partial<RuleDraft>) => {
    if ("start" in patch || "day" in patch || "weekday" in patch) setDateTouched(true);
    setDraft((d) => ({ ...d, ...patch }));
  }, []);

  const run = useCallback((payload: RulePayload) => createRecurrenceAction(payload), []);
  const check = useCallback((input: { action: string; idempotencyKey: string }) => recurrenceWriteStatusAction<CreatedRule>(input), []);
  const write = useWrite<RulePayload, CreatedRule>({ action: "create_recurring_rule", run, check, onOk: setCreated });
  const locked = write.locked || write.pending;

  const ordered = useMemo(() => (members ? [...members].sort((a, b) => a.joinOrder - b.joinOrder) : []), [members]);
  const cal = calendarOf(draft);
  const upcoming = cal ? nextDates(cal, today) : [];
  const past = cal ? pastNotice(cal, today) : null;
  const errors = draftErrors(draft, draft.context === "us" ? ordered : null);
  const err = (k: keyof FieldErrors) => shown[k];
  const amountMode = amountModeOf(draft);
  const shared = draft.context === "us";
  const usOnly = context === "us";

  const submit = () => {
    if (Object.keys(errors).length > 0) { setShown(errors); return; }
    setShown({});
    void write.submit(payloadOf(draft, key));
  };
  const rejected = write.state.phase === "rejected" ? write.state.error : null;
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";
  const title = usOnly ? f.createTitleUs : f.createTitle;

  if (created) {
    return (
      <OutingSheetFrame title={title} onClose={onClose} phase="saved" onRetry={() => undefined}>
        <div role="status" className="flex flex-col gap-4">
          <Notice icon="check-circle">
            {created.pastPendingCount > 0 ? f.createdPast(draft.name.trim(), created.pastPendingCount) : f.created(draft.name.trim())}
          </Notice>
          <Button size="lg" className="w-full" onClick={onClose}>{copy.primitives.close}</Button>
        </div>
      </OutingSheetFrame>
    );
  }

  const kinds = [
    { value: "expense" as const, label: copy.recurrences.kind.expense },
    { value: "income" as const, label: copy.recurrences.kind.income, disabled: shared },
    { value: "goal_contribution" as const, label: copy.recurrences.kind.goal_contribution, disabled: shared },
  ];
  const amountField = (label: string, value: number | null, onChange: (v: number | null) => void, error?: string) => (
    <AmountInput label={label} value={value} disabled={locked} error={error} className="w-full" fieldClassName="w-full" onValueChange={(v) => onChange(v)} />
  );
  const amounts = amountMode === "unknown" ? <Notice icon="info">{f.unknownNotice}</Notice>
    : amountMode === "range" ? (
      <div className="grid grid-cols-2 gap-3">
        {amountField(f.min, draft.min, (min) => set({ min }), err("min") ?? err("amount"))}
        {amountField(f.max, draft.max, (max) => set({ max }))}
      </div>
    ) : amountField(f.amount, draft.amount, (amount) => set({ amount }), err("amount"));

  return (
    <OutingSheetFrame title={title} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); submit(); }} className="flex flex-col gap-4">
        <Choice legend={f.kind} value={draft.kind} disabled={locked} columns={3} options={kinds}
          onChange={(kind) => set({ kind, amountMode: "fixed" })} help={shared ? f.usOnlyExpense : undefined} />
        {draft.kind === "goal_contribution" ? (
          goals.length === 0 ? <Notice icon="info">{f.noGoals}</Notice> : (
            <SelectField label={f.goal} value={draft.goalId} disabled={locked} help={f.goalHelp} error={err("goal")} onChange={(goalId) => set({ goalId })}>
              <option value="">{f.goalPlaceholder}</option>
              {goals.map((g) => <option key={g.id} value={g.id}>{g.shared ? f.goalShared(g.name) : g.name}</option>)}
            </SelectField>
          )
        ) : null}
        <Input label={f.name} value={draft.name} maxLength={NAME_MAX} disabled={locked} error={err("name")} help={f.counter([...draft.name].length, NAME_MAX)}
          onChange={(e) => set({ name: e.target.value })} />

        {draft.kind === "expense" ? (
          <>
            <Choice legend={f.amount} value={draft.amountMode === "range" ? "range" : "fixed"} disabled={locked}
              options={[{ value: "fixed", label: f.fixed }, { value: "range", label: f.estimated }]} onChange={(amountMode) => set({ amountMode })} />
            {amounts}
            <SelectField label={f.category} value={draft.categoryId} disabled={locked} onChange={(categoryId) => set({ categoryId })}>
              {EXPENSE_CATEGORIES.map((id) => <option key={id} value={id}>{copy.categories[id]}</option>)}
            </SelectField>
          </>
        ) : null}

        {draft.kind === "income" ? (
          <>
            <Choice legend={f.incomeType} value={draft.incomeType} disabled={locked} onChange={(incomeType) => set({ incomeType })}
              options={[{ value: "usual", label: copy.recurrences.incomeType.usual }, { value: "extraordinary", label: copy.recurrences.incomeType.extraordinary }]} />
            <Choice legend={f.certainty} value={draft.certainty} disabled={locked} onChange={(certainty) => set({ certainty, amountMode: certainty === "estimated" ? "range" : "fixed" })}
              options={(["fixed", "estimated", "conditional"] as const).map((v) => ({ value: v, label: copy.recurrences.certainty[v] }))} />
            {draft.certainty === "conditional" ? (
              <>
                <Input label={f.condition} value={draft.condition} maxLength={CONDITION_MAX} disabled={locked} placeholder={f.conditionPlaceholder}
                  error={err("condition")} help={`${f.conditionHelp} ${f.counter([...draft.condition].length, CONDITION_MAX)}`} onChange={(e) => set({ condition: e.target.value })} />
                <Choice legend={f.amount} value={draft.amountMode} disabled={locked} onChange={(amountMode) => set({ amountMode })}
                  options={[{ value: "fixed", label: f.incomeAmount.fixed }, { value: "range", label: f.incomeAmount.range }, { value: "unknown", label: f.incomeAmount.unknown }]}
                  help={f.amountRule} />
              </>
            ) : null}
            {amounts}
          </>
        ) : null}

        {draft.kind === "goal_contribution" ? (
          <>
            {amountField(f.amount, draft.amount, (amount) => set({ amount }), err("amount"))}
            <p className="-mt-2 text-[0.75rem] text-ink-secondary">{f.contributionFixed}</p>
            <Choice legend={f.funding} value={draft.fundingMode} disabled={locked} onChange={(fundingMode) => set({ fundingMode })}
              options={[{ value: "reserved", label: copy.recurrences.detail.funding.reserved }, { value: "transferred_declared", label: copy.recurrences.detail.funding.transferred_declared }]} />
          </>
        ) : null}

        {usOnly || draft.kind !== "expense" ? null : (
          <Choice legend={f.scope} value={draft.context} disabled={locked} help={f.scopeHelp} onChange={(c) => set({ context: c })}
            options={[{ value: "me", label: f.scopeMe, icon: "lock-simple" }, { value: "us", label: f.scopeUs, icon: "users-three", disabled: !members }]} />
        )}

        {shared && ordered.length === 2 ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label={f.responsible} value={draft.responsibleId} disabled={locked} help={f.responsibleHelp} onChange={(responsibleId) => set({ responsibleId })}>
                {ordered.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
              </SelectField>
              <SelectField label={f.payer} value={draft.payerId} disabled={locked} help={f.payerHelp} onChange={(payerId) => set({ payerId })}>
                {ordered.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
              </SelectField>
            </div>
            <Choice legend={f.split} value={draft.splitMode} disabled={locked} onChange={(splitMode) => set({ splitMode })}
              options={[{ value: "equal", label: f.splitEven }, { value: "percent", label: f.splitPercent }, { value: "amount", label: f.splitAmount, disabled: amountMode !== "fixed" }]} />
            {draft.splitMode === "percent" ? (
              <PercentField label={f.percentMine(ordered[0]!.name)} value={draft.percentFirst} disabled={locked} error={err("percent")} onChange={(percentFirst) => set({ percentFirst })} />
            ) : null}
            {draft.splitMode === "amount" ? (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-3">
                  {ordered.map((m) => <div key={m.userId}>{amountField(f.partOf(m.name), draft.parts[m.userId] ?? null, (v) => set({ parts: { ...draft.parts, [m.userId]: v } }))}</div>)}
                </div>
                {err("split") ? <FieldError>{err("split")}</FieldError> : null}
              </div>
            ) : null}
          </>
        ) : null}

        <FrequencyFields draft={draft} set={set} errors={shown} disabled={locked} />
        <NextDates dates={upcoming} />
        {past ? <Notice icon="clock" tone="warning">{past}</Notice> : null}
        {draft.kind === "goal_contribution" ? <Notice icon="lock-simple">{f.contributionPrivacy}</Notice> : null}

        <SheetDock>
          {rejected ? <SheetError id="recurrence-form-error">{rejectionText(rejected)}</SheetError> : null}
          {write.state.phase === "unknown" ? (
            <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
          ) : (
            <Button type="submit" size="lg" className="w-full" loading={write.pending} loadingLabel={f.submitting}>
              {draft.kind === "goal_contribution" ? f.submitContribution : f.submit}
            </Button>
          )}
        </SheetDock>
      </form>
    </OutingSheetFrame>
  );
}

function PercentField({ label, value, onChange, error, disabled }: { label: string; value: number | null; onChange: (v: number | null) => void; error?: string; disabled?: boolean }) {
  return (
    <Input label={label} type="number" inputMode="numeric" min={0} max={100} step={1} value={value ?? ""} disabled={disabled} error={error}
      onChange={(e) => onChange(e.target.value === "" ? null : Math.trunc(Number(e.target.value)))} />
  );
}
