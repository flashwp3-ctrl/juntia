"use client";
// 010 PR B · T023, T025 a T028 (comps 10·3a a 10·3c; FR-020, FR-021, FR-024, FR-031 a FR-036, FR-040, FR-051, FR-052, FR-055,
// FR-081; M1 y FR-021 de GPT). El detalle de un elemento:
// - el dato vigente con su fecha y su marca de desactualizado, y «Actualizar» y «Editar»;
// - en un bien con crédito vinculado, «Valor menos lo que se debe», siempre rotulado como estimado: es informativo y no
//   cambia el patrimonio neto, porque el crédito resta una sola vez, en Deudas (FR-033). Sin deuda vigente (pagado), no hay
//   resta (P-9). Se vincula y se desvincula aquí; un bien archivado conserva el vínculo y se puede desvincular (M1);
// - en el inmueble sobre planos, cómo cuenta: solo lo pagado; el precio final es informativo (FR-034, FR-036);
// - en Nosotros, la participación informativa (FR-051, FR-052);
// - los datos y el historial, con las fotos anuladas tachadas. Anular no borra (FR-021, FR-055).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Chip } from "@/features/credits/credit-ui";
import { cop, dateLabel } from "@/features/credits/format";
import { copy } from "@/lib/copy/es";
import { ItemFormSheet } from "./item-form";
import type { DetailModel, HistoryEntry, LinkedCredit, Member } from "./model";
import { authorLabel, NetWorthHeader, StaleChip } from "./net-worth-ui";
import { NET_WORTH_PATH } from "./paths";
import { ArchiveSheet, LinkSheet, SharesSheet, SnapshotSheet, UnlinkSheet, VoidSheet, type SheetItem } from "./sheets";

const c = copy.netWorth;
const d = c.detail;
type Sheet = null | "snapshot" | "edit" | "archive" | "shares" | "link" | { void: HistoryEntry } | { unlink: LinkedCredit };

function Card({ id, title, children, className = "" }: { id: string; title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={title ? id : undefined} className={`flex flex-col gap-3 rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-subtle)] lg:p-[22px] ${className}`}>
      {title ? <h2 id={id} className="text-[0.75rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase">{title}</h2> : null}
      {children}
    </section>
  );
}

export function NetWorthItemView({ model, members }: { model: DetailModel; members: readonly Member[] | null }) {
  const router = useRouter();
  const { item, row } = model;
  const us = item.context === "us";
  const ctx = us ? "us" : "me";
  const archived = item.status === "archived";
  const valueKey = item.itemType === "off_plan" ? "off_plan" : item.itemClass;
  const [sheet, setSheet] = useState<Sheet>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const open = (next: Exclude<Sheet, null>) => { setFlash(null); setSheet(next); };
  const close = () => setSheet(null);
  const onSaved = (message: string) => { setSheet(null); setConflict(false); setFlash(message); router.refresh(); };
  const onConflict = () => { setConflict(true); router.refresh(); };
  const sheetItem: SheetItem = { id: item.id, name: item.name, version: item.version, itemClass: item.itemClass, itemType: item.itemType };
  const current = row.value !== null && row.asOfDate ? { amount: row.value, asOfDate: row.asOfDate } : null;
  const updateLabel = current === null ? c.actions.addSnapshot : item.itemType === "off_plan" ? c.actions.updatePaid : item.itemClass === "asset" ? c.actions.updateValue : c.actions.updateBalance;
  const by = us ? authorLabel(row.author, members) : null;

  const chips = (
    <>
      <Chip tone="outline" icon={us ? "users-three" : "lock-simple"}>{us ? d.shared : d.private}</Chip>
      {row.linked && item.itemClass === "asset" ? <Chip icon="link">{d.withCredit}</Chip> : null}
      {archived ? <Chip icon="archive">{d.archivedChip}</Chip> : null}
    </>
  );

  return (
    <>
      <NetWorthHeader title={item.name} back={{ href: NET_WORTH_PATH, label: c.back.summary }} meta={c.types[item.itemType]} chips={chips} />
      <div className="flex flex-col gap-4 pt-5 pb-8 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:items-start lg:gap-x-7 lg:pt-7">
        {flash || conflict ? (
          <div className="flex flex-col gap-2 lg:col-span-2">
            {conflict ? <InlineNotice tone="danger" icon="warning-circle">{c.notices.conflict}</InlineNotice> : null}
            {flash && !conflict ? <InlineNotice tone="success" icon="check-circle">{flash}</InlineNotice> : null}
          </div>
        ) : null}
        <div className="flex flex-col gap-4">
          {/* El dato vigente (10·3): importe, fecha, autor en Nosotros y marca de desactualizado (ícono y texto). */}
          <Card id="nw-value">
            <div className="flex items-start gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h2 className="text-[0.75rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase">{d.value[valueKey]}</h2>
                {current ? (
                  <p className={`text-[clamp(2.125rem,10vw,3rem)] leading-[1.05] font-bold tracking-[-0.025em] text-ink tabular-nums ${archived ? "line-through decoration-1" : ""}`}>{cop(current.amount)}</p>
                ) : <p className="text-[length:var(--body-m-size)] font-medium text-ink-secondary">{d.noBalance}</p>}
                {current ? (
                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.8125rem] text-ink-secondary">
                    <AppIcon name="calendar-blank" size={15} className="shrink-0" />
                    <span>{d.declared(dateLabel(current.asOfDate))}</span>
                    {by ? <span>· {by}</span> : null}
                  </p>
                ) : null}
                {row.stale && row.daysSince !== null && !archived ? <span className="pt-1"><StaleChip days={row.daysSince} /></span> : null}
              </div>
            </div>
            {archived ? <InlineNotice icon="archive">{d.archivedNote}</InlineNotice> : (
              <div className="flex flex-wrap gap-2">
                <Button icon={current ? "arrow-clockwise" : "plus"} onClick={() => open("snapshot")}>{updateLabel}</Button>
                <Button variant="secondary" icon="pencil-simple" onClick={() => open("edit")}>{c.actions.edit}</Button>
              </div>
            )}
          </Card>
          {item.itemClass === "asset" ? <CreditCard model={model} ctx={ctx} archived={archived} onLink={() => open("link")} onUnlink={(l) => open({ unlink: l })} /> : null}
          {item.itemType === "off_plan" ? <OffPlanCard model={model} ctx={ctx} /> : null}
        </div>
        <div className="flex flex-col gap-4">
          {us && model.shares ? (
            <Card id="nw-shares" title={d.shares.title}>
              <ul className="flex flex-col gap-2">
                {model.shares.map((s) => (
                  <li key={s.userId} className="flex items-center gap-3">
                    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-[0.875rem] font-semibold text-ink">{s.initial}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[length:var(--label-m-size)] font-semibold text-ink">{s.name} · {s.percent} %</span>
                      <span className="text-[0.75rem] text-ink-secondary">{item.itemClass === "liability" ? d.shares.partDebt : d.shares.part}</span>
                    </span>
                    <span className="shrink-0 text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{s.part !== null ? cop(s.part) : "—"}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{current ? d.shares.body : d.shares.noValue}</p>
              {!archived && members ? <Button size="sm" variant="secondary" icon="pencil-simple" className="self-start" onClick={() => open("shares")}>{c.actions.shares}</Button> : null}
            </Card>
          ) : null}
          <DataCard model={model} />
          <HistoryCard model={model} members={us ? members : null} onVoid={archived ? null : (h) => open({ void: h })} />
          {!archived ? <Button variant="ghost" icon="archive" className="self-start" onClick={() => open("archive")}>{c.actions.archive}</Button> : null}
        </div>
      </div>

      {!archived ? (
        <>
          <SnapshotSheet open={sheet === "snapshot"} onOpenChange={(o) => (o ? open("snapshot") : close())} item={{ ...sheetItem, current }} today={model.today} onSaved={onSaved} />
          <ItemFormSheet open={sheet === "edit"} onOpenChange={(o) => (o ? open("edit") : close())} context={ctx} today={model.today} item={item} onSaved={(m) => onSaved(m)} onConflict={onConflict} />
          <VoidSheet open={typeof sheet === "object" && sheet !== null && "void" in sheet} onOpenChange={(o) => { if (!o) close(); }}
            snapshot={typeof sheet === "object" && sheet && "void" in sheet ? { id: sheet.void.id, amount: sheet.void.amount, asOfDate: sheet.void.asOfDate } : null} onSaved={onSaved} />
          <ArchiveSheet open={sheet === "archive"} onOpenChange={(o) => (o ? open("archive") : close())} item={sheetItem} linked={row.linked} onSaved={onSaved} onConflict={onConflict} />
          {members && us ? <SharesSheet open={sheet === "shares"} onOpenChange={(o) => (o ? open("shares") : close())} item={sheetItem} members={members} shares={model.shares ?? []} onSaved={onSaved} onConflict={onConflict} /> : null}
          {item.itemClass === "asset" ? <LinkSheet open={sheet === "link"} onOpenChange={(o) => (o ? open("link") : close())} item={sheetItem} options={model.linkOptions} onSaved={onSaved} onConflict={onConflict} /> : null}
        </>
      ) : null}
      {item.itemClass === "asset" ? (
        <UnlinkSheet open={typeof sheet === "object" && sheet !== null && "unlink" in sheet} onOpenChange={(o) => { if (!o) close(); }} item={sheetItem}
          credit={typeof sheet === "object" && sheet && "unlink" in sheet ? { id: sheet.unlink.id, name: sheet.unlink.name } : null} onSaved={onSaved} onConflict={onConflict} />
      ) : null}
    </>
  );
}

/** «Con su crédito» (FR-033; P-9): valor − saldo de capital a hoy = valor menos lo que se debe, rotulado como estimado. */
function CreditCard({ model, ctx, archived, onLink, onUnlink }: { model: DetailModel; ctx: "me" | "us"; archived: boolean; onLink: () => void; onUnlink: (l: LinkedCredit) => void }) {
  const { linked, row, equity } = model;
  const counting = linked.filter((l) => l.counts);
  return (
    <Card id="nw-credit" title={d.credit.title}>
      {linked.length === 0 ? (
        <>
          <p className="text-[0.875rem] leading-[1.45] text-pretty text-ink-secondary">{d.credit.none[ctx]}</p>
          {!archived ? <Button size="sm" variant="secondary" icon="link" className="self-start" onClick={onLink}>{c.actions.link}</Button> : null}
        </>
      ) : (
        <>
          {counting.length > 0 && row.value !== null && equity !== null ? (
            <dl className="flex flex-col">
              <div className="flex items-baseline justify-between gap-3 py-2 pl-7">
                <dt className="text-[0.875rem] font-semibold text-ink">{d.credit.value}</dt>
                <dd className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(row.value)}</dd>
              </div>
              {counting.map((l) => (
                <div key={l.id} className="relative flex items-baseline justify-between gap-3 border-t border-border py-2 pl-7">
                  <span aria-hidden="true" className="absolute top-2 left-1 text-[1rem] font-semibold text-ink-secondary">−</span>
                  <dt className="min-w-0 text-[0.875rem] font-semibold text-ink"><span className="sr-only">{c.a11y.minus} </span>{l.name} <span className="font-normal text-ink-secondary">· {d.credit.today}</span></dt>
                  <dd className="shrink-0 text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(l.balance)}</dd>
                </div>
              ))}
              <div className="relative flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink pt-3 pl-7">
                <span aria-hidden="true" className="absolute top-3 left-1 text-[1rem] font-semibold text-ink-secondary">=</span>
                <dt className="flex flex-col items-start gap-1 text-[0.875rem] font-semibold text-ink">
                  {d.credit.equity}
                  <Chip tone="warning" icon="approximate-equals">{d.credit.estimated}</Chip>
                </dt>
                <dd className="text-[clamp(1.5rem,7vw,1.875rem)] leading-[1.1] font-bold tracking-[-0.02em] text-ink tabular-nums"><span className="sr-only">{d.credit.estimated}: </span>{cop(equity)}</dd>
              </div>
            </dl>
          ) : counting.length > 0 ? (
            <p className="text-[0.875rem] leading-[1.45] text-pretty text-ink-secondary">{d.credit.noValue}</p>
          ) : (
            // B3 (#187): «pagado» solo si lo está; un crédito archivado tiene su propio texto, neutro.
            <p className="text-[0.875rem] leading-[1.45] text-pretty text-ink">{linked.every((l) => l.status === "paid") ? d.credit.paid : d.credit.archivedLinked}</p>
          )}
          {counting.length > 0 ? <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{d.credit.note[ctx]}</p> : null}
          <ul className="flex flex-col gap-1.5">
            {linked.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/plan/creditos/${l.id}`} className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] text-[0.875rem] font-semibold text-saving underline-offset-4 hover:underline">
                  <AppIcon name="hand-coins" size={16} />{l.name}
                </Link>
                {l.status === "paid" ? <Chip tone="solid" icon="check">{d.credit.paidChip}</Chip> : null}
                {l.status === "archived" ? <Chip icon="archive">{d.credit.archivedChip}</Chip> : null}
                <Button size="sm" variant="ghost" icon="link-break" className="ml-auto" onClick={() => onUnlink(l)}>{c.actions.unlink}<span className="sr-only">: {l.name}</span></Button>
              </li>
            ))}
          </ul>
          {/* ADR-023: varios créditos por bien (cada crédito en un solo bien). Con uno vinculado, se ofrece otro elegible. */}
          {!archived && model.linkOptions.length > 0 ? <Button size="sm" variant="secondary" icon="link" className="self-start" onClick={onLink}>{c.actions.link}</Button> : null}
        </>
      )}
    </Card>
  );
}

/** El inmueble sobre planos (FR-034, FR-036): cuenta solo lo pagado; el precio final es informativo. */
function OffPlanCard({ model, ctx }: { model: DetailModel; ctx: "me" | "us" }) {
  const final = model.item.finalPriceMinor;
  return (
    <Card id="nw-offplan" title={d.offPlan.title}>
      <dl className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-0.5 rounded-[16px] bg-sunken px-3.5 py-3">
          <dt className="text-[0.75rem] font-semibold text-ink">{d.offPlan.paid}</dt>
          <dd className="text-[1.0625rem] font-semibold text-ink tabular-nums">{model.row.value !== null ? cop(model.row.value) : c.row.noBalance}</dd>
          <dd className="text-[0.75rem] text-ink">{d.offPlan.paidSub}</dd>
        </div>
        <div className="flex flex-col gap-0.5 rounded-[16px] border border-dashed border-border px-3.5 py-3">
          <dt className="text-[0.75rem] font-semibold text-ink">{d.offPlan.final}</dt>
          <dd className="text-[1.0625rem] font-semibold text-ink-secondary tabular-nums">{final !== null ? cop(final / 100n) : "—"}</dd>
          <dd className="text-[0.75rem] text-ink">{d.offPlan.finalSub}</dd>
        </div>
      </dl>
      <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink">{d.offPlan.builder}</p>
      <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{d.offPlan.expenses[ctx]}</p>
    </Card>
  );
}

function DataCard({ model }: { model: DetailModel }) {
  const { item } = model;
  const rows: [string, ReactNode, string | null][] = [];
  if (item.legalHolder) rows.push([d.data.holder, item.legalHolder, d.data.holderSub]);
  if (item.itemClass === "account") rows.push([d.data.availability, item.availability ? c.availability[item.availability] : c.availability.unset, null]);
  if (item.availability === "term" && item.maturityDate) rows.push([d.data.maturity, <span key="m" className="font-mono">{dateLabel(item.maturityDate)}</span>, null]);
  if (item.acquisitionMinor !== null) rows.push([d.data.acquisition, cop(item.acquisitionMinor / 100n), d.data.acquisitionSub]);
  rows.push([d.data.threshold, d.data.thresholdValue(model.threshold), d.data.thresholdSub(model.threshold)]);
  if (item.note) rows.push([d.data.note, item.note, null]);
  return (
    <Card id="nw-data" title={d.data.title}>
      <dl className="flex flex-col">
        {rows.map(([label, value, sub]) => (
          <div key={label} className="flex items-start justify-between gap-3 border-b border-border py-2.5 last:border-b-0">
            <dt className="flex min-w-0 flex-col">
              <span className="text-[0.875rem] text-ink">{label}</span>
              {sub ? <span className="text-[0.75rem] leading-[1.35] text-ink-secondary">{sub}</span> : null}
            </dt>
            <dd className="max-w-[55%] text-right text-[0.875rem] font-semibold text-pretty break-words text-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** El historial (FR-055): las anuladas tachadas y rotuladas, la vigente marcada; «Anular» en las no anuladas. */
function HistoryCard({ model, members, onVoid }: { model: DetailModel; members: readonly Member[] | null; onVoid: ((h: HistoryEntry) => void) | null }) {
  const key = model.item.itemType === "off_plan" ? "off_plan" : model.item.itemClass;
  return (
    <Card id="nw-history" title={d.history.title[key]}>
      {model.history.length === 0 ? <p className="text-[0.875rem] text-ink-secondary">{d.history.empty}</p> : (
        <ul className="flex flex-col">
          {model.history.map((h) => {
            const by = authorLabel(h.author, members);
            return (
              <li key={h.id} className="flex items-center gap-3 border-b border-border py-2.5 last:border-b-0">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={`text-[length:var(--body-m-size)] font-semibold tabular-nums ${h.voided ? "text-ink-secondary line-through" : "text-ink"}`}>{cop(h.amount)}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-[0.75rem] text-ink-secondary">
                    <span className="font-mono">{dateLabel(h.asOfDate)}</span>
                    {by ? <span>· {by}</span> : null}
                    {h.current ? <Chip tone="saving" icon="push-pin">{d.history.current}</Chip> : null}
                    {h.voided ? <Chip icon="prohibit">{d.history.voided}</Chip> : null}
                    {h.confirms && !h.voided ? <Chip tone="outline" icon="check">{d.history.confirmed}</Chip> : null}
                  </span>
                </span>
                {onVoid && !h.voided ? (
                  <Button size="sm" variant="ghost" onClick={() => onVoid(h)} aria-label={d.history.voidLabel(cop(h.amount), dateLabel(h.asOfDate))}>{c.actions.void}</Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{d.history.note}</p>
    </Card>
  );
}
