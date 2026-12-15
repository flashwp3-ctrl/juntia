"use client";
// 009 PR B · T023 a T025, T028 a T030 (comps 09·1a a 09·1g; FR-041, FR-044, FR-050 a FR-056, FR-075; K-1 a K-4). El detalle
// de un crédito: el saldo de hoy con su origen, la próxima cuota en sus partes, lo pagado según la tabla (supuesto, nunca un
// registro), lo registrado en Juntia, los abonos y, en Nosotros, la responsabilidad acordada. A 1440, dos columnas; a 390,
// todo apilado. Las hojas de escritura viven aquí como estado del cliente; al guardar, el servidor vuelve a leer.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import type { CreditDetail } from "@/lib/db/credits";
import { useFocusOnArrival } from "@/lib/a11y/focus-on-arrival";
import { copy } from "@/lib/copy/es";
import { ActionNotice, Breakdown, Card, Chip, CreditHeader, CREDITS_PATH, creditPath, Eyebrow, linkStyles, Note, partIcon, Swatch } from "./credit-ui";
import { ConfirmSheet, LinkSheet, PrepaymentSheet, SharesSheet, StatementSheet } from "./credit-sheets";
import { CreditFormSheet } from "./credit-form";
import { cop, dateLabel, monthYear, rateLabel, signed } from "./format";
import type { LinkOption } from "./load";
import { authorName, buildCreditModel, type CreditModel, type Member } from "./model";

const c = copy.credits;
type Sheet = null | "prepayment" | "statement" | "link" | "shares" | "edit" | "archive" | { void: string };

export type CreditDetailProps = {
  detail: CreditDetail;
  members: readonly Member[] | null;
  linkOptions: readonly LinkOption[] | null;
  /** K-4: «Registrar como abono real» desde el simulador abre la hoja con importe y fecha. */
  prefill?: { amount: bigint | null; date: string | null } | null;
};

export function CreditDetailView({ detail, members, linkOptions, prefill = null }: CreditDetailProps) {
  const router = useRouter();
  const model = useMemo(() => buildCreditModel(detail, members), [detail, members]);
  const { credit } = model;
  const us = credit.context === "us";
  const editable = model.state !== "archived";
  const [sheet, setSheet] = useState<Sheet>(prefill && editable ? "prepayment" : null);
  const [flash, setFlash] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  // Tras «Registrar el crédito», el alta navega aquí: el foco va al título, no a <body>.
  const titleRef = useRef<HTMLHeadingElement>(null);
  useFocusOnArrival(titleRef);
  // Los avisos descartados valen para la versión en que se descartaron: con otra versión (otro dato) vuelven a mostrarse.
  const [dismissedAt, setDismissedAt] = useState<{ version: number; mismatch?: boolean; change?: boolean }>({ version: credit.version });
  const dismissed = dismissedAt.version === credit.version ? dismissedAt : {};

  const close = () => setSheet(null);
  const openSheet = (next: Exclude<Sheet, null>) => { setFlash(null); setSheet(next); };
  const onSaved = (message: string) => {
    setSheet(null);
    setConflict(false);
    setFlash(message);
    if (prefill) router.replace(creditPath(credit.id), { scroll: false });
    router.refresh();
  };
  const onConflict = () => { setConflict(true); router.refresh(); };
  // B11: el diálogo de anular dice qué abono es (importe y fecha).
  const voiding = typeof sheet === "object" && sheet ? model.prepayments.find((p) => p.id === sheet.void) ?? null : null;
  const voidSubject = voiding ? { amount: cop(voiding.amount), date: dateLabel(voiding.date) } : null;
  const base = { credit, onSaved, onConflict };

  const meta = [rateLabel(credit.rateEaMillionths), c.meta.term(model.lastN), model.lastN !== credit.termMonths ? c.meta.originalTerm(credit.termMonths) : null, credit.startKind === "anchor" ? c.meta.fromAnchor : null].filter(Boolean).join(" · ");
  const chips = (
    <>
      <Chip tone="outline" icon={us ? "users-three" : "lock-simple"}>{us ? c.status.shared : c.status.private}</Chip>
      {model.state === "active" ? <Chip tone="outline" icon="circle-half">{c.status.active}</Chip> : null}
      {model.state === "paid" ? <Chip tone="solid" icon="check">{c.status.paid}</Chip> : null}
      {model.state === "finished" ? <Chip tone="neutral" icon="flag-checkered">{c.status.finished}</Chip> : null}
      {model.state === "archived" ? <Chip tone="neutral" icon="archive">{c.status.archived}</Chip> : null}
      {model.statementStale && model.state === "active" ? <Chip tone="warning" icon="clock">{c.status.stale}</Chip> : null}
    </>
  );
  const actions = editable && model.state === "active" ? (
    <>
      <Button icon="plus" onClick={() => openSheet("prepayment")}>{c.actions.prepayment}</Button>
      <Button variant="secondary" icon="file-text" onClick={() => openSheet("statement")}>{c.actions.statement}</Button>
      <Link href={`${creditPath(credit.id)}/simular`} className={linkStyles.secondary}><AppIcon name="sliders-horizontal" weight="bold" size={18} />{c.actions.simulate}</Link>
      <Link href={`${creditPath(credit.id)}/tabla`} className={linkStyles.secondary}><AppIcon name="table" weight="bold" size={18} />{c.actions.table}</Link>
      <Button variant="ghost" icon="pencil-simple" onClick={() => openSheet("edit")}>{c.actions.edit}</Button>
    </>
  ) : editable ? (
    <>
      <Button variant="secondary" icon="file-text" onClick={() => openSheet("statement")}>{c.actions.statement}</Button>
      <Link href={`${creditPath(credit.id)}/tabla`} className={linkStyles.secondary}><AppIcon name="table" weight="bold" size={18} />{c.actions.table}</Link>
    </>
  ) : (
    <Link href={`${creditPath(credit.id)}/tabla`} className={linkStyles.secondary}><AppIcon name="table" weight="bold" size={18} />{c.actions.table}</Link>
  );

  return (
    <>
      <CreditHeader title={credit.name} back={{ href: CREDITS_PATH, label: c.back.list }} meta={meta} chips={chips} actions={actions} actionsOnMobile={false} headingRef={titleRef} />
      <div className="flex flex-col gap-4 pt-5 pb-8 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-8 lg:pt-7">
        {flash || conflict ? (
          <div className="flex flex-col gap-2 lg:col-span-2">
            {conflict ? <InlineNotice tone="danger" icon="warning-circle">{c.notices.conflict}</InlineNotice> : null}
            {flash && !conflict ? <InlineNotice tone="success" icon="check-circle">{flash}</InlineNotice> : null}
          </div>
        ) : null}
        <div className="flex flex-col gap-4">
          <BalanceCard model={model} dismissed={dismissed} onDismiss={(k) => setDismissedAt({ ...dismissed, version: credit.version, [k]: true })}
            onEdit={() => openSheet("edit")} onStatement={() => openSheet("statement")} />
          {model.next ? <NextCard model={model} /> : null}
          {model.state === "active" && model.estimatedEnd ? <div className="flex flex-col gap-2.5 lg:hidden"><Tiles model={model} /></div> : null}
          <div className="grid grid-cols-2 gap-2 lg:hidden [&>*:first-child]:col-span-2 [&>*]:w-full">{actions}</div>
        </div>
        <div className="flex flex-col gap-4">
          <PrepaymentsCard model={model} members={members} onVoid={editable ? (id) => openSheet({ void: id }) : null} />
          <PaidCard model={model} us={us} />
          <RegisteredCard model={model} onLink={editable ? () => openSheet("link") : null} />
          {us && model.shares ? <SharesCard model={model} onEdit={editable && members ? () => openSheet("shares") : null} /> : null}
          {editable ? (
            <Button variant="ghost" icon="archive" className="self-start" onClick={() => openSheet("archive")}>{c.actions.archive}</Button>
          ) : null}
        </div>
      </div>

      {editable ? (
        <>
          <PrepaymentSheet {...base} open={sheet === "prepayment"} onOpenChange={(o) => (o ? openSheet("prepayment") : close())} model={model} prefill={prefill ?? { amount: null, date: null }} />
          <StatementSheet {...base} open={sheet === "statement"} onOpenChange={(o) => (o ? openSheet("statement") : close())} model={model} />
          <LinkSheet {...base} open={sheet === "link"} onOpenChange={(o) => (o ? openSheet("link") : close())} options={linkOptions} />
          {members ? <SharesSheet {...base} open={sheet === "shares"} onOpenChange={(o) => (o ? openSheet("shares") : close())} model={model} members={members} /> : null}
          <CreditFormSheet open={sheet === "edit"} onOpenChange={(o) => (o ? openSheet("edit") : close())} context={credit.context} credit={credit} events={model.events} today={model.today} onSaved={onSaved} onConflict={onConflict} />
          <ConfirmSheet {...base} kind="archive" open={sheet === "archive"} onOpenChange={(o) => (o ? openSheet("archive") : close())} />
          <ConfirmSheet {...base} kind="void" eventId={typeof sheet === "object" && sheet ? sheet.void : null} subject={voidSubject} open={typeof sheet === "object" && sheet !== null} onOpenChange={(o: boolean) => { if (!o) close(); }} />
        </>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// 09·1 · el saldo de hoy, su origen y los avisos (C-5, FR-053, la antigüedad del extracto).
// ---------------------------------------------------------------------------------------------------------------------
function BalanceCard({ model, dismissed, onDismiss, onEdit, onStatement }: {
  model: CreditModel; dismissed: { mismatch?: boolean; change?: boolean }; onDismiss: (k: "mismatch" | "change") => void; onEdit: () => void; onStatement: () => void;
}) {
  const { state, balance, lastStatement, paidOn, credit, rule } = model;
  const active = state === "active";
  const origin = paidOn ? (paidOn.by === "prepayment" ? c.detail.origin.paidByPrepayment(dateLabel(paidOn.date)) : c.detail.origin.paidByStatement(dateLabel(paidOn.date)))
    : state === "finished" ? c.detail.origin.finished
      : balance.origin === "anchored" && lastStatement ? c.detail.origin.statement(dateLabel(lastStatement.date))
        : balance.origin === "anchored" && model.anchorDate ? c.detail.origin.start(dateLabel(model.anchorDate))
          : c.detail.origin.calculated;
  const ruleName = model.credit.recurringRuleId ? (model.ruleName ?? c.registered.linkedUnnamed) : null;
  return (
    <Card labelledBy="credit-balance" className="max-lg:gap-2 max-lg:bg-transparent max-lg:p-0 max-lg:shadow-none">
      <Eyebrow id="credit-balance">{active ? c.detail.balance : state === "finished" ? c.detail.balanceByTable : c.detail.balanceZero}</Eyebrow>
      <p className="text-[clamp(2.25rem,10vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.025em] text-ink tabular-nums">{cop(balance.balance)}</p>
      <p className="inline-flex items-start gap-1.5 text-[0.8125rem] leading-[1.45] font-medium text-ink-secondary">
        <AppIcon name={paidOn ? "check-circle" : balance.origin === "anchored" ? "file-text" : "percent"} weight="bold" size={16} className="mt-px shrink-0" />
        <span className="text-pretty">{origin}</span>
      </p>

      {active && lastStatement && balance.origin !== "anchored" ? (
        <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">
          {lastStatement.difference === 0n ? c.detail.statementMatches(dateLabel(lastStatement.date)) : c.detail.statementDiff(dateLabel(lastStatement.date), cop(lastStatement.amount), signed(lastStatement.difference))}
        </p>
      ) : null}
      {active && model.fromStartAnchor && model.anchorDate ? <Note icon="info">{c.detail.startNotice(dateLabel(model.anchorDate))}</Note> : null}

      {active && model.warning.warns && !dismissed.mismatch ? (
        <ActionNotice actions={<><Button size="sm" variant="secondary" onClick={onEdit}>{c.notices.review}</Button><Button size="sm" variant="ghost" onClick={() => onDismiss("mismatch")}>{c.notices.understood}</Button></>}>
          {c.notices.mismatch}
        </ActionNotice>
      ) : null}
      {active && model.statementStale && model.lastStatement ? (
        <ActionNotice tone="info" icon="clock" actions={<Button size="sm" variant="secondary" onClick={onStatement}>{c.notices.declare}</Button>}>
          {c.notices.stale(dateLabel(model.lastStatement.date))}
        </ActionNotice>
      ) : null}
      {active && model.change && ruleName && rule.ruleAmount !== null && rule.ruleAmount !== model.change.total && !dismissed.change ? (
        <ActionNotice icon="repeat" actions={<>
          <Link href={`/plan/recurrentes/${credit.recurringRuleId}`} className={linkStyles.chip}>{c.notices.reviewRule}</Link>
          <Button size="sm" variant="ghost" onClick={() => onDismiss("change")}>{c.notices.notNow}</Button>
        </>}>
          {(model.change.by === "prepayment" ? c.notices.changedByPrepayment : c.notices.changedByBank)(dateLabel(model.change.date), cop(model.change.total), ruleName, cop(rule.ruleAmount))}
        </ActionNotice>
      ) : null}
      {state === "paid" && ruleName && rule.kind !== "ended" ? (
        <ActionNotice icon="repeat" actions={<Link href={`/plan/recurrentes/${credit.recurringRuleId}`} className={linkStyles.chip}>{c.notices.reviewRule}</Link>}>
          {c.notices.paidRule(ruleName)}
        </ActionNotice>
      ) : null}

      {active && model.estimatedEnd ? <div className="hidden flex-col gap-2.5 lg:flex"><Tiles model={model} /></div> : null}
    </Card>
  );
}

/** Terminación estimada y cuotas restantes: dentro del saldo a 1440; a 390, después de la próxima cuota (comp 09·1a). */
function Tiles({ model }: { model: CreditModel }) {
  if (!model.estimatedEnd) return null;
  return (
        <>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="flex flex-col gap-1 rounded-[16px] bg-raised px-3.5 py-3">
              <span className="text-[0.6875rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase">{c.detail.end}</span>
              <b className="text-[1.125rem] font-semibold tracking-[-0.01em] text-ink">{monthYear(model.estimatedEnd)}</b>
            </div>
            <div className="flex flex-col gap-1 rounded-[16px] bg-raised px-3.5 py-3">
              <span className="text-[0.6875rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase">{c.detail.remaining}</span>
              <b className="text-[1.125rem] font-semibold tracking-[-0.01em] text-ink tabular-nums">{model.remaining}</b>
            </div>
          </div>
          <p className="flex items-start gap-1.5 text-[0.75rem] leading-[1.4] text-ink-secondary"><AppIcon name="info" size={14} className="mt-px shrink-0" />{c.detail.estimateNote}</p>
        </>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// 09·1 · la próxima cuota en sus partes (D-1). Sin seguros declarados, la línea lo dice (K-3).
// ---------------------------------------------------------------------------------------------------------------------
function NextCard({ model }: { model: CreditModel }) {
  const next = model.next!;
  const total = next.payment + next.insurance;
  const of = model.fromStartAnchor ? c.detail.installmentOfFromStart : c.detail.installmentOf;
  return (
    <Card labelledBy="credit-next">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Eyebrow id="credit-next">{c.detail.next}</Eyebrow>
        <span className="font-mono text-[0.8125rem] text-ink-secondary">{dateLabel(next.dueDate)}</span>
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="text-[length:var(--body-s-size)] text-ink">{of(next.n, model.lastN)}</p>
        <p className="text-[2rem] leading-[1.1] font-semibold tracking-[-0.02em] text-ink tabular-nums">{cop(total)}</p>
      </div>
      <Breakdown principal={next.principal} interest={next.interest} insurance={next.insurance} hasInsurance={model.hasInsurance} totalLabel={c.detail.total} total={total} />
      <p className="text-[0.75rem] leading-[1.4] text-pretty text-ink-secondary">{c.detail.componentsNote}</p>
      {/* M3 (verificación por agentes, 15 dic 2026): junto al desglose, donde se busca; «Pagado hasta hoy» conserva la nota larga. */}
      <Note icon="receipt">{c.paid.limitationShort}</Note>
      {next.n === model.lastN ? <Note>{c.detail.lastNote(cop(total))}</Note> : null}
      <Link href={`${creditPath(model.credit.id)}/tabla`} className="-ml-1 inline-flex min-h-11 items-center gap-1.5 self-start rounded-[var(--radius-md)] px-1 text-[length:var(--label-m-size)] font-semibold text-ink underline underline-offset-4 hover:bg-sunken">
        {c.actions.seeTable}<AppIcon name="arrow-right" weight="bold" size={16} />
      </Link>
    </Card>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// 09·1 · abonos registrados (con autor en Nosotros), lo pagado según la tabla y lo registrado en Juntia.
// ---------------------------------------------------------------------------------------------------------------------
function PrepaymentsCard({ model, members, onVoid }: { model: CreditModel; members: readonly Member[] | null; onVoid: ((id: string) => void) | null }) {
  const us = model.credit.context === "us";
  const items = model.prepayments;
  if (items.length === 0) return null;
  return (
    <Card labelledBy="credit-prepayments">
      <Eyebrow id="credit-prepayments">{c.prepayments.title}</Eyebrow>
      <ul className="flex flex-col">
        {items.map((p) => {
          const voided = p.voidedAt !== null;
          const who = us && p.author === "partner" ? c.prepayments.byPartner(authorName(p, members, "")) : null;
          const mode = p.settled ? c.prepayments.settled : p.mode === "installment" ? c.prepayments.installment : c.prepayments.term;
          return (
            <li key={p.id} className="flex items-center gap-3 border-b border-border py-2.5 last:border-b-0">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-saving-subtle text-saving"><AppIcon name="arrow-line-down" weight="bold" size={18} /></span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={`text-[length:var(--body-m-size)] font-semibold tabular-nums ${voided ? "text-ink-secondary line-through" : "text-ink"}`}>{cop(p.amount)}</span>
                <span className="text-[0.8125rem] text-pretty text-ink-secondary">
                  <span className="font-mono">{dateLabel(p.date)}</span> · {who ? `${who} · ` : ""}{voided ? c.prepayments.voided : mode}
                </span>
              </span>
              {!voided && onVoid ? <Button size="sm" variant="ghost" aria-label={c.prepayments.voidLabel(dateLabel(p.date))} onClick={() => onVoid(p.id)}>{c.prepayments.void}</Button> : null}
            </li>
          );
        })}
      </ul>
      <p className="text-[0.75rem] leading-[1.4] text-pretty text-ink-secondary">{c.prepayments.note}</p>
    </Card>
  );
}

function PaidCard({ model, us }: { model: CreditModel; us: boolean }) {
  const { paid, overdueSinceAnchor, anchorDate, credit } = model;
  const any = overdueSinceAnchor > 0;
  const rows = [
    { part: "principal" as const, label: c.parts.principal, amount: paid.principal },
    { part: "interest" as const, label: c.parts.interest, amount: paid.interest },
    ...(model.hasInsurance ? [{ part: "insurance" as const, label: c.parts.insurance, amount: paid.insurance }] : []),
  ];
  return (
    <Card labelledBy="credit-paid">
      <Eyebrow id="credit-paid">{c.paid.title}</Eyebrow>
      {any ? <p className="-mt-1 text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{(us ? c.paid.bodyUs : c.paid.bodyMe)(overdueSinceAnchor)}</p> : null}
      {any ? (
        <>
          <dl className="flex flex-col">
            {rows.map((r) => (
              <div key={r.part} className="grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border py-2.5 last:border-b-0">
                <Swatch part={r.part} />
                <dt className="inline-flex items-center gap-1.5 text-[length:var(--body-m-size)] text-ink"><AppIcon name={partIcon[r.part]} weight="bold" size={14} className="shrink-0" />{r.label}{r.part === "principal" ? <span className="text-[0.8125rem] text-ink-secondary"> · {c.parts.ofInstallments}</span> : null}</dt>
                <dd className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(r.amount)}</dd>
              </div>
            ))}
            {!model.hasInsurance ? (
              <div className="grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-2.5 py-2.5">
                <Swatch part="insurance" />
                <dt className="inline-flex items-center gap-1.5 text-[length:var(--body-m-size)] text-ink"><AppIcon name={partIcon.insurance} weight="bold" size={14} />{c.parts.insurance}</dt>
                <dd className="text-[length:var(--body-s-size)] text-ink-secondary italic">{c.parts.noInsurance}</dd>
              </div>
            ) : null}
          </dl>
        </>
      ) : (
        <p className="text-[0.8125rem] leading-[1.45] text-ink-secondary">{credit.startKind === "anchor" || anchorDate ? c.paid.none : c.paid.noneStart}</p>
      )}
      {anchorDate ? (
        <div className="flex items-start gap-2.5 rounded-[16px] border-[1.5px] border-dashed border-border-emphasis p-3.5">
          <AppIcon name="circle-dashed" size={20} className="shrink-0 text-ink-secondary" />
          <span className="flex flex-col gap-0.5 text-[0.8125rem] leading-[1.45]">
            <b className="font-semibold text-ink">{c.paid.undisclosedTitle(dateLabel(anchorDate))}</b>
            <span className="text-pretty text-ink-secondary">{c.paid.undisclosedBody}</span>
          </span>
        </div>
      ) : null}
      <Note icon="receipt">{c.paid.limitation}</Note>
    </Card>
  );
}

function RegisteredCard({ model, onLink }: { model: CreditModel; onLink: (() => void) | null }) {
  const linked = model.credit.recurringRuleId;
  const list = [...model.registered].sort((a, b) => (a.plannedDate < b.plannedDate ? 1 : -1));
  const recent = list.slice(0, 3);
  const ns = list.map((r) => r.n).filter((n): n is number => n !== null);
  const ruleNotice = model.rule.kind === "paused" ? c.registered.paused : model.rule.kind === "ended" ? c.registered.ended
    : model.rule.kind === "otherAmount" && model.rule.ruleAmount !== null && !model.change ? c.registered.otherAmount(cop(model.rule.ruleAmount)) : null;
  return (
    <Card labelledBy="credit-registered">
      <Eyebrow id="credit-registered">{c.registered.title}</Eyebrow>
      {linked ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-2 text-[length:var(--body-m-size)] font-semibold text-ink">
              <AppIcon name="repeat" weight="bold" size={18} className="shrink-0 text-ink-secondary" />
              <span className="min-w-0 text-pretty">{model.ruleName ? c.registered.linked(model.ruleName) : c.registered.linkedUnnamed}</span>
            </span>
            <Link href={`/plan/recurrentes/${linked}`} className="-mr-1 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] px-1 text-[length:var(--label-m-size)] font-semibold text-ink hover:bg-sunken">{c.registered.open}<AppIcon name="caret-right" weight="bold" size={14} /></Link>
          </div>
          <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.registered.body}</p>
          {ruleNotice ? <InlineNotice icon={model.rule.kind === "paused" ? "pause" : "info"}>{ruleNotice}</InlineNotice> : null}
          {recent.length > 0 ? (
            <ul className="flex flex-col">
              {recent.map((r) => (
                <li key={r.transactionId} className="flex items-center gap-3 border-b border-border py-2.5 last:border-b-0">
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-sunken font-mono text-[0.875rem] font-semibold text-ink">{r.n ?? "·"}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[length:var(--body-m-size)] font-semibold text-ink">{r.n !== null ? c.registered.installment(r.n) : dateLabel(r.plannedDate)}</span>
                    <span className="text-[0.75rem] text-ink-secondary">
                      <span className="font-mono">{dateLabel(r.transactionDate)}</span> · <Link href={`/actividad/${r.transactionId}`} className="underline-offset-2 hover:underline">{c.registered.seeActivity}</Link>
                    </span>
                  </span>
                  <Chip tone="saving" icon="check-circle">{c.registered.confirmed}</Chip>
                </li>
              ))}
            </ul>
          ) : <p className="text-[0.8125rem] text-ink-secondary">{c.registered.noneYet}</p>}
          {list.length > 0 ? (
            <p className="text-[0.75rem] text-ink-secondary">
              {ns.length > 0 ? c.registered.total(list.length, Math.min(...ns), Math.max(...ns)) : c.registered.totalPlain(list.length)}
            </p>
          ) : null}
          {onLink ? <Button size="sm" variant="ghost" icon="link" className="self-start" onClick={onLink}>{c.registered.change}</Button> : null}
        </>
      ) : (
        <>
          <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.registered.none}</p>
          {onLink ? <Button variant="secondary" icon="link" className="self-start" onClick={onLink}>{c.registered.link}</Button> : null}
        </>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// 09·1g · la responsabilidad acordada, informativa (FR-075): la parte de cada uno del saldo y de la cuota.
// ---------------------------------------------------------------------------------------------------------------------
function SharesCard({ model, onEdit }: { model: CreditModel; onEdit: (() => void) | null }) {
  const shares = model.shares!;
  return (
    <Card labelledBy="credit-shares">
      <Eyebrow id="credit-shares">{c.shares.title}</Eyebrow>
      <ul className="flex flex-col">
        {shares.map((s) => (
          <li key={s.person} className="flex items-center gap-3 border-b border-border py-2.5 last:border-b-0">
            <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-full text-[0.875rem] font-semibold text-canvas ${s.joinOrder === 1 ? "bg-person-1" : "bg-person-2"}`}>{s.initial}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[length:var(--body-m-size)] font-semibold text-ink">{s.name} · {s.percent} %</span>
              <span className="text-[0.8125rem] text-ink-secondary tabular-nums">{c.shares.line(cop(s.balance), s.installment === null ? "—" : cop(s.installment))}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="flex items-start gap-1.5 text-[0.75rem] leading-[1.4] text-pretty text-ink-secondary"><AppIcon name="handshake" size={14} className="mt-px shrink-0" />{c.shares.note}</p>
      {onEdit ? <Button size="sm" variant="ghost" icon="pencil-simple" className="self-start" onClick={onEdit}>{c.shares.edit}</Button> : null}
    </Card>
  );
}
