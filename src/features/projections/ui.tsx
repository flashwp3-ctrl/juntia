"use client";
// 012 PR B · T021 y T029 (comps 12·1 a 12·3; FR-101, FR-102, FR-110). Las piezas comunes de Proyecciones: la marca
// «Proyectado» (punteada, con ícono y texto, nunca solo color), las cifras con su rótulo, la banda de dos extremos (sin
// punto medio), las notas y los estados de carga y error. Lo proyectado va en un bloque punteado, como «Previsto» en Flujo.
// Contraste AA: sobre `bg-sunken` la tinta es `text-ink`, nunca la secundaria.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { cop, signed } from "@/features/credits/format";
import { DistributionState } from "@/features/distribution/distribution-states";
import type { Band } from "@/domain/projections";
import { copy } from "@/lib/copy/es";
import { linkStyles } from "./paths";

const c = copy.projections;

export const overlineBase = "text-[0.6875rem] font-semibold tracking-[0.09em] uppercase";
export const overline = `${overlineBase} text-ink-secondary`;
export const meta = "text-[0.75rem] leading-[1.5] text-pretty text-ink-secondary";
export const body = "text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary";
export const cardClass = "flex min-w-0 flex-col gap-3 rounded-[22px] bg-overlay p-4 shadow-[0_0_0_1px_var(--color-border-subtle)] lg:p-[22px]";

/** «Proyectado» (punteada), «Hoy» (sólida) o «Con estos supuestos» (punteada). También el estado sin efecto. */
export function Mark({ kind, children, icon = true }: { kind: "projected" | "today" | "assumption" | "off"; children?: ReactNode; icon?: boolean }) {
  const look = kind === "today"
    ? "bg-sunken text-ink shadow-[inset_0_0_0_1px_var(--color-border-strong)]"
    : "border-[1.5px] border-dashed border-border-emphasis text-ink";
  const glyph: AppIconName | null = kind === "today" ? "calendar-check" : kind === "off" ? "prohibit" : "chart-line-up";
  return (
    <span className={`inline-flex items-center gap-1 rounded-[7px] px-[7px] py-[3px] text-[0.6875rem] leading-[1.2] font-semibold tracking-[0.03em] max-w-full proportional-nums ${look}`}>
      {icon && glyph ? <AppIcon name={glyph} weight="bold" size={13} /> : null}
      {children ?? (kind === "today" ? c.mark.today : kind === "assumption" ? c.mark.assumption : c.mark.projected)}
    </span>
  );
}

/** Una banda de dos extremos: «$X» si coinciden; si no, «Entre $X y $Y». Nunca un punto medio. */
export function BandValue({ band, signedValue = false, className = "" }: { band: Band; signedValue?: boolean; className?: string }) {
  const show = signedValue ? signed : cop;
  return (
    <span className={`tabular-nums ${className}`}>
      {band.low === band.high ? show(band.low) : <>{c.chart.range(show(band.low), show(band.high))}</>}
    </span>
  );
}

/** Una cifra proyectada con su rótulo y su marca. `band` pinta los dos extremos; `amount` es un valor exacto. */
export function Figure({ label, amount, band, note, size = "lg", mark = true }: { label: string; amount?: bigint | null; band?: Band | null; note?: ReactNode; size?: "xl" | "lg" | "md"; mark?: boolean }) {
  const value = band !== undefined && band !== null
    ? <BandValue band={band} />
    : amount === undefined || amount === null
      ? <span className="text-[0.875rem] font-medium text-ink-secondary italic">{c.noFigure}</span>
      : cop(amount);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={overline}>{label}</span>
        {mark ? <Mark kind="projected" /> : null}
      </span>
      <span className={`${size === "xl" ? "text-[1.875rem] leading-[1.15]" : size === "lg" ? "text-[1.5rem] leading-[1.15]" : "text-[1.125rem] leading-[1.25]"} font-medium tracking-[-0.01em] break-words text-ink tabular-nums`}>{value}</span>
      {note ? <span className={meta}>{note}</span> : null}
    </div>
  );
}

/** Una nota con ícono: informativa, sin color de alerta. */
export function Note({ icon = "info", children, tone = "line" }: { icon?: AppIconName; children: ReactNode; tone?: "line" | "raised" }) {
  const look = tone === "raised" ? "bg-raised" : "shadow-[inset_0_0_0_1px_var(--color-border-strong)]";
  return (
    <div className={`flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-pretty text-ink ${look}`}>
      <AppIcon name={icon} weight="bold" size={18} className="mt-px shrink-0 text-ink-secondary" />
      <div className="flex min-w-0 flex-col gap-1">{children}</div>
    </div>
  );
}

/** Una celda con rótulo y cifra; punteada si es proyectada. */
export function KeyValue({ label, projected = true, children, note }: { label: string; projected?: boolean; children: ReactNode; note?: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 rounded-[16px] px-3.5 py-3 ${projected ? "border-[1.5px] border-dashed border-border-emphasis" : "bg-raised"}`}>
      <span className={overline}>{label}</span>
      <div className="text-base font-semibold break-words text-ink tabular-nums">{children}</div>
      {note ? <span className={meta}>{note}</span> : null}
    </div>
  );
}

/** Un aviso de la proyección: descriptivo, sin alarma y con su texto (nunca solo color). */
export function AlertNote({ icon = "info", children }: { icon?: AppIconName; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 rounded-[14px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-pretty break-words text-ink">
      <AppIcon name={icon} weight="bold" size={18} className="mt-px shrink-0 text-ink-secondary" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** Un enlace con forma de botón de texto. */
export function TextAction({ href, children, icon = "arrow-right" }: { href: string; children: ReactNode; icon?: AppIconName }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-[var(--radius-md)] text-[0.8125rem] font-semibold text-ink underline decoration-[var(--color-border-strong)] underline-offset-4 hover:decoration-current">
      <AppIcon name={icon} weight="bold" size={16} />{children}
    </Link>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Estados de la ruta: carga (CLS = 0) y error.
// ---------------------------------------------------------------------------------------------------------------------
export function ProjectionsSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-5 pt-5 pb-8 lg:pt-7">
      <Skeleton height="44px" radius="var(--radius-md)" />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5"><Skeleton height="360px" radius="22px" /><Skeleton height="420px" radius="22px" /></div>
        <div className="flex flex-col gap-5"><Skeleton height="260px" radius="22px" /><Skeleton height="240px" radius="22px" /></div>
      </div>
    </SkeletonGroup>
  );
}

/** Error de carga: sin ceros ni un mes vacío en su lugar; «Reintentar» vuelve a pedir al servidor. */
export function ProjectionsLoadError({ incoherent }: { incoherent: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="alert" className="pt-4">
      <DistributionState
        icon="wifi-slash" tone="danger" title={c.load.title} body={incoherent ? c.load.incoherent : c.load.body}
        actions={<Button variant="secondary" icon="arrow-clockwise" loading={pending} loadingLabel={copy.primitives.loading} onClick={() => start(() => router.refresh())}>{copy.states.retry}</Button>}
      />
    </div>
  );
}

/** Un escenario pedido que ya no está: su estado, sin cifras inventadas. */
export function ScenarioNotFound() {
  return (
    <div role="alert" className="pt-4">
      <DistributionState icon="compass" tone="neutral" title={c.scenarios.heading} body={c.errors.projectionScenarioNotFound}
        actions={<Link href={c.scenarios.heading ? "/plan/proyecciones?seccion=escenarios" : "/plan/proyecciones"} className={linkStyles.secondary}>{c.scenarios.heading}</Link>} />
    </div>
  );
}
