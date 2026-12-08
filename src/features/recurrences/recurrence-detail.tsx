// 007 PR A2a · T059 · Detalle de una recurrencia (07·3): estado, importe en su forma, frecuencia y las instancias. «n de N» solo
// con N; las ocurrencias de una pausa no se presentan como pagadas ni como pendientes, sino en un aviso neutro. Las acciones de
// la regla son Editar y Cambiar frecuencia; las de cada instancia abierta (confirmar, vincular y omitir) son de A2b. 007 PR A2c
// (T073; 07·11 y 07·12, pausa): pausar, reanudar, finalizar y eliminar (RecurrenceLifecycle) y, en un aporte cuya meta dejó de
// estar activa, el aviso de la pausa derivada (ADR-018 §3), que no se reanuda sola. Las pendientes se ven como lo que son.
import Link from "next/link";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { categories, type Category } from "@/components/ui/category-icon";
import { formatMoney } from "@/domain/money";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { dateWithYear, frequencyText, type DetailData } from "./model";
import { InstanceList } from "./instance-list";
import { RecurrenceLifecycle } from "./lifecycle";
import { RuleStateBadge } from "./recurrences-list";

const money = (minor: string) => formatMoney({ amountMinor: BigInt(minor), currency: "COP" });
const tag = "inline-flex h-6 items-center gap-[5px] rounded-[8px] bg-sunken px-[9px] text-[0.6875rem] font-semibold leading-none tracking-[.06em] whitespace-nowrap text-ink uppercase";
const action = "inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] bg-raised px-3.5 text-[length:var(--label-m-size)] font-semibold text-ink shadow-raised hover:bg-sunken";

export const editHref = (id: string) => `/plan/recurrentes/${id}/editar`;
export const changeHref = (id: string) => `/plan/recurrentes/${id}/editar?vista=frecuencia`;

function Hero({ data }: { data: DetailData }) {
  const { amount } = data.rule;
  const f = copy.recurrences.amount;
  return (
    <p data-hero-amount="" className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-semibold tracking-[-0.02em] text-ink tabular-nums">
      {amount.kind === "fixed" ? <span className="text-[length:var(--money-l-fit)]">{money(amount.minor)}</span> : null}
      {amount.kind === "range" ? (
        <>
          <span className="text-[length:var(--money-m-fit)]">{f.range(money(amount.min), money(amount.max))}</span>
          <span className={tag}>{f.estimated}</span>
        </>
      ) : null}
      {amount.kind === "unknown" ? <span className="text-[length:var(--money-m-fit)] italic text-ink-secondary">{f.unknown}</span> : null}
      {data.rule.conditional ? <span className={tag}>{f.conditional}</span> : null}
    </p>
  );
}

function NeutralNote({ icon, children }: { icon: AppIconName; children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
      <AppIcon name={icon} weight="bold" size={17} className="mt-px shrink-0 text-ink-secondary" />
      <span>{children}</span>
    </p>
  );
}

/**
 * 07·12f (D7, F101-7; ADR-018 §3): la pausa derivada de un aporte cuya meta se dio por lograda o se archivó. Dice desde cuándo y
 * que no se reanuda sola; con la meta todavía inactiva, que reanudar exige la meta activa y que el 100 % no pausa nada. Si la
 * meta volvió a estar activa, la recurrencia sigue en pausa hasta que su dueña la reanude (FR-034).
 */
function GoalPause({ data }: { data: DetailData }) {
  const { rule } = data;
  const pause = rule.kind === "goal_contribution" && rule.state === "paused" ? data.pauses.find((p) => p.reason === "goal_inactive" && p.to === null) : undefined;
  if (!pause) return null;
  const l = copy.recurrences.lifecycle;
  const goal = data.goalName ?? l.goalFallback;
  const when = shortDate(pause.from);
  const status = data.goalStatus ?? null;
  return (
    <>
      <NeutralNote icon="pause">
        {status === "active" ? l.goalPaused.reactivated(goal, when) : status === "archived" ? l.goalPaused.archived(goal, when) : l.goalPaused.completed(goal, when)}
      </NeutralNote>
      {status === "active" ? null : <p className="text-[0.8125rem] text-ink-secondary">{l.goalResumeNote}</p>}
    </>
  );
}

/** `headingLevel` 2 cuando el detalle acompaña a la lista (07·1c), que ya lleva el `h1` «Recurrentes». */
export function RecurrenceDetail({ data, headingLevel = 1 }: { data: DetailData; headingLevel?: 1 | 2 }) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const { rule, members } = data;
  const d = copy.recurrences.detail;
  // 07·3b: una regla que terminó (sola o a mano) o archivada no ofrece acciones de edición.
  const editable = rule.state === "active" || rule.state === "paused";
  const nameOf = (id: string | null) => members?.find((m) => m.userId === id)?.name ?? null;
  const split = rule.splitMode === "percent" && rule.splitPercents ? copy.recurrences.split.percent(rule.splitPercents[0]!, rule.splitPercents[1]!)
    : rule.splitMode === "amount" ? copy.recurrences.split.amount : copy.recurrences.split.even;
  const category = rule.kind === "expense" && rule.categoryId && rule.categoryId in categories ? copy.categories[rule.categoryId as Category] : null;
  const meta = [copy.recurrences.kind[rule.kind], category, rule.kind === "income" && rule.incomeType ? copy.recurrences.incomeType[rule.incomeType] : null,
    frequencyText(rule), rule.total !== null ? copy.recurrences.count(rule.total) : null].filter(Boolean).join(" · ");
  const progress = rule.total !== null && data.lastDate && rule.state !== "ended_auto"
    ? data.c > 0 ? d.progress(Math.min(data.c, rule.total), rule.total, dateWithYear(data.lastDate)) : d.progressStart(rule.total, dateWithYear(data.lastDate))
    : null;
  const payer = nameOf(rule.payerId);
  const responsible = nameOf(rule.responsibleId);

  return (
    <article className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          <span className={tag}><AppIcon name={rule.context === "us" ? "users-three" : "lock-simple"} weight="bold" size={12} />{copy.recurrences.scope[rule.context]}</span>
          <RuleStateBadge state={rule.state} />
        </div>
        <Heading className="font-serif text-[length:var(--title-l-size)] leading-[1.1] font-medium tracking-[var(--title-l-tracking)] text-balance hyphens-auto [overflow-wrap:anywhere] text-ink">{rule.name}</Heading>
        <p className="text-[0.8125rem] text-ink-secondary">{meta}</p>
        {data.goalName ? <p className="text-[0.8125rem] text-ink-secondary">{d.goal(data.goalName)}{rule.fundingMode ? ` · ${d.funding[rule.fundingMode]}` : ""}</p> : null}
        {rule.condition ? <p className="text-[0.8125rem] text-ink-secondary">{d.condition(rule.condition)}</p> : null}
        <Hero data={data} />
        {progress ? <p className="text-[length:var(--body-m-size)] text-ink">{progress}</p> : null}
      </header>

      <GoalPause data={data} />
      {data.pauses.filter((p) => p.k > 0).map((p) => (
        <NeutralNote key={p.from} icon="pause">
          {p.to ? d.pause(p.k, shortDate(p.from), shortDate(p.to), rule.total) : d.pauseOpen(p.k, shortDate(p.from), rule.total)}
        </NeutralNote>
      ))}
      {rule.state === "ended_auto" ? (
        <NeutralNote icon="flag-checkered">{rule.total !== null ? d.endedAuto(rule.total) : d.endedAutoDate(shortDate(rule.endDate ?? data.today))}</NeutralNote>
      ) : null}
      {rule.state === "ended_manual" && rule.endedOn ? <NeutralNote icon="stop">{d.endedManual(shortDate(rule.endedOn))}</NeutralNote> : null}

      {rule.context === "us" && (payer || responsible) ? (
        <div className="flex flex-col gap-1 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.875rem] text-ink">
          {responsible ? <p>{d.responsible(responsible)}</p> : null}
          {payer ? <p>{d.payer(payer, split)}</p> : null}
        </div>
      ) : null}
      {rule.context === "us" && data.createdBy ? (
        <p className="font-mono text-[length:var(--meta-mono-size)] text-ink-secondary">
          {data.editedBy ? `${d.created(data.createdBy)} · ${d.edited(data.editedBy.name, shortDate(data.editedBy.date))}` : d.created(data.createdBy)}
        </p>
      ) : null}

      <InstanceList data={data} />

      {editable ? (
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={editHref(rule.id)} className={action}><AppIcon name="pencil-simple" weight="bold" size={16} />{d.edit}</Link>
          {rule.state === "ended_auto" ? null : (
            <Link href={changeHref(rule.id)} className={action}><AppIcon name="repeat" weight="bold" size={16} />{d.changeFrequency}</Link>
          )}
        </div>
      ) : null}
      <RecurrenceLifecycle data={data} />
      {rule.state === "archived" && rule.archivedAt ? <p className="text-[0.8125rem] text-ink-secondary">{d.archived(shortDate(rule.archivedAt.slice(0, 10)))}</p> : null}
      {rule.state === "ended_auto" || rule.state === "ended_manual" ? <p className="text-[0.8125rem] text-ink-secondary">{d.notDebt}</p> : null}
    </article>
  );
}
