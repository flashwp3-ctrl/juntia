"use client";
// 010 PR B · T020 a T029 (comps 10·1 a 10·3; FR-024, FR-041, FR-042, FR-101). Las piezas comunes de Patrimonio: el
// encabezado de la ruta hija de Plan, el ícono de cada tipo (la clase da el fondo, nunca sola: también el nombre del tipo),
// la fila de un elemento con su fecha y su marca de desactualizado (ícono y texto, no solo color), la tarjeta de una sección
// y los estados de carga, error y no encontrado. Reutiliza la tarjeta, las fichas y la nota de Créditos (009).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { ContextSelector } from "@/components/shell/context-selector";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import type { ItemClass, ItemType } from "@/domain/net-worth";
import { Chip } from "@/features/credits/credit-ui";
import { cop, dateLabel } from "@/features/credits/format";
import { DistributionState } from "@/features/distribution/distribution-states";
import { copy } from "@/lib/copy/es";
import type { Author, CreditRow, ItemRow, Member } from "./model";
import { NET_WORTH_PATH, netWorthItemPath, linkStyles } from "./paths";

const c = copy.netWorth;

// ---------------------------------------------------------------------------------------------------------------------
// Encabezado (10·1 a 10·3): «‹ Plan» o «‹ Patrimonio», el selector de contexto, el título en serif, la línea de datos, las
// fichas y, a 1440, las acciones arriba a la derecha.
// ---------------------------------------------------------------------------------------------------------------------
type Back = { href: string; label: string };
export function NetWorthHeader({ title, back = { href: "/plan", label: c.back.plan }, meta, chips, actions, actionsOnMobile = true }: { title: string; back?: Back; meta?: ReactNode; chips?: ReactNode; actions?: ReactNode; actionsOnMobile?: boolean }) {
  return (
    <header className="flex flex-col gap-2 pt-2 lg:pt-0">
      <div className="flex min-h-11 flex-wrap items-center gap-2">
        <Link href={back.href} className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] px-2 text-[length:var(--label-m-size)] font-medium text-ink-secondary hover:bg-sunken hover:text-ink">
          <AppIcon name="caret-left" weight="bold" size={16} />
          <span><span className="sr-only">{c.back.prefix}</span>{back.label}</span>
        </Link>
        <ContextSelector className="ml-auto shrink-0 xl:hidden" />
      </div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-serif text-[clamp(1.875rem,8.6vw,2.25rem)] leading-[1.08] font-medium tracking-[var(--display-xl-tracking)] text-balance break-words text-ink lg:text-[clamp(2.4375rem,3.7vw,var(--display-xl-size))] lg:leading-[var(--display-xl-line)]">
            {title}
          </h1>
          {meta ? <p className="text-[0.8125rem] leading-[1.4] text-ink-secondary">{meta}</p> : null}
          {chips ? <div className="flex flex-wrap gap-1.5">{chips}</div> : null}
        </div>
        {actions ? <div className={`flex-wrap gap-2 lg:max-w-[50%] lg:justify-end ${actionsOnMobile ? "flex" : "hidden lg:flex"}`}>{actions}</div> : null}
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Tipos: ícono y nombre visibles (FR-002). La clase da el fondo de la ficha, pero nunca va sola (FR-101).
// ---------------------------------------------------------------------------------------------------------------------
export const typeIcon: Record<ItemType, AppIconName> = {
  savings: "piggy-bank", checking: "bank", cash: "money", cdt: "certificate", investment_fund: "chart-pie-slice", stocks: "chart-line-up",
  voluntary_pension: "umbrella", other_account: "wallet",
  home: "house-line", investment_property: "house-simple", off_plan: "buildings", vehicle: "car-profile", other_asset: "package",
  credit_card: "credit-card", informal_debt: "handshake", other_liability: "receipt",
};
export const classIcon: Record<ItemClass | "credit", AppIconName> = { account: "wallet", asset: "house-line", liability: "hand-coins", credit: "hand-coins" };
const tileTone: Record<ItemClass | "credit", string> = {
  account: "bg-saving-subtle text-saving",
  asset: "bg-[var(--category-services-bg)] text-[var(--category-services-fg)]",
  liability: "bg-sunken text-ink",
  credit: "bg-sunken text-ink",
};
export function TypeTile({ itemClass, icon, size = 40 }: { itemClass: ItemClass | "credit"; icon: AppIconName; size?: number }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-[12px] ${tileTone[itemClass]}`} style={{ width: size, height: size }}>
      <AppIcon name={icon} weight="duotone" size={Math.round(size * 0.52)} />
    </span>
  );
}

/** El nombre visible del tipo; en Deudas, «Otra deuda» para no confundirla con un crédito (comp 10·1). */
export const typeLabel = (itemType: ItemType, itemClass: ItemClass, inList = false) => (inList && itemClass === "liability" ? c.classes.liability : c.types[itemType]);

/** La marca de desactualizado (FR-041): ícono y texto con los días, nunca solo color. */
export function StaleChip({ days }: { days: number }) {
  return <Chip tone="warning" icon="clock-counter-clockwise">{c.stale.chip(days)}</Chip>;
}

export function authorLabel(author: Author | null, members: readonly Member[] | null): string | null {
  if (author === null || !members) return null;
  const m = members.find((x) => (author === "me" ? x.isMe : !x.isMe));
  return m ? c.row.by(m.name) : null;
}

/** La línea de datos de una fila: tipo · fecha · disponibilidad o vencimiento · autor (en Nosotros). */
function RowMeta({ row, members }: { row: ItemRow; members: readonly Member[] | null }) {
  const parts: ReactNode[] = [typeLabel(row.itemType, row.itemClass, true)];
  if (row.asOfDate) parts.push(<span key="d" className="font-mono">{dateLabel(row.asOfDate)}</span>);
  if (row.itemClass === "account") {
    if (row.availability === "term" && row.maturityDate) parts.push(c.row.matures(dateLabel(row.maturityDate)));
    else parts.push(row.availability ? c.availability[row.availability] : c.availability.unset);
  }
  const by = authorLabel(row.author, members);
  if (by) parts.push(by);
  return (
    <span className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">
      {parts.map((p, i) => <span key={i}>{i > 0 ? " · " : ""}{p}</span>)}
    </span>
  );
}

/** Una fila de cuenta, bien u otra deuda (10·1): todo el renglón abre el detalle; «Agregar saldo» es un botón aparte. */
export function ItemRowView({ row, members, onAddSnapshot }: { row: ItemRow; members: readonly Member[] | null; onAddSnapshot?: (row: ItemRow) => void }) {
  const noBalance = row.value === null;
  return (
    <li className="relative flex items-center gap-3 border-b border-border py-3 last:border-b-0">
      <TypeTile itemClass={row.itemClass} icon={typeIcon[row.itemType]} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <Link href={netWorthItemPath(row.id)} className="self-start rounded-[6px] text-[length:var(--body-m-size)] font-semibold text-pretty text-ink after:absolute after:inset-0 after:content-[''] hover:underline">
          {row.name}
        </Link>
        <RowMeta row={row} members={members} />
        {row.stale && row.daysSince !== null || row.linked || row.archived ? (
          <span className="flex flex-wrap gap-1.5">
            {row.stale && row.daysSince !== null ? <StaleChip days={row.daysSince} /> : null}
            {row.linked && row.itemClass === "asset" ? <Chip icon="link">{c.row.withCredit}</Chip> : null}
            {row.archived ? <Chip icon="archive">{c.row.archived}</Chip> : null}
          </span>
        ) : null}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1 text-right">
        {noBalance ? (
          <>
            <span className="text-[length:var(--body-m-size)] text-ink-secondary italic">{c.row.noBalance}</span>
            {onAddSnapshot && !row.archived ? (
              <button type="button" onClick={() => onAddSnapshot(row)} className="relative z-[1] -mr-2 inline-flex min-h-11 items-center rounded-[var(--radius-md)] px-2 text-[0.8125rem] font-semibold text-saving underline-offset-4 hover:underline">
                {c.actions.addSnapshot}<span className="sr-only">: {row.name}</span>
              </button>
            ) : null}
          </>
        ) : (
          <span className={`text-[length:var(--body-m-size)] font-semibold tabular-nums ${row.archived ? "text-ink-secondary line-through" : "text-ink"}`}>{cop(row.value!)}</span>
        )}
      </span>
    </li>
  );
}

/** Un crédito de la 009 en Deudas (FR-030, FR-043): su saldo de capital de hoy, su origen y, si lo tiene, su bien. */
export function CreditRowView({ row }: { row: CreditRow }) {
  return (
    <li className="relative flex items-center gap-3 border-b border-border py-3 last:border-b-0">
      <TypeTile itemClass="credit" icon="hand-coins" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <Link href={`/plan/creditos/${row.id}`} className="self-start rounded-[6px] text-[length:var(--body-m-size)] font-semibold text-pretty text-ink after:absolute after:inset-0 after:content-[''] hover:underline">{row.name}</Link>
        <span className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.row.credit} · {c.row.creditOrigin[row.origin]}</span>
        {row.linkedAssetName || row.statementStale ? (
          <span className="flex flex-wrap gap-1.5">
            {row.linkedAssetName ? <Chip icon="link">{c.row.linkedTo(row.linkedAssetName)}</Chip> : null}
            {row.statementStale ? <Chip tone="warning" icon="clock">{c.row.creditStale}</Chip> : null}
          </span>
        ) : null}
      </span>
      <span className="shrink-0 text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(row.balance)}</span>
    </li>
  );
}

/** La tarjeta de una sección (10·1): título serif con su ícono, la suma con su rótulo y la lista. */
export function SectionCard({ id, icon, title, total, totalLabel, emptyLabel, children }: { id: string; icon: AppIconName; title: string; total: ReactNode; totalLabel?: string; emptyLabel?: string; children?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1 rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-subtle)] lg:p-[22px]">
      <div className="flex items-start justify-between gap-3">
        <h2 id={id} className="inline-flex items-center gap-2 font-serif text-[1.375rem] leading-[1.2] font-medium text-ink">
          <AppIcon name={icon} weight="regular" size={20} className="shrink-0" />{title}
        </h2>
        <span className="flex flex-col items-end gap-0.5 pt-1 text-right">
          {total}
          {totalLabel ? <span className="text-[0.75rem] leading-[1.3] text-ink-secondary">{totalLabel}</span> : null}
          {emptyLabel ? <span className="text-[length:var(--body-m-size)] text-ink-secondary italic">{emptyLabel}</span> : null}
        </span>
      </div>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Estados.
// ---------------------------------------------------------------------------------------------------------------------
export function NetWorthLoadError() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="alert" className="pt-4">
      <DistributionState
        icon="wifi-slash" tone="danger" title={c.load.title} body={c.load.body}
        actions={<Button variant="secondary" icon="arrow-clockwise" loading={pending} loadingLabel={copy.primitives.loading} onClick={() => start(() => router.refresh())}>{copy.states.retry}</Button>}
      />
    </div>
  );
}

export function NetWorthNotFound() {
  return (
    <div className="pt-4">
      <DistributionState icon="magnifying-glass" tone="neutral" title={c.notFound.title} body={c.notFound.body}
        actions={<Link href={NET_WORTH_PATH} className={linkStyles.secondary}>{c.notFound.action}</Link>} />
    </div>
  );
}

/** La carga del resumen con la geometría de 10·1 (CLS = 0): la cifra con la resta y, a 1440, las dos columnas. */
export function NetWorthSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-4 pt-5 pb-8 lg:pt-7">
      <Skeleton height="188px" radius="24px" />
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:items-start lg:gap-x-7">
        <div className="flex flex-col gap-4"><Skeleton height="300px" radius="22px" /><Skeleton height="140px" radius="22px" /></div>
        <div className="flex flex-col gap-4"><Skeleton height="160px" radius="22px" /><Skeleton height="56px" radius="16px" /></div>
      </div>
    </SkeletonGroup>
  );
}

/** La carga del detalle con la geometría de 10·3: el valor y, a 1440, la columna derecha. */
export function NetWorthItemSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-4 pt-5 pb-8 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:items-start lg:gap-x-7 lg:pt-7">
      <div className="flex flex-col gap-4"><Skeleton height="210px" radius="22px" /><Skeleton height="260px" radius="22px" /></div>
      <div className="flex flex-col gap-4"><Skeleton height="200px" radius="22px" /><Skeleton height="240px" radius="22px" /></div>
    </SkeletonGroup>
  );
}

/** Encabezado mínimo de la ruta de un elemento mientras carga o cuando no se encuentra: «‹ Patrimonio» y el título. */
export function NetWorthItemFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <NetWorthHeader title={c.title} back={{ href: NET_WORTH_PATH, label: c.back.summary }} />
      {children}
    </>
  );
}
