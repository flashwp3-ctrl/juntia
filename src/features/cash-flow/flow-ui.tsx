"use client";
// 011 PR B · T020 a T028 (comps 11·1 a 11·3): las piezas comunes de Flujo. Lo real va en un bloque de borde sólido con la
// marca «Registrado»; lo previsto, en uno de borde punteado con la marca «Previsto» e importes en peso 500 (como
// Recurrentes); lo que va «aparte», con su rótulo, en un recuadro punteado propio. Las formas b2 (fijo y estimado) se dicen
// por separado: nunca se suman entre sí ni con otra línea (FR-020, FR-072). Contraste AA: sobre `bg-sunken` la tinta es
// `text-ink`, nunca la secundaria.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useTransition, type ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import type { B2 } from "@/domain/cash-flow";
import { cop } from "@/features/credits/format";
import { DistributionState } from "@/features/distribution/distribution-states";
import { copy } from "@/lib/copy/es";
import { linkStyles } from "./paths";

const c = copy.cashFlow;

export const overlineBase = "text-[0.6875rem] font-semibold tracking-[0.09em] uppercase";
export const overline = `${overlineBase} text-ink-secondary`;
export const meta = "text-[0.75rem] leading-[1.5] text-pretty text-ink-secondary";
export const body = "text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary";
export const cardClass = "flex flex-col gap-3 rounded-[22px] bg-overlay p-4 shadow-[0_0_0_1px_var(--color-border-subtle)] lg:p-[22px]";
export const textLink = "inline-flex min-h-11 items-center gap-1 self-start rounded-[var(--radius-md)] text-[0.8125rem] font-semibold text-ink underline decoration-[var(--color-border-strong)] underline-offset-4 hover:decoration-current";

/** Las marcas de 11·1: «Registrado» (sólida), «Previsto» (punteada) y «Teórica». */
// B5 de la pre-revisión del #193: sin íconos nuevos en AppIcon (haría correr todo a11y). «Registrado» y «Previsto» usan
// los que ya hay; «Teórica» lleva la «ƒ» como texto.
export function Mark({ kind, children, icon: withIcon = true }: { kind: "registered" | "forecast" | "theoretical"; children: ReactNode; icon?: boolean }) {
  const look = kind === "forecast" ? "border border-dashed border-border-emphasis text-ink" : "bg-sunken text-ink shadow-[inset_0_0_0_1px_var(--color-border-strong)]";
  const icon: AppIconName | null = kind === "registered" ? "note-pencil" : kind === "forecast" ? "calendar-blank" : null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-[7px] px-[7px] py-[3px] text-[0.6875rem] leading-[1.2] font-semibold tracking-[0.03em] whitespace-nowrap proportional-nums ${look}`}>
      {!withIcon ? null : icon ? <AppIcon name={icon} weight="bold" size={13} /> : <span aria-hidden="true" className="font-serif text-[0.8125rem] leading-none italic">ƒ</span>}
      {children}
    </span>
  );
}

/** Un bloque del mes: lo real (borde sólido) o lo previsto (borde punteado). */
export function Pane({ kind, icon, title, mark, lead, children }: { kind: "real" | "forecast"; icon: AppIconName; title: string; mark?: ReactNode; lead?: ReactNode; children: ReactNode }) {
  const id = useId();
  const frame = kind === "real" ? "bg-overlay shadow-[0_0_0_1px_var(--color-border-subtle)]" : "border-[1.5px] border-dashed border-border-emphasis";
  return (
    <section aria-labelledby={id} data-pane={kind} className={`group/pane flex min-w-0 flex-col gap-2.5 rounded-[22px] p-[18px] ${frame}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-ink">
          <AppIcon name={icon} weight="bold" size={22} />
          <h3 id={id} className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{title}</h3>
        </span>
        {mark}
      </div>
      {lead ? <p className={body}>{lead}</p> : null}
      {children}
    </section>
  );
}

/** Lo fijo y lo estimado, cada uno en su fila; «Ninguno» cuando falta. Nunca un total de los dos. */
export function B2Table({ value, forecast = true }: { value: B2; forecast?: boolean }) {
  const weight = forecast ? "font-medium" : "font-semibold";
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 text-[0.8125rem] text-ink-secondary">
      <dt>{c.forecast.fixed}</dt>
      <dd className={`text-right text-base whitespace-nowrap text-ink tabular-nums ${weight}`}>
        {value.fixed === null ? <span className="text-[0.875rem] font-medium text-ink-secondary italic">{c.forecast.none}</span> : cop(value.fixed)}
      </dd>
      <dt>{c.forecast.estimated}</dt>
      <dd className={`flex items-center justify-end gap-1 text-right text-base whitespace-nowrap text-ink tabular-nums ${weight}`}>
        {value.range === null ? <span className="text-[0.875rem] font-medium text-ink-secondary italic">{c.forecast.none}</span> : (
          <><AppIcon name="approximate-equals" weight="bold" size={14} />{c.forecast.range(cop(value.range.min), cop(value.range.max))}</>
        )}
      </dd>
    </dl>
  );
}

/** Una línea del flujo: ícono, rótulo, importe (o su ausencia) y su detalle. */
/** `icon="out"`: la flecha de «Salió»/«Sale» (arrow-down-left girada), sin un ícono nuevo en AppIcon (B5). */
export function Line({ icon, title, amount, none, detail, forecast = false, children }: { icon: AppIconName | "out"; title: string; amount?: bigint | null; none?: string | null; detail?: ReactNode; forecast?: boolean; children?: ReactNode }) {
  return (
    <div className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-3 border-b border-border py-3 last:border-b-0">
      <span aria-hidden="true" className={`grid size-9 place-items-center rounded-[12px] text-ink ${forecast ? "shadow-[inset_0_0_0_1.5px_var(--color-border-strong)]" : "bg-raised"}`}>
        <AppIcon name={icon === "out" ? "arrow-down-left" : icon} weight="bold" size={19} className={icon === "out" ? "rotate-180" : undefined} />
      </span>
      <div className="flex min-w-0 flex-col gap-1.5">
        {/* Con cifra, el rótulo cede y la cifra queda a la derecha (también a 390); sin cifra, el texto de ausencia es el que cede. */}
        <div className={`grid min-h-9 items-center gap-x-2 ${amount != null ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[auto_minmax(0,1fr)]"}`}>
          <span className="text-base font-semibold text-pretty text-ink">{title}</span>
          {amount != null ? <span className={`text-[1.25rem] tracking-[-0.01em] whitespace-nowrap text-ink tabular-nums ${forecast ? "font-medium" : "font-semibold"}`}>{cop(amount)}</span> : null}
          {amount == null && none ? <span className="text-right text-[0.875rem] font-medium text-ink-secondary italic">{none}</span> : null}
          {amount == null && !none ? <span /> : null}
        </div>
        {detail ? <span className={meta}>{detail}</span> : null}
        {children}
      </div>
    </div>
  );
}

/** El subtítulo con su raya, para los grupos de líneas dentro de un bloque. */
export function Subhead({ children }: { children: ReactNode }) {
  return (
    <h4 className={`flex items-center gap-2 pt-1.5 ${overline} after:h-px after:flex-1 after:bg-border after:content-['']`}>{children}</h4>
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

/** Un recuadro punteado sin cifra: «nada por confirmar», «sin declarar». */
export function Dashed({ icon, children }: { icon: AppIconName; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-[16px] border-[1.5px] border-dashed border-border-emphasis p-3.5">
      <AppIcon name={icon} weight="bold" size={20} className="shrink-0 text-ink-secondary" />
      <div className="flex min-w-0 flex-col gap-2 text-[0.8125rem] leading-[1.45] text-ink">{children}</div>
    </div>
  );
}

/** «Aparte · no se suma a lo tuyo»: un recuadro punteado con su rótulo (patrón aprobado 39.4). */
export function Apart({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-[22px] border-[1.5px] border-dashed border-border-emphasis p-4">
      <span className={`flex items-center gap-2 ${overline} after:h-px after:flex-1 after:bg-border-emphasis after:content-['']`}>
        <AppIcon name="users-three" weight="bold" size={14} />{c.yourShare.tag}
      </span>
      <div className="flex flex-col gap-1">
        <h3 id={id} className="font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink">{title}</h3>
        <p className={body}>{lead}</p>
      </div>
      {children}
    </section>
  );
}

/** Una celda de «aparte»: su rótulo, la cifra o «Nada» y su detalle. */
export function KeyValue({ label, forecast = false, children, note }: { label: string; forecast?: boolean; children: ReactNode; note?: string }) {
  return (
    <div className={`flex flex-col gap-1 rounded-[16px] px-3.5 py-3 ${forecast ? "shadow-[inset_0_0_0_1.5px_var(--color-border-strong)]" : "bg-raised"}`}>
      {/* V-M8: sobre el fondo hundido, tinta principal (AA). */}
      <span className={`${overlineBase} ${forecast ? "text-ink-secondary" : "text-ink"}`}>{label}</span>
      {children}
      {note ? <small className={`text-[0.75rem] leading-[1.35] proportional-nums ${forecast ? "text-ink-secondary" : "text-ink"}`}>{note}</small> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Estados de la ruta: carga (CLS = 0), error y fuera del horizonte.
// ---------------------------------------------------------------------------------------------------------------------
/** La carga con la geometría de 11·1: el selector de mes y, a 1440, los dos bloques lado a lado. */
export function CashFlowSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-5 pt-5 pb-8 lg:pt-7">
      <Skeleton height="44px" radius="var(--radius-md)" className="lg:hidden" />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <Skeleton height="520px" radius="22px" />
        <div className="flex flex-col gap-5"><Skeleton height="380px" radius="22px" /><Skeleton height="180px" radius="22px" /></div>
      </div>
    </SkeletonGroup>
  );
}

/** Error de carga: sin ceros ni un mes vacío en su lugar; «Reintentar» vuelve a pedir al servidor. */
export function CashFlowLoadError({ incoherent }: { incoherent: boolean }) {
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

/** Un mes más allá del horizonte: su estado y el camino al último mes, sin pedir nada al servidor. */
export function BeyondHorizon({ last, lastLabel, href }: { last: string; lastLabel: string; href: string }) {
  return (
    <div className="pt-4" data-last={last}>
      <DistributionState icon="calendar-blank" tone="neutral" title={c.beyond.title} body={c.beyond.body(lastLabel)}
        actions={<Link href={href} className={linkStyles.secondary}>{c.beyond.action(lastLabel)}</Link>} />
    </div>
  );
}
