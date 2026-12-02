"use client";
// T048, T049 (spec 003, PR C) / FR-044, FR-046; US-3.4; 04·1 (Recientes y ACTIVIDAD en Nosotros) y 04·7. La fila de un gasto
// compartido: el avatar de quien pagó (color, patrón e inicial por orden de ingreso), la descripción, «Pagó Tomás · 50/50 ·
// hoy» (y «movido desde Yo» para su autora) y el importe completo. Toda la fila es un enlace al detalle con el nombre
// accesible completo; lo visible queda fuera del árbol accesible (WCAG 2.5.3, como ExpenseRow). La liquidación es otra
// variante: ficha de contorno y «Liquidado · no es un gasto», sin enlace en el PR C (su detalle llega con el PR D).
import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Avatar } from "@/components/ui/avatar";
import { CategoryIcon } from "@/components/ui/category-icon";
import { initialOf } from "@/domain/account";
import { formatMoney } from "@/domain/money";
import type { Settlement } from "@/domain/balances";
import { useHighlightId } from "@/features/expenses/annotate-provider";
import { copy } from "@/lib/copy/es";
import { pesos } from "@/lib/format";
import type { SharedTransaction } from "@/lib/db/types";
import { memberName, rowMode, type MemberRef } from "./shared-format";
import { useFundingLookup } from "@/features/expenses/goal-funding/funding-context";
import { PlanTag, planLabel, usePlanName } from "@/features/outings/expense-plans";

export type { MemberRef } from "./shared-format";

/** `badge`: la marca de la fila, como en ExpenseRow; sin ella, la de la meta del contexto de Actividad. */
/** `onNavigate`: para abrir el movimiento en otro contexto (la fila de un plan de la pareja vista desde Yo). */
type SharedRowProps = { row: SharedTransaction; members: readonly MemberRef[]; href: string; dateLabel: string; current?: boolean; badge?: { node: ReactNode; label: string } | null;
  onNavigate?: (event: MouseEvent<HTMLAnchorElement>) => void };

export function SharedRow({ row, members, href, dateLabel, current = false, badge, onNavigate }: SharedRowProps) {
  const highlightId = useHighlightId();
  // 004 PR D (T064; FR-071): CON META o PENDIENTE DE {nombre}, con su texto en el nombre accesible.
  const lookup = useFundingLookup()(row.id);
  const funding = badge === undefined ? lookup : badge;
  const plan = usePlanName(row.id);
  const payer = members.find((member) => member.userId === row.payerUserId);
  const title = row.description ?? copy.categories[row.categoryId];
  const meta = copy.shared.row.meta(payer?.name ?? "", rowMode(row));
  const moved = row.movedFromMe ? ` · ${copy.move.movedFromMe}` : "";
  const name = copy.shared.row.accessibleName({ title, amount: pesos(row.amount), category: copy.categories[row.categoryId], date: dateLabel, meta: meta + moved }) + planLabel(plan) + (funding ? `, ${funding.label}` : "");
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      data-transaction-id={row.id}
      data-new={row.id === highlightId ? "" : undefined}
      className="row-stack group grid min-h-[60px] grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] py-2 aria-[current=page]:bg-sunken hover:bg-sunken data-[new]:motion-safe:animate-[row-new_1.2s_ease-out] data-[new]:motion-reduce:bg-saving-subtle"
    >
      <span className="sr-only">{name}</span>
      <CategoryIcon kind="category" category={row.categoryId} />
      <span aria-hidden="true" className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[0.9375rem] leading-[1.3] font-semibold text-ink">{title}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-[0.75rem] leading-[1.35] text-ink-secondary group-hover:text-ink group-aria-[current=page]:text-ink group-data-[new]:text-ink">
          {payer ? <Avatar person={payer.joinOrder} initial={initialOf(payer.name)} size={16} /> : null}
          <span className="truncate"><span>{meta}</span>{` · ${dateLabel}`}</span>
          {plan ? <PlanTag name={plan} /> : null}
        </span>
        {/* «movido desde Yo» en su propia línea: es la señal de A4 y no puede quedar cortada a 390. */}
        {row.movedFromMe ? <span className="text-[0.75rem] leading-[1.35] font-medium text-ink-secondary group-data-[new]:text-ink">{copy.move.movedFromMe}</span> : null}
        {funding ? funding.node : null}
      </span>
      <span aria-hidden="true" data-row-amount="" className="text-right text-[length:var(--money-s-size)] leading-[var(--money-s-line)] font-semibold whitespace-nowrap text-expense">{formatMoney(row.amount)}</span>
    </Link>
  );
}

/**
 * La liquidación en Actividad y en el historial de Balance (ExpenseRow, variante liquidación): ficha de contorno y
 * «Liquidado · no es un gasto». PR D (T062): con `href`, toda la fila lleva a su detalle (con «Anular»); una anulada sigue
 * en el historial, tachada y con «Anulada» (enmienda de ADR-007).
 */
export function SettlementRow({ settlement, members, dateLabel, href, current = false }: { settlement: Settlement & { id: string }; members: readonly MemberRef[]; dateLabel: string; href?: string; current?: boolean }) {
  const title = copy.shared.row.settlementTitle(memberName(members, settlement.fromUserId), memberName(members, settlement.toUserId));
  const voided = settlement.status === "voided";
  // Anulada primero: a 390 la línea se corta y lo que no puede perderse es que ya no cuenta.
  const meta = voided ? `${copy.balance.settlements.voided} · ${copy.shared.row.settlement}` : copy.shared.row.settlement;
  const body = (
    <>
      <span aria-hidden="true" className="grid size-10 place-items-center rounded-full border-[1.5px] border-dashed border-border-emphasis text-ink-secondary">
        <AppIcon name="arrows-left-right" size={18} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={`truncate text-[0.9375rem] leading-[1.3] font-semibold text-ink ${voided ? "line-through" : ""}`}>{title}</span>
        <span className="truncate text-[0.75rem] leading-[1.35] text-ink-secondary group-hover:text-ink group-aria-[current=page]:text-ink"><span>{meta}</span>{` · ${dateLabel}`}</span>
      </span>
      <span className={`text-right text-[length:var(--money-s-size)] leading-[var(--money-s-line)] font-semibold whitespace-nowrap text-ink-secondary ${voided ? "line-through" : ""} group-hover:text-ink group-aria-[current=page]:text-ink`}>{formatMoney(settlement.amount)}</span>
    </>
  );
  const layout = "row-stack grid min-h-[60px] grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2";
  if (!href) return <div data-settlement-id={settlement.id} className={layout}>{body}</div>;
  return (
    <Link href={href} aria-current={current ? "page" : undefined} data-settlement-id={settlement.id} className={`${layout} group rounded-[14px] aria-[current=page]:bg-sunken hover:bg-sunken`}>
      {body}
    </Link>
  );
}
