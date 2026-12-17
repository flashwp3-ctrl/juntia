"use client";
// 007 PR A2c · T073 · El ciclo de vida de una recurrencia (07·11) y EndPreview. Pausar, reanudar, finalizar y eliminar según la
// tabla «Estados y transiciones»: ninguna acción cambia un movimiento real (FR-006). Pausar un compromiso finito explica antes lo
// que se consumiría con una fecha de reanudación hipotética (FR-038a; P-9 y su [P]); reanudar no recupera las fechas de la pausa
// y, en un aporte, solo va hacia una meta activa (FR-034). Finalizar y eliminar con historia enseñan la lista EXACTA que el
// servidor cancelará (FR-007, FR-076; P3) y la mandan de vuelta: si cambió, la base la rechaza (occurrenceChanged) y la hoja la
// vuelve a leer, con una clave nueva. Eliminar sin historia borra, sin lista (07·11g). Botón de peligro en finalizar y archivar;
// el primario en pausar y reanudar (07·11 [P]). Un resultado desconocido usa WriteUnknown: nunca dice que no se hizo.
import { useCallback, useEffect, useRef, useState } from "react";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { addDays } from "@/domain/recurrences/calendar";
import { useOptionalAnnotate } from "@/features/expenses/annotate-provider";
import { newIdempotencyKey } from "@/features/expenses/idempotency";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import type { WriteAction } from "@/features/shared/write-result";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { ForecastAmount } from "./forecast-amount";
import { DateField, FieldError, Notice } from "./form-fields";
import { deleteRecurrenceAction, endPreviewAction, endRecurrenceAction, lifecycleWriteStatusAction, pauseRecurrenceAction, resumeRecurrenceAction } from "./lifecycle-actions";
import { isFinite, keptAhead, lifecycleOffer, pausePreview, runsOf, splitExpected, type EndPreviewData, type Expected } from "./lifecycle-model";
import { dateWithYear, rejectionText, type DetailData } from "./model";
import { OccurrenceStateBadge } from "./occurrence-row";

const l = copy.recurrences.lifecycle;
const list = (items: readonly string[]) => new Intl.ListFormat("es", { type: "conjunction" }).format(items);
type Sheet = "pause" | "resume" | "end" | "delete" | null;

/** El texto de los rechazos del ciclo de vida que la hoja dice con su propia frase; el resto, el de Recurrentes. */
function lifecycleRejection(error: Parameters<typeof rejectionText>[0]) {
  if (error === "versionConflict") return l.versionChanged;
  if (error === "goalNotOpen") return l.goalNotOpen;
  return rejectionText(error);
}

function useLifecycleWrite<P extends { idempotencyKey: string }, T>(action: WriteAction, run: (p: P) => Promise<import("@/features/shared/write-result").WriteOutcome<T>>,
  onOk: (value: T) => void, onRejected: (e: Parameters<typeof rejectionText>[0]) => void) {
  return useWrite<P, T>({ action, run, check: lifecycleWriteStatusAction, onOk: (value) => onOk(value), onRejected: (e) => onRejected(e) });
}

/** Lo que se consumiría (07·11b): «8 y 9 (10 dic y 10 ene)»; con muchas, en tramos («8 a 11»). */
function consumedText(consumed: { position: number; plannedDate: string }[], withN: boolean) {
  if (consumed.length === 0) return l.consumedNone;
  if (!withN) return l.consumedDates(list(consumed.map((c) => shortDate(c.plannedDate))));
  if (consumed.length === 1) return l.consumedOne(consumed[0]!.position, shortDate(consumed[0]!.plannedDate));
  if (consumed.length <= 3) return l.consumed(list(consumed.map((c) => String(c.position))), list(consumed.map((c) => shortDate(c.plannedDate))));
  const runs = runsOf(consumed);
  return l.consumed(list(runs.map((r) => (r.first === r.last ? String(r.first.position) : `${r.first.position} a ${r.last.position}`))),
    list(runs.map((r) => (r.first === r.last ? shortDate(r.first.plannedDate) : `${shortDate(r.first.plannedDate)} a ${shortDate(r.last.plannedDate)}`))));
}

function PauseSheet({ data, onClose }: { data: DetailData; onClose: () => void }) {
  const router = useRouter();
  const annotate = useOptionalAnnotate();
  const { rule } = data;
  const [key] = useState(newIdempotencyKey);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const tomorrow = addDays(data.today, 1);
  const [resumeOn, setResumeOn] = useState(addDays(data.today, 62));
  const finite = isFinite(rule);
  const write = useLifecycleWrite<{ idempotencyKey: string; ruleId: string; expectedVersion: number }, { version: number }>("pause_recurring_rule", pauseRecurrenceAction,
    () => { annotate?.notify({ tone: "success", message: l.done.pause }); setClosed(true); onClose(); router.refresh(); },
    (e) => setError(lifecycleRejection(e)));
  if (closed) return null;
  const valid = resumeOn > data.today;
  const consumed = finite && valid ? pausePreview(data.calendar, data.today, resumeOn, data.facts) : [];
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";
  return (
    <OutingSheetFrame title={l.pauseTitle(rule.name)} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      {finite ? (
        <>
          <DateField label={l.resumeOn} value={resumeOn} min={tomorrow} onChange={setResumeOn} help={l.resumeOnHelp} error={valid ? undefined : l.resumeOnError} />
          {valid ? (
            <div aria-live="polite" className="flex flex-col gap-1.5 rounded-[16px] bg-sunken px-3.5 py-3 text-[0.875rem] leading-[1.45] text-ink">
              <p>{consumedText(consumed, rule.total !== null)}</p>
              {rule.total !== null && consumed.length > 0 ? <p>{l.countsForN(rule.total)}</p> : null}
              {rule.total !== null && data.lastDate ? <p>{l.lastStays(dateWithYear(data.lastDate))}</p> : rule.endDate ? <p>{l.endDateStays(dateWithYear(rule.endDate))}</p> : null}
            </div>
          ) : null}
          <p className="text-[0.8125rem] text-ink-secondary">{l.stillOwed}</p>
        </>
      ) : <p className="text-[0.875rem] text-ink">{l.pauseBody}</p>}
      <SheetDock>
        {error ? <div role="alert"><FieldError>{error}</FieldError></div> : null}
        {write.state.phase === "unknown" ? (
          <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
        ) : (
          <Button size="lg" variant="primary" icon="pause" className="w-full" loading={write.pending} loadingLabel={l.pause}
            onClick={() => { setError(null); void write.submit({ idempotencyKey: key, ruleId: rule.id, expectedVersion: rule.version }); }}>{l.pause}</Button>
        )}
      </SheetDock>
    </OutingSheetFrame>
  );
}

function ResumeSheet({ data, onClose }: { data: DetailData; onClose: () => void }) {
  const router = useRouter();
  const annotate = useOptionalAnnotate();
  const { rule } = data;
  const [key, setKey] = useState(newIdempotencyKey);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const write = useLifecycleWrite<{ idempotencyKey: string; ruleId: string; expectedVersion: number }, { version: number }>("resume_recurring_rule", resumeRecurrenceAction,
    () => { annotate?.notify({ tone: "success", message: l.done.resume }); setClosed(true); onClose(); router.refresh(); },
    (e) => { setKey(newIdempotencyKey()); setError(lifecycleRejection(e)); });
  if (closed) return null;
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";
  return (
    <OutingSheetFrame title={l.resumeTitle(rule.name)} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <p className="text-[0.875rem] text-ink">{l.resumeBody}</p>
      <SheetDock>
        {error ? <div role="alert"><FieldError>{error}</FieldError></div> : null}
        {write.state.phase === "unknown" ? (
          <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
        ) : (
          <Button size="lg" variant="primary" icon="play" className="w-full" loading={write.pending} loadingLabel={l.resume}
            onClick={() => { setError(null); void write.submit({ idempotencyKey: key, ruleId: rule.id, expectedVersion: rule.version }); }}>{l.resume}</Button>
        )}
      </SheetDock>
    </OutingSheetFrame>
  );
}

/**
 * EndPreview (contracts/ui.md): la lista exacta de lo que se cancela, como 07·11d y 07·11e. Las por confirmar, una a una con su
 * importe y su estado; las previstas de un compromiso finito, en tramos con sus fechas; lo que tiene hechos por delante y no se
 * cancela; en una recurrencia sin fin, desde cuándo no se crean más (P3).
 */
export function EndPreview({ data, expected }: { data: DetailData; expected: readonly Expected[] }) {
  const { rule } = data;
  const { pending, forecast } = splitExpected(expected, data);
  const finite = isFinite(rule);
  const kept = finite ? keptAhead(data) : [];
  const amountOf = (versionNo: number) => data.versions.find((v) => v.versionNo === versionNo)?.amount ?? rule.amount;
  const runs = runsOf(forecast.map((e) => ({ position: e.position, date: e.planned_date })));
  const titleId = `se-cancela-${rule.id}`;
  return (
    <section role="region" aria-labelledby={titleId} className="flex flex-col gap-2.5 rounded-[16px] bg-sunken px-3.5 py-3">
      <h3 id={titleId} className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink uppercase">{l.cancels}</h3>
      {pending.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border">
          {pending.map((e) => (
            <li key={e.position} className="flex items-center gap-3 py-2">
              <span aria-hidden="true" className="inline-grid size-9 shrink-0 place-items-center rounded-[32%] border-[length:var(--border-strong)] border-dashed border-border-emphasis text-ink-secondary">
                <AppIcon name="repeat" size={18} />
              </span>
              <p className="min-w-0 flex-1 truncate text-[0.875rem] font-semibold text-ink">
                {rule.total !== null ? `${copy.recurrences.position(e.position, rule.total)} · ${shortDate(e.planned_date)}` : `${rule.name} · ${shortDate(e.planned_date)}`}
              </p>
              <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-1 text-right">
                <ForecastAmount amount={amountOf(e.version_no)} conditional={false} className="text-[0.875rem] font-semibold text-ink" />
                <OccurrenceStateBadge state="pending" />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {finite && runs.length > 0 ? (
        <p className="text-[0.875rem] leading-[1.45] text-ink">
          {rule.total !== null
            ? l.andRuns(list(runs.map((r) => l.run(r.first.position, r.last.position, dateWithYear(r.first.date), dateWithYear(r.last.date)))))
            : l.andDates(list(runs.map((r) => (r.first === r.last ? dateWithYear(r.first.date) : `${dateWithYear(r.first.date)} a ${dateWithYear(r.last.date)}`))))}
        </p>
      ) : null}
      {kept.map((k) => (
        <p key={k.position} className="text-[0.8125rem] text-ink">{k.state === "skipped" ? l.keptSkipped(k.position) : l.keptConfirmed(k.position)}</p>
      ))}
      {!finite ? <p className="text-[0.875rem] text-ink">{l.noMore(shortDate(data.today))}</p> : null}
      {finite && expected.length === 0 ? <p className="text-[0.875rem] text-ink">{l.nothingToCancel}</p> : null}
    </section>
  );
}

type EndPayload = { idempotencyKey: string; ruleId: string; expectedVersion: number; expected: Expected[] };
type Preview = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; value: EndPreviewData };

function EndSheet({ data, mode, onClose }: { data: DetailData; mode: "end" | "delete"; onClose: () => void }) {
  const router = useRouter();
  const annotate = useOptionalAnnotate();
  const { rule } = data;
  const key = useRef(newIdempotencyKey());
  const [preview, setPreview] = useState<Preview>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  const read = useCallback(async (): Promise<Preview> => {
    try {
      const r = await endPreviewAction({ ruleId: rule.id, mode });
      return r.ok ? { kind: "ready", value: r.value } : { kind: "failed" };
    } catch {
      return { kind: "failed" };
    }
  }, [rule.id, mode]);
  useEffect(() => {
    let live = true;
    void read().then((next) => { if (live) setPreview(next); });
    return () => { live = false; };
  }, [read]);
  const reload = () => { setPreview({ kind: "loading" }); void read().then(setPreview); };

  const done = (message: string) => { annotate?.notify({ tone: "success", message }); setClosed(true); onClose(); };
  const rejected = (e: Parameters<typeof rejectionText>[0]) => {
    // Un rechazo no escribió nada: la próxima intención lleva una clave nueva.
    key.current = newIdempotencyKey();
    if (e === "occurrenceChanged") { setError(l.listChanged); reload(); } else setError(lifecycleRejection(e));
  };
  const endWrite = useLifecycleWrite<EndPayload, { cancelledCount: number }>("end_recurring_rule", endRecurrenceAction,
    () => { done(l.done.end); router.refresh(); }, rejected);
  const deleteWrite = useLifecycleWrite<EndPayload, { disposition: "deleted" | "archived" }>("delete_recurring_rule", deleteRecurrenceAction,
    (value) => {
      if (value.disposition === "deleted") { done(l.done.remove); router.replace("/plan/recurrentes"); } else { done(l.done.archive); router.refresh(); }
    }, rejected);
  const write = mode === "end" ? endWrite : deleteWrite;
  if (closed) return null;

  const ready = preview.kind === "ready" ? preview.value : null;
  const archive = mode === "delete" && ready?.hasHistory;
  const label = mode === "end" ? l.end : archive ? l.archive : l.remove;
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";
  const submit = () => {
    if (!ready) return;
    setError(null);
    void write.submit({ idempotencyKey: key.current, ruleId: rule.id, expectedVersion: rule.version, expected: ready.expected });
  };
  return (
    <OutingSheetFrame title={mode === "end" ? l.endTitle(rule.name) : l.removeTitle(rule.name)} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      {preview.kind === "loading" ? <p aria-busy="true" className="text-center text-[0.8125rem] text-ink-secondary">{l.loading}</p> : null}
      {preview.kind === "failed" ? (
        <div className="flex flex-col items-start gap-2">
          <FieldError>{l.loadError}</FieldError>
          <Button variant="secondary" icon="arrow-clockwise" onClick={reload}>{l.retry}</Button>
        </div>
      ) : null}
      {ready ? (
        <>
          {mode === "delete" ? <p className="text-[0.875rem] text-ink">{ready.hasHistory ? l.withHistory : l.withoutHistory}</p> : null}
          {mode === "end" || ready.hasHistory ? <EndPreview data={data} expected={ready.expected} /> : null}
          {mode === "delete" && !ready.hasHistory && ready.expected.length > 0 ? <p className="text-[0.8125rem] text-ink-secondary">{l.disappear}</p> : null}
          {mode === "end" ? <p className="text-[0.8125rem] text-ink-secondary">{l.confirmedStay}</p> : null}
          {archive ? <p className="text-[0.8125rem] text-ink-secondary">{l.confirmedInActivity}</p> : null}
        </>
      ) : null}
      <SheetDock>
        {error ? <div role="alert"><FieldError>{error}</FieldError></div> : null}
        {write.state.phase === "unknown" ? (
          <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
        ) : ready ? (
          <Button size="lg" variant="danger" icon={mode === "end" ? "stop" : archive ? "archive" : "trash"} className="w-full" loading={write.pending} loadingLabel={label}
            disabled={preview.kind !== "ready"} onClick={submit}>{label}</Button>
        ) : null}
      </SheetDock>
    </OutingSheetFrame>
  );
}

/** Las acciones del ciclo de vida en el detalle (07·11), o el motivo por el que ya no se reanuda (07·11h). */
export function RecurrenceLifecycle({ data }: { data: DetailData }) {
  const [open, setOpen] = useState<Sheet>(null);
  const offer = lifecycleOffer(data);
  const close = () => setOpen(null);
  const any = offer.pause || offer.resume === "available" || offer.end || offer.remove;
  if (offer.resume === "exhausted" || offer.resume === "endDatePassed") {
    return <Notice icon="flag-checkered">{offer.resume === "exhausted" ? l.resumeExhausted : l.resumeEndDate}</Notice>;
  }
  if (!any) return null;
  return (
    <>
      <div role="group" aria-label={l.label} className="flex flex-wrap gap-2">
        {offer.pause ? <Button variant="secondary" icon="pause" onClick={() => setOpen("pause")}>{l.pause}</Button> : null}
        {offer.resume === "available" ? <Button variant="primary" icon="play" onClick={() => setOpen("resume")}>{l.resume}</Button> : null}
        {offer.end ? <Button variant="secondary" icon="stop" onClick={() => setOpen("end")}>{l.end}</Button> : null}
        {offer.remove ? <Button variant="ghost" icon="trash" onClick={() => setOpen("delete")}>{l.remove}</Button> : null}
      </div>
      {open === "pause" ? <PauseSheet data={data} onClose={close} /> : null}
      {open === "resume" ? <ResumeSheet data={data} onClose={close} /> : null}
      {open === "end" ? <EndSheet data={data} mode="end" onClose={close} /> : null}
      {open === "delete" ? <EndSheet data={data} mode="delete" onClose={close} /> : null}
    </>
  );
}
