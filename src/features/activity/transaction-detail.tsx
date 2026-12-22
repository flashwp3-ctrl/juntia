// T068 / FR-037 (lectura); US-4.1 (entrada al detalle); 04·1 DETALLE DE GASTO y el panel de 04·7, en su versión privada:
// sin «Pagó», «Reparto» ni «A quién le corresponde», que son de pareja. P0-1, PR D (T082): Editar y «Eliminar gasto» o
// «Eliminar ingreso» al pie, sobre este mismo detalle (FR-037). En móvil es una pantalla con «Volver»; desde 1280, el panel de 400
// junto a la tabla, con «Cerrar».
import Link from "next/link";
import type { ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { CategoryIcon, categoryLook } from "@/components/ui/category-icon";
import { rowTitle, signedAmount } from "@/components/ui/expense-row";
import type { Transaction } from "@/domain/transactions";
import { TransactionActions } from "@/features/expenses/transaction-actions";
import { MoveToCouple } from "@/features/expenses/reclassify-move";
import { toSavedTransaction } from "@/features/expenses/saved";
import { ExpenseFundingDetail } from "@/features/expenses/goal-funding/funding-context";
import { copy } from "@/lib/copy/es";
import { instantInBogota, shortDate } from "@/lib/format";

const hit = "grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)] text-ink";

/** Encabezado móvil: Volver y el tipo de movimiento, como en 04·1. Oculto desde 1280, donde manda el de Actividad. */
export function DetailHeader({ title, backHref }: { title: string; backHref: string }) {
  return (
    <header className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 pt-4 xl:hidden">
      <Link href={backHref} className={`${hit} -ml-1 bg-raised shadow-raised hover:bg-sunken`}>
        <AppIcon name="caret-left" weight="bold" size={20} />
        <span className="sr-only">{copy.detail.back}</span>
      </Link>
      <h1 className="text-center text-[length:var(--body-l-size)] font-semibold text-ink">{title}</h1>
      <span />
    </header>
  );
}

function Fact({ icon, label, value }: { icon: AppIconName; label: string; value: string }) {
  return (
    // 005 · PR B (corrección 5, FR-042): con el texto al 200 %, etiqueta y valor no cabían en una línea a 390 y empujaban la página
    // (402 px bajo «Editar gasto» y «¿Eliminar este gasto?»). La fila envuelve: el valor baja, alineado a la derecha.
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-[length:var(--border-hairline)] border-border py-2.5">
      <dt className="flex items-center gap-2.5 text-[length:var(--body-m-size)] text-ink-secondary">
        <AppIcon name={icon} size={18} className="shrink-0" />
        {label}
      </dt>
      <dd className="ml-auto min-w-0 text-right text-[length:var(--body-m-size)] font-medium text-ink">{value}</dd>
    </div>
  );
}

/** `recurrence`: 007 PR A2b (T075; 07·13), la fila enlazada a la instancia que cumple este movimiento, si quien lo ve tiene la regla. */
export function TransactionDetail({ transaction, closeHref, recurrence }: { transaction: Transaction; closeHref: string; recurrence?: ReactNode }) {
  const titleId = `detalle-${transaction.id}`;
  const date = `${shortDate(transaction.transactionDate)} ${transaction.transactionDate.slice(0, 4)}`;
  return (
    <article aria-labelledby={titleId} data-transaction-detail="" className="flex flex-col gap-6 pt-6 xl:gap-5 xl:rounded-[var(--radius-xl)] xl:bg-raised xl:p-6 xl:pt-5 xl:shadow-raised">
      <div className="flex flex-col items-center gap-3 text-center xl:items-start xl:text-left">
        <div className="flex w-full items-start justify-center xl:justify-between">
          <CategoryIcon kind="category" category={transaction.categoryId} size="xl" />
          <Link href={closeHref} className={`${hit} hidden hover:bg-sunken xl:grid`}>
            <AppIcon name="x" weight="bold" size={18} />
            <span className="sr-only">{copy.detail.close}</span>
          </Link>
        </div>
        <h2 id={titleId} className="max-w-full font-serif text-[length:var(--title-l-size)] leading-[var(--title-l-line)] font-medium tracking-[var(--title-l-tracking)] break-words text-ink xl:text-[1.875rem]">
          {rowTitle(transaction)}
        </h2>
        <p className={`text-[length:var(--money-l-fit)] leading-[var(--money-l-line)] font-semibold tracking-[var(--money-l-tracking)] ${transaction.type === "income" ? "text-income" : "text-expense"}`}>
          {signedAmount(transaction)}
        </p>
      </div>
      <dl className="flex flex-col">
        <Fact icon={categoryLook(transaction.categoryId).icon} label={copy.detail.category} value={copy.categories[transaction.categoryId]} />
        <Fact icon="calendar-blank" label={copy.detail.date} value={date} />
        <Fact icon="lock-simple" label={copy.detail.context} value={copy.detail.contextValue} />
      </dl>
      {recurrence}
      <p className="text-[length:var(--body-s-size)] leading-[var(--body-s-line)] text-ink-secondary">
        {copy.detail.noted(instantInBogota(transaction.createdAt), transaction.version > 1)}
      </p>
      {/* 004 PR D (T063, T064): pagado con una meta personal: el uso, «Quitar el uso de la meta» y la LimitNote en A1. */}
      <ExpenseFundingDetail transactionId={transaction.id} version={transaction.version} />
      {/* PR C de la 003 (T050; FR-032): A1, solo con la pareja activa y nunca en un ingreso. */}
      <MoveToCouple transaction={toSavedTransaction(transaction)} />
      <TransactionActions transaction={toSavedTransaction(transaction)} backHref={closeHref} />
    </article>
  );
}
