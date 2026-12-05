"use client";
// 007 PR A2a · T057. La lista de recurrencias (07·1). En Yo, lo tuyo por tipo y, aparte, lo de la pareja: tres y «Ver las N de
// la pareja», que cambia a Nosotros, donde vive la lista completa. Sin un total ni un recuento que sume las dos listas. En
// Nosotros, solo lo compartido. Terminadas y archivadas, plegadas al final. Todavía sin el segmentado «Calendario ·
// Recurrentes» ni los recuentos de «Por confirmar», que llegan con B (F142-9). Las fichas usan el lenguaje de lo previsto:
// neutras y con el importe en tinta secundaria (ADR-017 §6.1); lo real conserva ExpenseRow.
import Link from "next/link";
import { EmptyState } from "@/components/shell/provisional-state";
import { useOptionalContextChoice } from "@/components/shell/context-selector";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { categories, type Category } from "@/components/ui/category-icon";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { ForecastAmount } from "./forecast-amount";
import { frequencyText, isClosedRule, type RuleView } from "./model";

const COUPLE_PREVIEW = 3;

const ruleBadges: Record<RuleView["state"], { icon: AppIconName; tone: string }> = {
  active: { icon: "check-circle", tone: "bg-sunken text-ink" },
  paused: { icon: "pause", tone: "bg-sunken text-ink" },
  ended_auto: { icon: "flag-checkered", tone: "bg-sunken text-ink" },
  ended_manual: { icon: "stop", tone: "bg-sunken text-ink" },
  archived: { icon: "archive", tone: "bg-sunken text-ink" },
};

export function RuleStateBadge({ state }: { state: RuleView["state"] }) {
  const { icon, tone } = ruleBadges[state];
  return (
    // Gate de CI de 1d25c94 (PR #147): con el texto al 200 %, la insignia sin salto («Por confirmar») era más ancha que la
    // columna del importe (45 %) y desbordaba la fila; ahora se parte en líneas dentro de la columna.
    <span className={`${tone} inline-flex min-h-6 max-w-full items-center gap-[5px] self-start rounded-[8px] px-[9px] py-1 text-[0.6875rem] font-semibold leading-[1.15] tracking-[.06em] uppercase`}>
      <AppIcon name={icon} weight="bold" size={12} className="shrink-0" />
      {copy.recurrences.ruleState[state]}
    </span>
  );
}

/** El pictograma de la regla en una ficha neutra: lo previsto no lleva el color de la categoría (07·1 [P]). */
export function RuleGlyph({ rule, size = "md" }: { rule: Pick<RuleView, "kind" | "categoryId">; size?: "md" | "lg" }) {
  const icon: AppIconName = rule.kind === "goal_contribution" ? "piggy-bank" : rule.kind === "income" ? "arrow-down-left"
    : rule.categoryId && rule.categoryId in categories ? categories[rule.categoryId as Category].icon : "repeat";
  const box = size === "lg" ? "size-12" : "size-10";
  return (
    <span aria-hidden="true" data-rule-glyph="" className={`${box} inline-grid shrink-0 place-items-center rounded-[32%] border border-border bg-sunken text-ink-secondary`}>
      <AppIcon name={icon} size={size === "lg" ? 24 : 20} />
    </span>
  );
}

function RuleRow({ rule, selected, preview = false }: { rule: RuleView; selected: boolean; preview?: boolean }) {
  const meta = [
    frequencyText(rule),
    rule.nextDate ? copy.recurrences.next(shortDate(rule.nextDate)) : null,
    rule.total !== null && rule.nextPosition !== null ? copy.recurrences.position(rule.nextPosition, rule.total) : null,
  ].filter(Boolean).join(" · ");
  return (
    <li>
      <Link href={`/plan/recurrentes/${rule.id}`} aria-current={selected ? "page" : undefined} data-preview={preview ? "" : undefined}
        className="-mx-2 flex min-h-[60px] items-start gap-3 rounded-[var(--radius-md)] px-2 py-[10px] hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink aria-[current=page]:bg-sunken lg:data-[preview]:bg-sunken">
        <RuleGlyph rule={rule} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9375rem] font-semibold text-ink">{rule.name}</span>
          <span className="block text-[0.8125rem] text-ink-secondary tabular-nums">{meta}</span>
          {rule.conditional && rule.condition ? <span className="block text-[0.8125rem] text-ink-secondary">{copy.recurrences.detail.condition(rule.condition)}</span> : null}
        </span>
        <span className="flex max-w-[45%] shrink-0 flex-col items-end gap-1 text-right">
          <ForecastAmount amount={rule.amount} conditional={rule.conditional} className="text-[0.9375rem] font-semibold text-ink-secondary" />
          {rule.state !== "active" ? <RuleStateBadge state={rule.state} /> : null}
        </span>
      </Link>
    </li>
  );
}

const sectionTitle = "text-[0.6875rem] font-semibold uppercase tracking-[.08em] text-ink-secondary";

function Section({ title, rules, selectedId, previewId, children }: { title: string; rules: RuleView[]; selectedId?: string; previewId?: string; children?: React.ReactNode }) {
  const id = `recurrentes-${title.replace(/[^a-z]+/gi, "-").toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h2 id={id} className={sectionTitle}>{title}</h2>
      <ul className="flex flex-col divide-y divide-border">{rules.map((r) => <RuleRow key={r.id} rule={r} selected={r.id === selectedId} preview={r.id === previewId} />)}</ul>
      {children}
    </section>
  );
}

const createClass = "inline-flex min-h-[3.25rem] w-full items-center justify-center gap-2 rounded-[var(--radius-lg)] bg-[var(--comp-button-primary-bg)] px-5 text-base font-semibold text-[var(--comp-button-primary-fg)] shadow-[var(--comp-button-primary-highlight),var(--comp-button-primary-edge)] hover:bg-primary-hover active:bg-primary-pressed";

function CreateLink({ context }: { context: "me" | "us" }) {
  return (
    <Link href="/plan/recurrentes/nueva" className={createClass}>
      <AppIcon name="plus" weight="bold" size={18} />
      {context === "us" ? copy.recurrences.list.createUs : copy.recurrences.list.create}
    </Link>
  );
}

export function RecurrencesList({ context, rules, selectedId, previewId }: { context: "me" | "us"; rules: RuleView[]; selectedId?: string; /** A 1440, en la lista: la regla del panel derecho (07·1c), resaltada desde lg sin aria-current. */ previewId?: string }) {
  const choice = useOptionalContextChoice();
  const s = copy.recurrences.list.sections;
  const own = rules.filter((r) => r.context === context);
  const open = own.filter((r) => !isClosedRule(r));
  const closed = own.filter(isClosedRule);
  const couple = context === "me" ? rules.filter((r) => r.context === "us" && !isClosedRule(r)) : [];

  if (own.length === 0 && couple.length === 0) {
    const empty = context === "us" ? copy.recurrences.empty.us : copy.recurrences.empty.me;
    return (
      <div className="flex flex-col gap-6">
        <EmptyState icon="repeat" title={empty.title} description={empty.body} />
        <div className="mx-auto w-full max-w-[320px] lg:mx-0"><CreateLink context={context} /></div>
      </div>
    );
  }

  const byKind = (kind: RuleView["kind"]) => open.filter((r) => r.kind === kind);
  const groups = context === "us"
    ? [{ title: s.coupleUs, rules: open }]
    : [{ title: s.expense, rules: byKind("expense") }, { title: s.income, rules: byKind("income") }, { title: s.contribution, rules: byKind("goal_contribution") }];

  return (
    <nav aria-label={copy.recurrences.list.label} className="flex flex-col gap-6">
      {groups.filter((g) => g.rules.length > 0).map((g) => <Section key={g.title} title={g.title} rules={g.rules} selectedId={selectedId} previewId={previewId} />)}
      {couple.length > 0 ? (
        <Section title={s.couple} rules={couple.slice(0, COUPLE_PREVIEW)} selectedId={selectedId} previewId={previewId}>
          {couple.length > COUPLE_PREVIEW ? (
            <button type="button" onClick={() => choice?.choose("us")}
              className="inline-flex min-h-11 items-center gap-1 self-start text-[length:var(--label-m-size)] font-semibold text-ink underline-offset-2 hover:underline">
              {copy.recurrences.list.seeCouple(couple.length)}
              <AppIcon name="caret-right" weight="bold" size={14} />
            </button>
          ) : null}
        </Section>
      ) : null}
      {context === "us" ? <p className="text-[length:var(--body-s-size)] text-ink-secondary">{copy.recurrences.list.usNote}</p> : null}
      {closed.length > 0 ? (
        <details className="group border-t border-border pt-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[length:var(--label-m-size)] font-semibold text-ink">
            <span>{s.ended(closed.length)}</span>
            <AppIcon name="caret-down" weight="bold" size={14} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <ul className="flex flex-col divide-y divide-border">{closed.map((r) => <RuleRow key={r.id} rule={r} selected={r.id === selectedId} preview={r.id === previewId} />)}</ul>
        </details>
      ) : null}
      <CreateLink context={context} />
    </nav>
  );
}
