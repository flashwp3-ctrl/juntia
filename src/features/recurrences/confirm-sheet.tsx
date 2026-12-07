"use client";
// 007 PR A2b · T063, T067, T069, T071 · Confirmar una instancia (07·8). La precedencia de 07·8: 1) si la instancia cambió, el
// servidor rechaza sin crear nada (occurrenceChanged) y se ofrece revisar; 2) si hay un movimiento compatible, las sugerencias van
// antes de crear (07·8a), y si el toque único se rechaza porque apareció uno (occurrenceNotEligible), se vuelve a ellas; descartadas,
// se confirma por borrador con los datos de la versión, nunca por el toque único que la base rechazaría otra vez (F155-1); 3) el toque
// único solo con importe fijo y, en ingresos, certeza fija (oneTapAllowed); lo demás, por borrador con el importe vacío y el rango
// como ayuda (P-13). Al confirmar, el aviso de 6 s con Deshacer es el UndoToast de Anotar, solo en esta sesión (R9); vincular no lo
// ofrece (C-3). Un resultado desconocido nunca dice que no se guardó. Cumple: FR-012, FR-013, FR-020–FR-023, FR-030–FR-034, SC-004.
// Pendiente declarado en el PR: «Pagar con una meta» dentro del borrador (07·8e, US2.10) no está en A2b.
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { useOptionalAnnotate } from "@/features/expenses/annotate-provider";
import { newIdempotencyKey } from "@/features/expenses/idempotency";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import type { WriteAction } from "@/features/shared/write-result";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { Choice, DateField, FieldError, Notice, NumberField, SelectField } from "./form-fields";
import { CandidateList, identity, money, SUGGESTIONS, useLink } from "./link-sheet";
import { oneTapAllowed, rejectionText, type DetailData, type OccurrenceTarget } from "./model";
import { confirmOccurrenceAction, linkSuggestionsAction, occurrenceWriteStatusAction, type ConfirmedOccurrence, type LinkCandidate } from "./occurrence-actions";
import { withEffectiveSplit } from "./occurrence-split";

const c = copy.recurrences.occurrence.confirm;
type Members = DetailData["members"];
type Draft = Record<string, unknown>;
type Payload = {
  idempotencyKey: string; ruleId: string; position: number; plannedDate: string; versionNo: number; effectiveDate: string;
  kind: OccurrenceTarget["kind"]; context: OccurrenceTarget["context"]; draft: Draft | null; shownAmountMinor: string | null;
};
type Step = { kind: "loading" } | { kind: "loadError" } | { kind: "suggest"; rows: LinkCandidate[] } | { kind: "tap" } | { kind: "draft" }
  | { kind: "changed" } | { kind: "resolved" };

const ACTION: Record<OccurrenceTarget["kind"], WriteAction> = {
  expense: "confirm_expense_occurrence", income: "confirm_income_occurrence", goal_contribution: "confirm_contribution_occurrence",
};
const pesos = (minor: string) => Number(BigInt(minor) / 100n);
/** El total de las cantidades de una versión por importe, en unidades menores (null sin partes). */
const partsTotal = (parts: Record<string, string> | null) => (parts ? String(Object.values(parts).reduce((sum, x) => sum + BigInt(x), 0n)) : null);
const toMinor = (p: number) => String(BigInt(p) * 100n);

function splitText(t: OccurrenceTarget) {
  const v = t.version;
  if (v.splitMode === "percent" && v.splitPercents) return copy.recurrences.split.percent(v.splitPercents[0]!, v.splitPercents[1]!);
  return v.splitMode === "amount" ? copy.recurrences.split.amount : copy.recurrences.split.even;
}

function rangeHelp(t: OccurrenceTarget) {
  return t.amount.kind === "range" ? c.rangeHelp(copy.recurrences.amount.range(money(t.amount.min), money(t.amount.max))) : null;
}

/** El resumen de la instancia: lo que se va a confirmar, con los datos de su versión (07·8b). */
function Summary({ target, members }: { target: OccurrenceTarget; members: Members }) {
  const payer = target.context === "us" ? members?.find((m) => m.userId === target.version.payerId)?.name ?? null : null;
  return (
    // Gate de #155 (axe, claro): ink-secondary sobre bg-sunken da 4,29:1 a 11–13 px. Dentro de la caja, el texto va en tinta.
    <div className="flex flex-col gap-1 rounded-[16px] bg-sunken px-3.5 py-3">
      <p className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink uppercase">{c.fromRule}</p>
      <p className="text-[0.9375rem] font-semibold text-ink">{target.name} · {c.plannedShort(shortDate(target.plannedDate))}</p>
      {target.amount.kind === "fixed" ? <p className="text-[length:var(--money-m-fit)] font-semibold tracking-[-0.02em] text-ink tabular-nums">{money(target.amount.minor)}</p> : null}
      {payer ? <p className="text-[0.8125rem] text-ink">{`${copy.recurrences.detail.paid(payer)} · ${splitText(target)}`}</p> : null}
      {target.kind === "goal_contribution" && target.version.fundingMode ? (
        <p className="text-[0.8125rem] text-ink">{copy.recurrences.detail.funding[target.version.fundingMode]}</p>
      ) : null}
      <p className="text-[0.75rem] text-ink">{c.versionData}</p>
    </div>
  );
}

export function ConfirmSheet({ target, today, members, onClose }: { target: OccurrenceTarget; today: string; members: Members; onClose: () => void }) {
  const router = useRouter();
  const annotate = useOptionalAnnotate();
  const tap = oneTapAllowed(target);
  const [step, setStep] = useState<Step>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  // Tras confirmar o vincular, la hoja se cierra sola: el aviso con Deshacer queda fuera del diálogo, visible y anunciado.
  const [closed, setClosed] = useState(false);
  const finish = () => { setClosed(true); onClose(); };
  const key = useRef(newIdempotencyKey());
  const { ruleId, position } = target;
  const v = target.version;

  // El borrador: arranca con los datos de la versión; el importe solo si es fijo y viene de «Cambiar algo antes» (P-13).
  const [amount, setAmount] = useState<number | null>(null);
  const [effectiveDate, setEffectiveDate] = useState(today);
  const [payer, setPayer] = useState(v.payerId ?? "");
  // Con una versión 50/50, «como en la recurrencia» y «50/50» son lo mismo: solo se ofrece 50/50 (sin cambio) y Porcentaje.
  const [split, setSplit] = useState<"rule" | "equal" | "percent">(v.splitMode === "equal" || v.splitMode === null ? "equal" : "rule");
  const splitOptions = [
    ...(v.splitMode === "percent" || v.splitMode === "amount" ? [{ value: "rule" as const, label: `${c.splitAsRule} · ${splitText(target)}` }] : []),
    { value: "equal" as const, label: c.splitEven }, { value: "percent" as const, label: c.splitPercent },
  ];
  const ordered = [...(members ?? [])].sort((a, b) => a.joinOrder - b.joinOrder);
  const [percent, setPercent] = useState<number | null>(v.splitPercents?.[0] ?? 50);
  const [funding, setFunding] = useState(v.fundingMode ?? "reserved");
  const [fieldErrors, setFieldErrors] = useState<{ amount?: string; percent?: string; date?: string; split?: string }>({});

  // Leer no toca el estado: devuelve el paso siguiente. El efecto lo pinta solo si la hoja sigue abierta; reintentar (y volver a
  // las sugerencias tras occurrenceNotEligible) pasa antes por «cargando».
  const readSuggestions = useCallback(async (): Promise<Step> => {
    try {
      const r = await linkSuggestionsAction({ ruleId, position });
      if (!r.ok) return { kind: "loadError" };
      if (r.value.length > 0) return { kind: "suggest", rows: r.value.slice(0, SUGGESTIONS) };
      return tap ? { kind: "tap" } : { kind: "draft" };
    } catch {
      return { kind: "loadError" };
    }
  }, [ruleId, position, tap]);
  useEffect(() => {
    let live = true;
    void readSuggestions().then((next) => { if (live) setStep(next); });
    return () => { live = false; };
  }, [readSuggestions]);
  const loadSuggestions = () => { setStep({ kind: "loading" }); void readSuggestions().then(setStep); };

  const { write: linkWrite, link, error: linkError } = useLink(target, finish);

  const write = useWrite<Payload, ConfirmedOccurrence>({
    action: ACTION[target.kind],
    run: confirmOccurrenceAction,
    check: occurrenceWriteStatusAction,
    onOk: (value, payload) => {
      const minor = typeof payload.draft?.amount_minor === "string" ? payload.draft.amount_minor : target.amount.kind === "fixed" ? target.amount.minor : null;
      finish();
      annotate?.offerOccurrenceUndo({
        movement: value.kind === "transaction" ? { kind: "transaction", id: value.id, version: value.version, context: target.context } : { kind: "goal_entry", id: value.id },
        message: minor ? c.done(target.name, money(minor)) : c.doneNoAmount(target.name),
        onSettled: () => router.refresh(),
      });
      router.refresh();
    },
    onRejected: (e) => {
      // Un rechazo no escribió nada: la próxima intención lleva una clave nueva.
      key.current = newIdempotencyKey();
      if (e === "occurrenceChanged") setStep({ kind: "changed" });
      else if (e === "occurrenceAlreadyResolved") setStep({ kind: "resolved" });
      else if (e === "occurrenceNotEligible") void loadSuggestions();
      else if (e === "goalNotOpen") setError(c.goalNotOpen);
      else setError(rejectionText(e));
    },
  });

  const send = (draft: Draft | null, shownAmountMinor: string | null, date: string) => {
    setError(null);
    void write.submit({ idempotencyKey: key.current, ...identity(target), effectiveDate: date, kind: target.kind, context: target.context, draft, shownAmountMinor });
  };

  const confirmTap = () => send(null, target.kind === "income" && target.amount.kind === "fixed" ? target.amount.minor : null, today);

  const openDraft = () => {
    if (target.amount.kind === "fixed" && tap) setAmount(pesos(target.amount.minor));
    setStep({ kind: "draft" });
  };

  const save = () => {
    const errors: typeof fieldErrors = {};
    const draft: Draft = {};
    if (target.kind !== "goal_contribution") {
      if (amount === null || amount <= 0) errors.amount = c.amountRequired;
      else {
        const minor = toMinor(amount);
        // El ingreso siempre lleva el importe; el gasto, solo si cambió.
        if (target.kind === "income" || target.amount.kind !== "fixed" || minor !== target.amount.minor) draft.amount_minor = minor;
      }
    }
    if (!effectiveDate || effectiveDate > today) errors.date = c.effectiveHelp;
    if (target.kind === "expense" && target.context === "us") {
      if (payer && payer !== (v.payerId ?? "")) draft.payer_user_id = payer;
      if (split === "percent") {
        if (percent === null || percent < 0 || percent > 100) errors.percent = copy.recurrences.form.errors.percent;
        else if (v.splitMode !== "percent" || v.splitPercents?.[0] !== percent) Object.assign(draft, { split_mode: "percent", split_percents: [percent, 100 - percent] });
      } else if (split === "equal" && v.splitMode !== "equal" && v.splitMode !== null) draft.split_mode = "equal";
      // F158-1: las cantidades de la versión solo valen para su total. Con otro importe, la persona elige 50/50 o Porcentaje: sin
      // elegir no se guarda nada (nunca un 50/50 silencioso). Con el mismo total, «Como en la recurrencia» sigue valiendo y viajan
      // las partes históricas (sin parts ni split_mode).
      else if (split === "rule" && v.splitMode === "amount" && "amount_minor" in draft && draft.amount_minor !== partsTotal(v.parts)) errors.split = c.splitRequired;
      // F157-1: el reparto del borrador efectivo. Al pasar a 50/50 se quitan los porcentajes de la versión (null de JSON); con
      // otro importe u otro modo viajan las partes calculadas con el redondeo de Anotar, porque la base no las recalcula (JT110).
      // Sin cambios de importe ni de modo, valen las de la versión.
      Object.assign(draft, withEffectiveSplit(draft, v, target.amount.kind === "fixed" ? target.amount.minor : null, members));
    }
    if (target.kind === "goal_contribution" && funding !== v.fundingMode) draft.funding_mode = funding;
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    send(draft, null, effectiveDate);
  };

  if (closed) return null;
  const unknown = write.state.phase === "unknown" || linkWrite.state.phase === "unknown";
  const busy = write.pending || linkWrite.pending;
  const phase = unknown ? "unknown" : busy ? "pending" : "idle";
  const retry = () => void (write.state.phase === "unknown" ? write.retry() : linkWrite.retry());
  const early = target.plannedDate > today;
  const amountLabel = target.kind === "income" ? c.received : c.amount;
  const help = rangeHelp(target);

  return (
    <OutingSheetFrame title={c.title} onClose={onClose} phase={phase} onRetry={retry}>
      {step.kind === "loading" ? <p aria-busy="true" className="text-center text-[0.8125rem] text-ink-secondary">{c.loadingSuggestions}</p> : null}

      {step.kind === "loadError" ? (
        <div className="flex flex-col items-start gap-2">
          <FieldError>{c.suggestionsError}</FieldError>
          <Button variant="secondary" icon="arrow-clockwise" onClick={() => void loadSuggestions()}>{c.retry}</Button>
        </div>
      ) : null}

      {step.kind === "suggest" ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="text-[1rem] font-semibold text-ink">{c.suggestionsTitle}</h3>
            <p className="text-[0.8125rem] text-ink-secondary">{c.suggestionsBody}</p>
          </div>
          <CandidateList rows={step.rows} onLink={link} disabled={busy || linkWrite.locked} label={c.suggestionsTitle} />
          {linkError ? <div role="alert"><FieldError>{linkError}</FieldError></div> : null}
          {linkWrite.state.phase === "unknown" ? (
            <WriteUnknown checking={linkWrite.state.checking} notFound={linkWrite.state.notFound} onRetry={() => void linkWrite.retry()} onCheck={() => void linkWrite.checkStatus()} />
          ) : (
            <div className="flex flex-col items-start gap-1">
              {/* F155-1: con una sugerencia viva, la base rechaza el toque único (JT404) y volver a él era un bucle. Descartarla
                  lleva al borrador con los datos de la versión: su carga nunca es nula (gasto `{}`, ingreso con su importe). */}
              <Button variant="ghost" disabled={busy} onClick={openDraft}>{c.notThis}</Button>
              <p className="text-[0.75rem] text-ink-secondary">{c.notThisHelp}</p>
            </div>
          )}
        </section>
      ) : null}

      {step.kind === "tap" ? (
        <section className="flex flex-col gap-3">
          <Summary target={target} members={members} />
          {early ? <Notice icon="calendar-blank">{c.early[target.kind]}</Notice> : null}
          {target.kind === "income" ? <p className="text-[0.8125rem] text-ink-secondary">{c.incomeHelp}</p> : null}
          {error ? <div role="alert"><FieldError>{error}</FieldError></div> : null}
          {write.state.phase === "unknown" ? (
            <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
          ) : target.amount.kind === "fixed" ? (
            <div className="flex flex-col gap-2">
              <Button variant="primary" icon="check" className="w-full" disabled={early} loading={write.pending} loadingLabel={c.confirming} onClick={confirmTap}>
                {c.oneTap[target.kind](money(target.amount.minor))}
              </Button>
              <Button variant="ghost" className="w-full" disabled={write.pending} onClick={openDraft}>{c.changeFirst}</Button>
            </div>
          ) : null}
        </section>
      ) : null}

      {step.kind === "draft" ? (
        <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Summary target={target} members={members} />
          {early ? <Notice icon="calendar-blank">{c.early[target.kind]}</Notice> : null}
          {target.kind !== "goal_contribution" ? (
            <div className="flex flex-col gap-1.5">
              <AmountInput label={amountLabel} value={amount} onValueChange={setAmount} error={fieldErrors.amount}
                help={target.kind === "income" ? undefined : target.amount.kind === "unknown" ? c.unknownHelp : help ?? c.amountHelp[target.kind]} />
              {target.kind === "income" ? (
                <>
                  {help ? <p className="text-[0.75rem] text-ink-secondary">{help}</p> : null}
                  <p className="text-[0.75rem] text-ink-secondary">{target.certainty === "estimated" ? c.receivedRequiredEstimated : c.receivedRequired}</p>
                </>
              ) : null}
            </div>
          ) : (
            <Choice legend={c.funding} value={funding} onChange={setFunding}
              options={[{ value: "reserved", label: copy.recurrences.detail.funding.reserved }, { value: "transferred_declared", label: copy.recurrences.detail.funding.transferred_declared }]} />
          )}
          {target.kind === "expense" && target.context === "us" && ordered.length === 2 ? (
            <>
              <SelectField label={c.payer} value={payer} onChange={setPayer}>
                {ordered.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
              </SelectField>
              <Choice legend={c.split} value={split} onChange={(next) => { setSplit(next); setFieldErrors((e) => ({ ...e, split: undefined })); }}
                columns={splitOptions.length === 3 ? 1 : 2} options={splitOptions} error={fieldErrors.split} />
              {split === "percent" ? (
                <NumberField label={c.percentOf(ordered[0]!.name)} value={percent} min={0} max={100} onChange={setPercent} error={fieldErrors.percent} />
              ) : null}
            </>
          ) : null}
          <DateField label={c.effectiveDate} value={effectiveDate} max={today} onChange={setEffectiveDate} error={fieldErrors.date} help={c.effectiveHelp} />
          {error ? <div role="alert"><FieldError>{error}</FieldError></div> : null}
          {write.state.phase === "unknown" ? (
            <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
          ) : (
            <Button type="submit" variant="primary" icon="check" className="w-full" loading={write.pending} loadingLabel={c.confirming}>{c.save}</Button>
          )}
        </form>
      ) : null}

      {step.kind === "changed" || step.kind === "resolved" ? (
        <section role="alert" className="flex flex-col items-start gap-2 rounded-[16px] bg-sunken px-3.5 py-3">
          {step.kind === "changed" ? (
            <>
              <p className="text-[0.9375rem] font-semibold text-ink">{c.changed.title}</p>
              <p className="text-[0.8125rem] text-ink">{c.changed.body}</p>
            </>
          ) : <p className="text-[0.875rem] font-medium text-ink">{c.resolved}</p>}
          <Button variant="secondary" icon="arrow-clockwise" onClick={() => { router.refresh(); onClose(); }}>{c.changed.review}</Button>
        </section>
      ) : null}
    </OutingSheetFrame>
  );
}
