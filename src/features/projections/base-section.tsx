"use client";
// 012 PR B · T021, T022 y T026 a T029 (comp 12·1; FR-020 a FR-024, FR-040, FR-050, FR-051, FR-070 a FR-083, FR-100 a
// FR-102). La sección «Base»: horizonte, avisos, la cifra principal con la marca «Proyectado», la gráfica, los supuestos a
// la vista sin abrir nada, el mes a mes (la tabla equivalente de la gráfica), lo que entra y sale, las metas, los créditos,
// lo que queda fuera y «tu parte» aparte. A 1440, dos columnas. En Nosotros no hay saldo: solo lo compartido y el supuesto
// de que las cuotas se pagan desde el Yo de cada uno. Nada de esto suma lo propio con lo de Nosotros.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import type { Alert, Amount, Band } from "@/domain/projections";
import { cop, dateLabel } from "@/features/credits/format";
import { copy } from "@/lib/copy/es";
import { monthTitle } from "@/lib/format";
import { ProjectionChart, type ChartSeries } from "./chart";
import type { GoalView, LineView, MonthView, ProjectionScreen, ProjectionView, YourShareView } from "./model";
import { HORIZON_SHORTCUTS, linkStyles, monthAt, projectionsHref } from "./paths";
import { AlertNote, BandValue, body, cardClass, Figure, Mark, meta, Note, overline } from "./ui";
import { NativeSelect } from "@/components/ui/native-select";

const c = copy.projections;
const GROUP: Record<string, string> = { on_demand: c.assumptions.startGroups.on_demand, term: c.assumptions.startGroups.term, restricted: c.assumptions.startGroups.restricted };
const heading = "font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink";
const amountText = (a: Amount) => (a.kind === "fixed" ? cop(a.amount) : c.chart.range(cop(a.min), cop(a.max)));

function CardHead({ id, title, mark = true }: { id: string; title: string; mark?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id={id} className={heading}>{title}</h2>
      {mark ? <Mark kind="projected" /> : null}
    </div>
  );
}

/** Los avisos descriptivos de la proyección, solo dentro de la ruta (FR-070). Sin color de alarma. */
export function Alerts({ alerts, catalog, idPrefix = "projection" }: { alerts: readonly Alert[]; catalog: ProjectionScreen["catalog"]; idPrefix?: string }) {
  if (alerts.length === 0) return null;
  const rule = (id: string) => catalog.rules.find((r) => r.id === id)?.name ?? c.line.fallbackRule;
  const credit = (id: string) => catalog.credits.find((r) => r.id === id)?.name ?? c.line.fallbackCredit;
  const one = (a: Alert) => {
    switch (a.code) {
      case "balance_below_zero":
        return { icon: "chart-line-up" as const, text: a.edge === "low" ? c.alerts.belowZeroLow(monthTitle(a.month)) : a.edge === "high" ? c.alerts.belowZeroHigh(monthTitle(a.month)) : c.alerts.belowZero(monthTitle(a.month)) };
      case "earmarked_exceeds_balance": return { icon: "piggy-bank" as const, text: c.alerts.earmarked(monthTitle(a.month)) };
      case "several_one_off_expenses": return { icon: "calendar-blank" as const, text: c.alerts.several(monthTitle(a.month)) };
      case "no_other_expenses": return { icon: "receipt" as const, text: c.alerts.noOther };
      case "no_start_point": return { icon: "bank" as const, text: c.alerts.noStart };
      case "stale_start_point": return { icon: "clock" as const, text: c.alerts.stale(a.count, a.of) };
      case "unmarked_installments": return { icon: "house-line" as const, text: c.alerts.unmarked(rule(a.ruleId), a.count) };
      case "mark_not_fixed": return { icon: "prohibit" as const, text: c.alerts.markNotFixed(rule(a.ruleId)) };
      case "prepayment_clipped": return { icon: "arrow-line-down" as const, text: c.alerts.clipped(credit(a.creditId), cop(a.requested), cop(a.applied)) };
    }
  };
  return (
    <section aria-labelledby={`${idPrefix}-alerts`} className="flex flex-col gap-2">
      <h2 id={`${idPrefix}-alerts`} className={overline}>{c.alerts.title}</h2>
      <ul className="flex flex-col gap-2">
        {alerts.map((a, i) => { const x = one(a); return <AlertNote key={i} icon={x.icon}>{x.text}</AlertNote>; })}
      </ul>
    </section>
  );
}

/** El selector de horizonte: 3, 6, 12, 36 y 60 meses, y «Otro mes» (1 a 60). Cambia la URL y el servidor relee. */
export function HorizonSelector({ screen }: { screen: ProjectionScreen }) {
  const router = useRouter();
  const { section, horizonMonths } = screen;
  const custom = !HORIZON_SHORTCUTS.some((n) => n === horizonMonths);
  return (
    <section aria-labelledby="projection-horizon" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="projection-horizon" className={overline}>{c.horizon.label}</h2>
        <span className="text-[0.75rem] text-ink-secondary">{c.horizon.until(monthTitle(monthAt(screen.today, horizonMonths)))}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {HORIZON_SHORTCUTS.map((n) => {
          const active = horizonMonths === n;
          return (
            <Link key={n} href={projectionsHref({ section, months: n })} aria-current={active ? "true" : undefined}
              className={`inline-flex min-h-11 items-center gap-1 rounded-full px-3.5 text-[0.8125rem] font-semibold ${active ? "bg-ink text-canvas" : "bg-raised text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] hover:bg-sunken"}`}>
              {active ? <AppIcon name="check" weight="bold" size={14} /> : null}{c.horizon.months(n)}
            </Link>
          );
        })}
        <label className={`inline-flex min-h-11 items-center gap-1 rounded-full px-3 ${custom ? "bg-ink text-canvas" : "bg-raised text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)]"}`}>
          {custom ? <AppIcon name="check" weight="bold" size={14} /> : null}
          <span className="sr-only">{c.horizon.other}</span>
          <NativeSelect inline value={custom ? horizonMonths : ""}
            onChange={(e) => { if (e.target.value) router.push(projectionsHref({ section, months: Number(e.target.value) })); }}
            className="min-h-11 bg-transparent text-[0.8125rem] font-semibold [&>option]:bg-raised [&>option]:text-ink">
            <option value="">{c.horizon.other}</option>
            {[...Array(60).keys()].map((i) => <option key={i} value={i + 1}>{c.horizon.months(i + 1)}</option>)}
          </NativeSelect>
        </label>
      </div>
      <p className={meta}>{c.horizon.note}</p>
    </section>
  );
}

const bandCell = (band: Band | null) => (band === null ? c.noFigure : <BandValue band={band} />);
const moneyCell = (value: bigint | null) => (value === null ? c.noFigure : cop(value));
/** Lo que sale en el mes (B2): lo fijo y lo estimado, cada uno en su línea y sin sumarlos (comp 12·1c). */
function commitmentCell({ fixed, range }: MonthView["commitments"]) {
  if (fixed === null && range === null) return c.base.us.noCommitments;
  return (
    <span className="flex flex-col">
      {fixed !== null ? <span>{cop(fixed)}</span> : null}
      {range !== null ? <span>≈ {c.chart.range(cop(range.min), cop(range.max))}</span> : null}
    </span>
  );
}

function Lines({ lines }: { lines: readonly LineView[] }) {
  if (lines.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5 pt-2">
      {lines.map((l) => (
        <li key={l.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 border-t border-border pt-1.5 text-[0.8125rem] first:border-t-0 first:pt-0">
          <AppIcon name="arrow-down-left" weight="bold" size={14} className={`mt-0.5 shrink-0 text-ink-secondary ${l.direction === "out" ? "rotate-180" : ""}`} />
          <span className="flex min-w-0 flex-col">
            <span className="text-ink"><span className="sr-only">{l.direction === "in" ? c.base.in : c.base.out}: </span>{l.name}</span>
            {l.parts ? <span className={meta}>{c.line.parts}: {l.parts.map((p) => `${p.name} ${amountText(p.amount)}`).join(" · ")}</span> : null}
          </span>
          <span className="text-right font-medium text-ink tabular-nums">{amountText(l.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Las columnas del mes a mes; Nosotros no tiene saldo. */
function columnsOf(context: "me" | "us") {
  const cells = [
    { label: c.base.final.debts, of: (m: MonthView) => moneyCell(m.debtTotal) },
    { label: c.base.final.netWorth, of: (m: MonthView) => bandCell(m.netWorth) },
    { label: c.base.final.earmarked, of: (m: MonthView) => moneyCell(m.earmarked) },
  ];
  return context === "me"
    ? [{ label: c.base.final.balance, of: (m: MonthView) => bandCell(m.balance) }, ...cells]
    : [...cells, { label: c.base.us.monthCommitments, of: (m: MonthView) => commitmentCell(m.commitments) }];
}

/** El mes a mes: tabla a 1440 y un bloque por mes por debajo, cada uno con lo que entra y sale. */
export function MonthlyTable({ view, rows }: { view: ProjectionView; rows: readonly MonthView[] }) {
  const columns = columnsOf(view.context);
  const todayMonth = view.months[0]?.month;
  return (
    <>
      <div className="flex flex-col gap-1.5 lg:hidden">
        {rows.map((m) => (
          <details key={m.month} className="group rounded-[14px] bg-raised px-3.5 py-2.5">
            <summary className="flex min-h-11 cursor-pointer list-none flex-col gap-1 [&::-webkit-details-marker]:hidden">
              <span className="flex items-center justify-between gap-2 text-[0.8125rem] font-semibold text-ink">
                {monthTitle(m.month)}<AppIcon name="caret-down" weight="bold" size={14} className="transition-transform group-open:rotate-180" />
              </span>
              <span className="flex flex-col gap-0.5 text-[0.8125rem]">
                {columns.map((col) => (
                  <span key={col.label} className="flex flex-wrap justify-between gap-x-3"><span className="text-ink-secondary">{col.label}</span><span className="ml-auto text-right text-ink tabular-nums">{col.of(m)}</span></span>
                ))}
              </span>
            </summary>
            <Lines lines={m.lines} />
          </details>
        ))}
      </div>
      <table className="hidden w-full text-[0.8125rem] lg:table">
        <thead>
          <tr className="border-b border-border-strong text-[0.75rem] text-ink-secondary">
            <th scope="col" className="py-1.5 pr-3 text-left font-semibold">{c.chart.column.month}</th>
            {columns.map((col) => <th key={col.label} scope="col" className="py-1.5 pl-2 text-right font-semibold">{col.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.month} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">
                {monthTitle(m.month)}{m.month === todayMonth ? <span className="pl-1.5 text-[0.6875rem] font-medium text-ink-secondary">{c.mark.today}</span> : null}
              </th>
              {columns.map((col) => <td key={col.label} className="py-2 pl-2 text-right text-ink tabular-nums">{col.of(m)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Con más de doce meses, año a año (el cierre de cada año) y «Ver los N meses» (P-3a). */
function Monthly({ view }: { view: ProjectionView }) {
  const long = view.horizonMonths > 12;
  const [all, setAll] = useState(false);
  const years = new Map<string, MonthView>();
  for (const m of view.months) years.set(m.month.slice(0, 4), m);
  return (
    <section aria-labelledby="projection-monthly" className={cardClass}>
      <CardHead id="projection-monthly" title={c.base.monthly} />
      <MonthlyTable view={view} rows={long && !all ? [...years.values()] : view.months} />
      {long ? (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="inline-flex min-h-11 items-center gap-1.5 self-start text-[0.8125rem] font-semibold text-ink underline underline-offset-4">
          {all ? c.base.viewYears : c.base.viewAll(view.horizonMonths)}
        </button>
      ) : null}
      <p className={meta}>{c.base.stale}</p>
    </section>
  );
}

export function seriesOf(view: ProjectionView): ChartSeries[] {
  const series: ChartSeries[] = [];
  if (view.months.some((m) => m.balance !== null)) series.push({ id: "balance", label: c.chart.balance, kind: "band", shape: "circle", dash: "6 4", points: view.months.map((m) => ({ month: m.month, low: m.balance?.low ?? null, high: m.balance?.high ?? null, exact: false })) });
  if (view.months.some((m) => m.debtTotal !== null)) series.push({ id: "debts", label: c.chart.debts, kind: "line", shape: "square", dash: "2 3", points: view.months.map((m) => ({ month: m.month, low: m.debtTotal, high: m.debtTotal, exact: true })) });
  if (view.months.some((m) => m.netWorth !== null)) series.push({ id: "netWorth", label: c.chart.netWorth, kind: view.context === "me" ? "band" : "line", shape: "triangle", dash: "8 3 2 3", points: view.months.map((m) => ({ month: m.month, low: m.netWorth?.low ?? null, high: m.netWorth?.high ?? null, exact: m.netWorth?.low === m.netWorth?.high })) });
  return series;
}

/** Los supuestos, abiertos (FR-100). Con `onEdit`, el botón para declararlos. */
export function AssumptionsCard({ screen, view, onEdit, idPrefix = "projection" }: { screen: ProjectionScreen; view: ProjectionView; onEdit?: () => void; idPrefix?: string }) {
  const a = view.assumptions;
  const me = view.context === "me";
  const other = a.otherExpenses;
  const start = view.startPoint;
  return (
    <section aria-labelledby={`${idPrefix}-assumptions`} className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${idPrefix}-assumptions`} className={heading}>{c.assumptions.title}</h2>
        <Mark kind="assumption" />
      </div>
      <p className={body}>{c.assumptions.lead}</p>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-[0.8125rem]">
        {me && start ? (
          <>
            <dt className="text-ink-secondary">{c.base.startPoint.title}<span className={`block ${meta}`}>{c.base.startPoint.accounts(start.accountCount)}. {c.base.startPoint.at(dateLabel(start.oldestDate))}</span></dt>
            <dd className="text-right font-semibold text-ink tabular-nums">{cop(start.amount)}</dd>
          </>
        ) : null}
        {me ? (
          <>
            <dt className="text-ink-secondary">{c.assumptions.startGroups.label}</dt>
            <dd className="text-right text-ink">{a.startGroups === null || a.startGroups.length === 0 ? c.assumptions.startGroups.none : a.startGroups.map((g) => GROUP[g] ?? g).join(" · ")}</dd>
          </>
        ) : null}
        <dt className="text-ink-secondary">{c.assumptions.otherExpenses.label}</dt>
        <dd className="text-right text-ink">{other.kind === "none" ? c.assumptions.otherExpenses.none : other.kind === "fixed" ? c.assumptions.otherExpenses.fixed(cop(other.amount)) : c.assumptions.otherExpenses.range(cop(other.min), cop(other.max))}</dd>
        {me ? (
          <>
            <dt className="text-ink-secondary">{c.assumptions.partnerShare.label}</dt>
            <dd className="text-right text-ink">{a.includePartnerShare === false ? c.assumptions.partnerShare.excluded : c.assumptions.partnerShare.included}</dd>
          </>
        ) : null}
        <dt className="text-ink-secondary">{c.assumptions.defaultHorizon}</dt>
        <dd className="text-right text-ink">{c.horizon.months(screen.defaultHorizonMonths)}</dd>
      </dl>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[0.8125rem] leading-[1.45] text-pretty text-ink">
        <li>{c.assumptions.point}</li>
        <li>{c.assumptions.noInflation}</li>
        <li>{c.assumptions.monthly}</li>
        <li>{c.assumptions.estimated}</li>
        <li>{c.assumptions.marks}</li>
      </ul>
      {!me ? <p className={meta}>{c.assumptions.usPay}</p> : null}
      {screen.assumptions ? <p className={meta}>{c.assumptions.declaredBy(screen.assumptions.author === "me" ? screen.names.me : screen.names.partner, dateLabel(screen.assumptions.declaredOn))}</p> : null}
      {onEdit ? (
        <button type="button" onClick={onEdit} className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-[var(--radius-md)] bg-raised px-3.5 text-[0.8125rem] font-semibold text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] hover:bg-sunken">
          <AppIcon name="sliders-horizontal" weight="bold" size={16} />{screen.assumptions ? c.assumptions.edit : c.assumptions.declare}
        </button>
      ) : null}
    </section>
  );
}

/**
 * Cada meta con su saldo al cierre del último mes del horizonte, que se dice (verificación por agentes, 15 dic 2026: la
 * cifra de una meta se comparaba con «Apartado para metas» de otro mes, que además suma todas las metas). Si los aportes la
 * llevan más allá del objetivo se dice que siguen hasta darla por lograda: el motor no los detiene al 100 % (spec 004 (a)).
 */
export function GoalsCard({ goals, view, idPrefix = "projection" }: { goals: readonly GoalView[]; view: ProjectionView; idPrefix?: string }) {
  const lastMonth = monthTitle(view.last.month);
  return (
    <section aria-labelledby={`${idPrefix}-goals`} className={cardClass}>
      <CardHead id={`${idPrefix}-goals`} title={c.base.goals.title} />
      {goals.length === 0 ? <p className={body}>{c.base.goals.none}</p> : (
        <ul className="flex flex-col gap-2">
          {goals.map((g) => {
            const end = g.balances.at(-1);
            const passes = end !== undefined && end > g.target && (g.reachedMonth !== null || (g.alreadyReached && end > g.balances[0]!));
            return (
              <li key={g.id} className="flex flex-col gap-1 rounded-[14px] bg-raised px-3.5 py-3">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{g.name}</span>
                  {g.supposed ? <Mark kind="assumption">{c.base.goals.supposed}</Mark> : null}
                </span>
                <span className={meta}>{c.base.goals.target(cop(g.target))}{end !== undefined ? ` · ${c.base.goals.balanceAt(lastMonth, cop(end))}` : ""}</span>
                <span className="text-[0.8125rem] text-ink">{g.alreadyReached ? c.base.goals.reachedAlready : g.reachedMonth ? c.base.goals.reached(monthTitle(g.reachedMonth)) : c.base.goals.notReached(c.horizon.months(view.horizonMonths), lastMonth)}</span>
                {passes ? <span className={meta}>{c.base.goals.passTarget}</span> : null}
              </li>
            );
          })}
        </ul>
      )}
      {goals.length > 0 && view.last.earmarked !== null ? <p className={meta}>{c.base.goals.sumNote}</p> : null}
    </section>
  );
}

function YourShare({ share }: { share: YourShareView }) {
  const row = (key: string, label: string, value: bigint) => (
    <div key={key} className="contents"><dt className="text-ink-secondary">{label}</dt><dd className="text-right text-ink tabular-nums">{cop(value)}</dd></div>
  );
  return (
    <section aria-labelledby="projection-share" className="flex flex-col gap-3 rounded-[22px] border-[1.5px] border-dashed border-border-emphasis p-4">
      <span className={`flex items-center gap-2 ${overline}`}><AppIcon name="users-three" weight="bold" size={14} />{c.yourShare.tag}</span>
      <div className="flex flex-col gap-1">
        <h2 id="projection-share" className={heading}>{c.yourShare.title}</h2>
        <p className={body}>{c.yourShare.lead}</p>
      </div>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 text-[0.8125rem]">
        {share.accounts.map((a) => row(a.group, `${c.yourShare.accounts} · ${GROUP[a.group] ?? a.group}`, a.amount))}
        {share.assets !== null ? row("assets", c.yourShare.assets, share.assets) : null}
        {share.otherDebts !== null ? row("debts", c.yourShare.otherDebts, share.otherDebts) : null}
        {share.credits.map((x, i) => row(`credit-${i}`, `${c.yourShare.mine} · ${x.name}`, x.mine))}
        {share.goalContributions !== null ? row("goals", c.yourShare.goals, share.goalContributions) : null}
      </dl>
      <p className={meta}>{c.yourShare.note}</p>
    </section>
  );
}

/** Lo que cae después del horizonte y lo que no entra en la base (FR-023). */
function Outside({ view }: { view: ProjectionView }) {
  return (
    <>
      {view.outsideBase.length > 0 ? (
        <section aria-labelledby="projection-outside" className={cardClass}>
          <CardHead id="projection-outside" title={c.base.outside.title} mark={false} />
          <p className={body}>{c.base.outside.body}</p>
          <ul className="flex flex-col gap-1.5 text-[0.8125rem]">
            {view.outsideBase.map((o, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-raised px-3 py-2">
                <span className="text-ink">{o.name} <span className={meta}>{o.reason === "conditional" ? c.base.outside.conditional : c.base.outside.unknown}</span></span>
                <span className="text-ink tabular-nums">{o.amount === null ? c.noFigure : amountText(o.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="projection-after" className={cardClass}>
        <CardHead id="projection-after" title={c.base.after.title} mark={false} />
        <p className={body}>{c.base.after.body}</p>
        {view.afterHorizon.length === 0 ? <p className={meta}>{c.base.after.none}</p> : (
          <ul className="flex flex-col gap-1.5 text-[0.8125rem]">
            {view.afterHorizon.map((x, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-raised px-3 py-2">
                <span className="text-ink">{x.name}</span>
                <span className={meta}>{c.base.after.item(x.count, dateLabel(x.lastDate))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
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
  const first = p.months[0];
  const marks = screen.marks.filter((m) => m.itemId !== null).map((m) => {
    const option = screen.markOptions.find((o) => o.ruleId === m.ruleId);
    return { ruleId: m.ruleId, rule: option?.ruleName ?? c.line.fallbackRule, item: option?.items.find((i) => i.id === m.itemId)?.name ?? c.base.us.asset };
  });

  if (screen.empty) {
    return (
      <section aria-labelledby="projection-empty" className={cardClass}>
        <h2 id="projection-empty" className={heading}>{c.empty.title}</h2>
        <p className={body}>{c.empty.body[screen.context]}</p>
        <Link href="/plan/patrimonio" className={linkStyles.primary}>{c.empty.netWorth}</Link>
        <Link href="/plan/recurrentes" className={linkStyles.secondary}>{c.empty.recurrences}</Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <HorizonSelector screen={screen} />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        {/* Por debajo de 1024, las dos columnas se deshacen (`contents`) y el orden lo da `order-*`. */}
        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <section aria-labelledby="projection-main" className={`order-1 ${cardClass}`}>
            <CardHead id="projection-main" title={c.base.final.title(monthTitle(last.month))} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 sm:col-span-2">
                {me ? <Figure label={c.base.final.balance} band={last.balance} mark={false} size="xl" /> : <Figure label={c.base.final.netWorth} band={last.netWorth} mark={false} size="xl" />}
              </div>
              <Figure label={c.base.final.debts} amount={last.debtTotal} mark={false} size="md" />
              {me ? <Figure label={c.base.final.netWorth} band={last.netWorth} mark={false} size="md" /> : null}
              <Figure label={c.base.final.earmarked} amount={last.earmarked} mark={false} size="md" />
            </div>
            {!me ? <Note icon="users">{c.base.us.noBalance}<span className={meta}>{c.base.us.pay}</span></Note> : null}
            {me && last.balance === null ? <Note icon="bank">{c.base.noStartPoint}</Note> : null}
          </section>

          <section aria-labelledby="projection-chart" className={`order-2 ${cardClass}`}>
            <CardHead id="projection-chart" title={c.chart.title} />
            <ProjectionChart series={seriesOf(p)} caption={`${c.chart.caption(monthTitle(last.month))}. ${c.mark.projected}.`} ariaLabel={c.chart.title} table={false} />
          </section>

          <div className="order-5"><Monthly view={p} /></div>

          {first ? (
            <section aria-labelledby="projection-flow" className={`order-6 ${cardClass}`}>
              <CardHead id="projection-flow" title={c.base.income} />
              <p className={meta}>{c.base.incomeNote(monthTitle(first.month))}</p>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-[0.8125rem] text-ink-secondary">
                <span>{c.base.flow}: <b className="text-ink"><BandValue band={first.flow} signedValue /></b></span>
                {first.contributedToUs !== null ? <span>{c.base.contributed}: <b className="text-ink tabular-nums">{cop(first.contributedToUs)}</b></span> : null}
              </div>
              <Lines lines={first.lines} />
            </section>
          ) : null}
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <div className="order-3"><AssumptionsCard screen={screen} view={p} onEdit={onAssumptions} /></div>
          <div className="order-4 empty:hidden"><Alerts alerts={p.alerts} catalog={screen.catalog} /></div>
          <div className="order-7"><GoalsCard goals={p.goals} view={p} /></div>
          <section aria-labelledby="projection-credits" className={`order-8 ${cardClass}`}>
            <CardHead id="projection-credits" title={c.base.credits.title} />
            {p.credits.length === 0 ? <p className={body}>{c.base.credits.none}</p> : (
              <ul className="flex flex-col gap-2">
                {p.credits.map((x) => (
                  <li key={x.creditId} className="flex flex-col gap-1 rounded-[14px] bg-raised px-3.5 py-3">
                    <span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink">{x.name}</span>{x.supposed ? <Mark kind="assumption">{c.base.credits.supposed}</Mark> : null}</span>
                    <span className="text-[0.8125rem] text-ink">{c.base.credits.balance}: <b className="tabular-nums">{cop(x.balanceAtEnd)}</b></span>
                    <span className={meta}>{c.base.credits.interest}: <b className="text-ink tabular-nums">{cop(x.horizonInterest)}</b></span>
                    {x.estimatedEnd ? <span className={meta}>{c.base.credits.end(monthTitle(x.estimatedEnd.slice(0, 7)))}</span> : null}
                    <span className={meta}>{c.base.credits.origin[x.origin]}{x.simulatedFrom ? ` · ${c.base.credits.simulated(dateLabel(x.simulatedFrom))}` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <div className="order-9 flex flex-col gap-5 empty:hidden"><Outside view={p} /></div>
          {last.yourShare ? <div className="order-10"><YourShare share={last.yourShare} /></div> : null}
          {!me ? (
            <section aria-labelledby="projection-marks" className={`order-11 ${cardClass}`}>
              <CardHead id="projection-marks" title={c.base.us.marksTitle} mark={false} />
              <p className={body}>{c.base.us.marksLead}</p>
              {marks.length === 0 ? <p className={meta}>{c.base.us.markNone}</p> : (
                <ul className="flex flex-col gap-1.5 text-[0.8125rem]">
                  {marks.map((m) => <li key={m.ruleId} className="rounded-[12px] bg-raised px-3 py-2 text-ink">{c.base.us.markLine(m.rule, m.item)}</li>)}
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
        </div>
      </div>
    </div>
  );
}
