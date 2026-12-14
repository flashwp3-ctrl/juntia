"use client";
// 012 PR B Â· T021, T022 y T026 a T029 (comp 12Â·1; FR-020 a FR-024, FR-040, FR-050, FR-051, FR-070 a FR-083, FR-100,
// FR-101, FR-102). La secciÃ³n Â«BaseÂ»: horizonte, avisos, la cifra principal con la marca Â«ProyectadoÂ», la grÃ¡fica con su
// tabla, los supuestos a la vista sin abrir nada, el mes a mes, lo que entra y sale, las metas, los crÃ©ditos, lo que queda
// fuera del horizonte y Â«tu parteÂ» aparte. En Nosotros no hay saldo: solo lo compartido y el supuesto de que las cuotas se
// pagan desde el Yo de cada uno. Nada de esto suma lo propio con lo de Nosotros.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/ui/app-icon";
import type { Alert, Amount } from "@/domain/projections";
import { cop, dateLabel } from "@/features/credits/format";
import { copy } from "@/lib/copy/es";
import { monthName, monthTitle } from "@/lib/format";
import { ProjectionChart, type ChartSeries } from "./chart";
import type { GoalView, LineView, MonthView, ProjectionScreen, ProjectionView, YourShareView } from "./model";
import { HORIZON_SHORTCUTS, monthAt, projectionsHref } from "./paths";
import { AlertNote, body, cardClass, Figure, Mark, meta, Note, overline } from "./ui";

const c = copy.projections;
const GROUP = { on_demand: c.assumptions.startGroups.on_demand, term: c.assumptions.startGroups.term, restricted: c.assumptions.startGroups.restricted };

const monthsText = (n: number) => c.horizon.months(n);
const amountText = (a: Amount) => (a.kind === "fixed" ? cop(a.amount) : c.chart.range(cop(a.min), cop(a.max)));

/** Los avisos descriptivos de la proyecciÃ³n, solo dentro de la ruta (FR-070). Sin color de alarma. */
function Alerts({ alerts, view, screen }: { alerts: readonly Alert[]; view: ProjectionView; screen: ProjectionScreen }) {
  if (alerts.length === 0) return null;
  const rule = (id: string) => screen.catalog.rules.find((r) => r.id === id)?.name ?? c.line.fallbackRule;
  const credit = (id: string) => screen.catalog.credits.find((r) => r.id === id)?.name ?? c.line.fallbackCredit;
  const month = (m: string) => monthTitle(m);
  return (
    <section aria-labelledby="projection-alerts" className="flex flex-col gap-2">
      <h2 id="projection-alerts" className={overline}>{c.alerts.title}</h2>
      <ul className="flex flex-col gap-2">
        {alerts.map((a, i) => {
          switch (a.code) {
            case "balance_below_zero": {
              const text = a.edge === "low" ? c.alerts.belowZeroLow(month(a.month)) : a.edge === "high" ? c.alerts.belowZeroHigh(month(a.month)) : c.alerts.belowZero(month(a.month));
              return <AlertNote key={i} icon="chart-line-up">{text}</AlertNote>;
            }
            case "earmarked_exceeds_balance": return <AlertNote key={i} icon="piggy-bank">{c.alerts.earmarked(month(a.month))}</AlertNote>;
            case "several_one_off_expenses": return <AlertNote key={i} icon="calendar-blank">{c.alerts.several(month(a.month))}</AlertNote>;
            case "no_other_expenses": return <AlertNote key={i} icon="receipt">{c.alerts.noOther}</AlertNote>;
            case "no_start_point": return <AlertNote key={i} icon="bank">{c.alerts.noStart}</AlertNote>;
            case "stale_start_point": return <AlertNote key={i} icon="clock">{c.alerts.stale(a.count, a.of)}</AlertNote>;
            case "unmarked_installments": return <AlertNote key={i} icon="house-line">{c.alerts.unmarked(rule(a.ruleId), a.count)}</AlertNote>;
            case "mark_not_fixed": return <AlertNote key={i} icon="prohibit">{c.alerts.markNotFixed(rule(a.ruleId))}</AlertNote>;
            case "prepayment_clipped": return <AlertNote key={i} icon="arrow-line-down">{c.alerts.clipped(credit(a.creditId), cop(a.requested), cop(a.applied))}</AlertNote>;
          }
          return null;
        })}
      </ul>
      <span className="sr-only">{view.context === "us" ? c.base.lead.us : c.base.lead.me}</span>
    </section>
  );
}

/** El selector de horizonte: 3, 6, 12, 36 y 60 meses, y Â«Otro mesÂ» (1 a 60). Cambia la URL y el servidor relee. */
export function HorizonSelector({ screen }: { screen: ProjectionScreen }) {
  const section = screen.section;
  const router = useRouter();
  return (
    <section aria-labelledby="projection-horizon" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="projection-horizon" className={overline}>{c.horizon.label}</h2>
        <span className="text-[0.75rem] text-ink-secondary">{c.horizon.until(monthTitle(monthAt(screen.today, screen.horizonMonths - 1)))}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {HORIZON_SHORTCUTS.map((n) => {
          const active = screen.horizonMonths === n;
          return (
            <Link key={n} href={projectionsHref({ section, months: n })} aria-current={active ? "true" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-3.5 text-[0.8125rem] font-semibold ${active ? "bg-ink text-canvas" : "bg-raised text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] hover:bg-sunken"}`}>
              {monthsText(n)}
            </Link>
          );
        })}
        <label className="inline-flex min-h-11 items-center gap-2 rounded-full bg-raised px-3 text-[0.8125rem] font-semibold text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)]">
          <span className="sr-only">{c.horizon.other}</span>
          <select value={HORIZON_SHORTCUTS.includes(screen.horizonMonths as 3) ? "" : screen.horizonMonths}
            onChange={(e) => { if (e.target.value) router.push(projectionsHref({ section, months: Number(e.target.value) })); }}
            className="min-h-11 bg-transparent text-[0.8125rem] font-semibold text-ink outline-none">
            <option value="">{c.horizon.other}</option>
            {Array.from({ length: 60 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{monthsText(n)}</option>)}
          </select>
        </label>
      </div>
      <p className={meta}>{c.horizon.note}</p>
    </section>
  );
}

function BandLine({ low, high }: { low: bigint; high: bigint }) {
  return low === high ? <>{cop(low)}</> : <>{c.chart.range(cop(low), cop(high))}</>;
}

function MonthRow({ m, screen }: { m: MonthView; screen: ProjectionScreen }) {
  return (
    <details className="group rounded-[14px] bg-raised px-3.5 py-2.5">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-[0.8125rem] [&::-webkit-details-marker]:hidden">
        <span className="font-semibold text-ink">{monthTitle(m.month)}</span>
        <span className="flex items-center gap-3 text-[0.75rem] text-ink-secondary">
          {m.balance ? <span>Saldo <b className="text-ink tabular-nums"><BandLine low={m.balance.low} high={m.balance.high} /></b></span> : null}
          {m.netWorth ? <span>Patrimonio <b className="text-ink tabular-nums"><BandLine low={m.netWorth.low} high={m.netWorth.high} /></b></span> : null}
          <AppIcon name="caret-down" weight="bold" size={14} className="transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 pt-2 text-[0.8125rem]">
        {m.balance ? <><dt className="text-ink-secondary">Saldo</dt><dd className="text-right text-ink tabular-nums"><BandLine low={m.balance.low} high={m.balance.high} /></dd></> : null}
        {m.debtTotal !== null ? <><dt className="text-ink-secondary">Deudas</dt><dd className="text-right text-ink tabular-nums">{cop(m.debtTotal)}</dd></> : null}
        {m.netWorth ? <><dt className="text-ink-secondary">Patrimonio</dt><dd className="text-right text-ink tabular-nums"><BandLine low={m.netWorth.low} high={m.netWorth.high} /></dd></> : null}
        {m.earmarked !== null ? <><dt className="text-ink-secondary">Apartado para metas</dt><dd className="text-right text-ink tabular-nums">{cop(m.earmarked)}</dd></> : null}
      </dl>
      <Lines lines={m.lines} screen={screen} />
    </details>
  );
}

function Lines({ lines, screen }: { lines: readonly LineView[]; screen: ProjectionScreen }) {
  if (lines.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5 pt-2">
      {lines.map((l) => (
        <li key={l.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 border-t border-border pt-1.5 text-[0.8125rem] first:border-t-0 first:pt-0">
          <AppIcon name="arrow-down-left" weight="bold" size={14} className={`mt-0.5 shrink-0 text-ink-secondary ${l.direction === "in" ? "rotate-180" : ""}`} />
          <span className="flex min-w-0 flex-col">
            <span className="text-ink">{l.name}</span>
            {l.parts ? <span className="text-[0.75rem] text-pretty text-ink-secondary">{c.line.parts}: {l.parts.map((p) => `${p.name} ${amountText(p.amount)}`).join(" Â· ")}</span> : null}
          </span>
          <span className="text-right font-medium text-ink tabular-nums">{amountText(l.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

function GoalRow({ g }: { g: GoalView }) {
  const reached = g.alreadyReached ? c.base.goals.reachedAlready : g.reachedMonth ? c.base.goals.reached(monthTitle(g.reachedMonth)) : c.base.goals.notReached;
  return (
    <li className="flex flex-col gap-1 rounded-[14px] bg-raised px-3.5 py-3">
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-ink">{g.name}</span>
        {g.supposed ? <Mark kind="projected">{c.base.goals.supposed}</Mark> : null}
      </span>
      <span className={meta}>{c.base.goals.target(cop(g.target))}</span>
      <span className="text-[0.8125rem] text-ink">{reached}</span>
      {g.balances.length > 0 ? <span className={meta}>Al cierre del horizonte, con estos supuestos: {cop(g.balances[g.balances.length - 1]!)}</span> : null}
    </li>
  );
}

function YourShare({ share }: { share: YourShareView }) {
  return (
    <section aria-labelledby="projection-share" className="flex flex-col gap-3 rounded-[22px] border-[1.5px] border-dashed border-border-emphasis p-4">
      <span className={`flex items-center gap-2 ${overline} after:h-px after:flex-1 after:bg-border-emphasis after:content-['']`}>
        <AppIcon name="users-three" weight="bold" size={14} />{c.yourShare.tag}
      </span>
      <div className="flex flex-col gap-1">
        <h2 id="projection-share" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.yourShare.title}</h2>
        <p className={body}>{c.yourShare.lead}</p>
      </div>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 text-[0.8125rem]">
        {share.accounts.map((a) => <div key={a.group} className="contents"><dt className="text-ink-secondary">{c.yourShare.accounts} Â· {GROUP[a.group as keyof typeof GROUP] ?? a.group}</dt><dd className="text-right text-ink tabular-nums">{cop(a.amount)}</dd></div>)}
        {share.assets !== null ? <><dt className="text-ink-secondary">{c.yourShare.assets}</dt><dd className="text-right text-ink tabular-nums">{cop(share.assets)}</dd></> : null}
        {share.otherDebts !== null ? <><dt className="text-ink-secondary">{c.yourShare.otherDebts}</dt><dd className="text-right text-ink tabular-nums">{cop(share.otherDebts)}</dd></> : null}
        {share.credits.map((x) => <div key={x.name} className="contents"><dt className="text-ink-secondary">{c.yourShare.credits} Â· {x.name}</dt><dd className="text-right text-ink tabular-nums">{cop(x.mine)}</dd></div>)}
        {share.goalContributions !== null ? <><dt className="text-ink-secondary">{c.yourShare.goals}</dt><dd className="text-right text-ink tabular-nums">{cop(share.goalContributions)}</dd></> : null}
        {share.total !== null ? <><dt className="border-t border-border pt-1.5 font-semibold text-ink">{c.yourShare.total}</dt><dd className="border-t border-border pt-1.5 text-right font-semibold text-ink tabular-nums">{cop(share.total)}</dd></> : null}
      </dl>
      <p className={meta}>{c.yourShare.note}</p>
    </section>
  );
}

export function BaseSection({ screen, onAssumptions, onMark }: {
  screen: ProjectionScreen;
  onAssumptions: () => void;
  onMark: (option: ProjectionScreen["markOptions"][number]) => void;
}) {
  const p = screen.base;
  const me = screen.context === "me";
  const last = p.last;
  const a = p.assumptions;
  const share = last.yourShare;
  const other = a.otherExpenses;
  const first = p.months[0];
  const perYear = p.horizonMonths > 12;
  const years = new Map<string, MonthView>();
  for (const m of p.months) years.set(m.month.slice(0, 4), m);

  const series: ChartSeries[] = [];
  const balances = p.months.map((m) => m.balance);
  if (balances.some((b) => b !== null)) series.push({ id: "balance", label: c.chart.balance, kind: "line", shape: "circle", dash: "6 4", points: p.months.map((m) => ({ month: m.month, low: m.balance?.low ?? null, high: m.balance?.high ?? null, exact: false })) });
  if (p.months.some((m) => m.debtTotal !== null)) series.push({ id: "debts", label: c.chart.debts, kind: "line", shape: "square", dash: "2 3", points: p.months.map((m) => ({ month: m.month, low: m.debtTotal, high: m.debtTotal, exact: true })) });
  if (p.months.some((m) => m.netWorth !== null)) series.push({ id: "netWorth", label: c.chart.netWorth, kind: me ? "band" : "line", shape: "triangle", dash: "1 3", points: p.months.map((m) => ({ month: m.month, low: m.netWorth?.low ?? null, high: m.netWorth?.high ?? null, exact: m.netWorth?.low === m.netWorth?.high })) });

  const marks = screen.marks.map((m) => ({ ...m, item: screen.markOptions.find((o) => o.ruleId === m.ruleId)?.items.find((i) => i.id === m.itemId) ?? null, rule: screen.markOptions.find((o) => o.ruleId === m.ruleId) ?? null }));

  return (
    <div className="flex flex-col gap-6">
      <HorizonSelector screen={screen} />
      <Alerts alerts={p.alerts} view={p} screen={screen} />

      <section aria-labelledby="projection-main" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="projection-main" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.base.final.title(monthTitle(last.month))}</h2>
          <Mark kind="projected" />
        </div>
        {me ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Figure label={c.base.final.balance} band={last.balance} />
            <Figure label={c.base.final.debts} amount={last.debtTotal} />
            <Figure label={c.base.final.netWorth} band={last.netWorth} note={last.netWorth === null ? c.base.noStartPoint : undefined} />
            <Figure label={c.base.final.earmarked} amount={last.earmarked} />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Figure label={c.base.final.debts} amount={last.debtTotal} />
            <Figure label={c.base.final.netWorth} band={last.netWorth} />
            <Figure label={c.base.final.earmarked} amount={last.earmarked} />
          </div>
        )}
        {!me ? <Note icon="users">{c.base.us.noBalance}<span className={meta}>{c.base.us.pay}</span></Note> : null}
        {me && last.balance === null ? <Note icon="bank">{c.base.noStartPoint}</Note> : null}
      </section>

      <section aria-labelledby="projection-chart" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="projection-chart" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.chart.title}</h2>
          <Mark kind="projected" />
        </div>
        <ProjectionChart series={series} caption={`${c.chart.caption(monthTitle(last.month))}. ${c.mark.projected}.`} ariaLabel={c.chart.title} />
      </section>

      <section aria-labelledby="projection-assumptions" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="projection-assumptions" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.assumptions.title}</h2>
          <Mark kind="assumption" />
        </div>
        <p className={body}>{c.assumptions.lead}</p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[0.8125rem] leading-[1.45] text-pretty text-ink">
          <li>{c.assumptions.point}</li>
          <li>{c.assumptions.noInflation}</li>
          <li>{c.assumptions.monthly}</li>
          <li>{c.assumptions.estimated}</li>
          <li>{c.assumptions.marks}</li>
        </ul>
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-[0.8125rem]">
          <dt className="text-ink-secondary">{c.assumptions.startGroups.label}</dt>
          <dd className="text-right text-ink">{a.startGroups === null || a.startGroups.length === 0 ? c.assumptions.startGroups.none : a.startGroups.map((g) => GROUP[g]).join(" Â· ")}</dd>
          <dt className="text-ink-secondary">{c.assumptions.otherExpenses.label}</dt>
          <dd className="text-right text-ink">{other.kind === "none" ? c.assumptions.otherExpenses.none : other.kind === "fixed" ? c.assumptions.otherExpenses.fixed(cop(other.amount)) : c.assumptions.otherExpenses.range(cop(other.min), cop(other.max))}</dd>
          {me ? <><dt className="text-ink-secondary">{c.assumptions.partnerShare.label}</dt><dd className="text-right text-ink">{a.includePartnerShare === true ? c.assumptions.partnerShare.included : c.assumptions.partnerShare.excluded}</dd></> : null}
          <dt className="text-ink-secondary">{c.assumptions.defaultHorizon}</dt>
          <dd className="text-right text-ink">{monthsText(screen.defaultHorizonMonths)}</dd>
        </dl>
        {!me ? <p className={meta}>{c.assumptions.usPay}</p> : null}
        {screen.assumptions ? <p className={meta}>{c.assumptions.declaredBy(screen.assumptions.author === "me" ? screen.names.me : screen.names.partner, dateLabel(screen.assumptions.declaredOn))}</p> : null}
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={onAssumptions} className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] bg-raised px-3.5 text-[0.8125rem] font-semibold text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] hover:bg-sunken">
            <AppIcon name="sliders-horizontal" weight="bold" size={16} />{screen.assumptions ? c.assumptions.edit : c.assumptions.declare}
          </button>
        </div>
      </section>

      <section aria-labelledby="projection-monthly" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="projection-monthly" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.base.monthly}</h2>
          <Mark kind="projected" />
        </div>
        {perYear ? (
          <div className="flex flex-col gap-2">
            {[...years.entries()].map(([year, m]) => (
              <div key={year} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-[14px] bg-raised px-3.5 py-2.5 text-[0.8125rem]">
                <span className="font-semibold text-ink">{year}</span>
                <span className="flex flex-wrap justify-end gap-x-3 text-[0.75rem] text-ink-secondary">
                  {m.balance ? <span>Saldo <b className="text-ink tabular-nums"><BandLine low={m.balance.low} high={m.balance.high} /></b></span> : null}
                  {m.netWorth ? <span>Patrimonio <b className="text-ink tabular-nums"><BandLine low={m.netWorth.low} high={m.netWorth.high} /></b></span> : null}
                </span>
              </div>
            ))}
          </div>
        ) : null}
        <details open={!perYear} className="group flex flex-col gap-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[0.8125rem] font-semibold text-ink [&::-webkit-details-marker]:hidden">
            {perYear ? c.base.viewAll(p.horizonMonths) : c.base.monthly}
            <AppIcon name="caret-down" weight="bold" size={16} className="transition-transform group-open:rotate-180" />
          </summary>
          <div className="flex flex-col gap-1.5 pt-2">
            {p.months.map((m) => <MonthRow key={m.month} m={m} screen={screen} />)}
          </div>
        </details>
        <p className={meta}>{c.base.stale}</p>
      </section>

      <section aria-labelledby="projection-flow" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="projection-flow" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.base.income}</h2>
          <Mark kind="projected" />
        </div>
        {first ? (
          <>
            <p className={meta}>{c.base.incomeNote(monthTitle(first.month))}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[0.8125rem] text-ink-secondary">
              <span>{c.base.flow}: <b className="text-ink tabular-nums"><BandLine low={first.flow.low} high={first.flow.high} /></b></span>
              {first.contributedToUs !== null ? <span>{c.base.contributed}: <b className="text-ink tabular-nums">{cop(first.contributedToUs)}</b></span> : null}
            </div>
            <Lines lines={first.lines} screen={screen} />
          </>
        ) : null}
      </section>

      <section aria-labelledby="projection-goals" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="projection-goals" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.base.goals.title}</h2>
          <Mark kind="projected" />
        </div>
        {p.goals.length === 0 ? <p className={body}>{c.base.goals.none}</p> : <ul className="flex flex-col gap-2">{p.goals.map((g) => <GoalRow key={g.id} g={g} />)}</ul>}
      </section>

      <section aria-labelledby="projection-credits" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="projection-credits" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.base.credits.title}</h2>
          <Mark kind="projected" />
        </div>
        {p.credits.length === 0 ? <p className={body}>{c.base.credits.none}</p> : (
          <ul className="flex flex-col gap-2">
            {p.credits.map((x) => (
              <li key={x.creditId} className="flex flex-col gap-1 rounded-[14px] bg-raised px-3.5 py-3">
                <span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink">{x.name}</span>{x.supposed ? <Mark kind="projected">{c.base.credits.supposed}</Mark> : null}</span>
                <span className="text-[0.8125rem] text-ink">{c.base.credits.balance}: <b className="tabular-nums">{cop(x.balanceAtEnd)}</b></span>
                <span className={meta}>{c.base.credits.interest}: <b className="text-ink tabular-nums">{cop(x.horizonInterest)}</b></span>
                {x.estimatedEnd ? <span className={meta}>{c.base.credits.end(monthTitle(x.estimatedEnd.slice(0, 7)))}</span> : null}
                <span className={meta}>{x.origin === "calculated" ? c.base.credits.origin.calculated : c.base.credits.origin.anchored}{x.simulatedFrom ? ` Â· ${c.base.credits.simulated(x.simulatedFrom)}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {p.outsideBase.length > 0 ? (
        <section aria-labelledby="projection-outside" className={cardClass}>
          <h2 id="projection-outside" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.base.outside.title}</h2>
          <p className={body}>{c.base.outside.body}</p>
          <ul className="flex flex-col gap-1.5 text-[0.8125rem]">
            {p.outsideBase.map((o, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-raised px-3 py-2">
                <span className="text-ink">{o.name} <span className={meta}>{o.reason === "conditional" ? c.base.outside.conditional : c.base.outside.unknown}</span></span>
                <span className="text-ink tabular-nums">{o.amount === null ? copy.forecast.none : amountText(o.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="projection-after" className={cardClass}>
        <h2 id="projection-after" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.base.after.title}</h2>
        <p className={body}>{c.base.after.body}</p>
        {p.afterHorizon.length === 0 ? <p className={meta}>{c.base.after.none}</p> : (
          <ul className="flex flex-col gap-1.5 text-[0.8125rem]">
            {p.afterHorizon.map((x, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-raised px-3 py-2">
                <span className="text-ink">{x.name}</span>
                <span className={meta}>{c.base.after.item(x.count, x.lastDate)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {share ? <YourShare share={share} /> : null}

      {!me ? (
        <section aria-labelledby="projection-marks" className={cardClass}>
          <h2 id="projection-marks" className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.base.us.marksTitle}</h2>
          <p className={body}>{c.base.us.marksLead}</p>
          {marks.length === 0 ? <p className={meta}>{c.base.us.markNone}</p> : (
            <ul className="flex flex-col gap-1.5 text-[0.8125rem]">
              {marks.map((m) => <li key={m.ruleId} className="rounded-[12px] bg-raised px-3 py-2 text-ink">{c.base.us.markLine(m.rule?.ruleName ?? c.line.fallbackRule, m.item?.name ?? c.base.us.asset)}</li>)}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            {screen.markOptions.map((o) => (
              <button key={o.ruleId} type="button" onClick={() => onMark(o)} disabled={o.items.length === 0}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] bg-raised px-3.5 text-[0.8125rem] font-semibold text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-45">
                <AppIcon name="house-line" weight="bold" size={16} />{o.ruleName}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {screen.empty ? <Note icon="info">{c.empty.body[screen.context]}</Note> : null}
    </div>
  );
}
