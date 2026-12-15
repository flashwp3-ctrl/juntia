"use client";
// 007 PR A2a · F147-7 (revisión del PR #147): las instancias del detalle (07·3) con el historial completo. Lo que está por
// venir y lo por confirmar se ven siempre; lo resuelto, de 12 en 12, con «Ver 12 más · quedan N» (el mismo patrón y el mismo
// texto que la lista de gastos de Planes). Nada queda fuera sin decirlo.
// 007 PR A2b (T060–T065): cada por confirmar, y la siguiente prevista de una regla activa, ofrece Confirmar, Vincular y Omitir; una
// omitida, su Deshacer o el motivo por el que ya no se puede (07·10c). La confirmada solo enlaza a Actividad: su Deshacer es el
// aviso de 6 s de la sesión que confirmó, no una acción de la fila (R9).
// 007 PR A2c (07·12f; FR-034a): en un aporte cuya meta no está activa, Confirmar no se ofrece (no se confirma ningún aporte nuevo)
// y la fila dice por qué; Vincular un aporte histórico (P2(b)) y Omitir siguen.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { ConfirmSheet } from "./confirm-sheet";
import { LinkSheet } from "./link-sheet";
import { targetOf, unskipBlock, type DetailData, type OccurrenceTarget, type OccurrenceView } from "./model";
import { OccurrenceRow } from "./occurrence-row";
import { SkipSheet, UnskipControl } from "./skip-sheet";

export const HISTORY_PAGE = 12;
/** El nombre accesible dice de qué instancia es el botón («Confirmar · Internet · 12 nov», B10); el texto visible sigue siendo el verbo. */
const Where = ({ of }: { of: string }) => <>{" "}<span className="sr-only">{of}</span></>;
type Open = { sheet: "confirm" | "link" | "skip"; target: OccurrenceTarget } | null;

/** Qué filas llevan acciones: las por confirmar, la siguiente prevista de una regla activa y las omitidas (su Deshacer o el motivo). */
const hasActions = (o: OccurrenceView, data: DetailData) =>
  o.state === "pending" || o.state === "skipped" || (o.state === "forecast" && data.rule.state === "active");

function RowActions({ occurrence, data, onOpen }: { occurrence: OccurrenceView; data: DetailData; onOpen: (open: NonNullable<Open>) => void }) {
  const a = copy.recurrences.occurrence.actions;
  const when = shortDate(occurrence.plannedDate);
  if (occurrence.state === "skipped") return <UnskipControl target={targetOf(occurrence, data)} block={unskipBlock(occurrence, data)} />;
  const go = (sheet: NonNullable<Open>["sheet"]) => onOpen({ sheet, target: targetOf(occurrence, data) });
  const of = copy.recurrences.calendar.of(occurrence.name ?? data.rule.name, when);
  const goalClosed = data.rule.kind === "goal_contribution" && data.goalStatus !== undefined && data.goalStatus !== "active";
  return (
    <div role="group" aria-label={`${a.label} ${of}`} className="flex flex-wrap items-center gap-2">
      {goalClosed ? <p className="basis-full text-[0.8125rem] text-ink-secondary">{copy.recurrences.lifecycle.goalClosedRow}</p> : null}
      <Button variant="primary" size="sm" icon="check" disabled={goalClosed} onClick={() => go("confirm")}>{a.confirm}<Where of={of} /></Button>
      <Button variant="secondary" size="sm" icon="link" onClick={() => go("link")}>{a.link}<Where of={of} /></Button>
      <Button variant="ghost" size="sm" icon="minus-circle" onClick={() => go("skip")}>{a.skip}<Where of={of} /></Button>
    </div>
  );
}

export function InstanceList({ data }: { data: DetailData }) {
  const { rule, rows } = data;
  const ruleId = rule.id;
  const [shown, setShown] = useState(HISTORY_PAGE);
  const [open, setOpen] = useState<Open>(null);
  const pending = rows.filter((o) => o.state === "forecast" || o.state === "pending");
  const resolved = rows.filter((o) => o.state !== "forecast" && o.state !== "pending");
  const visible = new Set([...pending, ...resolved.slice(0, shown)]);
  const left = resolved.length - shown;
  const d = copy.recurrences.detail;
  if (rows.length === 0) return null;
  const close = () => setOpen(null);
  return (
    <section className="flex flex-col gap-1">
      <h2 id={`instancias-${ruleId}`} className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">{d.instances}</h2>
      <ul aria-labelledby={`instancias-${ruleId}`} className="flex flex-col divide-y divide-border">
        {rows.filter((o) => visible.has(o)).map((o) => (
          <OccurrenceRow key={o.position} occurrence={o} actions={hasActions(o, data) ? <RowActions occurrence={o} data={data} onOpen={setOpen} /> : undefined} />
        ))}
      </ul>
      {left > 0 ? (
        <Button variant="ghost" className="self-start" onClick={() => setShown(shown + HISTORY_PAGE)}>{d.more(Math.min(HISTORY_PAGE, left), left)}</Button>
      ) : null}
      {open?.sheet === "confirm" ? <ConfirmSheet key={`c${open.target.position}`} target={open.target} today={data.today} members={data.members} onClose={close} /> : null}
      {open?.sheet === "link" ? <LinkSheet key={`l${open.target.position}`} target={open.target} onClose={close} /> : null}
      {open?.sheet === "skip" ? <SkipSheet key={`s${open.target.position}`} target={open.target} onClose={close} /> : null}
    </section>
  );
}
