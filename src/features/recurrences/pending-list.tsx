"use client";
// 007 PR B1 · T089 · «Por confirmar» (07·7a, 07·7e). Lo pendiente de resolución del contexto, de cualquier mes, la más antigua
// primero, en páginas de 30 por cursor (research R10). En Yo, solo lo tuyo; lo de la pareja, en una línea aparte con su recuento
// y el cambio a Nosotros, nunca sumado (FR-050). Cada fila abre la hoja de A2b: confirmar (con su toque único cuando se puede),
// o vincular un aporte cuya meta ya no admite aportes (07·12f). Una instancia fijada en otra versión lleva a su detalle, que
// conoce todas las versiones (FR-012a). Sin culpa: «Todo confirmado», nunca «atrasado» (C-2; BRAND_FOUNDATION §4).
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { EmptyState } from "@/components/shell/provisional-state";
import { useOptionalContextChoice } from "@/components/shell/context-selector";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { ConfirmSheet } from "./confirm-sheet";
import { ForecastAmount } from "./forecast-amount";
import { LinkSheet } from "./link-sheet";
import type { DetailData, OccurrenceTarget } from "./model";
import { OccurrenceStateBadge } from "./occurrence-row";
import { byDay, type PendingCounts, type PendingCursor, type PendingItem, type PendingPage } from "./pending-model";
import { RuleGlyph } from "./recurrences-list";

const p = copy.recurrences.pending;
export type LoadMorePending = (context: "me" | "us", after: PendingCursor) => Promise<{ ok: true; page: PendingPage } | { ok: false }>;
type Props = {
  context: "me" | "us"; initial: PendingPage; counts: PendingCounts; today: string; members: DetailData["members"]; loadMore: LoadMorePending;
};
type Open = { sheet: "confirm" | "link"; target: OccurrenceTarget } | null;

const rowClass = "-mx-2 flex min-h-[60px] w-[calc(100%+1rem)] items-start gap-3 rounded-[var(--radius-md)] px-2 py-[10px] text-left hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink";

function RowBody({ item, label }: { item: PendingItem; label: string }) {
  const { view, ruleState, goalClosed, target } = item;
  const notes = [
    ruleState === "ended_auto" || ruleState === "ended_manual" ? p.ended : null,
    view.archived ? copy.recurrences.detail.archivedRow : null,
    goalClosed ? copy.recurrences.lifecycle.goalClosedRow : null,
    view.reopened ? copy.recurrences.detail.reopenedRow : null,
    view.total !== null ? copy.recurrences.position(view.position, view.total) : null,
    view.condition ? copy.recurrences.detail.condition(view.condition) : null,
  ].filter((x): x is string => x !== null);
  return (
    <>
      <RuleGlyph rule={{ kind: view.kind, categoryId: view.categoryId }} />
      <span className="min-w-0 flex-1">
        {/* WCAG 2.5.3 (#160): sin aria-label, el nombre sale del contenido. Empieza con «Verbo {nombre} · {fecha}», que contiene el
            nombre visible; el nombre visible no se lee dos veces. Después, lo demás que se ve (notas, importe y estado). */}
        <span className="sr-only">{label}</span>
        <span data-testid="pending-name" aria-hidden="true" className="block truncate text-[0.9375rem] font-semibold text-ink">{view.name}</span>
        {notes.map((n) => <span key={n} className="block text-[0.8125rem] text-ink-secondary tabular-nums">{n}</span>)}
      </span>
      {/* Como en la lista y el detalle: la columna del importe no pasa del 45 % y se parte en líneas con el texto al 200 %. */}
      <span className="flex max-w-[45%] shrink-0 flex-col items-end gap-1 text-right">
        <ForecastAmount amount={view.amount} conditional={view.condition !== null} className="text-[0.9375rem] font-semibold text-ink-secondary" />
        <OccurrenceStateBadge state="pending" />
        {goalClosed && target ? <span className="text-[0.8125rem] font-semibold text-ink underline underline-offset-2">{p.link}</span> : null}
      </span>
    </>
  );
}

function Row({ item, onOpen }: { item: PendingItem; onOpen: (open: NonNullable<Open>) => void }) {
  const { view, target, goalClosed } = item;
  const name = view.name ?? "";
  const when = shortDate(view.plannedDate);
  if (!target) {
    return (
      <li><Link href={`/plan/recurrentes/${view.ruleId}`} className={rowClass}><RowBody item={item} label={p.openRow(name, when)} /></Link></li>
    );
  }
  const sheet = goalClosed ? "link" : "confirm";
  return (
    <li>
      <button type="button" onClick={() => onOpen({ sheet, target })} className={rowClass}>
        <RowBody item={item} label={goalClosed ? p.linkRow(name, when) : p.confirmRow(name, when)} />
      </button>
    </li>
  );
}

function CoupleLine({ n }: { n: number }) {
  const choice = useOptionalContextChoice();
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 border-t border-border pt-3 text-[length:var(--body-s-size)] text-ink-secondary">
      <AppIcon name="users-three" size={16} className="shrink-0" />
      <span>{p.couple(n)}</span>
      <span aria-hidden="true">·</span>
      <button type="button" onClick={() => choice?.choose("us")} className="inline-flex min-h-11 items-center font-semibold text-ink underline-offset-2 hover:underline">
        {p.seeUs}
      </button>
    </p>
  );
}

type ListState = { base: PendingPage; extra: PendingItem[]; next: PendingCursor | null; failed: boolean };
const fresh = (base: PendingPage): ListState => ({ base, extra: [], next: base.next, failed: false });

export function PendingList({ context, initial, counts, today, members, loadMore }: Props) {
  // Las páginas de «Cargar más» se suman a la primera; si el servidor vuelve a pintar (tras confirmar), se empieza de nuevo.
  // Cada petición queda atada a la página base con la que se pidió (F160-2): si la base cambió mientras volvía, la respuesta
  // es de otra lista y se ignora, sin duplicar filas ni pisar el cursor nuevo. Si falla, lo cargado y el cursor se quedan.
  const [state, setState] = useState(() => fresh(initial));
  const [loading, start] = useTransition();
  const [open, setOpen] = useState<Open>(null);
  const current = state.base === initial ? state : fresh(initial);
  if (current !== state) setState(current);
  const { failed } = current;
  const items = [...initial.items, ...current.extra];
  const couple = context === "me" && counts.couple > 0 ? <CoupleLine n={counts.couple} /> : null;

  const more = () => {
    const { base, next: after } = current;
    if (!after) return;
    setState((s) => (s.base === base ? { ...s, failed: false } : s));
    start(async () => {
      // F160-2a: un rechazo (excepción o red caída) es un fallo como `{ ok: false }`; las redirecciones internas de Next (la
      // sesión caducada lleva a /entrar) no se capturan: unstable_rethrow las relanza.
      let result: Awaited<ReturnType<LoadMorePending>>;
      try {
        result = await loadMore(context, after);
      } catch (error) {
        unstable_rethrow(error);
        result = { ok: false };
      }
      setState((s) => {
        if (s.base !== base || s.next !== after) return s;
        return result.ok ? { ...s, extra: [...s.extra, ...result.page.items], next: result.page.next } : { ...s, failed: true };
      });
    });
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <EmptyState icon="check-circle" title={p.allDone.title} description={p.allDone.body} />
        {couple}
      </div>
    );
  }

  const close = () => setOpen(null);
  return (
    <div className="flex flex-col gap-5 lg:max-w-[720px]">
      <p className="text-[length:var(--body-s-size)] text-ink-secondary">{p.intro[context]}</p>
      {byDay(items).map((day) => {
        const id = `por-confirmar-${day.date}`;
        return (
          <section key={day.date} aria-labelledby={id} className="flex flex-col gap-1">
            <h2 id={id} className="font-mono text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">
              {day.date > today ? `${shortDate(day.date)} · ${p.notYet}` : shortDate(day.date)}
            </h2>
            <ul className="flex flex-col divide-y divide-border">
              {day.items.map((item) => <Row key={`${item.view.ruleId}:${item.view.position}`} item={item} onOpen={setOpen} />)}
            </ul>
          </section>
        );
      })}
      {failed ? <p role="alert" className="text-[length:var(--body-s-size)] text-ink">{p.moreError}</p> : null}
      {current.next ? <Button variant="secondary" className="self-start" loading={loading} onClick={more}>{p.more}</Button> : null}
      {couple}
      {open?.sheet === "confirm" ? <ConfirmSheet key={`c${open.target.ruleId}:${open.target.position}`} target={open.target} today={today} members={members} onClose={close} /> : null}
      {open?.sheet === "link" ? <LinkSheet key={`l${open.target.ruleId}:${open.target.position}`} target={open.target} onClose={close} /> : null}
    </div>
  );
}
