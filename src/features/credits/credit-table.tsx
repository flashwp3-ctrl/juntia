"use client";
// 009 PR B · T026 (comps 09·2a a 09·2e; FR-044, FR-050, FR-056; K-1, K-3). La tabla de cuotas: a 1440, una tabla con
// columnas y rangos plegados; a 390, grupos (vencidas, próxima, futuras) con filas que se abren, sin desplazamiento
// horizontal de la página. Las marcas llevan texto e ícono, no solo color. Ninguna cuota se muestra pagada: lo vencido es
// «según la tabla» y solo lo confirmado desde la recurrencia es «Registrado en Juntia». Los abonos, el punto de partida y
// los extractos van como filas propias; lo anterior al punto de partida queda «sin desglosar».
import Link from "next/link";
import { Fragment, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { lastInstallmentCause, type InstallmentRow, type LastInstallmentCause, type ScheduleRow } from "@/domain/credits";
import type { CreditDetail } from "@/lib/db/credits";
import { copy } from "@/lib/copy/es";
import { Card, CreditHeader, creditPath, Eyebrow, Note, Swatch } from "./credit-ui";
import { cop, dateLabel, rateLabel, signed } from "./format";
import { authorName, buildCreditModel, markOf, type CreditModel, type Member } from "./model";

const c = copy.credits;
const t = c.table;

type Item =
  | { kind: "row"; row: ScheduleRow }
  | { kind: "gap"; key: string; rows: InstallmentRow[]; overdue: boolean };

/** Qué cuotas se ven sin desplegar: las tres últimas vencidas, la próxima y once más, y la última. El resto se pliega. */
function itemsOf(model: CreditModel, open: ReadonlySet<string>): Item[] {
  const inst = model.installments;
  if (inst.length === 0) return model.schedule.rows.map((row) => ({ kind: "row", row }));
  const nextIdx = model.next ? inst.findIndex((r) => r.n === model.next!.n) : inst.length;
  const visible = new Set<number>();
  for (let i = Math.max(0, nextIdx - 3); i < Math.min(inst.length, nextIdx + 12); i++) visible.add(inst[i]!.n);
  visible.add(inst.at(-1)!.n);
  if (nextIdx === inst.length) for (let i = Math.max(0, inst.length - 12); i < inst.length; i++) visible.add(inst[i]!.n);

  const out: Item[] = [];
  let pending: InstallmentRow[] = [];
  const flush = () => {
    if (pending.length === 0) return;
    const key = `${pending[0]!.n}-${pending.at(-1)!.n}`;
    if (open.has(key) || pending.length === 1) pending.forEach((row) => out.push({ kind: "row", row }));
    else out.push({ kind: "gap", key, rows: pending, overdue: pending.at(-1)!.dueDate <= model.today });
    pending = [];
  };
  for (const row of model.schedule.rows) {
    if (row.kind === "installment" && !visible.has(row.n)) { pending.push(row); continue; }
    flush();
    out.push({ kind: "row", row });
  }
  flush();
  return out;
}

type MarkInfo = { label: string; className: string; icon?: AppIconName };
function marksOf(row: InstallmentRow, model: CreditModel, cause: LastInstallmentCause, short = false): MarkInfo[] {
  const mark = markOf(row, model);
  const out: MarkInfo[] = [];
  if (mark === "next") out.push({ label: t.marks.next, className: "bg-primary text-on-action", icon: "arrow-circle-right" });
  if (mark === "future") out.push({ label: t.marks.future, className: "text-ink-secondary shadow-[inset_0_0_0_1px_var(--color-border-subtle)]", icon: "calendar-blank" });
  if (mark === "overdue") {
    out.push({ label: t.marks.overdue, className: "text-ink-secondary border border-dashed border-border-emphasis", icon: "clock-counter-clockwise" });
    out.push(model.registeredByN.has(row.n)
      ? { label: short ? t.marks.registeredShort : t.marks.registered, className: "bg-sunken text-ink shadow-[inset_0_0_0_1px_var(--color-border-strong)]", icon: "receipt" }
      : { label: t.marks.unregistered, className: "pl-0 text-ink-secondary", icon: "question" });
  }
  // M4: «ajusta el redondeo» solo si la diferencia es redondeo (lastInstallmentCause); si no, la última paga lo que queda.
  if (row.n === model.lastN && cause !== "same") out.push({ label: cause === "rounding" ? t.marks.last : t.marks.lastRest, className: "text-ink-secondary", icon: "info" });
  return out;
}

function Mark({ m }: { m: MarkInfo }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-[7px] px-[7px] py-[3px] text-[0.6875rem] leading-[1.2] font-semibold tracking-[0.03em] whitespace-nowrap ${m.className}`}>
      {m.icon ? <AppIcon name={m.icon} weight="bold" size={13} className="shrink-0" /> : null}
      {m.label}
    </span>
  );
}

/** «Ir a la próxima»: a la fila visible (la tabla a 1440 o la lista a 390). */
function jump(attr: "data-next" | "data-last", e: MouseEvent<HTMLAnchorElement>) {
  const target = [...document.querySelectorAll<HTMLElement>(`[${attr}]`)].find((el) => el.offsetParent !== null);
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ block: "center" });
  target.querySelector<HTMLElement>("summary")?.focus();
}

const toNext = (e: MouseEvent<HTMLAnchorElement>) => jump("data-next", e);
const toLast = (e: MouseEvent<HTMLAnchorElement>) => jump("data-last", e);

const modeText = (mode: "term" | "installment") => (mode === "term" ? c.prepayments.term : c.prepayments.installment);

/** El texto de una fila que no es cuota (abono, partida, extracto, cambios). */
function eventLine(row: Exclude<ScheduleRow, InstallmentRow>, model: CreditModel, members: readonly Member[] | null): { title: string; meta: string; amount: string | null; icon: AppIconName } {
  if (row.kind === "prepayment") {
    const e = model.prepayments.find((p) => p.id === row.eventId);
    const author = e && model.credit.context === "us" ? (e.author === "me" ? t.you : authorName(e, members, "")) : c.table.marks.registeredEvent;
    return { title: t.prepayment, meta: t.prepaymentMeta(dateLabel(row.date), author, row.balanceAfter === 0n ? c.prepayments.settled : modeText(row.mode)), amount: cop(row.amount), icon: "arrow-line-down" };
  }
  if (row.kind === "anchor") return { title: t.anchor, meta: t.anchorMeta(dateLabel(row.date)), amount: cop(row.amount), icon: "flag" };
  if (row.kind === "statement") return { title: t.statement, meta: `${t.statementMeta(dateLabel(row.date))} · ${row.difference === 0n ? c.statementSheet.same : signed(row.difference)}`, amount: cop(row.amount), icon: "file-text" };
  if (row.kind === "installment_change") return { title: t.installmentChange(dateLabel(row.date), cop(row.amount)), meta: "", amount: null, icon: "arrows-clockwise" };
  return { title: t.insuranceChange(dateLabel(row.date), cop(row.amount)), meta: "", amount: null, icon: "umbrella" };
}

export function CreditTableView({ detail, members }: { detail: CreditDetail; members: readonly Member[] | null }) {
  const model = useMemo(() => buildCreditModel(detail, members), [detail, members]);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const items = useMemo(() => itemsOf(model, open), [model, open]);
  const expand = (key: string) => setOpen((s) => new Set([...s, key]));
  const { credit } = model;
  const ins = model.hasInsurance;
  const total = (r: InstallmentRow) => r.payment + r.insurance;
  const last = model.installments.at(-1) ?? null;
  const prev = model.installments.at(-2) ?? null;
  const cause = useMemo(() => lastInstallmentCause(model.schedule), [model]);
  const totals = model.installments.reduce((s, r) => ({ interest: s.interest + r.interest, principal: s.principal + r.principal }), { interest: 0n, principal: 0n });
  const meta = (model.fromStartAnchor ? t.metaFromStart : t.meta)(rateLabel(credit.rateEaMillionths), model.installments.length);

  return (
    <>
      <CreditHeader title={t.title} back={{ href: creditPath(credit.id), label: credit.name }} meta={meta}
        actions={model.next ? <><a href="#proxima" onClick={toNext} className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] bg-raised px-[14px] py-2 text-[length:var(--label-m-size)] font-semibold text-ink shadow-raised hover:bg-sunken"><AppIcon name="arrow-circle-right" weight="bold" size={18} />{t.toNext}</a><a href="#ultima" onClick={toLast} className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border-[length:var(--border-strong)] border-border px-[14px] py-2 text-[length:var(--label-m-size)] font-semibold text-ink hover:bg-sunken"><AppIcon name="caret-double-down" weight="bold" size={18} />{t.toLast}</a></> : null} />
      <div className="flex flex-col gap-4 pt-5 pb-8 lg:pt-7">
        <Legend hasInsurance={ins} />
        {model.anchorDate ? (
          <div className="flex items-start gap-2.5 rounded-[16px] border-[1.5px] border-dashed border-border-emphasis p-3.5">
            <AppIcon name="circle-dashed" size={20} className="shrink-0 text-ink-secondary" />
            <span className="flex flex-col gap-0.5 text-[0.8125rem] leading-[1.45]">
              <b className="font-semibold text-ink">{t.undisclosedTitle(dateLabel(model.anchorDate))}</b>
              <span className="text-pretty text-ink-secondary">{t.undisclosedBody}</span>
            </span>
          </div>
        ) : null}

        {/* 1440: la tabla. Solo su caja se desplaza si hiciera falta; la página no. */}
        <div className="hidden overflow-x-auto rounded-[16px] bg-overlay shadow-[0_0_0_1px_var(--color-border-subtle)] lg:block">
          <table className="w-full border-separate border-spacing-0 text-[0.875rem] font-medium">
            <caption className="sr-only">{t.caption}</caption>
            <thead>
              <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:border-b-[1.5px] [&>th]:border-ink [&>th]:bg-overlay [&>th]:px-3 [&>th]:py-3 [&>th]:text-right [&>th]:text-[0.75rem] [&>th]:font-semibold [&>th]:tracking-[0.04em] [&>th]:whitespace-nowrap [&>th]:text-ink-secondary">
                <th scope="col" className="!text-left">{t.cols.n}</th>
                <th scope="col" className="!text-left">{t.cols.date}</th>
                <th scope="col"><span className="inline-flex items-center gap-1.5"><Swatch part="principal" />{t.cols.principal}</span></th>
                <th scope="col"><span className="inline-flex items-center gap-1.5"><Swatch part="interest" />{t.cols.interest}</span></th>
                {ins ? <th scope="col"><span className="inline-flex items-center gap-1.5"><Swatch part="insurance" />{t.cols.insurance}</span></th> : null}
                <th scope="col">{t.cols.total}</th>
                <th scope="col">{t.cols.balance}</th>
                <th scope="col" className="!text-left">{t.cols.mark}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                if (item.kind === "gap") {
                  const from = item.rows[0]!.n, to = item.rows.at(-1)!.n;
                  return (
                    <tr key={`gap-${item.key}`}>
                      <td colSpan={ins ? 8 : 7} className="border-b border-border px-3 py-1.5 text-center">
                        <button type="button" aria-expanded={false} onClick={() => expand(item.key)} className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] px-3 font-mono text-[0.75rem] text-ink-secondary hover:bg-sunken hover:text-ink">
                          <AppIcon name="caret-down" weight="bold" size={14} />
                          {(item.overdue ? t.collapsedOverdue : t.collapsedFuture)(from, to)} · {t.showRange(from, to)}
                        </button>
                      </td>
                    </tr>
                  );
                }
                const row = item.row;
                if (row.kind !== "installment") {
                  const e = eventLine(row, model, members);
                  return (
                    <tr key={row.eventId} className="[&>td]:border-b [&>td]:border-border [&>td]:bg-sunken [&>td]:px-3 [&>td]:py-2.5">
                      <td className="text-left"><span className="inline-flex items-center gap-1.5 font-semibold text-ink"><AppIcon name={e.icon} weight="bold" size={16} />{e.title}</span></td>
                      {/* Sobre bg-sunken, el meta va en text-ink: text-ink-secondary da 4,3:1 en claro (axe, CI de a9e0f0d). */}
                      <td colSpan={ins ? 4 : 3} className="text-left text-ink">{e.meta}</td>
                      <td className="text-right font-semibold text-ink tabular-nums">{e.amount}</td>
                      <td className="text-right text-ink tabular-nums">{"balanceAfter" in row ? cop(row.balanceAfter) : ""}</td>
                      <td className="text-left"><Mark m={{ label: t.marks.registeredEvent, className: "bg-overlay text-ink shadow-[inset_0_0_0_1px_var(--color-border-strong)]", icon: "check" }} /></td>
                    </tr>
                  );
                }
                const mark = markOf(row, model);
                const tone = mark === "next" ? "[&>td]:bg-raised [&>td]:font-semibold [&>td]:text-ink" : mark === "overdue" ? "[&>td]:text-ink-secondary" : "[&>td]:text-ink";
                return (
                  <tr key={`n-${row.n}`} id={mark === "next" ? "proxima" : row.n === model.lastN ? "ultima" : undefined} data-next={mark === "next" ? "" : undefined} data-last={row.n === model.lastN ? "" : undefined} className={`scroll-mt-24 [&>td]:border-b [&>td]:border-border [&>td]:px-3 [&>td]:py-[9px] [&>td]:whitespace-nowrap ${tone}`}>
                    <td className={`text-left tabular-nums ${mark === "next" ? "shadow-[inset_3px_0_0_var(--color-action-primary)]" : ""}`}>{row.n}</td>
                    <td className="text-left font-mono text-[0.8125rem]">{dateLabel(row.dueDate)}</td>
                    <td className="text-right tabular-nums">{cop(row.principal)}</td>
                    <td className="text-right tabular-nums">{cop(row.interest)}</td>
                    {ins ? <td className="text-right tabular-nums">{cop(row.insurance)}</td> : null}
                    <td className="text-right tabular-nums">{cop(total(row))}</td>
                    <td className="text-right tabular-nums">{cop(row.balanceAfter)}</td>
                    <td className="text-left"><span className="flex flex-wrap gap-1">{marksOf(row, model, cause).map((m) => <Mark key={m.label} m={m} />)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 390: los grupos con filas que se abren. */}
        <MobileList model={model} items={items} members={members} cause={cause} onExpand={expand} />

        {last && prev && cause !== "same" ? (
          <Note>{cause === "rounding"
            ? (last.payment < prev.payment ? t.lastNote(cop(total(last)), cop(prev.payment - last.payment)) : t.lastNoteRoundingMore(cop(total(last)), cop(last.payment - prev.payment)))
            : cause === "prepayment_term" && last.payment < prev.payment ? t.lastNotePrepayment(cop(total(last)), cop(prev.payment - last.payment))
              : t.lastNoteSettles(cop(total(last)))}</Note>
        ) : null}
        <Note icon="receipt">{c.paid.limitation}</Note>
        <Card labelledBy="table-totals" className="lg:max-w-[34rem]">
          <Eyebrow id="table-totals">{t.totalsTitle}</Eyebrow>
          <p className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{t.totals(cop(totals.interest), cop(totals.principal))}</p>
          <p className="text-[0.75rem] text-ink-secondary">{t.totalsNote}</p>
        </Card>
        <Link href={creditPath(credit.id)} className="-ml-1 inline-flex min-h-11 items-center gap-1.5 self-start rounded-[var(--radius-md)] px-1 text-[length:var(--label-m-size)] font-semibold text-ink underline underline-offset-4 hover:bg-sunken">
          <AppIcon name="caret-left" weight="bold" size={16} />{c.back.prefix}{credit.name}
        </Link>
      </div>
    </>
  );
}

function Legend({ hasInsurance }: { hasInsurance: boolean }) {
  const items: MarkInfo[] = [
    { label: t.legend.overdue, className: "text-ink-secondary border border-dashed border-border-emphasis", icon: "clock-counter-clockwise" },
    { label: t.legend.registered, className: "bg-sunken text-ink shadow-[inset_0_0_0_1px_var(--color-border-strong)]", icon: "receipt" },
    { label: t.legend.unregistered, className: "pl-0 text-ink-secondary", icon: "question" },
    { label: t.legend.next, className: "bg-primary text-on-action", icon: "arrow-circle-right" },
    { label: t.legend.future, className: "text-ink-secondary shadow-[inset_0_0_0_1px_var(--color-border-subtle)]", icon: "calendar-blank" },
  ];
  return (
    <div className="flex flex-col gap-2.5">
      <ul className="flex flex-wrap gap-1.5">{items.map((m) => <li key={m.label}><Mark m={m} /></li>)}</ul>
      <p className="flex items-start gap-1.5 text-[0.75rem] leading-[1.45] text-pretty text-ink-secondary"><AppIcon name="info" size={14} className="mt-px shrink-0" />{t.legendNote}</p>
      {!hasInsurance ? <p className="flex items-start gap-1.5 text-[0.75rem] leading-[1.45] text-pretty text-ink-secondary"><AppIcon name="shield-check" size={14} className="mt-px shrink-0" />{t.noInsurance}</p> : null}
    </div>
  );
}

function MobileList({ model, items, members, cause, onExpand }: { model: CreditModel; items: Item[]; members: readonly Member[] | null; cause: LastInstallmentCause; onExpand: (key: string) => void }) {
  const groups: { key: "overdue" | "next" | "future"; items: Item[] }[] = [{ key: "overdue", items: [] }, { key: "next", items: [] }, { key: "future", items: [] }];
  for (const item of items) {
    const date = item.kind === "gap" ? item.rows[0]!.dueDate : item.row.kind === "installment" ? item.row.dueDate : item.row.date;
    const isNext = item.kind === "row" && item.row.kind === "installment" && model.next?.n === item.row.n;
    groups[isNext ? 1 : date <= model.today ? 0 : 2]!.items.push(item);
  }
  return (
    <div className="flex flex-col gap-2 lg:hidden">
      {groups.filter((g) => g.items.length > 0).map((g) => (
        <section key={g.key} aria-labelledby={`grp-${g.key}`} className="flex flex-col">
          <h2 id={`grp-${g.key}`} className="flex items-baseline justify-between gap-2 border-b border-ink pt-4 pb-1 text-[0.875rem] font-semibold text-ink">{t.groups[g.key]}</h2>
          <ul className="flex flex-col">
            {g.items.map((item) => <MobileItem key={item.kind === "gap" ? `gap-${item.key}` : item.row.kind === "installment" ? `n-${item.row.n}` : item.row.eventId} item={item} model={model} members={members} cause={cause} onExpand={onExpand} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function MobileItem({ item, model, members, cause, onExpand }: { item: Item; model: CreditModel; members: readonly Member[] | null; cause: LastInstallmentCause; onExpand: (key: string) => void }) {
  if (item.kind === "gap") {
    const from = item.rows[0]!.n, to = item.rows.at(-1)!.n;
    return (
      <li className="border-b border-border py-1">
        <button type="button" aria-expanded={false} onClick={() => onExpand(item.key)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] font-mono text-[0.75rem] text-ink-secondary hover:bg-sunken">
          <AppIcon name="caret-down" weight="bold" size={14} />{t.showRange(from, to)}
        </button>
      </li>
    );
  }
  const row = item.row;
  if (row.kind !== "installment") {
    const e = eventLine(row, model, members);
    return (
      <li className="my-1 flex items-center gap-3 rounded-[16px] bg-sunken p-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-overlay text-ink"><AppIcon name={e.icon} weight="bold" size={18} /></span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[length:var(--body-m-size)] font-semibold text-pretty text-ink">{e.title}</span>
          {e.meta ? <span className="text-[0.75rem] text-pretty text-ink">{e.meta}</span> : null}
        </span>
        {e.amount ? <span className="text-[0.9375rem] font-semibold text-ink tabular-nums">{e.amount}</span> : null}
      </li>
    );
  }
  const mark = markOf(row, model);
  const num = mark === "next" ? "bg-primary text-on-action" : mark === "overdue" ? "border-[1.5px] border-dashed border-border-emphasis text-ink-secondary" : "bg-raised text-ink";
  const box = mark === "next" ? "-mx-3 my-1 rounded-[16px] bg-raised px-3 shadow-[inset_0_0_0_2px_var(--color-action-primary)]" : "border-b border-border";
  return (
    <li data-next={mark === "next" ? "" : undefined} data-last={row.n === model.lastN ? "" : undefined} className={box}>
      <details className="group">
        <summary className="grid min-h-[60px] cursor-pointer list-none grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className={`grid size-10 place-items-center rounded-[12px] font-mono text-[0.875rem] font-semibold ${num}`}>{row.n}</span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="font-mono text-[0.8125rem] text-ink-secondary"><span className="sr-only">{t.cols.n} {row.n} · </span>{dateLabel(row.dueDate)}</span>
            <span className="flex flex-wrap gap-1">{marksOf(row, model, cause, true).map((m) => <Mark key={m.label} m={m} />)}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className={`text-[0.9375rem] tabular-nums ${mark === "overdue" ? "font-medium text-ink-secondary" : "font-semibold text-ink"}`}>{cop(row.payment + row.insurance)}</span>
            <AppIcon name="caret-down" weight="bold" size={14} className="text-ink-secondary transition-transform group-open:rotate-180" />
            <span className="sr-only">{t.expand(row.n)}</span>
          </span>
        </summary>
        <dl className="grid grid-cols-[14px_minmax(0,1fr)_auto] gap-x-2.5 gap-y-1.5 pb-3 pl-[52px] text-[0.8125rem]">
          <Detail part="principal" label={c.parts.principal} value={cop(row.principal)} />
          <Detail part="interest" label={c.parts.interest} value={cop(row.interest)} />
          {model.hasInsurance ? <Detail part="insurance" label={c.parts.insurance} value={cop(row.insurance)} /> : null}
          <dt className="col-span-2 text-ink-secondary">{t.cols.balance}</dt><dd className="text-right text-ink tabular-nums">{cop(row.balanceAfter)}</dd>
        </dl>
      </details>
    </li>
  );
}

function Detail({ part, label, value }: { part: "principal" | "interest" | "insurance"; label: string; value: string }): ReactNode {
  return (
    <Fragment>
      <Swatch part={part} className="mt-0.5 size-3.5 rounded-[4px]" />
      <dt className="text-ink">{label}</dt>
      <dd className="text-right font-semibold text-ink tabular-nums">{value}</dd>
    </Fragment>
  );
}

