"use client";
// 007 PR A2a · T059 · «Cambiar frecuencia» (07·5; ADR-016 §3.4; research R19). Un solo paso para la persona, atómico e
// idempotente: con historia, la anterior se finaliza a mano; sin historia, se elimina; y nace la sucesora con los mismos datos.
// La vista previa del servidor trae c, N′ y la lista exacta de lo que se cancela, que viaja de vuelta (R7): si cambió, el
// servidor lo rechaza y la hoja lo dice. Con N′ ≥ 2 «una sola fecha» no se ofrece (F143-11: ocultar y rechazar). Con N′ = 0
// no se crea nada sin ampliar el compromiso. Cambiar frecuencia nunca reduce N (F143-12): N′ lo pone el servidor.
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { plannedDateOf } from "@/domain/recurrences/calendar";
import { frequencyChangePreview, type PositionFact } from "@/domain/recurrences/preview";
import { openedToday } from "@/domain/transactions";
import { SheetError } from "@/features/goals/goal-sheet-frame";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { changeFrequencyAction, recurrenceWriteStatusAction, type ChangedFrequency } from "./actions";
import { FrequencyFields, Notice, NumberField } from "./form-fields";
import { rejectionText, type ChangePreview, type DetailData, type RuleView } from "./model";
import { calendarOf, frequencyErrors, frequencyOf, type FrequencyChoice, type FrequencyDraft } from "./rule-input";

const VERSION_KEYS = ["name", "amount_kind", "amount_minor", "amount_min_minor", "amount_max_minor", "income_type", "certainty", "condition_text",
  "category_id", "payer_user_id", "split_mode", "split_percents", "parts", "responsible_user_id", "funding_mode"];

type Payload = { idempotencyKey: string; ruleId: string; expectedVersion: number; expected: ChangePreview["expected"];
  newRule: Record<string, unknown>; allowNoSuccessor: boolean };

function draftOf(rule: RuleView, start: string): FrequencyDraft {
  const byInterval: Record<number, FrequencyChoice> = { 1: "month", 3: "quarter", 6: "half", 12: "year" };
  const frequency: FrequencyChoice = rule.unit === "month" ? byInterval[rule.interval] ?? "custom"
    : rule.unit === "week" ? (rule.interval === 1 ? "week" : "custom") : rule.unit === "day" ? "custom" : rule.unit;
  const semi = rule.day.semimonth_days;
  return {
    frequency, customUnit: rule.unit === "week" ? "week" : rule.unit === "day" ? "day" : "month", customInterval: rule.interval,
    day: rule.day.ref_day ?? Number(start.slice(8, 10)), weekday: rule.day.weekday ?? 1, first: semi?.[0] ?? 15, second: semi?.[1] ?? 31,
    start, endMode: rule.endDate ? "date" : "none", endDate: rule.endDate ?? "", count: null,
  };
}

/** Rangos contiguos de posiciones: «Las 8 a 11 · 10 dic a 10 mar». */
function runs(list: ChangePreview["expected"]) {
  const out: { a: number; b: number; from: string; to: string }[] = [];
  for (const x of list) {
    const last = out.at(-1);
    if (last && x.position === last.b + 1) { last.b = x.position; last.to = x.planned_date; }
    else out.push({ a: x.position, b: x.position, from: x.planned_date, to: x.planned_date });
  }
  return out;
}

export function FrequencyChangeSheet({ data, preview, goalInactive = false, onClose, onDone }: {
  data: DetailData; preview: ChangePreview; goalInactive?: boolean; onClose: () => void; onDone?: (result: ChangedFrequency) => void;
}) {
  const router = useRouter();
  const ch = copy.recurrences.change;
  const { rule } = data;
  // ADR-020: «hoy» se fija al abrir la hoja (openedToday). Si el día cambió desde la vista previa, su corte c ya no vale: el
  // servidor rechaza la lista esperada (occurrenceChanged) y la hoja pide revisar con lo vigente.
  const [today] = useState(() => openedToday(data.today));
  const facts = useMemo(() => new Map<number, PositionFact>(data.facts.map((x) => [x.position, x.state === "pending" ? "reopened" : x.state as PositionFact])), [data.facts]);
  const fixed = useMemo(() => new Map(data.facts.map((x) => [x.position, x.plannedDate])), [data.facts]);
  // El arranque por omisión (R19): con c = 0, la fecha inicial de la anterior; si no, la primera fecha > hoy del calendario nuevo.
  const defaultStart = useCallback((d: FrequencyDraft) => {
    if (preview.c === 0) return rule.startDate;
    const { unit, interval, day } = frequencyOf(d);
    return frequencyChangePreview({ calendar: data.calendar, startDate: rule.startDate, fixed, facts, today, next: { unit, interval, day } }).start;
  }, [preview.c, rule.startDate, data.calendar, fixed, facts, today]);
  const [draft, setDraft] = useState<FrequencyDraft>(() => { const d = draftOf(rule, rule.startDate); return { ...d, start: defaultStart(d) }; });
  const [startTouched, setStartTouched] = useState(false);
  const [extend, setExtend] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const set = (patch: Partial<FrequencyDraft>) => {
    if ("start" in patch) setStartTouched(true);
    setDraft((d) => { const next = { ...d, ...patch }; return startTouched || "start" in patch ? next : { ...next, start: defaultStart(next) }; });
  };

  const run = useCallback((p: Payload) => changeFrequencyAction(p), []);
  const check = useCallback((input: { action: string; idempotencyKey: string }) => recurrenceWriteStatusAction<ChangedFrequency>(input), []);
  const write = useWrite<Payload, ChangedFrequency>({ action: "change_recurring_frequency", run, check, onOk: (r) => { onDone?.(r); onClose(); } });
  const locked = write.locked || write.pending;

  const finite = rule.total !== null || rule.unit === "once";
  const nPrime = preview.nPrime;
  const kept = rule.total !== null && nPrime !== null ? rule.total - preview.c - nPrime : 0;
  const allowOnce = nPrime === null || nPrime < 2;
  const errors = { ...frequencyErrors(draft), ...(preview.c > 0 && draft.start <= today ? { start: ch.startHelp } : {}) };
  const valid = Object.keys(errors).length === 0;
  const empty = finite && nPrime !== null && nPrime <= 0;
  const count = empty ? extend : null;
  const cal = valid ? calendarOf({ ...draft, endMode: finite ? "count" : draft.endMode, count: finite ? count ?? nPrime : draft.count }) : null;
  const newRange = cal && finite && (count ?? nPrime ?? 0) > 0 ? ch.newRange(shortDate(plannedDateOf(cal, 1)), shortDate(plannedDateOf(cal, (count ?? nPrime)!))) : null;
  const keeps = data.facts.filter((x) => x.position > preview.c && (x.state === "confirmed" || x.state === "skipped"));
  const label = (position: number, date: string) => rule.total !== null ? `${copy.recurrences.position(position, rule.total)} · ${shortDate(date)}` : shortDate(date);

  const submit = () => {
    if (!valid || (empty && (extend === null || extend < 1))) { setShown(true); return; }
    const { unit, interval, day } = frequencyOf(draft);
    // La sucesora nace con create_recurring_rule: sin porcentajes, la clave no viaja (un null de JSON falla con 22023).
    const version = Object.fromEntries(VERSION_KEYS.map((k) => [k, data.version[k] ?? null]).filter(([k, v]) => !(k === "split_percents" && v === null)));
    void write.submit({
      idempotencyKey: key, ruleId: rule.id, expectedVersion: rule.version, expected: preview.expected, allowNoSuccessor: false,
      newRule: { unit, interval, start_date: draft.start, day: unit === "day" || unit === "once" ? null : day,
        end_date: !finite && unit !== "once" && draft.endMode === "date" ? draft.endDate : null,
        occurrence_count: unit === "once" ? null : empty ? extend : !finite && draft.endMode === "count" ? draft.count : null, version },
    });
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
      <form noValidate onSubmit={(ev) => { ev.preventDefault(); ev.stopPropagation(); submit(); }} className="flex flex-col gap-4">
        {empty ? (
          <>
            <Notice icon="warning" tone="warning">{ch.none(preview.c)}</Notice>
            <NumberField label={ch.extend} value={extend} min={1} disabled={locked} help={ch.extendHelp}
              error={shown && (extend === null || extend < 1) ? ch.extendMin(1) : undefined} onChange={setExtend} />
          </>
        ) : null}
        <FrequencyFields draft={draft} set={set} errors={shown ? errors : { start: errors.start }} allowOnce={allowOnce} showEnd={!finite}
          disabled={locked} startHelp={preview.c > 0 ? ch.startHelp : undefined} />

        {finite && nPrime !== null && nPrime > 0 && rule.total !== null ? (
          <div className="flex flex-col gap-1 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">
            <p>{ch.nPrime(nPrime, rule.total, preview.c, kept)}</p>
            {newRange ? <p className="text-ink-secondary">{newRange}</p> : null}
          </div>
        ) : null}

        {preview.expected.length > 0 ? (
          <section className="flex flex-col gap-1.5 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">
            <h3 className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">{ch.cancelsN(preview.expected.length)}</h3>
            <ul className="flex flex-col gap-0.5">
              {runs(preview.expected).map((r) => <li key={r.a}>{ch.positions(r.a, r.b, shortDate(r.from), shortDate(r.to))}</li>)}
            </ul>
            <p className="text-ink-secondary">{ch.cancelsNote}</p>
            {rule.total !== null ? <p className="text-ink-secondary">{ch.finiteNote}</p> : null}
          </section>
        ) : null}

        {keeps.length > 0 ? (
          <section className="flex flex-col gap-1.5 text-[0.8125rem] leading-[1.45] text-ink">
            <h3 className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">{ch.keeps}</h3>
            <ul className="flex flex-col gap-0.5">
              {keeps.map((x) => <li key={x.position}>{label(x.position, x.plannedDate)} · {copy.recurrences.occurrenceState[x.state]}</li>)}
            </ul>
            <p className="text-ink-secondary">{ch.noDedup}</p>
          </section>
        ) : null}

        <Notice icon="archive">{preview.hasHistory ? ch.history : ch.noHistory}</Notice>

        {rejected ? (
          <div className="flex flex-col gap-2">
            <SheetError id="frequency-change-error">{rejectionText(rejected)}</SheetError>
            {rejected === "occurrenceChanged" || rejected === "versionConflict" ? (
              <Button variant="secondary" icon="arrow-clockwise" className="self-start" onClick={() => { setKey(crypto.randomUUID()); write.reset(); router.refresh(); }}>
                {copy.recurrences.edit.review}
              </Button>
            ) : null}
          </div>
        ) : null}
        {write.state.phase === "unknown" ? (
          <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
        ) : (
          <Button type="submit" size="lg" icon="repeat" className="w-full" disabled={empty && (extend === null || extend < 1)} loading={write.pending}
            loadingLabel={copy.recurrences.edit.submitting}>{copy.recurrences.detail.changeFrequency}</Button>
        )}
      </form>
    </OutingSheetFrame>
  );
}

