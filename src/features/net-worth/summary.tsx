"use client";
// 010 PR B · T021, T022, T024, T029 (comps 10·1a a 10·1f; FR-001, FR-003, FR-024, FR-030, FR-040 a FR-042, FR-053, FR-054,
// FR-060, FR-073, FR-082, FR-085 a FR-087; decisión 39). El resumen de /plan/patrimonio:
// - la cifra héroe es el patrimonio neto a hoy, con la resta a la vista («Lo que tienes» menos «Deudas») y la nota de que
//   es una suma de saldos y valores declarados, cada uno a su fecha. Nunca un «disponible» ni un «te alcanza»;
// - el aviso de datos desactualizados (siguen sumando con su fecha) con «Revisar saldos»;
// - Cuentas, Bienes y Deudas, cada fila con su fecha; los créditos de la 009 restan en Deudas y llevan a Créditos;
// - en Yo, «Tu parte de lo de Nosotros» va aparte y nunca se suma a lo propio (FR-053); en Nosotros, la parte de cada uno
//   es informativa (39.5);
// - las metas no se suman: son apartados dentro de este dinero (FR-060);
// - vacío: sin cifras (FR-082), con las tres formas de empezar.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useOptionalContextChoice } from "@/components/shell/context-selector";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import type { ItemClass } from "@/domain/net-worth";
import { cop, dateLabel } from "@/features/credits/format";
import { DistributionState } from "@/features/distribution/distribution-states";
import { copy } from "@/lib/copy/es";
import { ItemFormSheet } from "./item-form";
import type { ItemRow, Member, PersonShare, SummaryModel } from "./model";
import { CreditRowView, ItemRowView, NetWorthHeader, SectionCard } from "./net-worth-ui";
import { ReviewSheet } from "./review-sheet";
import { SnapshotSheet, type SnapshotTarget } from "./sheets";

const c = copy.netWorth;
type Sheet = null | { add: ItemClass } | "review" | { snapshot: SnapshotTarget };

export function NetWorthSummary({ model, members }: { model: SummaryModel; members: readonly Member[] | null }) {
  const router = useRouter();
  const { context, today } = model;
  const [sheet, setSheet] = useState<Sheet>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const open = (next: Exclude<Sheet, null>) => { setFlash(null); setSheet(next); };
  const close = () => setSheet(null);
  const onSaved = (message: string) => { setSheet(null); setFlash(message); router.refresh(); };
  const addSnapshot = (row: ItemRow) => open({ snapshot: { id: row.id, name: row.name, version: 0, itemClass: row.itemClass, itemType: row.itemType, current: null } });
  const canReview = model.review.length > 0;

  const actions = (
    <>
      {canReview ? <Button variant="secondary" icon="list-checks" onClick={() => open("review")}>{c.actions.review}</Button> : null}
      <Button icon="plus" onClick={() => open({ add: "account" })}>{c.actions.add}</Button>
    </>
  );

  const sheets = (
    <>
      <ItemFormSheet open={typeof sheet === "object" && sheet !== null && "add" in sheet} onOpenChange={(o) => { if (!o) close(); }}
        context={context} today={today} initialClass={typeof sheet === "object" && sheet && "add" in sheet ? sheet.add : "account"}
        onSaved={(m) => onSaved(m)} />
      <SnapshotSheet open={typeof sheet === "object" && sheet !== null && "snapshot" in sheet} onOpenChange={(o) => { if (!o) close(); }}
        item={typeof sheet === "object" && sheet && "snapshot" in sheet ? sheet.snapshot : null} today={today} onSaved={onSaved} />
      <ReviewSheet open={sheet === "review"} onOpenChange={(o) => (o ? open("review") : close())} rows={model.review} today={today} members={context === "us" ? members : null} onSaved={onSaved} />
    </>
  );

  const header = <NetWorthHeader title={c.title} meta={c.subtitle[context]} actions={model.empty ? undefined : actions} actionsOnMobile={false} />;
  const notice = flash ? <InlineNotice tone="success" icon="check-circle">{flash}</InlineNotice> : null;

  if (model.empty) {
    return (
      <>
        {header}
        <div className="flex flex-col gap-4 pt-4 pb-8 lg:max-w-[46rem] lg:pt-6">
          {notice}
          <DistributionState icon="scales" title={context === "us" ? c.empty.us.title : c.empty.me.title} body={context === "us" ? c.empty.us.body : c.empty.me.body}
            actions={context === "us" ? (
              <Button icon="plus" onClick={() => open({ add: "account" })}>{c.empty.us.action}</Button>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Button icon="wallet" onClick={() => open({ add: "account" })}>{c.empty.me.account}</Button>
                <Button variant="secondary" icon="house-line" onClick={() => open({ add: "asset" })}>{c.empty.me.asset}</Button>
                <Button variant="secondary" icon="hand-coins" onClick={() => open({ add: "liability" })}>{c.empty.me.liability}</Button>
              </div>
            )} />
          {context === "me" && model.yourShare ? <YourShare model={model} /> : null}
          {/* F187-01: lo archivado sigue a la vista con el resumen vacío; sin cifras del patrimonio vigente. */}
          <ArchivedSection model={model} members={members} />
        </div>
        {sheets}
      </>
    );
  }

  return (
    <>
      {header}
      <div className="flex flex-col gap-4 pt-5 pb-8 lg:pt-7">
        {notice}
        <Hero model={model} />
        <div className="flex flex-wrap gap-2 lg:hidden">{actions}</div>
        {model.totals.staleCount > 0 ? (
          <div role="status" className="flex flex-col gap-3 rounded-[18px] bg-warning-subtle px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex gap-2.5 text-[0.875rem] leading-[1.45] text-ink">
              <AppIcon name="clock-counter-clockwise" size={20} className="mt-px shrink-0 text-warning" />
              <span><strong className="font-semibold">{c.stale.notice(model.totals.staleCount)}</strong> {c.stale.body[context]}</span>
            </span>
            {canReview ? <Button size="sm" variant="secondary" icon="list-checks" className="self-start sm:self-auto" onClick={() => open("review")}>{c.actions.review}</Button> : null}
          </div>
        ) : null}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:items-start lg:gap-x-7">
          <div className="flex flex-col gap-4">
            <SectionCard id="nw-accounts" icon="wallet" title={c.sections.accounts}
              total={model.sums.accounts !== null ? <span className="text-[1.125rem] font-semibold text-ink tabular-nums">{cop(model.sums.accounts)}</span> : null}
              totalLabel={model.sums.accounts !== null ? c.sections.accountsSum : undefined}
              emptyLabel={model.sums.accounts === null ? c.sections.none : undefined}>
              {model.accounts.length > 0 ? <ul>{model.accounts.map((r) => <ItemRowView key={r.id} row={r} members={context === "us" ? members : null} onAddSnapshot={addSnapshot} />)}</ul>
                : <EmptySection text={c.sections.accountsEmpty[context]} />}
            </SectionCard>
            <SectionCard id="nw-assets" icon="house-line" title={c.sections.assets}
              total={model.sums.assets !== null ? <span className="text-[1.125rem] font-semibold text-ink tabular-nums">{cop(model.sums.assets)}</span> : null}
              totalLabel={model.sums.assets !== null ? c.sections.assetsSum : undefined}
              emptyLabel={model.sums.assets === null ? c.sections.none : undefined}>
              {model.assets.length > 0 ? <ul>{model.assets.map((r) => <ItemRowView key={r.id} row={r} members={context === "us" ? members : null} onAddSnapshot={addSnapshot} />)}</ul>
                : <EmptySection text={c.sections.assetsEmpty[context]} />}
            </SectionCard>
          </div>
          <div className="flex flex-col gap-4">
            <SectionCard id="nw-debts" icon="hand-coins" title={c.sections.debts}
              total={model.totals.debts !== null && model.debtsKind ? <span className="text-[1.125rem] font-semibold text-ink tabular-nums">{cop(model.totals.debts)}</span> : null}
              totalLabel={model.debtsKind === "credits" ? c.sections.debtsCredits : model.debtsKind === "declared" ? c.sections.debtsDeclared : model.debtsKind === "mixed" ? c.sections.debtsMixed : undefined}
              emptyLabel={model.debtsKind === null ? c.sections.noneDebts : undefined}>
              {model.credits.length + model.liabilities.length > 0 ? (
                <ul>
                  {model.credits.map((r) => <CreditRowView key={r.id} row={r} />)}
                  {model.liabilities.map((r) => <ItemRowView key={r.id} row={r} members={context === "us" ? members : null} onAddSnapshot={addSnapshot} />)}
                </ul>
              ) : null}
              <Link href="/plan/creditos" className="mt-1 inline-flex min-h-11 items-center gap-1 self-start rounded-[var(--radius-md)] text-[0.875rem] font-semibold text-saving underline-offset-4 hover:underline">
                {c.actions.viewCredits}<AppIcon name="caret-right" weight="bold" size={14} />
              </Link>
            </SectionCard>
            {context === "us" && model.eachShare ? <EachShare shares={model.eachShare} /> : null}
            <p className="flex gap-2.5 rounded-[16px] px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-pretty text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)]">
              <AppIcon name="flag-banner" size={18} className="mt-px shrink-0" />{c.goals[context]}
            </p>
            {context === "me" && model.yourShare ? <YourShare model={model} /> : null}
          </div>
        </div>
        <ArchivedSection model={model} members={members} />
      </div>
      {sheets}
    </>
  );
}

function EmptySection({ text }: { text: string }) {
  return <p className="pt-2 text-[0.875rem] leading-[1.45] text-pretty text-ink-secondary">{text}</p>;
}

/** La cifra héroe con la resta (10·1): el neto a hoy, «Lo que tienes» menos «Deudas», y de qué está hecho. */
function Hero({ model }: { model: SummaryModel }) {
  const { totals, context } = model;
  const net = totals.net;
  return (
    <section aria-labelledby="nw-net" className="flex flex-col gap-4 rounded-[24px] bg-overlay p-4 shadow-[0_0_0_1px_var(--color-border-subtle)] sm:p-5 lg:px-7 lg:py-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-10">
        <div className="flex flex-col gap-1.5 lg:shrink-0">
          <h2 id="nw-net" className="text-[0.75rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase">{c.hero.net(dateLabel(model.today))}</h2>
          {net !== null ? (
            <p className="text-[clamp(2.125rem,10vw,2.5rem)] leading-[1.05] font-bold tracking-[-0.025em] text-ink tabular-nums lg:text-[3.5rem]">{cop(net)}</p>
          ) : (
            <p className="text-[1.375rem] leading-[1.2] font-semibold text-ink-secondary">{c.hero.none}</p>
          )}
          {net !== null && net < 0n ? <p className="flex items-start gap-1.5 text-[0.8125rem] leading-[1.45] text-ink lg:max-w-[22rem]"><AppIcon name="info" size={16} className="mt-px shrink-0" />{c.hero.negative}</p> : null}
        </div>
        <div className="grid flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1.5 sm:gap-2">
          <Box label={c.hero.have[context]} sub={totals.assets !== null ? c.hero.haveSub : c.hero.haveNoneSub} value={totals.assets !== null ? cop(totals.assets) : c.hero.haveNone} muted={totals.assets === null} />
          <span className="grid place-items-center px-0.5 text-[1.25rem] font-semibold text-ink-secondary" role="img" aria-label={c.a11y.minus}>−</span>
          <Box label={c.hero.debts} sub={totals.debts !== null ? c.hero.debtsSub : c.hero.debtsNoneSub} value={totals.debts !== null ? cop(totals.debts) : c.hero.debtsNone} muted={totals.debts === null} />
        </div>
      </div>
      <p className="flex items-start gap-1.5 text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">
        <AppIcon name="calendar-blank" size={15} className="mt-0.5 shrink-0" />
        <span>{c.hero.declared}{model.noBalanceCount > 0 ? <> {c.hero.noBalance(model.noBalanceCount)}</> : null}</span>
      </p>
    </section>
  );
}

function Box({ label, sub, value, muted }: { label: string; sub: string; value: string; muted: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[16px] bg-sunken px-3 py-3 sm:px-3.5">
      <span className="text-[0.6875rem] font-semibold tracking-[0.06em] text-ink uppercase">{label}</span>
      <span className={`text-[clamp(0.9375rem,4.4vw,1.25rem)] leading-[1.25] font-semibold whitespace-nowrap tabular-nums ${muted ? "font-medium text-ink italic" : "text-ink"}`}>{value}</span>
      <span className="text-[0.75rem] leading-[1.3] text-ink">{sub}</span>
    </div>
  );
}

/** En Nosotros (39.5): el neto de la parte de cada uno; informativo, no crea deudas en Balance. */
function EachShare({ shares }: { shares: readonly PersonShare[] }) {
  return (
    <section aria-labelledby="nw-each" className="flex flex-col gap-3 rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-subtle)] lg:p-[22px]">
      <h2 id="nw-each" className="text-[0.75rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase">{c.eachShare.title}</h2>
      <ul className="flex flex-col gap-2">
        {shares.map((s) => (
          <li key={s.userId} className="flex items-center gap-3">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-[0.875rem] font-semibold text-ink">{s.initial}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[length:var(--label-m-size)] font-semibold text-ink">{s.name}</span>
              <span className="text-[0.75rem] text-ink-secondary">{c.eachShare.net}</span>
            </span>
            <span className="shrink-0 text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{s.net !== null ? cop(s.net) : c.row.noBalance}</span>
          </li>
        ))}
      </ul>
      <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.eachShare.body}</p>
    </section>
  );
}

/** En Yo (FR-053): tu parte de lo de Nosotros, aparte, con borde punteado, y nunca sumada a lo tuyo. */
function YourShare({ model }: { model: SummaryModel }) {
  const y = model.yourShare;
  const choice = useOptionalContextChoice();
  if (!y || (y.assets === null && y.debts === null)) return null;
  return (
    <section aria-labelledby="nw-yours" className="flex flex-col gap-3 rounded-[22px] border-[1.5px] border-dashed border-border p-[18px] lg:p-[22px]">
      <div className="flex flex-col gap-1">
        <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase"><AppIcon name="users-three" size={14} />{c.yourShare.eyebrow}</span>
        <h2 id="nw-yours" className="font-serif text-[1.25rem] leading-[1.2] font-medium text-ink">{c.yourShare.title}</h2>
      </div>
      <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.yourShare.body}</p>
      <dl className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {([[c.yourShare.have, y.assets], [c.yourShare.debts, y.debts], [c.yourShare.net, y.net]] as const).map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5 rounded-[14px] bg-sunken px-3 py-2.5">
            <dt className="text-[0.625rem] font-semibold tracking-[0.06em] text-ink uppercase">{label}</dt>
            <dd className="text-[clamp(0.75rem,3.3vw,1rem)] font-semibold whitespace-nowrap text-ink tabular-nums">{value !== null ? cop(value) : "—"}</dd>
          </div>
        ))}
      </dl>
      {choice ? (
        <button type="button" onClick={() => { choice.choose("us"); window.scrollTo({ top: 0 }); }} className="inline-flex min-h-11 items-center gap-1 self-start rounded-[var(--radius-md)] text-[0.875rem] font-semibold text-saving underline-offset-4 hover:underline">
          {c.actions.viewUs}<AppIcon name="caret-right" weight="bold" size={14} />
        </button>
      ) : null}
    </section>
  );
}

/** Lo archivado, plegado: no suma y se llega a su detalle e historial (también con el resumen vacío, F187-01). */
function ArchivedSection({ model, members }: { model: SummaryModel; members: readonly Member[] | null }) {
  if (model.archived.length === 0) return null;
  return (
    <details className="group rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-subtle)]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[length:var(--label-m-size)] font-semibold text-ink">
        <span className="inline-flex items-center gap-2"><AppIcon name="archive" size={18} />{c.sections.archived} ({model.archived.length})</span>
        <AppIcon name="caret-down" weight="bold" size={14} className="transition-transform group-open:rotate-180" />
      </summary>
      <ul>{model.archived.map((r) => <ItemRowView key={r.id} row={r} members={model.context === "us" ? members : null} />)}</ul>
    </details>
  );
}
