"use client";
// 007 PR A2a · T059 · «Cambiar frecuencia» (07·5; ADR-016 §3.4; research R19). Un solo paso para la persona, atómico e
// idempotente: con historia, la anterior se finaliza a mano; sin historia, se elimina; y nace la sucesora con los mismos datos.
// La vista previa del servidor trae c, N′ y la lista exacta de lo que se cancela, que viaja de vuelta (R7): si cambió, el
// servidor lo rechaza y la hoja lo dice. Cambiar frecuencia nunca reduce N (F143-12): N′ lo pone el servidor.
// F147-1 (revisión del PR #147): con N′ ≤ 0 la vista previa explica que no queda ninguna para la regla nueva y ofrece las dos
// salidas de R19: «Finalizar sin regla nueva» (p_allow_no_successor) o ampliar N. «Una sola fecha» solo se ofrece con N′ = 1 o
// sin N: con N′ ≥ 2 no cabe (F143-11: ocultar y rechazar), y con N′ ≤ 0 no lleva N, así que no podría ampliarse (JT407/JT408).
// F147-5: el éxito tiene un destino único (la sucesora; sin ella, la anterior o la lista si se eliminó), también al recuperar
// `completed`. Tras un rechazo por versión o por lista, «Revisar» trae lo vigente: la siguiente escritura usa la versión y la
// lista nuevas, y lo que la persona eligió se conserva sin mezclarse con la vista previa vieja.
import { useRouter } from "next/navigation";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { useCallback, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { plannedDateOf } from "@/domain/recurrences/calendar";
import { frequencyChangePreview, type PositionFact } from "@/domain/recurrences/preview";
import { SheetError } from "@/features/goals/goal-sheet-frame";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { changeFrequencyAction, recurrenceWriteStatusAction, type ChangedFrequency } from "./actions";
import { ForecastAmount } from "./forecast-amount";
import { FrequencyFields, Notice, NumberField } from "./form-fields";
import { frequencyText, rejectionText, type ChangePreview, type DetailData, type RuleView } from "./model";
import { calendarOf, frequencyErrors, frequencyOf, type FrequencyChoice, type FrequencyDraft } from "./rule-input";
import { withoutNullSplitPercents } from "./rule-payload";
import { useOpenedToday } from "./use-opened-today";

const VERSION_KEYS = ["name", "amount_kind", "amount_minor", "amount_min_minor", "amount_max_minor", "income_type", "certainty", "condition_text",
  "category_id", "payer_user_id", "split_mode", "split_percents", "parts", "responsible_user_id", "funding_mode"];

type Payload = { idempotencyKey: string; ruleId: string; expectedVersion: number; expected: ChangePreview["expected"];
  newRule: Record<string, unknown>; allowNoSuccessor: boolean };

/** «Una sola fecha» se ofrece sin N o con N′ = 1 (F143-11; con N′ ≤ 0 no lleva N y no puede ampliarse). */
export const onceAllowed = (nPrime: number | null) => nPrime === null || nPrime === 1;

function draftOf(rule: RuleView, start: string, allowOnce: boolean): FrequencyDraft {
  const byInterval: Record<number, FrequencyChoice> = { 1: "month", 3: "quarter", 6: "half", 12: "year" };
  const current: FrequencyChoice = rule.unit === "month" ? byInterval[rule.interval] ?? "custom"
    : rule.unit === "week" ? (rule.interval === 1 ? "week" : "custom") : rule.unit === "day" ? "custom" : rule.unit;
  const frequency = current === "once" && !allowOnce ? "month" : current;
  const semi = rule.day.semimonth_days;
  return {
    frequency, customUnit: rule.unit === "week" ? "week" : rule.unit === "day" ? "day" : "month", customInterval: rule.interval,
    day: rule.day.ref_day ?? Number(start.slice(8, 10)), weekday: rule.day.weekday ?? 1, first: semi?.[0] ?? 15, second: semi?.[1] ?? 31,
    start, endMode: rule.endDate ? "date" : "none", endDate: rule.endDate ?? "", count: null,
  };
}

/** Rangos contiguos de posiciones: «Las 8 a 11 · 10 dic a 10 mar». */
function runs(list: ChangePreview["expected"]) {
  const out: { a: number; b: number; from: string; to: string; version: number }[] = [];
  for (const x of list) {
    const last = out.at(-1);
    if (last && x.position === last.b + 1) { last.b = x.position; last.to = x.planned_date; }
    else out.push({ a: x.position, b: x.position, from: x.planned_date, to: x.planned_date, version: x.version_no });
  }
  return out;
}

const listKey = (p: ChangePreview) => p.expected.map((e) => `${e.position}:${e.planned_date}:${e.version_no}`).join(",");

export function FrequencyChangeSheet({ data, preview, goalInactive = false, onClose, onDone }: {
  data: DetailData; preview: ChangePreview; goalInactive?: boolean; onClose: () => void;
  /** El único destino tras el éxito (F147-5). Sin él, la hoja se cierra. */
  onDone?: (result: ChangedFrequency) => void;
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const ch = copy.recurrences.change;
  const { rule } = data;
  // ADR-020: «hoy» se fija al abrir la hoja (useOpenedToday, sin romper la hidratación). Si el día cambió desde la vista previa,
  // su corte c ya no vale: el servidor rechaza la lista esperada (occurrenceChanged) y la hoja pide revisar con lo vigente.
  const today = useOpenedToday(data.today);
  const facts = useMemo(() => new Map<number, PositionFact>(data.facts.map((x) => [x.position, x.state === "pending" ? "reopened" : x.state as PositionFact])), [data.facts]);
  const fixed = useMemo(() => new Map(data.facts.map((x) => [x.position, x.plannedDate])), [data.facts]);
  const nPrime = preview.nPrime;
  const allowOnce = onceAllowed(nPrime);
  // El arranque por omisión (R19): con c = 0, la fecha inicial de la anterior; si no, la primera fecha > hoy del calendario nuevo.
  const defaultStart = useCallback((d: FrequencyDraft) => {
    if (preview.c === 0) return rule.startDate;
    const { unit, interval, day } = frequencyOf(d);
    return frequencyChangePreview({ calendar: data.calendar, startDate: rule.startDate, fixed, facts, today, next: { unit, interval, day } }).start;
  }, [preview.c, rule.startDate, data.calendar, fixed, facts, today]);
  const [draft, setDraft] = useState<FrequencyDraft>(() => { const d = draftOf(rule, rule.startDate, allowOnce); return { ...d, start: defaultStart(d) }; });
  const [startTouched, setStartTouched] = useState(false);
  const [extend, setExtend] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [mode, setMode] = useState<"change" | "endOnly">("change");

  // Lo vigente: versión, vista previa y «hoy». Cuando cambian (tras «Revisar», o al hidratar después de medianoche), el arranque
  // por omisión se recalcula con lo nuevo y lo que la persona eligió se conserva; si la lista cambió, se dice (07·5).
  const basis = { version: rule.version, list: listKey(preview), c: preview.c, nPrime, today };
  const basisKey = JSON.stringify(basis);
  const [seen, setSeen] = useState({ key: basisKey, list: basis.list });
  const [listChanged, setListChanged] = useState(false);
  if (seen.key !== basisKey) {
    setSeen({ key: basisKey, list: basis.list });
    if (seen.list !== basis.list) setListChanged(true);
    setDraft((d) => {
      const next = d.frequency === "once" && !allowOnce ? { ...d, frequency: "month" as const } : d;
      return startTouched ? next : { ...next, start: defaultStart(next) };
    });
  }
  const set = (patch: Partial<FrequencyDraft>) => {
    if ("start" in patch) setStartTouched(true);
    setDraft((d) => { const next = { ...d, ...patch }; return startTouched || "start" in patch ? next : { ...next, start: defaultStart(next) }; });
  };

  const run = useCallback((p: Payload) => changeFrequencyAction(p), []);
  const check = useCallback((input: { action: string; idempotencyKey: string }) => recurrenceWriteStatusAction<ChangedFrequency>(input), []);
  const onOk = useCallback((r: ChangedFrequency) => { if (onDone) onDone(r); else onClose(); }, [onDone, onClose]);
  const write = useWrite<Payload, ChangedFrequency>({ action: "change_recurring_frequency", run, check, onOk });
  const locked = write.locked || write.pending || refreshing;

  const finite = rule.total !== null || rule.unit === "once";
  const kept = rule.total !== null && nPrime !== null ? rule.total - preview.c - nPrime : 0;
  const errors = { ...frequencyErrors(draft), ...(preview.c > 0 && draft.start <= today ? { start: ch.startHelp } : {}) };
  const valid = Object.keys(errors).length === 0;
  const empty = finite && nPrime !== null && nPrime <= 0;
  const extendValid = extend !== null && Number.isInteger(extend) && extend >= 1;
  const count = empty ? (extendValid ? extend : null) : nPrime;
  const cal = valid && (!finite || (count ?? 0) > 0) ? calendarOf({ ...draft, endMode: finite ? "count" : draft.endMode, count: finite ? count : draft.count }) : null;
  const newRange = cal && finite && count ? ch.newRange(shortDate(plannedDateOf(cal, 1)), shortDate(plannedDateOf(cal, count))) : null;
  const keeps = data.facts.filter((x) => x.position > preview.c && (x.state === "confirmed" || x.state === "skipped"));
  // T080 (decisión de los fundadores, 5 dic 2026; comp 07·5a): la frecuencia elegida en palabras, como «Cada mes, el 3».
  // F147-10 (ronda 4 de GPT): solo con una sucesora válida; con N′ ≤ 0, hasta que se amplía el compromiso.
  const chosen = valid && (!empty || extendValid) ? frequencyOf(draft) : null;
  const summary = chosen ? frequencyText({ unit: chosen.unit, interval: chosen.interval, startDate: draft.start,
    day: { ref_day: chosen.day?.ref_day ?? null, weekday: chosen.day?.weekday ?? null, once_date: chosen.day?.once_date ?? null,
      semimonth_days: chosen.day?.semimonth_days ? [...chosen.day.semimonth_days] : null } }) : null;
  // T080 (comp 07·5b y 07·5c): el importe de cada ocurrencia que se cancela sola. F147-9 (ronda 4 de GPT): importe y certeza
  // salen de su versión (`version_no`), no de la vigente; si el detalle no trae esa versión, la fila va sin importe.
  const versionOf = (versionNo: number) => data.versions.find((v) => v.versionNo === versionNo) ?? null;
  const label = (position: number, date: string) => rule.total !== null ? `${copy.recurrences.position(position, rule.total)} · ${shortDate(date)}` : shortDate(date);

  const submit = (endOnly: boolean) => {
    if (locked) return;
    if (!valid || (empty && !endOnly && !extendValid)) { setShown(true); return; }
    const { unit, interval, day } = frequencyOf(draft);
    // La sucesora nace con create_recurring_rule: sin porcentajes, la clave no viaja (la Server Action lo repite, F147-2).
    const version = withoutNullSplitPercents(Object.fromEntries(VERSION_KEYS.map((k) => [k, data.version[k] ?? null])));
    setMode(endOnly ? "endOnly" : "change");
    setListChanged(false);
    void write.submit({
      idempotencyKey: key, ruleId: rule.id, expectedVersion: rule.version, expected: preview.expected, allowNoSuccessor: endOnly,
      newRule: { unit, interval, start_date: draft.start, day: unit === "day" || unit === "once" ? null : day,
        end_date: !finite && unit !== "once" && draft.endMode === "date" ? draft.endDate : null,
        occurrence_count: unit === "once" || endOnly ? null : empty ? extend : !finite && draft.endMode === "count" ? draft.count : null, version },
    });
  };
  /** «Revisar» (F147-5): clave nueva y lo vigente del servidor; mientras llega, nada se envía. */
  const review = () => {
    setKey(crypto.randomUUID());
    write.reset();
    setShown(false);
    startRefresh(() => router.refresh());
  };
  const rejected = write.state.phase === "rejected" ? write.state.error : null;
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";
  const title = ch.title(rule.name);

  if (goalInactive) {
    return (
      <OutingSheetFrame title={title} onClose={onClose} phase="idle" onRetry={() => undefined}>
        <Notice icon="pause">{ch.goalInactive(data.goalName ?? rule.name)}</Notice>
      </OutingSheetFrame>
    );
  }

  return (
    <OutingSheetFrame title={title} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <form noValidate onSubmit={(ev) => { ev.preventDefault(); ev.stopPropagation(); submit(false); }} className="flex flex-col gap-4">
        {listChanged ? <Notice icon="arrow-clockwise" tone="warning">{ch.changed}</Notice> : null}
        {empty ? (
          <>
            <Notice icon="warning" tone="warning">{ch.none(preview.c)}</Notice>
            <NumberField label={ch.extend} value={extend} min={1} disabled={locked} help={ch.extendHelp}
              error={shown && !extendValid && mode === "change" ? ch.extendMin(1) : undefined} onChange={setExtend} />
          </>
        ) : null}
        <FrequencyFields draft={draft} set={set} errors={shown ? errors : { start: errors.start }} allowOnce={allowOnce} showEnd={!finite}
          disabled={locked} startHelp={preview.c > 0 ? ch.startHelp : undefined} />

        {summary ? (
          <div role="group" aria-labelledby="frequency-change-summary" className="flex flex-col gap-0.5 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">
            <h3 id="frequency-change-summary" className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink uppercase">{ch.newFrequency}</h3>
            <p className="text-[0.9375rem] font-semibold">{summary}</p>
          </div>
        ) : null}

        {finite && nPrime !== null && nPrime > 0 && rule.total !== null ? (
          <div className="flex flex-col gap-1 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">
            <p>{ch.nPrime(nPrime, rule.total, preview.c, kept)}</p>
            {newRange ? <p className="text-ink">{newRange}</p> : null}
          </div>
        ) : null}
        {empty && newRange ? <p className="rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">{newRange}</p> : null}

        {preview.expected.length > 0 ? (
          <section className="flex flex-col gap-1.5 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">
            <h3 className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink uppercase">{ch.cancelsN(preview.expected.length)}</h3>
            <ul className="flex flex-col gap-0.5">
              {/* Un tramo seguido va sin importe (07·5c): un solo importe junto a «Las 8 a 11» se leería como el total. */}
              {runs(preview.expected).map((r) => {
                const v = r.a === r.b ? versionOf(r.version) : null;
                return v ? (
                  <li key={r.a} className="flex items-start justify-between gap-3">
                    <span className="min-w-0">{ch.positions(r.a, r.b, shortDate(r.from), shortDate(r.to))}</span>
                    <ForecastAmount amount={v.amount} conditional={v.conditional} className="max-w-[55%] shrink-0 text-right font-semibold" />
                  </li>
                ) : <li key={r.a}>{ch.positions(r.a, r.b, shortDate(r.from), shortDate(r.to))}</li>;
              })}
            </ul>
            <p className="text-ink">{ch.cancelsNote} {ch.cancelsFinal}</p>
            {rule.total !== null ? <p className="text-ink">{ch.finiteNote}</p> : null}
          </section>
        ) : null}

        {keeps.length > 0 ? (
          <section className="flex flex-col gap-1.5 text-[0.8125rem] leading-[1.45] text-ink">
            <h3 className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink uppercase">{ch.keeps}</h3>
            <ul className="flex flex-col gap-0.5">
              {keeps.map((x) => <li key={x.position}>{label(x.position, x.plannedDate)} · {copy.recurrences.occurrenceState[x.state]}</li>)}
            </ul>
            <p className="text-ink">{ch.noDedup}</p>
          </section>
        ) : null}

        <Notice icon="archive">{preview.hasHistory ? ch.history : ch.noHistory}</Notice>

        {rejected ? (
          <div className="flex flex-col gap-2">
            <SheetError id="frequency-change-error">{rejectionText(rejected)}</SheetError>
            {rejected === "occurrenceChanged" || rejected === "versionConflict" ? (
              <Button variant="secondary" icon="arrow-clockwise" className="self-start" onClick={review}>{copy.recurrences.edit.review}</Button>
            ) : null}
          </div>
        ) : null}
        <SheetDock>
          {write.state.phase === "unknown" ? (
            <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
          ) : (
            <div className="flex flex-col gap-2">
              <Button type="submit" size="lg" icon="repeat" className="w-full" disabled={refreshing || (empty && !extendValid)}
                loading={write.pending && mode === "change"} loadingLabel={ch.submitting}>{ch.submit}</Button>
              {empty ? (
                <Button variant="secondary" size="lg" icon="stop" className="w-full" disabled={refreshing || (write.pending && mode === "change")}
                  loading={write.pending && mode === "endOnly"} loadingLabel={ch.submitting} onClick={() => submit(true)}>{ch.endOnly}</Button>
              ) : null}
            </div>
          )}
        </SheetDock>
      </form>
    </OutingSheetFrame>
  );
}
