"use client";
// 010 PR B · T024 (FR-025, FR-026, FR-041, FR-083; R9; F182-02 de GPT). «Revisar saldos» (comps 10·2b y 10·2c): una fila
// por elemento activo, con su saldo o valor vigente y su fecha. En cada fila se escribe el saldo nuevo o se marca «sin
// cambio» (confirma la foto vigente que se ve, FR-025); las filas sin tocar no se guardan. Todo va con la fecha de hoy y
// en una sola escritura atómica con una clave por intento.
//
// F182-02: si la foto confirmada cambió mientras se revisaba (JT808), no se guarda nada. Las filas afectadas quedan
// marcadas (ícono y texto, no solo color), muestran el saldo vigente nuevo y su «sin cambio» se desmarca; los demás
// borradores siguen como estaban. El reenvío lleva una clave nueva (es otro intento, con otra carga).
import { useMemo, useState } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Segmented } from "@/components/ui/segmented";
import { GuardedSheet, useSheetBusy } from "@/features/credits/guarded-sheet";
import { cop, dateLabel, toPesos } from "@/features/credits/format";
import { WriteUnknown } from "@/features/shared/write-unknown";
import type { StaleConfirm } from "@/lib/db/errors";
import { copy } from "@/lib/copy/es";
import { recordNetWorthSnapshotsAction } from "./actions";
import type { ReviewRow } from "./model";
import { netWorthErrorText, type NetWorthError } from "./outcome";
import { StaleChip, typeLabel } from "./net-worth-ui";
import { useNetWorthWrite, type NetWorthRejection } from "./use-net-worth-write";

const c = copy.netWorth;
const r = c.review;
const MAX_ROWS = 200;

type Current = ReviewRow["current"];
type Draft = { amount: number | null; same: boolean };
/** Una fila cuya foto confirmada cambió (JT808): la que se había visto y la vigente ahora (`null` si se anuló). */
type Changed = { was: NonNullable<Current>; now: Current };

export type ReviewPayloadRow =
  | { itemId: string; kind: "new"; amount: string; asOfDate: string }
  | { itemId: string; kind: "confirm"; confirmsSnapshotId: string };

/** Las filas que se guardan, en el orden de la lista. Puro: lo usan la hoja y las pruebas. */
export function reviewPayload(rows: readonly { id: string; current: Current }[], drafts: Readonly<Record<string, Draft>>, today: string): ReviewPayloadRow[] {
  const out: ReviewPayloadRow[] = [];
  for (const row of rows) {
    const d = drafts[row.id];
    if (!d) continue;
    const amount = toPesos(d.amount);
    if (amount !== null) out.push({ itemId: row.id, kind: "new", amount: amount.toString(), asOfDate: today });
    else if (d.same && row.current) out.push({ itemId: row.id, kind: "confirm", confirmsSnapshotId: row.current.snapshotId });
  }
  return out;
}

/** JT808: la foto vigente de cada elemento afectado, tal como la devuelve el servidor (en pesos). */
export function applyStaleConfirms(currents: Readonly<Record<string, Current>>, stale: readonly StaleConfirm[]): { currents: Record<string, Current>; changed: Record<string, Current> } {
  const next: Record<string, Current> = { ...currents };
  const changed: Record<string, Current> = {};
  for (const s of stale) {
    const now: Current = s.currentSnapshotId && s.currentAmountMinor !== null && s.currentAsOfDate
      ? { snapshotId: s.currentSnapshotId, amount: BigInt(s.currentAmountMinor) / 100n, asOfDate: s.currentAsOfDate, author: "partner" }
      : null;
    next[s.itemId] = now;
    changed[s.itemId] = now;
  }
  return { currents: next, changed };
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void; rows: readonly ReviewRow[]; today: string; onSaved: (message: string) => void };

export function ReviewSheet({ open, onOpenChange, rows, today, onSaved }: Props) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={r.title} description={r.description(dateLabel(today))} adaptive expanded wide>
      {open ? <ReviewForm rows={rows} today={today} onSaved={onSaved} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

export function ReviewForm({ rows, today, onSaved, onCancel }: { rows: readonly ReviewRow[]; today: string; onSaved: (message: string) => void; onCancel: () => void }) {
  // Las filas se fijan al abrir: un refresh por debajo no cambia lo que la persona está revisando (F181-01).
  const [opened] = useState(rows);
  const staleCount = opened.filter((x) => x.stale).length;
  const [filter, setFilter] = useState<"stale" | "all">(staleCount > 0 ? "stale" : "all");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [currents, setCurrents] = useState<Record<string, Current>>(() => Object.fromEntries(opened.map((x) => [x.id, x.current])));
  const [changed, setChanged] = useState<Record<string, Changed | { was: null; now: Current }>>({});
  const [error, setError] = useState<NetWorthError | null>(null);
  const [tried, setTried] = useState(false);

  const list = useMemo(() => opened.map((x) => ({ ...x, current: currents[x.id] ?? null })), [opened, currents]);
  const shown = filter === "stale" ? list.filter((x) => x.stale || changed[x.id]) : list;
  const payload = reviewPayload(list, drafts, today);
  const nNew = payload.filter((p) => p.kind === "new").length;
  const nSame = payload.length - nNew;
  const untouched = list.length - payload.length;
  const waiting = list.filter((x) => changed[x.id] && !payload.some((p) => p.itemId === x.id));

  const onRejected = (rej: NetWorthRejection) => {
    setError(rej.error);
    if (rej.error !== "netWorthConfirmStale" || !rej.staleConfirms) return;
    const applied = applyStaleConfirms(currents, rej.staleConfirms);
    setChanged((prev) => {
      const next = { ...prev };
      for (const [id, now] of Object.entries(applied.changed)) next[id] = { was: currents[id] ?? prev[id]?.was ?? null, now } as Changed;
      return next;
    });
    setCurrents(applied.currents);
    // Solo se desmarca el «sin cambio» de las filas afectadas; lo escrito y las demás filas siguen igual.
    setDrafts((prev) => {
      const next = { ...prev };
      for (const id of Object.keys(applied.changed)) if (next[id]) next[id] = { ...next[id], same: false };
      return next;
    });
  };
  const write = useNetWorthWrite({
    action: "record_net_worth_snapshots",
    run: recordNetWorthSnapshotsAction,
    onOk: () => onSaved(r.saved(payload.length)),
    onRejected,
  });
  useSheetBusy(write.pending || write.locked);

  const setDraft = (id: string, patch: Partial<Draft>) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] ?? { amount: null, same: false }), ...patch } }));
    setTried(false);
  };

  const submit = () => {
    setTried(true);
    if (payload.length === 0 || payload.length > MAX_ROWS) return;
    setError(null);
    void write.submit({ idempotencyKey: crypto.randomUUID(), rows: payload });
  };

  const s = write.state;
  const anyChanged = Object.keys(changed).length > 0;
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {list.length === 0 ? <InlineNotice icon="info">{r.none}</InlineNotice> : (
        <>
          <Segmented role="radiogroup" label={r.filter} value={filter} onValueChange={setFilter} disabled={write.locked}
            options={[{ value: "stale", label: r.stale(staleCount) }, { value: "all", label: r.all(list.length) }]} />
          {anyChanged ? (
            <div role="alert" className="flex gap-2.5 rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-ink">
              <AppIcon name="warning-circle" size={18} className="mt-px shrink-0 text-warning" />
              <span className="flex flex-col gap-0.5"><strong className="font-semibold">{r.nothingSaved}</strong><span className="text-pretty">{r.nothingSavedBody}</span></span>
            </div>
          ) : null}
          {shown.length === 0 ? <InlineNotice icon="check-circle">{r.noneStale}</InlineNotice> : (
            <div className="flex flex-col">
              <div aria-hidden="true" className="hidden gap-4 border-b border-border px-3 pb-2 text-[0.6875rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase md:grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_7.5rem]">
                <span>{r.headItem}</span><span>{r.headCurrent}</span><span>{r.headNew}</span><span>{r.headSame}</span>
              </div>
              <ul className="flex flex-col gap-2 pt-2 md:gap-0">
                {shown.map((row) => (
                  <ReviewLine key={row.id} row={row} draft={drafts[row.id]} change={changed[row.id]} locked={write.locked}
                    onAmount={(v) => setDraft(row.id, { amount: v, same: false })} onSame={(v) => setDraft(row.id, { same: v })} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {s.phase === "unknown" ? <WriteUnknown checking={s.checking} notFound={s.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} /> : null}
      {error && error !== "netWorthConfirmStale" ? <InlineNotice tone="danger" icon="warning-circle">{netWorthErrorText(error)}</InlineNotice> : null}
      {tried && payload.length > MAX_ROWS ? <InlineNotice tone="danger" icon="warning-circle">{r.tooMany}</InlineNotice> : null}
      <div className="flex flex-col gap-3 border-t border-border pt-3 md:flex-row md:items-center md:justify-between">
        <p aria-live="polite" className={`text-[0.8125rem] leading-[1.45] text-pretty ${tried && payload.length === 0 ? "font-medium text-ink" : "text-ink-secondary"}`}>
          {payload.length === 0 ? r.summaryNone : [nNew > 0 ? r.summaryNew(nNew) : null, nSame > 0 ? r.summarySame(nSame) : null, untouched > 0 ? r.summaryUntouched(untouched) : null].filter(Boolean).join(" · ")}
          {waiting.length > 0 ? <span className="block">{waiting.map((w) => r.summaryWaiting(w.name)).join(" · ")}</span> : null}
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{r.cancel}</Button>
          <Button type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked}>
            {payload.length === 0 ? r.saveNone : r.save(payload.length)}
          </Button>
        </div>
      </div>
    </form>
  );
}

function ReviewLine({ row, draft, change, locked, onAmount, onSame }: {
  row: ReviewRow; draft: Draft | undefined; change: Changed | { was: null; now: Current } | undefined; locked: boolean;
  onAmount: (v: number | null) => void; onSame: (v: boolean) => void;
}) {
  const typed = draft?.amount !== null && draft?.amount !== undefined;
  const same = Boolean(draft?.same) && !typed;
  const current = row.current;
  const marked = change !== undefined;
  return (
    <li className={`flex flex-col gap-3 rounded-[16px] px-3 py-3 md:grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_7.5rem] md:items-center md:gap-4 md:rounded-none md:border-b md:border-border ${marked ? "bg-warning-subtle md:rounded-[12px] md:border-b-0" : "bg-sunken md:bg-transparent"}`}>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-1.5 text-[length:var(--label-m-size)] font-semibold text-ink">
          {marked ? <AppIcon name="warning-circle" size={16} className="shrink-0 text-warning" /> : null}
          <span className="truncate">{row.name}</span>
        </span>
        <span className="text-[0.8125rem] leading-[1.4] text-ink-secondary">{typeLabel(row.itemType, row.itemClass, true)}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-[0.6875rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase md:hidden">{marked ? r.currentNow : r.current}</span>
        {current ? (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(current.amount)}</span>
            <span className="font-mono text-[0.75rem] text-ink-secondary">{dateLabel(current.asOfDate)}</span>
            {row.stale && row.daysSince !== null && !marked ? <StaleChip days={row.daysSince} /> : null}
          </span>
        ) : <span className="text-[length:var(--body-s-size)] font-medium text-ink-secondary">{r.noBalance}</span>}
      </div>
      {marked ? (
        <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink md:col-span-4 md:row-start-2">
          <strong className="font-semibold">{r.changedTitle}. </strong>
          {change.was && change.now ? r.changedBody(cop(change.was.amount), dateLabel(change.was.asOfDate), cop(change.now.amount), dateLabel(change.now.asOfDate))
            : change.was ? r.changedVoided(cop(change.was.amount), dateLabel(change.was.asOfDate)) : null}
          {" "}{r.kept}
        </p>
      ) : null}
      <AmountInput compact hideLabel label={r.newLabel(row.name)} placeholder={current ? r.placeholder : r.placeholderFirst} limit="netWorth"
        value={draft?.amount ?? null} onValueChange={onAmount} disabled={locked} className="md:row-start-1 md:col-start-3" />
      <div className="md:row-start-1 md:col-start-4">
        {current ? (
          <label className={`flex min-h-11 items-center gap-2.5 rounded-[12px] px-2 text-[length:var(--label-m-size)] font-medium text-ink ${typed || locked ? "opacity-60" : "cursor-pointer"}`}>
            <input type="checkbox" checked={same} disabled={typed || locked} onChange={(e) => onSame(e.target.checked)} aria-label={r.sameLabel(row.name)}
              className="size-5 shrink-0 accent-[var(--color-action-primary)]" />
            <span aria-hidden="true">{r.same}</span>
          </label>
        ) : null}
      </div>
    </li>
  );
}
