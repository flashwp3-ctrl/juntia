"use client";
// 008 PR B · T048, T051, T053, T059 (contracts/ui.md, «Vista de Yo», «Vista de Nosotros», «Meses»; comps 08·4–08·7). Las piezas
// de la vista: el mes con sus flechas e insignia (D-11), la base (FR-052a), «Sin asignar» con la nota de D-9 y el asignado de
// más en tono neutro (D-10), la intención de Nosotros (D-15; US3.1), los destinos con asignado y ejecutado (D-4..D-7) y las
// notas fijas (D-21). Ninguna cifra se calcula aquí: lo ejecutado y «Pagado con meta» llegan de `destinations` (F173-6), y
// «Sin asignar» sale del dominio (ADR-021 §4.7).
import Link from "next/link";
import { useId, type ReactNode, type Ref } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import type { UsUnassigned } from "@/domain/distribution";
import type { DistributionScreen, DistributionShownAs } from "@/lib/db/distribution";
import { copy } from "@/lib/copy/es";
import { pesos, shortDate } from "@/lib/format";
import { DISTRIBUTION_PATH, monthLong } from "./distribution-states";
import { horizonMonths, lowerMonth, money, monthBadge, monthKind, monthNavigation, monthParam, monthYear, partnerOf, type MonthBadge } from "./model";

const c = copy.distribution;
export const editHref = (context: "me" | "us", month: string) => `${DISTRIBUTION_PATH}/editar?contexto=${context}&mes=${monthParam(month)}`;
const monthHref = (month: string) => `${DISTRIBUTION_PATH}?mes=${monthParam(month)}`;

/** «−$300.000» con el signo menos tipográfico (D-6). */
export const signed = (minor: bigint) => (minor < 0n ? `−${money(-minor)}` : money(minor));

export const cardClass = "rounded-[var(--radius-lg)] bg-raised p-4 shadow-raised";
const label = "text-[length:var(--label-s-size)] font-semibold tracking-[0.02em] text-ink-secondary uppercase";
const figure = "font-serif text-[1.75rem] leading-[1.1] font-medium tracking-[-0.01em] text-ink tabular-nums";

// --- El mes y sus flechas -------------------------------------------------------------------------------------------------
const badgeTone: Record<MonthBadge["kind"], { icon: AppIconName; tone: string }> = {
  current: { icon: "calendar-check", tone: "bg-saving-subtle text-saving" },
  standing: { icon: "equals", tone: "bg-sunken text-ink" },
  adjustment: { icon: "pencil-simple", tone: "bg-warning-subtle text-ink" },
  past: { icon: "lock-simple", tone: "bg-sunken text-ink" },
  none: { icon: "circle-dashed", tone: "bg-sunken text-ink" },
  last: { icon: "flag", tone: "bg-sunken text-ink" },
};

export function MonthBadgeChip({ badge }: { badge: MonthBadge }) {
  const look = badgeTone[badge.kind];
  return (
    <span className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-[length:var(--label-s-size)] font-semibold ${look.tone}`}>
      <AppIcon name={look.icon} weight="bold" size={14} />
      {badge.text}
    </span>
  );
}

const arrow = "grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)] bg-raised text-ink shadow-raised hover:bg-sunken";
const arrowOff = "grid size-11 shrink-0 cursor-not-allowed place-items-center rounded-[var(--radius-md)] bg-sunken text-ink-secondary";

/** `headingRef`: al llegar tras guardar, el foco va al mes (focus-on-arrival); `describedBy`, el aviso de lo guardado. */
export function MonthBar({ screen, headingRef, describedBy }: { screen: DistributionScreen; headingRef?: Ref<HTMLHeadingElement>; describedBy?: string }) {
  const nav = monthNavigation(screen);
  const reasonId = useId();
  const badge = monthBadge(screen);
  const last = nav.next === null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        {nav.previous ? (
          <Link href={monthHref(nav.previous)} aria-label={c.month.previous(monthLong(nav.previous))} className={arrow}><AppIcon name="caret-left" weight="bold" size={18} /></Link>
        ) : (
          <button type="button" aria-disabled="true" aria-label={c.month.previousNone} title={c.month.firstReason} className={arrowOff}><AppIcon name="caret-left" weight="bold" size={18} /></button>
        )}
        <div className="flex min-w-0 flex-col items-center gap-1 text-center">
          <h2 ref={headingRef} tabIndex={-1} aria-describedby={describedBy} className="font-serif text-[length:var(--title-l-size)] leading-[1.15] font-medium text-ink outline-none focus-visible:outline-[length:var(--border-focus)] focus-visible:outline-offset-4 focus-visible:outline-focus focus-visible:outline-solid">{monthYear(screen.month)}</h2>
          <MonthBadgeChip badge={badge} />
        </div>
        {nav.next ? (
          <Link href={monthHref(nav.next)} aria-label={c.month.next(monthLong(nav.next))} className={arrow}><AppIcon name="caret-right" weight="bold" size={18} /></Link>
        ) : (
          <button type="button" aria-disabled="true" aria-label={c.month.nextNone} aria-describedby={reasonId} className={arrowOff}><AppIcon name="caret-right" weight="bold" size={18} /></button>
        )}
      </div>
      {last ? <p id={reasonId} className="text-center text-[length:var(--body-s-size)] text-ink-secondary">{c.month.lastReason(monthLong(screen.month))}</p> : null}
    </div>
  );
}

/** A 1440, los meses del horizonte (D-11), con el actual marcado. */
export function MonthList({ screen }: { screen: DistributionScreen }) {
  const months = horizonMonths(screen);
  return (
    <nav aria-label={c.month.list} className="hidden lg:block">
      <h2 className={`${label} pb-2`}>{c.month.list}</h2>
      <ul className="flex flex-col gap-0.5">
        {months.map((month) => {
          const current = month === screen.month;
          return (
            <li key={month}>
              <Link href={monthHref(month)} aria-current={current ? "page" : undefined}
                className={`flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius-md)] px-3 text-[length:var(--body-s-size)] ${current ? "bg-saving-subtle font-semibold text-ink" : "text-ink-secondary hover:bg-sunken hover:text-ink"}`}>
                <span>{monthYear(month)}</span>
                {month === screen.current_month ? <span className="text-[length:var(--label-s-size)] font-semibold text-saving">{c.badge.current.split(" · ")[0]}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// --- Base y «Sin asignar» -------------------------------------------------------------------------------------------------
export function Region({ title, children, className = cardClass, tag }: { title: string; children: ReactNode; className?: string; tag?: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 id={id} className={label}>{title}</h3>
        {tag}
      </div>
      {children}
    </section>
  );
}

const privateTag = (
  <span className="inline-flex items-center gap-1 text-[length:var(--label-s-size)] font-medium text-ink-secondary"><AppIcon name="lock-simple" weight="bold" size={13} />{c.privateNote}</span>
);

export function BaseCard({ screen }: { screen: DistributionScreen }) {
  const rule = screen.rule;
  if (!rule || screen.context !== "me") return null;
  const { base } = rule;
  if (base.state === "none" || base.amount_minor === null) {
    return (
      <section className={`${cardClass} flex flex-col gap-1.5 border-[length:var(--border-strong)] border-dashed border-border bg-transparent shadow-none`}>
        <h3 className="text-[length:var(--body-m-size)] font-semibold text-ink">{c.base.none.title}</h3>
        <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.base.none.body}</p>
      </section>
    );
  }
  const written = base.written_on ? shortDate(base.written_on) : null;
  const ownAdjustment = rule.kind === "adjustment" && base.state === "own";
  const title = base.state === "inherited" ? c.base.inherited : ownAdjustment ? c.base.own(lowerMonth(screen.month)) : c.base.current;
  return (
    <Region title={title} tag={ownAdjustment ? <span className="rounded-full bg-sunken px-2 py-0.5 text-[length:var(--label-s-size)] font-semibold text-ink">{c.base.ownTag}</span> : privateTag}>
      <p className={figure}>{money(base.amount_minor)}</p>
      {written ? <p className="text-[length:var(--body-s-size)] text-ink-secondary">{base.state === "inherited" ? c.base.writtenInherited(written) : c.base.written(written)}</p> : null}
    </Region>
  );
}

/** «Sin asignar» de Yo (D-9, D-10): nulo sin base; en cero, «Todo repartido»; negativo, asignado de más en tono neutro. */
export function UnassignedMe({ amount }: { amount: bigint | null }) {
  if (amount === null) return null;
  if (amount < 0n) return <OverCard text={c.unassigned.over.me(money(-amount))} />;
  if (amount === 0n) return <DoneCard text={c.unassigned.done.me} />;
  return (
    <Region title={c.unassigned.label}>
      <p data-unassigned="" className={figure}>{money(amount)}</p>
      <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.unassigned.noteMe}</p>
    </Region>
  );
}

export function UnassignedUs({ result, partnerName }: { result: UsUnassigned; partnerName: string }) {
  if (result.state === "no_figures") {
    return (
      <section className={`${cardClass} flex flex-col gap-1.5`}>
        <h3 className="text-[length:var(--body-m-size)] font-semibold text-ink">{c.unassigned.noFigures.title}</h3>
        <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.unassigned.noFigures.body}</p>
      </section>
    );
  }
  if (result.amountMinor < 0n) return <OverCard text={c.unassigned.over.us(money(-result.amountMinor))} />;
  const partial = result.partial ? (result.missing.includes("me") ? c.unassigned.partialMe(partnerName) : c.unassigned.partialPartner(partnerName)) : null;
  if (result.amountMinor === 0n && !partial) return <DoneCard text={c.unassigned.done.us} />;
  return (
    <Region title={partial ? c.unassigned.partialLabel : c.unassigned.label}>
      <p data-unassigned="" className={figure}>{money(result.amountMinor)}</p>
      {partial ? <p className="text-[length:var(--body-s-size)] font-medium text-pretty text-ink">{partial}</p> : null}
      <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.unassigned.noteUs}</p>
    </Region>
  );
}

function OverCard({ text }: { text: string }) {
  return (
    <section data-unassigned="over" className={`${cardClass} flex flex-col gap-1.5 bg-warning-subtle shadow-none`}>
      <h3 className="inline-flex items-center gap-1.5 text-[length:var(--body-m-size)] font-semibold text-ink"><AppIcon name="info" weight="fill" size={18} className="text-ink-secondary" />{c.unassigned.over.title}</h3>
      <p className="text-[length:var(--body-m-size)] font-medium text-ink tabular-nums">{text}</p>
      <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.unassigned.over.note}</p>
    </section>
  );
}
function DoneCard({ text }: { text: string }) {
  return (
    <section data-unassigned="done" className={`${cardClass} flex flex-col gap-1.5 bg-saving-subtle shadow-none`}>
      <h3 className="inline-flex items-center gap-1.5 text-[length:var(--body-m-size)] font-semibold text-ink"><AppIcon name="check-circle" weight="fill" size={18} className="text-saving" />{c.unassigned.done.title}</h3>
      <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{text}</p>
    </section>
  );
}

// --- Intención de Nosotros (D-15; US3.1; C-3) -----------------------------------------------------------------------------
export function IntentionCard({ screen }: { screen: DistributionScreen }) {
  const figures = screen.figures ?? [];
  const mine = figures.find((f) => f.person === "me");
  const partner = figures.find((f) => f.person === "partner");
  const name = partnerOf(screen) ?? "";
  const month = lowerMonth(screen.month);
  const line = (title: string, none: string, amount: string | null | undefined, help: string) => (
    <div className="flex flex-col gap-0.5 border-t border-border pt-2.5 first-of-type:border-t-0 first-of-type:pt-0">
      {amount === null || amount === undefined ? (
        <p className="text-[length:var(--body-m-size)] font-medium text-ink">{none}</p>
      ) : (
        <>
          <p className="text-[length:var(--body-s-size)] text-ink-secondary">{title}</p>
          <p className="font-serif text-[1.375rem] leading-[1.15] font-medium text-ink tabular-nums">{money(amount)}</p>
        </>
      )}
      <p className="text-[length:var(--label-s-size)] text-ink-secondary">{help}</p>
    </div>
  );
  return (
    <Region title={c.intention.tag}>
      <div className="flex flex-col gap-2.5">
        {line(c.intention.mine, c.intention.mineNone(month), mine?.amount_minor, c.intention.mineHelp)}
        {line(c.intention.partner(name), c.intention.partnerNone(name, month), partner?.amount_minor, c.intention.partnerHelp(name))}
      </div>
    </Region>
  );
}

// --- Destinos (D-4..D-7; FR-036, FR-056) ----------------------------------------------------------------------------------
type Row = DistributionScreen["destinations"][number];
const rowIcon: Record<DistributionShownAs, AppIconName> = {
  day_to_day: "basket", commitments: "arrows-clockwise", provisions: "umbrella", goals: "flag", shared: "users", other: "dots-three-circle",
};

function Bar({ assigned, executed }: { assigned: bigint; executed: bigint }) {
  const over = executed > assigned;
  const share = assigned === 0n || executed <= 0n ? 0 : over ? 100 : Number((executed * 1000n) / assigned) / 10;
  return (
    <span role="img" aria-label={c.destinations.bar(money(assigned), signed(executed))} className="relative block h-2 overflow-hidden rounded-full bg-track">
      <span className="absolute inset-y-0 left-0 rounded-full bg-saving" style={{ width: `${share}%` }} />
      {over ? (
        <span data-over="" className="absolute inset-0 rounded-full bg-[repeating-linear-gradient(135deg,var(--color-pending)_0_5px,transparent_5px_9px)] opacity-80" />
      ) : null}
    </span>
  );
}

function Amounts({ row, context }: { row: Row; context: "me" | "us" }) {
  const assigned = row.assigned_minor === null ? null : BigInt(row.assigned_minor);
  const executed = row.executed_minor === null ? null : BigInt(row.executed_minor);
  const paid = row.paid_with_goal_minor === null ? null : BigInt(row.paid_with_goal_minor);
  const other = row.shown_as === "other";
  const cell = "flex min-w-0 flex-col gap-0.5";
  const value = "text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums [overflow-wrap:anywhere]";
  return (
    <div className="flex flex-col gap-2">
      {/* Dos columnas mientras quepan; con el texto al 200 % o un importe largo, una debajo de la otra (T066). */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
        <div className={cell}>
          <span className="text-[length:var(--label-s-size)] text-ink-secondary">{c.destinations.assigned}</span>
          {assigned === null ? <span className="text-[length:var(--body-s-size)] font-medium text-ink-secondary">{c.destinations.noAllocation}</span> : <span className={value}>{money(assigned)}</span>}
        </div>
        {other ? (
          <div className={cell}><span className="text-[length:var(--label-s-size)] text-ink-secondary">&nbsp;</span><span className="text-[length:var(--body-s-size)] font-medium text-ink-secondary">{c.destinations.noExecute}</span></div>
        ) : executed === null ? null : (
          <div className={cell}>
            <span className="text-[length:var(--label-s-size)] text-ink-secondary">{c.destinations.executed}</span>
            {executed < 0n ? (
              <span role="img" className={`${value} inline-flex items-center gap-1`} aria-label={`${c.destinations.executed}: ${c.destinations.minus(`${pesos({ amountMinor: -executed, currency: "COP" })} pesos`)}`}>
                {/* role="img": un aria-label en un span sin rol no se anuncia de forma fiable (axe aria-prohibited-attr, verificación por agentes 15 dic 2026); D-6 mantiene «menos … pesos» en el aria-label. */}
                <AppIcon name="minus-circle" weight="bold" size={16} className="text-ink-secondary" />
                <span aria-hidden="true">{signed(executed)}</span>
              </span>
            ) : executed === 0n && !(paid !== null && paid > 0n) ? (
              <span className="text-[length:var(--body-s-size)] font-medium text-ink-secondary">{c.destinations.noMovements}</span>
            ) : <span className={value}>{money(executed)}</span>}
          </div>
        )}
      </div>
      {assigned !== null && executed !== null && !other ? <Bar assigned={assigned} executed={executed} /> : null}
      {executed !== null && assigned !== null && executed > assigned && !other ? (
        <p className="text-[length:var(--body-s-size)] font-medium text-ink">{c.destinations.over(money(executed - assigned))}</p>
      ) : null}
      {executed !== null && executed < 0n ? <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{context === "me" ? c.destinations.negative : c.destinations.negativeUs}</p> : null}
      {paid !== null && paid > 0n ? (
        <p className="flex flex-wrap items-baseline gap-x-1.5 text-[length:var(--body-s-size)] text-ink-secondary">
          <span className="font-medium text-ink">{c.destinations.paidWithGoal(money(paid))}</span>
          <span>{context === "me" ? c.destinations.paidWithGoalNote : c.destinations.paidWithGoalNoteUs}</span>
        </p>
      ) : null}
    </div>
  );
}

function Destination({ name, icon, tag, row, context, children }: { name: string; icon: AppIconName; tag?: string; row?: Row; context: "me" | "us"; children?: ReactNode }) {
  const id = useId();
  return (
    <li aria-labelledby={id} className="flex flex-col gap-3 border-b border-border py-4 last:border-b-0">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-sunken text-ink-secondary"><AppIcon name={icon} weight="duotone" size={22} /></span>
        <span id={id} className="min-w-0 flex-1 text-[length:var(--body-m-size)] font-semibold text-pretty [overflow-wrap:anywhere] text-ink">{name}</span>
        {tag ? <span className="shrink-0 rounded-full bg-sunken px-2 py-0.5 text-[length:var(--label-s-size)] font-semibold text-ink">{tag}</span> : null}
      </div>
      {row ? <Amounts row={row} context={context} /> : null}
      {children}
    </li>
  );
}

function GoalItem({ row, screen, tag }: { row: Row; screen: DistributionScreen; tag: string }) {
  const id = useId();
  const goal = screen.goals.find((g) => g.id === row.goal_id);
  const provisionWithoutDate = row.shown_as === "provisions" && goal && !goal.has_target_month;
  return (
    <li aria-labelledby={id} className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <span id={id} className="min-w-0 text-[length:var(--body-s-size)] font-semibold text-pretty [overflow-wrap:anywhere] text-ink">{goal?.name ?? ""}</span>
        <span className="shrink-0 text-[length:var(--label-s-size)] font-semibold text-ink-secondary">{tag}</span>
      </div>
      {goal && !goal.active ? <p className="text-[length:var(--label-s-size)] font-medium text-ink-secondary">{c.destinations.inactive}</p> : null}
      {provisionWithoutDate ? <p className="inline-flex items-center gap-1 text-[length:var(--label-s-size)] font-medium text-ink-secondary"><AppIcon name="info" weight="bold" size={13} />{c.destinations.noDate}</p> : null}
      <Amounts row={row} context={screen.context} />
    </li>
  );
}

/** La lista de destinos en el orden de 08·4; provisiones y metas agrupan sus metas. */
export function Destinations({ screen }: { screen: DistributionScreen }) {
  const rows = screen.destinations;
  const one = (shownAs: DistributionShownAs) => rows.find((r) => r.shown_as === shownAs);
  const goalsOf = (shownAs: "provisions" | "goals") => rows.filter((r) => r.shown_as === shownAs);
  const names = c.destinations.names;
  const ctx = screen.context;
  const items: ReactNode[] = [];
  for (const shownAs of ["day_to_day", "commitments"] as const) {
    const row = one(shownAs);
    if (row) items.push(<Destination key={shownAs} name={names[shownAs]} icon={rowIcon[shownAs]} row={row} context={ctx} />);
  }
  for (const shownAs of ["provisions", "goals"] as const) {
    const list = goalsOf(shownAs);
    if (list.length === 0) continue;
    items.push(
      <Destination key={shownAs} name={names[shownAs]} icon={rowIcon[shownAs]} context={ctx}>
        <ul className="flex flex-col gap-2">
          {list.map((row) => <GoalItem key={row.goal_id} row={row} screen={screen} tag={shownAs === "provisions" ? c.destinations.tags.provision : c.destinations.tags.goal} />)}
        </ul>
      </Destination>,
    );
  }
  const shared = one("shared");
  if (shared) items.push(<Destination key="shared" name={names.shared} icon={rowIcon.shared} tag={c.destinations.tags.shared} row={shared} context={ctx} />);
  rows.filter((r) => r.shown_as === "other").forEach((row, i) => {
    items.push(<Destination key={`other-${i}`} name={row.label ?? names.other} icon={rowIcon.other} tag={c.destinations.tags.other} row={row} context={ctx} />);
  });
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="destinos" className="flex flex-col">
      <h2 id="destinos" className={label}>{ctx === "me" ? c.destinations.title : c.destinations.titleUs}</h2>
      <ul className="flex flex-col">{items}</ul>
      {monthKind(screen) !== "future" ? (
        <Link href="/plan/recurrentes/por-confirmar" className="mt-1 inline-flex min-h-11 items-center gap-1.5 self-start text-[length:var(--body-s-size)] font-semibold text-ink underline decoration-border-emphasis underline-offset-4 hover:decoration-ink">
          {c.destinations.pending}<AppIcon name="caret-right" weight="bold" size={14} />
        </Link>
      ) : null}
    </section>
  );
}

/** «Cómo se lee esta vista» (D-21): las notas fijas, plegadas. */
export function ReadingNotes() {
  return (
    <details className="group rounded-[var(--radius-lg)] bg-sunken px-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[length:var(--body-s-size)] font-semibold text-ink">
        <span className="inline-flex items-center gap-2"><AppIcon name="info" weight="bold" size={16} className="text-ink-secondary" />{c.notes.title}</span>
        <span className="inline-flex items-center gap-1 text-[length:var(--label-s-size)] text-ink">{c.notes.count(c.notes.items.length)}<AppIcon name="caret-down" weight="bold" size={14} className="motion-safe:transition-transform group-open:rotate-180" /></span>
      </summary>
      <ul className="flex list-disc flex-col gap-1.5 pb-4 pl-5 text-[length:var(--body-s-size)] text-pretty text-ink">
        {c.notes.items.map((note) => <li key={note}>{note}</li>)}
      </ul>
    </details>
  );
}

