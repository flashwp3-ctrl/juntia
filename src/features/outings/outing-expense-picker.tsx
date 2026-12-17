"use client";
// 006 PR B · T059–T060 · «Añadir gastos» a un plan (06·4; FR-012–FR-014; Q6, Q15). Selección múltiple de los gastos
// compatibles sin plan, con los de las fechas del plan primero y un buscador. Todo o nada: si un gasto cambió mientras se
// elegía (JT305), no se guarda ninguno, el gasto se marca y se deselecciona, y el botón se recalcula. Privados: en Yo, los
// propios van aparte con «Solo tú lo ves» (Q6); en Nosotros no viajan (F44-1; decisión de Alejandro del 1 dic 2026).
import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { AppIcon } from "@/components/ui/app-icon";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CategoryIcon, type Category } from "@/components/ui/category-icon";
import { overlineClass } from "@/features/goals/goal-card";
import { useWrite } from "@/features/shared/use-write";
import type { WriteError } from "@/features/shared/write-result";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import type { OutingCandidateTransport } from "@/lib/db/outings";
import { candidatesAction, outingWriteStatusAction, tagExpensesAction } from "./actions";
import { cop, dateRange } from "./format";
import { outingRejection } from "./model";
import { OutingSheetFrame } from "./outing-sheet-frame";

type Person = { userId: string; name: string; order: 1 | 2 };
type Plan = { id: string; name: string; scope: "me" | "couple"; startsOn: string | null; endsOn: string | null };
type Payload = { idempotencyKey: string; outingId: string; transactionIds: string[] };
type Tagged = { outingId: string; tagged: number };
const MAX = 200;
const digits = (value: string) => value.replace(/\D/g, "");

/** «5–9 dic» para el encabezado: el rango del plan sin el año cuando es uno solo. */
function shortRange(plan: Plan) {
  const range = dateRange(plan.startsOn, plan.endsOn);
  const years = range.match(/\d{4}/g) ?? [];
  return years.length === 1 ? range.replace(/ \d{4}/, "") : range;
}

export function OutingExpensePicker({ plan, context, people, partner, onClose, onDone }: {
  plan: Plan; context: "me" | "us"; people: readonly Person[]; partner: string | null; onClose: () => void; onDone: (tagged: number) => void;
}) {
  const [rows, setRows] = useState<OutingCandidateTransport[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [changed, setChanged] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [key, setKey] = useState(() => crypto.randomUUID());
  const searchId = useId();

  const load = useCallback(async () => {
    setFailed(false);
    const result = await candidatesAction({ outingId: plan.id, context }).catch(() => ({ ok: false as const }));
    if (result.ok) setRows(result.rows); else setFailed(true);
  }, [plan.id, context]);
  useEffect(() => { void load(); }, [load]);

  const check = useCallback((input: { action: string; idempotencyKey: string }) => outingWriteStatusAction<Tagged>(input), []);
  // Una selección nueva es una intención nueva: clave nueva.
  const onRejected = useCallback((error: WriteError) => { if (error === "outingSelectionChanged") setKey(crypto.randomUUID()); }, []);
  const write = useWrite<Payload, Tagged>({ action: "tag_expenses", run: tagExpensesAction, check, onOk: (value) => onDone(value.tagged), onRejected });
  // JT305 trae los gastos que cambiaron: se marcan y salen de la selección (06·4b).
  useEffect(() => {
    if (write.state.phase !== "rejected" || write.state.error !== "outingSelectionChanged") return;
    const ids = write.state.detail?.transactionIds ?? [];
    setChanged((current) => [...new Set([...current, ...ids])]);
    setSelected((current) => current.filter((id) => !ids.includes(id)));
  }, [write.state]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("es-CO");
    if (!rows || q === "") return rows ?? [];
    const amount = digits(q);
    return rows.filter((row) => (row.description ?? copy.categories[row.category_id as Category] ?? "").toLocaleLowerCase("es-CO").includes(q)
      || (amount !== "" && String(BigInt(row.amount_minor) / 100n).includes(amount)));
  }, [rows, query]);
  const shared = filtered.filter((row) => row.context === "us" || plan.scope === "me");
  const own = plan.scope === "couple" ? filtered.filter((row) => row.context === "me") : [];
  const hasDates = plan.startsOn !== null || plan.endsOn !== null;
  const inDates = shared.filter((row) => row.in_dates);
  const outside = shared.filter((row) => !row.in_dates);
  const locked = write.pending || write.locked;

  const toggle = (id: string) => {
    if (write.state.phase === "rejected") write.reset();
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : current.length >= MAX ? current : [...current, id]));
  };
  const submit = () => { if (selected.length > 0) void write.submit({ idempotencyKey: key, outingId: plan.id, transactionIds: selected }); };
  const rejected = write.state.phase === "rejected" ? write.state.error : null;
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";

  const row = (item: OutingCandidateTransport) => {
    const payer = people.find((p) => p.userId === item.payer_user_id);
    const isChanged = changed.includes(item.id);
    return (
      <li key={item.id}>
        <label className={`flex min-h-16 items-center gap-3 py-2 ${isChanged ? "opacity-60" : "cursor-pointer"}`}>
          <CategoryIcon kind="category" category={item.category_id as Category} size="sm" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[length:var(--body-m-size)] font-semibold text-ink">{item.description ?? copy.categories[item.category_id as Category]}</span>
            <span className="flex items-center gap-1 truncate text-[length:var(--label-s-size)] text-ink-secondary">
              {isChanged ? <span className="font-semibold text-[var(--comp-danger-text-fg)]">{copy.outings.add.changed}</span> : payer ? (
                <><Avatar person={payer.order} initial={payer.name.charAt(0).toLocaleUpperCase("es-CO")} size={16} />{copy.outings.detail.paidBy(payer.name)}<span aria-hidden="true">·</span>{shortDate(item.transaction_date)}</>
              ) : shortDate(item.transaction_date)}
            </span>
          </span>
          <span className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(BigInt(item.amount_minor))}</span>
          <input type="checkbox" checked={selected.includes(item.id)} disabled={isChanged || locked} onChange={() => toggle(item.id)}
            className="size-5 shrink-0 accent-[var(--color-text-primary)]" aria-label={`${item.description ?? copy.categories[item.category_id as Category]}, ${cop(BigInt(item.amount_minor))}`} />
        </label>
      </li>
    );
  };
  const section = (title: string | null, items: OutingCandidateTransport[], extra?: ReactNode) => items.length === 0 ? null : (
    <section className="flex flex-col">
      {title ? <h3 className={`${overlineClass} pt-2 text-ink-secondary`}>{title}</h3> : null}
      {extra}
      <ul className="flex flex-col divide-y divide-border-subtle">{items.map(row)}</ul>
    </section>
  );

  return (
    <OutingSheetFrame title={copy.outings.add.title(plan.name)} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <div className="flex flex-col gap-3">
        {rejected ? (
          <p role="alert" className="rounded-[14px] bg-danger-subtle px-3.5 py-2.5 text-[0.8125rem] font-medium text-ink">
            {rejected === "outingSelectionChanged" || rejected === "outingClosed" || rejected === "outingNotFound" || rejected === "outingIncompatible"
              ? outingRejection(rejected, { plan: plan.name }) : copy.errors.unexpected}
          </p>
        ) : null}
        <label htmlFor={searchId} className="flex min-h-12 items-center gap-2.5 rounded-[14px] bg-sunken px-3.5 text-[0.9375rem] font-medium text-ink shadow-[var(--comp-field-inset)] focus-within:outline-[length:var(--border-focus)] focus-within:outline-focus focus-within:outline-solid">
          <AppIcon name="magnifying-glass" size={18} className="shrink-0 text-ink-secondary" />
          <span className="sr-only">{copy.outings.add.search}</span>
          <input id={searchId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.outings.add.searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent placeholder:text-[var(--comp-field-muted-fg)] focus-visible:outline-none" />
        </label>
        <p className="text-[length:var(--label-s-size)] text-ink-secondary">
          {plan.scope === "me" ? copy.outings.add.note.me : context === "us" ? copy.outings.add.note.us : copy.outings.add.note.sharedInMe}
        </p>
        <div className="max-h-[min(52vh,520px)] overflow-y-auto">
          {failed ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <p className="text-[length:var(--label-m-size)] text-ink">{copy.outings.add.loadFailed}</p>
              <Button variant="secondary" onClick={() => void load()}>{copy.outings.add.retry}</Button>
            </div>
          ) : rows === null ? <p className="py-6 text-center text-[length:var(--label-m-size)] text-ink-secondary" aria-busy="true">…</p>
            : rows.length === 0 ? (
              <div className="flex flex-col gap-1 py-6 text-center">
                <p className="text-[length:var(--body-m-size)] font-semibold text-ink">{copy.outings.add.empty}</p>
                <p className="text-[length:var(--label-m-size)] text-ink-secondary">{copy.outings.add.emptyBody}</p>
              </div>
            ) : filtered.length === 0 ? <p className="py-6 text-center text-[length:var(--label-m-size)] text-ink-secondary">{copy.outings.add.noResults}</p> : (
              <>
                {hasDates ? <>{section(copy.outings.add.inDates(shortRange(plan)), inDates)}{section(copy.outings.add.outside, outside)}</> : section(null, shared)}
                {section(copy.outings.add.ownPrivate, own, <p className="text-[length:var(--label-s-size)] text-ink-secondary">{copy.outings.add.ownPrivateHelp(partner)}</p>)}
              </>
            )}
        </div>
        <SheetDock>
          {selected.length >= MAX ? <p className="text-[length:var(--label-s-size)] text-ink-secondary">{copy.outings.add.limit}</p> : null}
          {write.state.phase === "unknown" ? (
            <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
          ) : (
            <Button size="lg" icon="plus" className="w-full" disabled={selected.length === 0} loading={write.pending} onClick={submit}>
              {selected.length === 0 ? copy.outings.actions.addExpenses : copy.outings.actions.addN(selected.length)}
            </Button>
          )}
        </SheetDock>
      </div>
    </OutingSheetFrame>
  );
}
