"use client";
// 011 PR B · T021 a T023, T025 y T028 (US1, US2, US3, US5, US7; comps 11·1a a 11·1i; FR-010 a FR-035, FR-044, FR-072).
// «Entra y sale» de un mes: lo que ya pasó (registrado hasta hoy) y, al lado, lo que está por confirmar. Ninguna cifra de
// esta sección combina las dos cosas, ni lo propio con «tu parte de lo de Nosotros», ni las cuotas de la tabla de un crédito
// con «Sale», ni los compromisos con fin entre sí (ADR-024 §3). Un abono a un crédito y un aporte a una meta van fuera de
// «Entró» y «Salió», en su propia fila. La diferencia de lo real es una frase con su alcance, sin color de alerta (P-2).
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { ExitState } from "@/components/shell/provisional-state";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { cop, dateLabel } from "@/features/credits/format";
import { creditPath } from "@/features/credits/paths";
import { useOptionalAnnotate } from "@/features/expenses/annotate-provider";
import { copy } from "@/lib/copy/es";
import { monthName, shortDate } from "@/lib/format";
import { addMonths } from "@/domain/cash-flow";
import { Apart, B2Table, body, cardClass, Dashed, KeyValue, Line, Mark, meta, Note, overline, Pane, Subhead, textLink } from "./flow-ui";
import type { CommitmentModel, FlowModel, ForecastModel, Frequency, InstanceRow, MovementRow, RealModel, SplitLabel } from "./model";

const c = copy.cashFlow;
const ACTIVITY = "/actividad";
const RECURRING = "/plan/recurrentes";

const joinNames = (names: readonly string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`);
const dot = (parts: readonly (string | null | false | undefined)[]) => parts.filter(Boolean).join(" · ");
const upper = (text: string) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);
const title = (month: string) => upper(monthName(month));

function splitText(split: SplitLabel | null): string | null {
  if (split === null) return null;
  if (split.mode === "equal") return c.split.equal;
  if (split.mode === "percent" && split.percents && split.percents.length === 2) return c.split.percent(split.percents[0], split.percents[1]);
  return c.split.amount;
}

function frequencyText(f: Frequency | null): string | null {
  if (f === null) return null;
  if (f.unit === "once") return c.frequency.once;
  if (f.unit === "day") return c.frequency.day(f.interval);
  if (f.unit === "week") return c.frequency.week(f.interval);
  if (f.unit === "semimonth") return c.frequency.semimonth(f.semimonthDays);
  return c.frequency.month(f.interval, f.refDay);
}

// ---------------------------------------------------------------------------------------------------------------------
// Las listas cortas (movimientos e instancias): a 1440 abiertas; a 390, detrás de un botón (11·1a).
// ---------------------------------------------------------------------------------------------------------------------
function Disclosure({ count, show, hide, title, children, link }: { count: number; show: (n: number) => string; hide: string; title: string; children: ReactNode; link: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="hidden lg:block"><Subhead>{title}</Subhead></div>
      <Button variant="ghost" size="sm" icon="caret-down" aria-expanded={open} aria-controls={id} className="self-start lg:hidden" onClick={() => setOpen((v) => !v)}>
        {open ? hide : show(count)}
      </Button>
      <ul id={id} className={`${open ? "flex" : "hidden"} flex-col lg:flex`} aria-label={title}>{children}</ul>
      {link}
    </div>
  );
}

function Row({ date, title, detail, amount, forecast = false, marker }: { date: string; title: string; detail?: string | null; amount: ReactNode; forecast?: boolean; marker?: ReactNode }) {
  return (
    <li className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border py-2 last:border-b-0">
      <span className="text-[0.75rem] font-medium text-ink">{shortDate(date)}</span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[0.875rem] font-medium break-words text-ink">{title}</span>
        {detail ? <span className={meta}>{detail}</span> : null}
        {marker}
      </span>
      <span className={`text-right text-[0.875rem] whitespace-nowrap tabular-nums ${forecast ? "font-medium text-ink-secondary" : "font-semibold text-ink"}`}>{amount}</span>
    </li>
  );
}

function movementDetail(m: MovementRow): string | null {
  return upper(dot([
    m.installment ? c.real.installment(m.installment.position, m.installment.count) : null,
    m.fromRecurrence && !m.installment ? c.real.fromRecurrence : null,
    m.payer ? c.real.paidBy(m.payer) : null,
    splitText(m.split),
  ])) || null;
}

function MovementList({ rows, monthLabel }: { rows: readonly MovementRow[]; monthLabel: string }) {
  if (rows.length === 0) return null;
  return (
    <Disclosure count={rows.length} show={c.real.showMovements} hide={c.real.hideMovements} title={c.real.movements(monthLabel)}
      link={<Link href={ACTIVITY} className={textLink}>{c.real.seeActivity}<AppIcon name="caret-right" weight="bold" size={14} /></Link>}>
      {rows.map((m) => <Row key={m.id} date={m.date} title={m.concept} detail={movementDetail(m)} amount={`${m.type === "income" ? "+" : ""}${cop(m.amount)}`} />)}
    </Disclosure>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// «Ya pasó»: lo registrado del mes (hasta hoy en el mes en curso).
// ---------------------------------------------------------------------------------------------------------------------
function RealPane({ model, real }: { model: FlowModel; real: RealModel }) {
  const us = model.context === "us";
  const label = monthName(model.month);
  const lead = model.kind === "current" ? c.real.body[model.context].current(label) : c.real.body[model.context].past(label);
  const incomeDetail = us ? c.real.noSharedNote : real.incomeCount > 0 ? c.real.incomeDetail(real.incomeCount, joinNames(real.incomeNames)) : null;
  const expenseDetail = real.expenseCount === 0 ? null : us ? c.real.expenseDetail.us(real.expenseCount, real.expenseNames[0] ?? null) : c.real.expenseDetail.me(real.expenseCount);
  const goalDetail = (rows: RealModel["contributions"]["items"], phrase: (g: string, a: string | null, d: string) => string) =>
    rows.map((g) => phrase(g.goalName, us ? g.author : null, shortDate(g.date))).join(" · ");
  return (
    <Pane kind="real" icon="check-circle" title={c.real.title} mark={<Mark kind="registered">{c.tags.registered}</Mark>} lead={lead}>
      <div className="flex flex-col">
        <Line icon="arrow-down-left" title={c.real.income} amount={real.income} none={us && real.noSharedIncome ? c.real.noShared : c.real.none} detail={incomeDetail} />
        <Line icon="out" title={c.real.expenses} amount={real.expenses} none={c.real.none} detail={expenseDetail} />
      </div>
      {real.difference ? (
        <div className="flex items-start gap-2.5 rounded-[14px] bg-raised px-3.5 py-3 text-[0.875rem] leading-[1.45] text-pretty text-ink">
          <AppIcon name="equals" weight="bold" size={18} className="mt-px shrink-0" />
          <span>
            <b className="font-semibold">{c.real.difference.scope} </b>
            {real.difference.direction === "even" ? c.real.difference.even : (
              <>{c.real.difference[real.difference.direction][0]}<b className="font-semibold tabular-nums">{cop(real.difference.amount)}</b>{c.real.difference[real.difference.direction][1]}</>
            )}
          </span>
        </div>
      ) : (
        // V-M2: por qué no hay diferencia, en vez de callarlo.
        <p className="flex items-start gap-2.5 rounded-[14px] bg-raised px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-pretty text-ink">
          <AppIcon name="equals" weight="bold" size={18} className="mt-px shrink-0" />
          <span>{us ? c.real.difference.noneUs : c.real.difference.noneMe}</span>
        </p>
      )}
      <Subhead>{c.real.outside}</Subhead>
      <div className="flex flex-col">
        <Line icon="hand-coins" title={c.real.prepayments.title} amount={real.prepayments.total} none={c.real.prepayments.none}
          detail={real.prepayments.total === null ? c.real.prepayments.note : real.prepayments.items.map((p) => c.real.prepayments.item(p.creditName, us ? p.author : null, shortDate(p.date))).join(" · ")} />
        <Line icon="flag-banner" title={c.real.contributions.title} amount={real.contributions.total} none={c.real.contributions.none}
          detail={real.contributions.total === null ? null : goalDetail(real.contributions.items, c.real.contributions.item)} />
        {real.withdrawals.total !== null ? (
          <Line icon="arrow-down-left" title={c.real.withdrawals.title} amount={real.withdrawals.total} detail={goalDetail(real.withdrawals.items, c.real.withdrawals.item)} />
        ) : null}
      </div>
      {model.kind === "current" && model.futureDated.length > 0 ? (
        <>
          <Subhead>{c.real.futureDated.title}</Subhead>
          <p className={body}>{c.real.futureDated.body}</p>
          <ul className="flex flex-col">{model.futureDated.map((m) => <Row key={m.id} date={m.date} title={m.concept} detail={movementDetail(m)} amount={`${m.type === "income" ? "+" : ""}${cop(m.amount)}`} forecast />)}</ul>
        </>
      ) : null}
      <MovementList rows={real.movements} monthLabel={label} />
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// «Por confirmar»: lo previsto que queda del mes en curso, o un mes futuro entero.
// ---------------------------------------------------------------------------------------------------------------------
function instanceDetail(i: InstanceRow): string | null {
  const kind = i.kind === "income" ? (i.conditional ? c.forecast.instance.conditional : c.forecast.instance.income)
    : i.kind === "goal_contribution" ? c.forecast.instance.contribution(i.goalName) : null;
  const every = i.frequency && !(i.frequency.unit === "month" && i.frequency.interval === 1) ? frequencyText({ ...i.frequency, refDay: null }) : null;
  const text = dot([kind, i.unlinkedCredit ? c.forecast.instance.unlinkedCredit : null, every, i.payer ? c.forecast.instance.paidBy(i.payer) : null, splitText(i.split)]);
  return text ? upper(text) : null;
}

function instanceAmount(i: InstanceRow): ReactNode {
  if (i.conditional) return <span className="text-[0.8125rem] italic">{c.forecast.instance.noSum}</span>;
  if (i.amount.kind === "unknown") return <span className="text-[0.8125rem] italic">{c.forecast.unknownAmount}</span>;
  const sign = i.kind === "income" ? "+" : "";
  if (i.amount.kind === "range") return `${sign}${c.forecast.range(cop(i.amount.min), cop(i.amount.max))}`;
  return `${sign}${cop(i.amount.amount)}`;
}

/** DB-B1: una instancia cuya fecha ya llegó y sigue sin resolver se ve pendiente; una posterior a hoy, futura. */
function PendingMarker({ instance, today }: { instance: InstanceRow; today: string }) {
  if (!instance.pending) return null;
  return (
    <span className="mt-0.5 inline-flex items-center gap-1 self-start text-[0.75rem] font-semibold text-ink" data-pending="true">
      <AppIcon name="hourglass-medium" weight="bold" size={13} />
      {instance.date === today ? c.forecast.instance.pendingToday : c.forecast.instance.pendingSince(shortDate(instance.date))}
    </span>
  );
}

function ForecastLines({ model, fc }: { model: FlowModel; fc: ForecastModel }) {
  const us = model.context === "us";
  return (
    <div className="flex flex-col">
      {fc.income ? (
        <Line icon="arrow-down-left" title={c.forecast.income} forecast detail={fc.incomeItems.length > 0 ? fc.incomeItems.map((i) => `${i.name} · ${shortDate(i.date)}`).join(" · ") : null}>
          <B2Table value={fc.income} />
          {fc.income.conditional.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-[14px] px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--color-border-strong)]">
              <span className={overline}>{c.tags.apart}</span>
              {fc.income.conditional.map((i) => (
                <div key={i.key} className="flex items-start justify-between gap-2">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[0.8125rem] font-semibold text-ink">{c.forecast.conditional(i.name)}</span>
                    <span className={meta}>{dot([i.conditionText ? `«${i.conditionText}»` : null, shortDate(i.date)])}</span>
                  </span>
                  <span className="text-[0.9375rem] font-medium whitespace-nowrap text-ink-secondary tabular-nums">
                    {i.amount.kind === "fixed" ? cop(i.amount.amount) : i.amount.kind === "range" ? c.forecast.range(cop(i.amount.min), cop(i.amount.max)) : c.forecast.unknownAmount}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </Line>
      ) : (
        <Line icon="arrow-down-left" title={c.forecast.income} none={c.forecast.noShared} detail={c.forecast.noSharedNote} forecast />
      )}
      <Line icon="out" title={c.forecast.expenses} forecast detail={us ? c.forecast.expensesDetail.us(joinNames(fc.expenseNames)) : c.forecast.expensesDetail.me}>
        <B2Table value={fc.expenses} />
        {fc.expenses.unknown.length > 0 ? (
          <span className={meta}>{c.forecast.unknownExpenses}: {joinNames(fc.expenses.unknown.map((i) => i.name))}</span>
        ) : null}
      </Line>
      {fc.table.items.length > 0 ? (
        <Line icon="table" title={c.forecast.table.title} amount={fc.table.total} forecast detail={c.forecast.table.note}>
          {fc.table.items.map((t) => (
            <div key={t.key} className="flex flex-col gap-2">
              <span className={meta}>
                <b className="font-semibold text-ink">{t.creditName}</b> · {c.forecast.table.item(t.n, t.termMonths, shortDate(t.dueDate))}
                {fc.table.items.length > 1 ? <> · <span className="tabular-nums">{cop(t.amount)}</span></> : null}
              </span>
              {t.possibleDouble ? (
                <div className="flex items-start gap-2.5 rounded-[14px] bg-raised px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-pretty text-ink">
                  <AppIcon name="copy" weight="bold" size={18} className="mt-px shrink-0" />
                  <span className="flex flex-col gap-1">
                    <span>
                      <b className="font-semibold">{c.forecast.possibleDouble.title}</b>{" "}
                      {t.possibleDouble.ruleName ? c.forecast.possibleDouble.named[model.context](t.possibleDouble.ruleName) : c.forecast.possibleDouble.unnamed[model.context]}
                    </span>
                    <Link href={creditPath(t.creditId)} className={textLink}>{c.forecast.possibleDouble.action}<AppIcon name="caret-right" weight="bold" size={14} /></Link>
                  </span>
                </div>
              ) : null}
            </div>
          ))}
        </Line>
      ) : null}
      {fc.scheduled && fc.scheduled.items.length > 0 ? (
        <Line icon="flag-banner" title={c.forecast.scheduled.title} amount={fc.scheduled.total} forecast
          detail={fc.scheduled.items.map((i) => c.forecast.scheduled.item(i.goalName ?? i.name, shortDate(i.date))).join(" · ")} />
      ) : null}
    </div>
  );
}

function InstanceList({ model, fc }: { model: FlowModel; fc: ForecastModel }) {
  // Los aportes programados ya tienen su fila arriba (11·1a): la lista no los repite.
  const instances = fc.instances.filter((i) => i.kind !== "goal_contribution");
  if (instances.length === 0) return null;
  return (
    <Disclosure count={instances.length} show={c.forecast.showInstances} hide={c.forecast.hideInstances} title={c.forecast.instances}
      link={<Link href={RECURRING} className={textLink}>{c.forecast.seeRecurrences}<AppIcon name="caret-right" weight="bold" size={14} /></Link>}>
      {instances.map((i) => (
        <Row key={i.key} date={i.date} title={i.name} detail={instanceDetail(i)} amount={instanceAmount(i)} forecast marker={<PendingMarker instance={i} today={model.today} />} />
      ))}
    </Disclosure>
  );
}

function ForecastPane({ model, fc }: { model: FlowModel; fc: ForecastModel }) {
  const label = monthName(model.month);
  const future = model.kind === "future";
  const lead = future ? c.forecast.body.future(label.charAt(0).toUpperCase() + label.slice(1)) : c.forecast.body[model.context](label);
  return (
    <Pane kind="forecast" icon="clock" title={future ? c.forecast.futureTitle(label) : c.forecast.title} mark={<Mark kind="forecast">{c.tags.forecast}</Mark>} lead={lead}>
      {fc.nothing ? (
        <Dashed icon="calendar-blank"><span>{future ? c.forecast.nothingFuture(label) : c.forecast.nothingLeft(label)}</span></Dashed>
      ) : <ForecastLines model={model} fc={fc} />}
      {fc.paidRule.map((w) => (
        <Note key={w.creditId}>
          <span>{c.forecast.paidRule(w.creditName, w.ruleName)}</span>
          <Link href={creditPath(w.creditId)} className={textLink}>{c.forecast.seeCredit}<AppIcon name="caret-right" weight="bold" size={14} /></Link>
        </Note>
      ))}
      {model.context === "us" && fc.scheduled === null && !fc.nothing ? <p className="flex items-start gap-1.5 text-[0.75rem] leading-[1.4] text-ink-secondary"><AppIcon name="info" weight="bold" size={14} className="mt-px shrink-0" />{c.forecast.scheduled.usNote}</p> : null}
      <InstanceList model={model} fc={fc} />
    </Pane>
  );
}

/** Un mes pasado: aquí solo va lo registrado; lo que quedó sin confirmar se cuenta, sin importes, y no se mueve. */
function PastPane({ model }: { model: FlowModel }) {
  const label = monthName(model.month);
  const next = monthName(addMonths(model.month, 1));
  const n = model.pastUnresolvedCount ?? 0;
  return (
    <Pane kind="forecast" icon="clock" title={c.forecast.title} lead={<span className="text-ink">{c.forecast.body.past(label.charAt(0).toUpperCase() + label.slice(1), next)}</span>}>
      <Dashed icon="hourglass-medium">
        <span className="font-semibold">{n > 0 ? c.forecast.pastCount(n, label) : c.forecast.pastNone(label)}</span>
        {n > 0 ? <Link href={RECURRING} className={textLink}>{c.forecast.seeRecurrences}<AppIcon name="caret-right" weight="bold" size={14} /></Link> : null}
      </Dashed>
    </Pane>
  );
}

/** Un mes futuro, a la derecha: los vencimientos y lo registrado con fecha de ese mes, que se lista y no suma. */
function FutureSide({ model }: { model: FlowModel }) {
  const label = monthName(model.month);
  return (
    <div className="flex flex-col gap-4">
      {model.futureDated.length > 0 ? (
        <section className="flex flex-col gap-2" aria-label={c.forecast.registeredTitle(label)}>
          <Subhead>{c.forecast.registeredTitle(label)}</Subhead>
          <ul className="flex flex-col">{model.futureDated.map((m) => <Row key={m.id} date={m.date} title={m.concept} detail={movementDetail(m)} amount={`${m.type === "income" ? "+" : ""}${cop(m.amount)}`} forecast />)}</ul>
        </section>
      ) : (
        <Dashed icon="note-pencil"><span>{c.forecast.registeredNone[model.context](label)}</span></Dashed>
      )}
    </div>
  );
}

function Maturities({ model }: { model: FlowModel }) {
  if (model.maturities.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {model.maturities.map((m) => (
        <Note key={m.itemId} icon="calendar-check">
          <span><b className="font-semibold">{c.forecast.maturity.title(m.name, dateLabel(m.date))}</b> {c.forecast.maturity.body}</span>
        </Note>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// C-15 · Compromisos con fin: una línea por compromiso, desde este mes, sin total. Lo pasado sin resolver va aparte.
// ---------------------------------------------------------------------------------------------------------------------
/** V-M5: quién paga (o «Privado»), las cuotas con su día y «estimada» si es un rango, como en 11·1f y 11·1g. */
function commitmentMeta(l: CommitmentModel, context: "me" | "us"): string {
  const every = frequencyText(l.frequency);
  const count = l.occurrenceCount ? (every ? c.commitments.countEvery(l.occurrenceCount, every) : c.commitments.count(l.occurrenceCount)) : every;
  const estimated = l.remaining.range !== null ? c.commitments.estimated : null;
  return upper(context === "me" ? dot([c.commitments.private, count, estimated]) : dot([count, l.payer ? c.commitments.payer(l.payer) : null, splitText(l.split), estimated]));
}

function Commitments({ lines, context }: { lines: readonly CommitmentModel[]; context: "me" | "us" }) {
  const id = useId();
  if (lines.length === 0) return null;
  const past = lines.flatMap((l) => l.pastUnresolved.map((p) => ({ ...p, name: l.name, ruleId: l.ruleId, count: l.occurrenceCount })));
  return (
    <section aria-labelledby={id} className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-ink">
          <AppIcon name="flag-checkered" weight="bold" size={22} />
          <h3 id={id} className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.commitments.title}</h3>
        </span>
        <Mark kind="forecast">{c.tags.forecast}</Mark>
      </div>
      <p className={body}>{c.commitments.body}</p>
      <ul className="flex flex-col gap-3">
        {lines.map((l) => (
          <li key={l.ruleId} className="flex flex-col gap-3 rounded-[18px] p-3.5 shadow-[inset_0_0_0_1.5px_var(--color-border-strong)]">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-category-home-bg text-category-home-fg"><AppIcon name="calendar-check" weight="duotone" size={21} /></span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[0.9375rem] font-semibold break-words text-ink">{l.name}</span>
                <span className={meta}>{commitmentMeta(l, context)}</span>
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[0.8125rem] font-semibold text-ink">{l.remainingCount > 0 ? c.commitments.remaining(l.remainingCount) : c.commitments.noneRemaining}</span>
              {l.remainingCount > 0 ? (
                l.remaining.range === null && l.remaining.fixed !== null ? (
                  <span className="text-[1.625rem] leading-[1.1] font-medium tracking-[-0.02em] text-ink tabular-nums">{cop(l.remaining.fixed)}</span>
                ) : l.remaining.fixed === null && l.remaining.range !== null ? (
                  <span className="text-[1.625rem] leading-[1.1] font-medium tracking-[-0.02em] text-ink tabular-nums">{c.commitments.between(cop(l.remaining.range.min), cop(l.remaining.range.max))}</span>
                ) : <B2Table value={l.remaining} />
              ) : null}
              {l.last ? <span className={meta}>{c.commitments.last(dateLabel(l.last.plannedDate))}</span> : null}
            </div>
          </li>
        ))}
      </ul>
      {past.length > 0 ? (
        <div className="flex flex-col gap-2.5 rounded-[16px] border-[1.5px] border-dashed border-border-emphasis px-3.5 py-3">
          <span className={overline}>{c.commitments.past}</span>
          {past.map((p) => (
            <div key={`${p.ruleId}#${p.position}`} className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-col gap-0.5">
                <span className="text-[0.8125rem] font-semibold text-ink">{c.commitments.pastItem(p.name, p.position, p.count)}</span>
                <span className={meta}>{c.commitments.planned(dateLabel(p.plannedDate))}</span>
              </span>
              <Link href={RECURRING} className={textLink}>{c.forecast.seeRecurrences}<AppIcon name="caret-right" weight="bold" size={14} /></Link>
            </div>
          ))}
        </div>
      ) : null}
      <p className="flex items-start gap-1.5 text-[0.75rem] leading-[1.4] text-ink-secondary"><AppIcon name="info" weight="bold" size={14} className="mt-px shrink-0" />{c.commitments.note[context]}</p>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// C-2 · Tu parte de lo de Nosotros: aparte, punteada, nunca sumada a lo tuyo.
// ---------------------------------------------------------------------------------------------------------------------
/** V-M11: en Yo va siempre, también en meses pasados y futuros; sin nada, «Nada registrado» o «Nada por confirmar». La cifra
 * va arriba y su rótulo debajo (11·1a). */
function YourShare({ model }: { model: FlowModel }) {
  if (model.context !== "me") return null;
  const share = model.yourShare;
  const nothing = (text: string) => <span className="text-base font-medium text-ink italic">{text}</span>;
  const real = share?.real ?? null;
  const fc = share?.forecast ?? null;
  const realNote = model.kind === "future" ? c.yourShare.notStarted(title(model.month)) : c.yourShare.expenses;
  return (
    <Apart title={c.yourShare.title} lead={c.yourShare.body.month}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <KeyValue label={c.yourShare.real} note={real?.expenses != null ? undefined : realNote}>
          {real === null || (real.expenses === null && real.contributions === null) ? nothing(c.yourShare.nothingReal) : (
            <span className="flex flex-col gap-1.5">
              {real.expenses !== null ? <span className="flex flex-col"><b className="text-[1.125rem] font-semibold text-ink tabular-nums">{cop(real.expenses)}</b><small className="text-[0.75rem] text-ink">{c.yourShare.expenses}</small></span> : null}
              {real.contributions !== null ? <span className="flex flex-col"><b className="text-[1.125rem] font-semibold text-ink tabular-nums">{cop(real.contributions)}</b><small className="text-[0.75rem] text-ink">{c.yourShare.contributions}</small></span> : null}
            </span>
          )}
        </KeyValue>
        {model.kind === "past" ? null : (
          <KeyValue label={c.yourShare.forecast} forecast>
            {fc === null ? nothing(c.yourShare.nothingForecast) : (
              <>
                <B2Table value={fc.expenses} />
                {fc.tableInstallments !== null ? <span className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2"><small className="text-[0.75rem] text-ink-secondary">{c.yourShare.table}</small><b className="text-base font-medium text-ink">{cop(fc.tableInstallments)}</b></span> : null}
                {fc.scheduledContributions !== null ? <span className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2"><small className="text-[0.75rem] text-ink-secondary">{c.yourShare.scheduled}</small><b className="text-base font-medium text-ink">{cop(fc.scheduledContributions)}</b></span> : null}
              </>
            )}
          </KeyValue>
        )}
      </div>
    </Apart>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// 11·1i · El vacío: qué es Flujo y los dos caminos (Anotar y Recurrentes). Flujo solo lee.
// Vacíos añadidos (pasada visual del 16 dic 2026; decisión de los fundadores, «Inclúyelos también»): SUSTITUYE lo que dibujaba el comp
// aprobado 11·1i (ficha de 56 con radio 18, tarjeta y dos botones) por la regla general de los vacíos (handoff: ficha de 88
// y texto útil; una sola acción): el estado vacío común (ExitState), sin tarjeta, con «Anotar un movimiento», la primera del
// comp y la que empieza el flujo, como única acción principal, y «Crear una recurrencia» como enlace de texto secundario.
// El copy es el mismo; el ícono, el mismo `arrows-left-right` girado del comp.
// ---------------------------------------------------------------------------------------------------------------------
function EmptyMonth({ context }: { context: "me" | "us" }) {
  const annotate = useOptionalAnnotate();
  return (
    <div data-flow-empty="">
      <ExitState icon="arrows-left-right" iconClassName="rotate-90" title={c.empty.title} description={c.empty.body[context]}
        actions={<>
          {annotate ? <Button icon="plus" onClick={(e) => annotate.openFrom(e.currentTarget)}>{c.empty.annotate}</Button> : null}
          <Link href={RECURRING} className={textLink}><AppIcon name="repeat" weight="bold" size={16} />{c.empty.recurrence}</Link>
        </>}
        note={<p className="mx-auto flex max-w-[320px] items-start gap-1.5 text-[0.75rem] leading-[1.4] text-ink lg:mx-0 lg:max-w-none"><AppIcon name="info" weight="bold" size={14} className="mt-px shrink-0" />{c.empty.readOnly}</p>} />
    </div>
  );
}

/** «Entra y sale»: los dos bloques lado a lado a 1440 y uno encima del otro a 390; debajo, los compromisos y tu parte. */
export function MonthSection({ model }: { model: FlowModel }) {
  if (model.empty) return <EmptyMonth context={model.context} />;
  const fc = model.forecast;
  if (model.kind === "future") {
    return (
      <div className="flex flex-col gap-5 lg:gap-6">
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
          {fc ? <ForecastPane model={model} fc={fc} /> : null}
          <div className="flex flex-col gap-5 lg:gap-6"><Maturities model={model} /><FutureSide model={model} /><YourShare model={model} /></div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        {model.real ? <RealPane model={model} real={model.real} /> : null}
        {model.kind === "past" ? <PastPane model={model} /> : (
          <div className="flex flex-col gap-5 lg:gap-6">
            <Maturities model={model} />
            {fc ? <ForecastPane model={model} fc={fc} /> : null}
            <Commitments lines={model.commitments} context={model.context} />
          </div>
        )}
      </div>
      <YourShare model={model} />
    </div>
  );
}

