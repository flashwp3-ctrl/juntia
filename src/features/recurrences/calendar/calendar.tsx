"use client";
// 007 PR B2 · T087 · El calendario de lo previsto (07·6; FR-040–FR-044; P-6). Una lista por fecha, sin cuadrícula: en móvil, los
// días en columna con las flechas de mes y las acciones de la fila elegida debajo de ella; desde 1024, la lista ancha a la
// izquierda y el panel «Instancia seleccionada» a la derecha. Los dos meses (FR-041) llevan cada uno su total b2 (Q15 (b)), que es
// lo único con cifra agregada: la lista no suma nada. Confirmar, vincular y omitir abren las hojas de A2b con la misma regla que
// el detalle (FR-043); una instancia fijada en otra versión se resuelve en su detalle (FR-012a). En Yo, lo de la pareja va en una
// línea aparte, con su recuento y el cambio a Nosotros, nunca sumado (FR-050; P2 (a)).
// Verificación por agentes (15 dic 2026): como en 07·6a, cada mes lleva bajo su título el resumen por estado (M1b), y cada fila,
// bajo el nombre, su tipo: «Ingreso habitual», «Solo tú lo ves» en un aporte y, para el lector de pantalla, «Gasto» (M1). La
// fecha ya la dice el encabezado del día; el nombre accesible de la fila la dice una sola vez (B10).
import Link from "next/link";
import { useState } from "react";
import { useOptionalContextChoice } from "@/components/shell/context-selector";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy/es";
import { monthTitle, shortDate } from "@/lib/format";
import { countByState } from "@/domain/recurrences/state";
import { shiftMonth } from "@/domain/transactions";
import { ConfirmSheet } from "../confirm-sheet";
import { ForecastAmount } from "../forecast-amount";
import { LinkSheet } from "../link-sheet";
import type { DetailData, OccurrenceTarget } from "../model";
import { ActivityLink, Chip, OccurrenceStateBadge } from "../occurrence-row";
import { SkipSheet } from "../skip-sheet";
import { byDate, calendarHref, itemKey, type CalendarItem, type CalendarMonth } from "./calendar-model";
import { ExpenseTotalCard } from "./expense-total-card";

const c = copy.recurrences.calendar;
const a = copy.recurrences.occurrence.actions;
type Open = { sheet: "confirm" | "link" | "skip"; target: OccurrenceTarget } | null;
type Props = { context: "me" | "us"; first: string; months: CalendarMonth[]; today: string; members: DetailData["members"] };

/** «Dom 1 nov». */
function dayTitle(date: string) {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return `${copy.dates.weekdays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]!.slice(0, 3)} ${shortDate(date)}`;
}

/** «7 de 24 · 10 nov», o solo la fecha sin N (C-5: «cuota» nunca va en el indicador). */
function meta(item: CalendarItem, date: string) {
  const { total, position } = item.view;
  return total !== null ? <>{date} · <span>{copy.recurrences.position(position, total)}</span></> : date;
}

/** M1: el tipo de la fila. El ingreso y el aporte se ven (07·6a); el gasto, que el comp deja sin línea, solo se oye. */
function KindLine({ item }: { item: CalendarItem }) {
  const { view } = item;
  const k = c.kindLine;
  const position = view.total !== null ? copy.recurrences.position(view.position, view.total) : null;
  const sep = position ? " · " : "";
  if (view.kind === "income") return <>{position}{sep}{k.income[view.incomeType ?? "none"]}</>;
  if (view.kind === "goal_contribution") return <>{position}{sep}<span className="sr-only">{k.goal_contribution} · </span>{k.onlyYou}</>;
  return <>{position}<span className="sr-only">{sep}{k.expense}</span></>;
}

/** B1: lo que dice la fila además de su tipo: la condición, que volvió a por confirmar, o qué es «Omitida». */
function Notes({ item }: { item: CalendarItem }) {
  const { view } = item;
  const line = "text-[0.8125rem] text-ink-secondary";
  return (
    <>
      {view.condition ? <span className={line}>{copy.recurrences.detail.condition(view.condition)}</span> : null}
      {view.reopened && view.state === "pending" ? <span className={line}>{copy.recurrences.detail.reopenedRow}</span> : null}
      {view.state === "skipped" ? <span className={line}>{c.skippedRow}</span> : null}
    </>
  );
}

function Actions({ item, onOpen }: { item: CalendarItem; onOpen: (open: NonNullable<Open>) => void }) {
  const when = shortDate(item.view.plannedDate);
  const of = c.of(item.view.name ?? "", when);
  const ruleHref = `/plan/recurrentes/${item.view.ruleId}`;
  const seeRule = (
    <Link href={ruleHref} className="inline-flex min-h-10 items-center gap-1 text-[length:var(--label-m-size)] font-semibold text-ink underline-offset-2 hover:underline">
      {c.seeRule}<AppIcon name="caret-right" size={14} />
    </Link>
  );
  const target = item.target;
  if (!target) {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-[0.8125rem] text-ink-secondary">{c.inDetail}</p>
        {seeRule}
      </div>
    );
  }
  const go = (sheet: NonNullable<Open>["sheet"]) => onOpen({ sheet, target });
  const where = <>{" "}<span className="sr-only">{of}</span></>;
  // B1: «Por confirmar» en una fecha que ya llegó no dice si se pagó; la línea lo describe sin suponerlo (DEC-R17).
  const help = item.view.state === "pending" && !item.view.reopened ? c.pendingHelp[item.view.kind] : null;
  return (
    <div className="flex flex-col gap-2">
      {help ? <p className="text-[0.8125rem] text-ink-secondary">{help}</p> : null}
      <div role="group" aria-label={`${a.label} ${of}`} className="flex flex-wrap items-center gap-2">
        {item.goalClosed ? <p className="basis-full text-[0.8125rem] text-ink-secondary">{copy.recurrences.lifecycle.goalClosedRow}</p> : null}
        <Button variant="primary" size="sm" icon="check" disabled={item.goalClosed} onClick={() => go("confirm")}>{a.confirm}{where}</Button>
        <Button variant="secondary" size="sm" icon="link" onClick={() => go("link")}>{a.link}{where}</Button>
        <Button variant="ghost" size="sm" icon="minus-circle" onClick={() => go("skip")}>{a.skip}{where}</Button>
      </div>
      {seeRule}
    </div>
  );
}

/** `label`: en una fila que se elige, el comienzo de su nombre accesible (WCAG 2.5.3, como «Por confirmar» en #160). */
function Body({ item, label }: { item: CalendarItem; label?: string }) {
  const { view } = item;
  const notFact = view.state === "forecast" || view.state === "pending";
  return (
    <span className="flex w-full items-start gap-3 text-left">
      <Chip occurrence={view} />
      <span className="flex min-w-0 flex-1 flex-col">
        {/* Sin aria-label, el nombre sale del contenido: empieza con «{nombre} · {fecha}» (oculto), que contiene el nombre visible,
            y el nombre visible no se lee dos veces. Después, lo demás que se ve: N y tipo (M1), importe y estado. La fecha no se
            repite en la fila: la dice el encabezado del día (07·6a; B10). */}
        {label ? <><span className="sr-only">{label}</span>{" "}</> : null}
        <span aria-hidden={label ? true : undefined} className="truncate text-[0.9375rem] font-semibold text-ink">{view.name}</span>
        <span data-kind-line="" className="text-[0.8125rem] text-ink-secondary tabular-nums"><KindLine item={item} /></span>
        <Notes item={item} />
      </span>
      <span className="flex max-w-[45%] shrink-0 flex-col items-end gap-1 text-right">
        <ForecastAmount amount={view.amount} conditional={view.condition !== null} className={`text-[0.9375rem] font-semibold ${notFact ? "text-ink-secondary" : "text-ink"}`} />
        <OccurrenceStateBadge state={view.state} />
      </span>
    </span>
  );
}

function Row({ item, selected, onChoose, onOpen }: { item: CalendarItem; selected: boolean; onChoose: () => void; onOpen: (open: NonNullable<Open>) => void }) {
  const { view } = item;
  const notFact = view.state === "forecast" || view.state === "pending";
  return (
    <li data-forecast={notFact ? "true" : "false"} data-state={view.state} className="flex flex-col gap-2.5 py-1">
      {/* Gate de #161 (color-contrast): la elegida se marca con un contorno, no con bg-sunken, para que la fecha y el importe en
          tinta secundaria sigan sobre el fondo de la lista (≥ 4,5:1 en claro y en oscuro). */}
      {item.actionable ? (
        <button type="button" aria-pressed={selected} onClick={onChoose}
          className={`-mx-2 flex min-h-[60px] items-start rounded-[var(--radius-md)] px-2 py-[10px] ring-inset ${selected ? "ring-2 ring-border-emphasis" : "hover:ring-1 hover:ring-border"}`}>
          <Body item={item} label={c.choose(view.name ?? "", shortDate(view.plannedDate))} />
        </button>
      ) : (
        <div className="flex min-h-[60px] flex-col gap-1 py-[10px]">
          <Body item={item} />
          {view.activityHref ? (
            <ActivityLink href={view.activityHref} of={c.of(view.name ?? "", shortDate(view.plannedDate))}
              className="ml-[52px] inline-flex min-h-6 items-center self-start text-[0.8125rem] font-semibold text-ink underline underline-offset-2" />
          ) : null}
        </div>
      )}
      {/* Móvil: las acciones de la fila elegida, debajo de ella. Desde 1024 viven en el panel. */}
      {selected ? <div className="pb-2 pl-[52px] lg:hidden">{<Actions item={item} onOpen={onOpen} />}</div> : null}
    </li>
  );
}

function Month({ context, month, selected, onChoose, onOpen }: {
  context: "me" | "us"; month: CalendarMonth; selected: string | null; onChoose: (key: string) => void; onOpen: (open: NonNullable<Open>) => void;
}) {
  const id = `mes-${month.month}`;
  const app = useOptionalContextChoice();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-[length:var(--title-s-size,1.125rem)] font-semibold text-ink">{monthTitle(month.month)}</h2>
        {/* M1b (07·6a): el resumen por estado, solo recuentos; un mes sin instancias no lo lleva (lo dice su vacío). */}
        {month.items.length > 0 ? <p className="text-[0.8125rem] text-ink-secondary tabular-nums">{c.summary(countByState(month.items.map((i) => i.view.state)))}</p> : null}
      </div>
      {month.total ? <ExpenseTotalCard context={context} month={month.month} total={month.total} /> : null}
      {context === "me" && month.couple ? (
        <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-ink-secondary">
          <span>{c.couple(month.couple)}</span>
          <button type="button" onClick={() => app?.choose("us")} className="inline-flex min-h-10 items-center font-semibold text-ink underline underline-offset-2">{c.seeUs}</button>
        </p>
      ) : null}
      {month.items.length === 0 ? (
        <p className="text-[length:var(--body-s-size)] text-ink-secondary">{context === "me" ? c.emptyMe : c.emptyUs}</p>
      ) : (
        byDate(month.items).map((day) => (
          <div key={day.date} className="flex flex-col">
            <h3 className="pt-2 text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">{dayTitle(day.date)}</h3>
            <ul className="flex flex-col divide-y divide-border">
              {day.items.map((item) => (
                <Row key={itemKey(item)} item={item} selected={selected === itemKey(item)} onChoose={() => onChoose(itemKey(item))} onOpen={onOpen} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function Panel({ item, onOpen }: { item: CalendarItem | null; onOpen: (open: NonNullable<Open>) => void }) {
  return (
    <section aria-label={c.selected} className="hidden flex-col gap-3 self-start rounded-[var(--radius-xl)] bg-raised p-5 shadow-raised lg:sticky lg:top-6 lg:flex">
      <p aria-hidden="true" className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">{c.selected}</p>
      {item ? (
        <>
          <div className="flex flex-col gap-1">
            <p className="text-[length:var(--title-s-size,1.125rem)] font-semibold text-ink">{item.view.name}</p>
            <p className="text-[0.8125rem] text-ink-secondary tabular-nums">{meta(item, c.plannedOn(shortDate(item.view.plannedDate)))}</p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <ForecastAmount amount={item.view.amount} conditional={item.view.condition !== null} className="text-[1.25rem] font-semibold text-ink" />
            <OccurrenceStateBadge state={item.view.state} />
          </div>
          <Actions item={item} onOpen={onOpen} />
        </>
      ) : null}
    </section>
  );
}

export function Calendar({ context, first, months, today, members }: Props) {
  const actionable = months.flatMap((m) => m.items).filter((i) => i.actionable);
  const [chosen, setChosen] = useState<string | null>(null);
  const [open, setOpen] = useState<Open>(null);
  // La elegida, si sigue en la vista; si no (otro mes, ya resuelta), la primera que se puede resolver.
  const selectedItem = actionable.find((i) => itemKey(i) === chosen) ?? actionable[0] ?? null;
  const selected = selectedItem ? itemKey(selectedItem) : null;
  const close = () => setOpen(null);
  const arrow = "grid size-10 place-items-center rounded-[13px] bg-raised text-ink shadow-raised hover:bg-sunken";
  return (
    // V3 de Alejandro (17 dic 2026): sin relleno arriba, la fila del mes tocaba el segmentado «Calendario | Recurrentes». El de
    // la vista hermana (la lista, RecurrencesLayout), también en el esqueleto.
    <div data-calendar="" className="flex flex-col gap-5 pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:pt-6">
      <div className="flex flex-col gap-6 rounded-[var(--radius-xl)] lg:bg-raised lg:p-6 lg:shadow-raised">
        <div className="flex items-center justify-between gap-3">
          <Link href={calendarHref(shiftMonth(first, -1))} aria-label={c.prev} className={arrow}><AppIcon name="caret-left" size={18} /></Link>
          <p aria-hidden="true" className="text-[length:var(--label-m-size)] font-semibold text-ink-secondary">
            {monthTitle(months[0]?.month ?? first)} · {monthTitle(months[1]?.month ?? shiftMonth(first, 1))}
          </p>
          <Link href={calendarHref(shiftMonth(first, 1))} aria-label={c.next} className={arrow}><AppIcon name="caret-right" size={18} /></Link>
        </div>
        {months.map((m) => (
          <Month key={m.month} context={context} month={m} selected={selected} onChoose={setChosen} onOpen={setOpen} />
        ))}
      </div>
      <Panel item={selectedItem} onOpen={setOpen} />
      {open?.sheet === "confirm" ? <ConfirmSheet key={`c${open.target.ruleId}${open.target.position}`} target={open.target} today={today} members={members} onClose={close} /> : null}
      {open?.sheet === "link" ? <LinkSheet key={`l${open.target.ruleId}${open.target.position}`} target={open.target} onClose={close} /> : null}
      {open?.sheet === "skip" ? <SkipSheet key={`s${open.target.ruleId}${open.target.position}`} target={open.target} onClose={close} /> : null}
    </div>
  );
}
