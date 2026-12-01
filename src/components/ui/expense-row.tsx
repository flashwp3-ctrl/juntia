import type { ReactNode } from "react";
// T065 / US-3.2, US-6.1; COMPONENT_SPECIFICATIONS.md §ExpenseRow (02·1). Variantes de P0-1: gasto (tinta, sin signo) e
// ingreso («+», ficha arena, tinta). Todo es privado en P0-1, así que la meta lleva el candado de «Solo tú» (variante
// privado). Propuesta §15.9 «Gasto, ingreso y liquidación en tinta»: se aprueba viendo la pantalla.
// La fila entera es un enlace al detalle con el nombre accesible completo; la ficha y el candado son decorativos. El
// nombre sale de un texto oculto y no de aria-label, y lo visible queda fuera del árbol accesible: así el nombre puede
// decir «50.000 pesos» donde se ve «$ 50.000» sin romper «el texto visible está en el nombre» (WCAG 2.5.3, axe
// label-content-name-mismatch).
// Estado «nueva» (`isNew`): el fondo savingSubtle que se desvanece en 1,2 s (E5, PR D); con movimiento reducido el
// resaltado se mantiene sin desvanecerse (MOTION_SYSTEM.md §2, «Reduced motion»).
// Estado en vuelo (`pending`, UX lote 1, cambio 3): la fila de una creación que aún no tiene detalle. No es un enlace; dice
// «Guardando…» en la meta y en su nombre accesible, y nunca afirma que se guardó. F01 (auditoría Impeccable, nov 2026): el
// estado se marca sin opacidad sobre el texto (la opacidad bajaba la meta a 3,44:1). Usa el lenguaje de «pendiente» del
// sistema: contorno punteado `border.emphasis` (como el badge PENDIENTE, sin mover la geometría) y el reloj de arena junto
// a «Guardando…», en `status.pending`.
import Link from "next/link";
import { formatMoney } from "@/domain/money";
import type { Transaction } from "@/domain/transactions";
import { copy } from "@/lib/copy/es";
import { pesos } from "@/lib/format";
import { AppIcon } from "./app-icon";
import { CategoryIcon } from "./category-icon";

type ExpenseRowProps = {
  transaction: Transaction;
  href: string;
  /** «Hoy», «Ayer» o «3 oct»: lo calcula quien conoce el día de hoy en Bogotá. */
  dateLabel: string;
  isNew?: boolean;
  /** Creación en vuelo: `saving` mientras responde el servidor. */
  pending?: "saving";
  /** Fila temporal ya confirmada (lleva el UUID real, pero no viene del servidor): el revelado de E5 no la cuenta como visible (F51-13). */
  temporary?: boolean;
  /** Fila seleccionada en el panel de detalle de escritorio. */
  current?: boolean;
  className?: string;
  /** 006 PR B (06·5g): el plan del gasto, en la línea secundaria; la fila mide lo mismo con y sin él. */
  plan?: string | null;
  /** 004 PR D (T064; FR-071): la marca CON META de un gasto pagado con una meta, y su texto para el nombre accesible. */
  badge?: { node: ReactNode; label: string } | null;
};

export function rowTitle(transaction: Transaction) {
  return transaction.description ?? copy.categories[transaction.categoryId];
}

export function signedAmount(transaction: Transaction) {
  return `${transaction.type === "income" ? "+" : ""}${formatMoney(transaction.amount)}`;
}

export function ExpenseRow({ transaction, href, dateLabel, isNew = false, pending, temporary = false, current = false, className = "", badge = null, plan = null }: ExpenseRowProps) {
  const income = transaction.type === "income";
  const title = rowTitle(transaction);
  const pendingLabel = pending ? copy.row.pending.saving : null;
  const name = copy.row.accessibleName({ title, amount: pesos(transaction.amount), income, category: copy.categories[transaction.categoryId], date: dateLabel }) + (pendingLabel ? `, ${pendingLabel}` : "") + (plan ? `, ${copy.outings.rowPlan(plan)}` : "") + (badge ? `, ${badge.label}` : "");
  const content = (
    <>
      <span className="sr-only">{name}</span>
      <CategoryIcon kind="category" category={transaction.categoryId} />
      <span aria-hidden="true" className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[0.9375rem] leading-[1.3] font-semibold text-ink">{title}</span>
        {/* Sobre el fondo savingSubtle de la fila nueva, la meta pasa a tinta (text.secondary da 4,38:1 en claro). */}
        {/* PR #117 (autorizado el 27 nov 2026, «dale la opcion 1»; maestro, decisión 30): con un solo `truncate`, al 200 % a 390 la
            elipsis cortaba la fecha («Solo tú · 2…»). Como en la parte compartida de Inicio (F117-3): «Solo tú» y «· fecha» van
            aparte; la fecha ocupa su ancho natural y, si no cabe, baja entera a la siguiente línea (solo se recortaría si ni sola
            cupiera). A tamaño normal, en la misma línea y con la misma geometría que antes: el hueco tras el icono y antes de la
            etiqueta de guardado sigue siendo de 4 px (margen, no `gap`), y entre «Solo tú» y «·» va el mismo espacio, sin cortar. */}
        <span className="flex min-w-0 flex-wrap items-center text-[0.75rem] leading-[1.35] text-ink-secondary group-hover:text-ink group-aria-[current=page]:text-ink group-data-[new]:text-ink">
          <AppIcon name="lock-simple" size={12} className="mr-1 shrink-0" />
          <span className="max-w-full">{copy.row.onlyYou}{"\u00a0"}</span>
          <span className="min-w-0 truncate">· {dateLabel}{pendingLabel ? " ·" : ""}</span>
          {plan ? (
            <span data-plan-tag="" className="ml-1 inline-flex max-w-[55%] shrink-0 items-center gap-1">
              <span aria-hidden="true">·</span><AppIcon name="bookmark-simple" size={12} className="shrink-0" /><span className="truncate">{plan}</span>
            </span>
          ) : null}
          {pendingLabel ? (
            <span data-pending-label="" className="ml-1 flex shrink-0 items-center gap-1 font-semibold text-pending">
              <AppIcon name="hourglass-medium" size={12} className="shrink-0" />
              {pendingLabel}
            </span>
          ) : null}
        </span>
        {badge ? badge.node : null}
      </span>
      <span aria-hidden="true" data-row-amount="" className={`text-right text-[length:var(--money-s-size)] leading-[var(--money-s-line)] font-semibold whitespace-nowrap ${income ? "text-income" : "text-expense"}`}>
        {signedAmount(transaction)}
      </span>
    </>
  );
  const layout = "row-stack group -mx-2 grid min-h-[60px] grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] px-2 py-2.5";
  if (pending) {
    return (
      <div data-pending={pending} aria-busy={pending === "saving" ? true : undefined} data-transaction-id={transaction.id} className={`${layout} ${pending === "saving" ? "outline-[length:var(--border-strong)] -outline-offset-[1.5px] outline-border-emphasis outline-dashed" : ""} ${className}`}>
        {content}
      </div>
    );
  }
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      data-new={isNew ? "" : undefined}
      data-temp={temporary ? "" : undefined}
      data-transaction-id={transaction.id}
      className={`${layout} hover:bg-sunken aria-[current=page]:bg-sunken data-[new]:motion-safe:animate-[row-new_1.2s_ease-out] data-[new]:motion-reduce:bg-saving-subtle motion-safe:transition-[background-color,scale] motion-safe:duration-[var(--duration-instant)] motion-safe:active:scale-[.99] ${className}`}
    >
      {content}
    </Link>
  );
}
