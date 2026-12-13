"use client";
// 011 PR B · T024 a T027 (US4, US5, US6; comps 11·2a a 11·2d y 11·3a a 11·3e; FR-040 a FR-064, FR-072). «Dónde está el
// dinero»: las cuentas de Patrimonio del contexto en cuatro grupos de disponibilidad, cada una con su saldo declarado y la
// fecha de ese saldo. Los grupos no se restan entre sí, no restan lo previsto ni lo apartado para metas, y no hay un total
// de los grupos (ADR-024 §3; DEC-R17): el total está en Patrimonio. «Sin saldo» no es $0 y no suma. La cobertura del
// fondo de emergencia es teórica: una división con sus dos supuestos siempre a la vista, nunca una garantía. Nota 4 de los
// comps: las fechas de 11·2 van en la fuente normal.
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import type { GroupKey } from "@/domain/cash-flow";
import { Chip } from "@/features/credits/credit-ui";
import { cop, dateLabel } from "@/features/credits/format";
import { StaleChip, TypeTile, typeIcon } from "@/features/net-worth/net-worth-ui";
import { copy } from "@/lib/copy/es";
import { Apart, cardClass, Dashed, KeyValue, Mark, meta, Note, overline, textLink } from "./flow-ui";
import type { AccountModel, CoverageModel, FlowModel, GroupModel } from "./model";
import { linkStyles } from "./paths";

const c = copy.cashFlow;
const NET_WORTH = "/plan/patrimonio";
const GOALS = "/metas";
/** Los dos supuestos, numerados sin íconos nuevos (B5). */
const Num = ({ n }: { n: number }) => <span aria-hidden="true" className="mt-px grid size-[14px] shrink-0 place-items-center rounded-full border-[1.5px] border-current text-[0.5625rem] leading-none font-bold">{n}</span>;

const groupIcon: Record<GroupKey, AppIconName> = { on_demand: "wallet", term: "calendar-check", restricted: "lock-simple", unspecified: "question" };

const civil = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000;
const daysUntil = (from: string, to: string) => Math.round(civil(to) - civil(from));

export type MoneyActions = {
  onLink: (account: { itemId: string; name: string }) => void;
  onUnlink: (goal: { goalId: string; goalName: string; linkVersion: number }) => void;
  onEssential: () => void;
};

function AccountRow({ account, today, actions, canLink }: { account: AccountModel; today: string; actions: MoneyActions; canLink: boolean }) {
  const maturity = account.maturityDate;
  const days = maturity ? daysUntil(today, maturity) : null;
  return (
    <li className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0">
      <div className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3">
        <TypeTile itemClass="account" icon={typeIcon[account.itemType]} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[0.9375rem] font-semibold break-words text-ink">{account.name}</span>
          <span className={meta}>{[copy.netWorth.types[account.itemType], account.asOfDate ? dateLabel(account.asOfDate) : null, account.author ? c.money.by(account.author) : null].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="flex flex-col items-end text-right">
          {account.value === null ? (
            <><span className="text-[0.875rem] font-medium text-ink-secondary italic">{c.money.noBalance}</span><span className={meta}>{c.money.noSum}</span></>
          ) : <span className="text-[0.9375rem] font-semibold whitespace-nowrap text-ink tabular-nums">{cop(account.value)}</span>}
        </span>
      </div>
      {account.stale || (maturity && days !== null) ? (
        <span className="ml-[52px] flex flex-wrap gap-1.5">
          {account.stale && account.staleDays !== null ? <StaleChip days={account.staleDays} /> : null}
          {maturity && days !== null ? <Chip icon="calendar-check">{days < 0 ? c.money.matured(dateLabel(maturity)) : c.money.matures(dateLabel(maturity), days)}</Chip> : null}
        </span>
      ) : null}
      {account.goals.length > 0 ? (
        <div className="ml-[52px] flex flex-col gap-1.5 rounded-[14px] bg-raised px-3 py-2.5">
          <span className="flex items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink"><AppIcon name="flag-banner" weight="bold" size={14} />{c.money.earmark.title}</span>
            {account.earmarked !== null ? <b className="text-[0.9375rem] font-semibold text-ink tabular-nums">{cop(account.earmarked)}</b> : null}
          </span>
          <ul className="flex flex-col">
            {account.goals.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-x-2">
                {/* V-M8: tinta principal sobre el fondo hundido. */}
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="text-[0.75rem] leading-[1.5] text-ink proportional-nums">{c.money.earmark.goal(g.name, cop(g.balance))}</span>
                  {/* F193-02 (DEC-G05): la meta lograda o archivada se marca; su saldo sigue apartado. */}
                  {g.status === "active" ? null : <Chip icon={g.status === "archived" ? "archive" : "flag-checkered"}>{copy.goals.status[g.status]}</Chip>}
                </span>
                {/* V-M10: 44 px y su nombre accesible. */}
                <button type="button" aria-label={c.money.earmark.unlink(g.name)} onClick={() => actions.onUnlink({ goalId: g.id, goalName: g.name, linkVersion: g.linkVersion })}
                  className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)] text-ink hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]">
                  <AppIcon name="link-break" weight="bold" size={18} />
                </button>
              </li>
            ))}
          </ul>
          {account.earmarkExceedsBalance ? (
            <span className="flex items-start gap-1.5 text-[0.75rem] leading-[1.4] font-medium text-ink"><AppIcon name="info" weight="bold" size={14} className="mt-px shrink-0" />{c.money.earmark.exceeds}</span>
          ) : null}
        </div>
      ) : null}
      {/* Los comps no dibujan la entrada a la hoja (11·2: «reutilizan lo aprobado»): un enlace discreto, solo en las cuentas
          con saldo y cuando hay metas que vincular (pre-revisión del #193). */}
      {(account.value !== null && canLink) || account.value === null ? (
        <span className="ml-[52px] flex flex-wrap items-center gap-x-4">
          {account.value !== null && canLink ? <button type="button" className={textLink} onClick={() => actions.onLink({ itemId: account.id, name: account.name })}><AppIcon name="link" weight="bold" size={14} />{c.money.earmark.link}</button> : null}
          {account.value === null ? <Link href={NET_WORTH} className={textLink}>{c.money.addBalance}<AppIcon name="caret-right" weight="bold" size={14} /></Link> : null}
        </span>
      ) : null}
    </li>
  );
}

function Group({ group, today, actions, linkable }: { group: GroupModel; today: string; actions: MoneyActions; linkable: FlowModel["linkable"] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cardClass}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <span className="flex items-start gap-2 text-ink">
          <AppIcon name={groupIcon[group.key]} weight="bold" size={20} className="mt-[3px] shrink-0" />
          <h3 id={id} className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-balance text-ink">{c.money.groups[group.key]}</h3>
        </span>
        <span className="flex flex-col items-end gap-0.5 text-right">
          {group.declaredTotal === null ? <span className="text-[0.875rem] font-medium text-ink-secondary italic">{group.accounts.length === 0 ? c.money.noAccount : c.money.noBalance}</span> : (
            <><span className="text-[0.9375rem] font-semibold text-ink tabular-nums">{cop(group.declaredTotal)}</span><span className="text-[0.75rem] text-ink-secondary">{c.money.declared}</span></>
          )}
        </span>
      </div>
      {group.oldestDate ? (
        <span className="flex flex-wrap items-center gap-2">
          <span className={meta}>{c.money.oldest(dateLabel(group.oldestDate))}{group.staleCount === 0 ? ` · ${c.money.noneStale}` : ""}</span>
          {group.staleCount > 0 ? <Chip tone="warning" icon="clock-counter-clockwise">{c.money.staleCount(group.staleCount)}</Chip> : null}
        </span>
      ) : null}
      {group.accounts.length > 0 ? <ul className="flex flex-col">{[...group.accounts].sort((x, y) => Number(x.value === null) - Number(y.value === null)).map((a) => <AccountRow key={a.id} account={a} today={today} actions={actions} canLink={linkable.some((g) => g.itemId !== a.id)} />)}</ul> : null}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// C-10 · Cobertura teórica: la cifra, la marca «Teórica» y sus dos supuestos; sin metas de emergencia o sin gasto
// esencial, «Sin cobertura» y el camino para completarla.
// ---------------------------------------------------------------------------------------------------------------------
function Coverage({ coverage, context, today, onEssential }: { coverage: CoverageModel; context: "me" | "us"; today: string; onEssential: () => void }) {
  const id = useId();
  const theoretical = coverage.status === "theoretical" && coverage.tenths !== null;
  const whole = coverage.tenths !== null ? (coverage.tenths / 10n).toString() : "";
  const tenth = coverage.tenths !== null ? (coverage.tenths % 10n).toString() : "";
  const essential = coverage.essential;
  const marks = coverage.goals.flatMap((g) => !g.account ? [] : [
    ...(g.account.earmarkExceedsBalance ? [c.coverage.markExceeds(g.account.name)] : []),
    ...(g.account.stale ? [c.coverage.markStale(g.account.name)] : []),
  ]);
  const essentialDays = essential?.stale ? daysUntil(essential.declaredOn, today) : null;
  return (
    <section aria-labelledby={id} className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-ink">
          <AppIcon name="lifebuoy" weight="bold" size={22} />
          <h3 id={id} className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{c.coverage.title}</h3>
        </span>
        {theoretical ? <Mark kind="theoretical">{c.coverage.tag}</Mark> : null}
      </div>
      {theoretical ? (
        <div className="flex flex-col gap-1">
          <span className={overline}>{c.coverage.overline}</span>
          <span className="text-[2.5rem] leading-none font-semibold tracking-[-0.03em] text-ink proportional-nums">{c.coverage.months(whole, tenth)}</span>
          <span className="text-[0.8125rem] leading-[1.45] text-pretty text-ink">{c.coverage.explain}</span>
        </div>
      ) : coverage.status === "noEmergencyGoal" ? (
        <Dashed icon="lifebuoy">
          <span className="font-semibold">{c.coverage.noGoal.title}</span>
          <span>{c.coverage.noGoal.body[context]}</span>
          <Link href={GOALS} className={`${linkStyles.secondary} self-start`}><AppIcon name="flag-banner" weight="bold" size={18} />{c.coverage.noGoal.action}</Link>
        </Dashed>
      ) : (
        <Dashed icon="scales">
          <span className="font-semibold">{c.coverage.noDeclaration.title}</span>
          <span>{c.coverage.noDeclaration.body[context]}</span>
          <Button icon="pencil-simple" className="self-start" onClick={onEssential}>{c.coverage.noDeclaration.action}</Button>
        </Dashed>
      )}
      <dl className="flex flex-col">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border py-[11px]">
          <dt className="flex min-w-0 flex-col gap-1">
            <span className="text-[0.8125rem] font-semibold text-ink">{c.coverage.goals[context]}</span>
            {coverage.goals.length === 0 ? <span className={meta}>{c.coverage.noGoals}</span> : coverage.goals.map((g) => (
              <span key={g.id} className={meta}>
                {c.coverage.goalLine(g.name, cop(g.balance))}
                {/* V-M6: cada meta dice siempre dónde está su dinero. */}
                {" · "}{g.account ? c.coverage.inAccount(g.account.name, c.money.groups[g.account.group], g.account.asOfDate ? dateLabel(g.account.asOfDate) : null) : c.coverage.noAccount}
              </span>
            ))}
          </dt>
          <dd className="text-right text-[0.9375rem] font-semibold whitespace-nowrap text-ink tabular-nums">{coverage.emergencyBalance !== null ? cop(coverage.emergencyBalance) : null}</dd>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-[11px]">
          <dt className="flex min-w-0 flex-col gap-1">
            <span className="text-[0.8125rem] font-semibold text-ink">{c.coverage.essential[context]}</span>
            {essential ? <span className={meta}>{c.coverage.essentialMeta(dateLabel(essential.declaredOn), context === "us" ? essential.author : null)}</span> : <span className={meta}>{c.coverage.notDeclared}</span>}
            {essentialDays !== null ? <span className="self-start"><Chip tone="warning" icon="clock-counter-clockwise">{c.coverage.staleChip(essentialDays)}</Chip></span> : null}
          </dt>
          <dd className="flex flex-col items-end gap-1">
            {essential ? <span className="text-[0.9375rem] font-semibold whitespace-nowrap text-ink tabular-nums">{cop(essential.amount)}</span> : null}
            {essential ? <Button variant="ghost" size="sm" icon="pencil-simple" onClick={onEssential}>{c.coverage.change}</Button> : null}
          </dd>
        </div>
      </dl>
      {theoretical && essential ? (
        <div className="flex flex-col gap-2">
          <span className={overline}>{c.coverage.assumptions}</span>
          <span className="flex items-start gap-1.5 text-[0.75rem] leading-[1.4] font-medium text-ink"><Num n={1} />{c.coverage.assumeEssential(cop(essential.amount), dateLabel(essential.declaredOn))}</span>
          <span className="flex items-start gap-1.5 text-[0.75rem] leading-[1.4] font-medium text-ink"><Num n={2} />{c.coverage.assumeGoals(coverage.goals.length)}</span>
        </div>
      ) : null}
      {essentialDays !== null ? <Note icon="clock-counter-clockwise"><span>{c.coverage.staleNote[context]}</span></Note> : null}
      {marks.map((m) => <Note key={m}><span>{m}</span></Note>)}
    </section>
  );
}

function YourShareMoney({ model }: { model: FlowModel }) {
  const share = model.liquidity.yourShare;
  if (model.context !== "me" || share === null || share.length === 0) return null;
  return (
    <Apart title={c.yourShare.title} lead={c.yourShare.body.money}>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {share.map((s) => (
          <KeyValue key={s.key} label={c.money.groups[s.key]} note={c.money.declared}>
            <b className="text-[1.125rem] font-semibold tracking-[-0.01em] text-ink tabular-nums">{cop(s.viewerPart)}</b>
          </KeyValue>
        ))}
      </div>
    </Apart>
  );
}

function NetWorthNote({ context }: { context: "me" | "us" }) {
  return (
    <Note icon="scales">
      <span>{c.money.note[context]}</span>
      <Link href={NET_WORTH} className={textLink}>{c.money.seeNetWorth}<AppIcon name="caret-right" weight="bold" size={14} /></Link>
    </Note>
  );
}

function NoAccounts({ context }: { context: "me" | "us" }) {
  return (
    <section className="flex flex-col gap-3.5 rounded-[22px] bg-raised px-5 py-7 lg:p-10">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-[18px] bg-overlay text-ink-secondary"><AppIcon name="bank" weight="bold" size={28} /></span>
      <h3 className="font-serif text-[length:var(--title-l-size)] leading-[1.2] font-medium text-balance text-ink">{c.money.noAccounts.title}</h3>
      <p className="text-[0.9375rem] leading-[1.5] text-pretty text-ink">{c.money.noAccounts.body[context]}</p>
      <Link href={NET_WORTH} className={`${linkStyles.primary} w-full justify-center lg:w-auto lg:self-start`}><AppIcon name="wallet" weight="bold" size={18} />{c.money.noAccounts.action}</Link>
    </section>
  );
}

/** El enlace «Revisar saldos» (a Patrimonio), arriba a la derecha a 1440. */
export function ReviewBalancesLink({ className = "" }: { className?: string }) {
  return <Link href={NET_WORTH} className={`${linkStyles.secondary} ${className}`}><AppIcon name="list-checks" weight="bold" size={18} />{c.money.review}</Link>;
}

export function MoneySection({ model, actions }: { model: FlowModel; actions: MoneyActions }) {
  const { liquidity } = model;
  const staleWithBalance = liquidity.groups.flatMap((g) => g.accounts).filter((a) => a.value !== null && a.stale).length;
  const side: ReactNode = (
    <div className="flex flex-col gap-5 lg:gap-6">
      <Coverage coverage={model.coverage} context={model.context} today={model.today} onEssential={actions.onEssential} />
      <YourShareMoney model={model} />
      {/* A 390, la nota de los grupos va antes de la cobertura; a 1440, al final de la columna (11·2a). */}
      {liquidity.noAccounts ? null : <div className="order-first lg:order-none"><NetWorthNote context={model.context} /></div>}
    </div>
  );
  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      {liquidity.allStale ? (
        <InlineNotice icon="clock-counter-clockwise">
          <span className="flex flex-col gap-2">
            <span><b className="font-semibold">{c.money.allStale.title(staleWithBalance)}</b> {c.money.allStale.body[model.context]}</span>
            <ReviewBalancesLink className="self-start" />
          </span>
        </InlineNotice>
      ) : null}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start lg:gap-7">
        <div className="flex flex-col gap-5 lg:gap-6">
          {liquidity.noAccounts ? <NoAccounts context={model.context} /> : liquidity.groups.map((g) => <Group key={g.key} group={g} today={model.today} actions={actions} linkable={model.linkable} />)}
        </div>
        {side}
      </div>
    </div>
  );
}
