"use client";
// 009 PR B · T021, T023, T026 (comps 09·1 a 09·3; patrones nuevos [P] de design-comps.md). Las piezas comunes de Créditos:
// el encabezado de la ruta hija de Plan, la tarjeta, la etiqueta, las fichas de estado, el desglose de una cuota (D-1:
// capital liso, interés rayado y seguros punteado, para no depender del color) y los estados de carga, error y no encontrado.
// Todo sale de los tokens; las tramas son las del comp (`.sw-cap`, `.sw-int`, `.sw-seg`).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type CSSProperties, type ReactNode, type Ref } from "react";
import { ContextSelector } from "@/components/shell/context-selector";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { DistributionState } from "@/features/distribution/distribution-states";
import { CREDITS_PATH, creditPath, linkStyles } from "./paths";
import { copy } from "@/lib/copy/es";
import { cop } from "./format";

const c = copy.credits;
// Las rutas y los estilos de enlace viven en ./paths (sin "use client"); el servidor los importa de ahí, no de aquí.
export { CREDITS_PATH, creditPath, linkStyles };

// ---------------------------------------------------------------------------------------------------------------------
// Encabezado (09·1 a 09·3): «‹ Créditos» o «‹ Plan», el selector de contexto, el título en serif, la línea de datos, las
// fichas y, a 1440, las acciones arriba a la derecha.
// ---------------------------------------------------------------------------------------------------------------------
type Back = { href: string; label: string };
export function CreditHeader({ title, back = { href: "/plan", label: c.back.plan }, meta, chips, actions, actionsOnMobile = true, headingRef }: { title: string; back?: Back; meta?: ReactNode; chips?: ReactNode; actions?: ReactNode; actionsOnMobile?: boolean; /** Para el foco al llegar tras guardar (useFocusOnArrival). */ headingRef?: Ref<HTMLHeadingElement> }) {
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
          <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="rounded-[var(--radius-sm)] outline-none focus-visible:outline-[length:var(--border-focus)] focus-visible:outline-offset-4 focus-visible:outline-focus focus-visible:outline-solid font-serif text-[clamp(1.875rem,8.6vw,2.25rem)] leading-[1.08] font-medium tracking-[var(--display-xl-tracking)] text-balance break-words text-ink lg:text-[clamp(2.4375rem,3.7vw,var(--display-xl-size))] lg:leading-[var(--display-xl-line)]">
            {title}
          </h1>
          {meta ? <p className="text-[0.8125rem] leading-[1.4] text-ink-secondary">{meta}</p> : null}
          {chips ? <div className="flex flex-wrap gap-1.5">{chips}</div> : null}
        </div>
        {actions ? <div className={`flex-wrap gap-2 lg:max-w-[46%] lg:justify-end ${actionsOnMobile ? "flex" : "hidden lg:flex"}`}>{actions}</div> : null}
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Tarjeta, etiqueta y fichas.
// ---------------------------------------------------------------------------------------------------------------------
export function Card({ children, className = "", as: As = "section", labelledBy }: { children: ReactNode; className?: string; as?: "section" | "div" | "article"; labelledBy?: string }) {
  return <As aria-labelledby={labelledBy} className={`flex flex-col gap-3 rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-subtle)] ${className}`}>{children}</As>;
}

export function Eyebrow({ children, id, as: As = "h2" }: { children: ReactNode; id?: string; as?: "h2" | "h3" | "p" | "span" }) {
  return <As id={id} className="text-[0.75rem] leading-[1.3] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{children}</As>;
}

type ChipTone = "neutral" | "saving" | "warning" | "outline" | "solid";
const chipTones: Record<ChipTone, string> = {
  neutral: "bg-sunken text-ink",
  saving: "bg-saving-subtle text-saving",
  warning: "bg-warning-subtle text-warning",
  outline: "text-ink-secondary shadow-[inset_0_0_0_1px_var(--color-border-strong)]",
  solid: "bg-primary text-on-action",
};
export function Chip({ children, tone = "neutral", icon }: { children: ReactNode; tone?: ChipTone; icon?: AppIconName }) {
  return (
    <span className={`inline-flex min-h-6 items-center gap-1 rounded-[8px] px-2 py-0.5 text-[0.6875rem] leading-[1.2] font-semibold tracking-[0.03em] ${chipTones[tone]}`}>
      {icon ? <AppIcon name={icon} weight="bold" size={12} className="shrink-0" /> : null}
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// D-1 · el desglose de una cuota. Las tramas distinguen sin color; la barra es decorativa y la lista lleva las cifras.
// ---------------------------------------------------------------------------------------------------------------------
export type Part = "principal" | "interest" | "insurance";
const swatch: Record<Part, CSSProperties> = {
  principal: { background: "var(--color-finance-saving)" },
  interest: {
    background: "repeating-linear-gradient(135deg,var(--category-transport-fg) 0 2.5px,var(--category-transport-bg) 2.5px 5.5px)",
    boxShadow: "inset 0 0 0 1.5px var(--category-transport-fg)",
  },
  insurance: {
    background: "radial-gradient(circle,var(--category-services-fg) 1.4px,var(--category-services-bg) 1.6px) 0 0/5px 5px",
    boxShadow: "inset 0 0 0 1.5px var(--category-services-fg)",
  },
};
/** El ícono de cada parte, junto a su trama: la segunda señal que no depende del color. */
export const partIcon: Record<Part, AppIconName> = { principal: "stack-simple", interest: "percent", insurance: "shield-check" };

export function Swatch({ part, className = "size-3.5 rounded-[4px]" }: { part: Part; className?: string }) {
  return <span aria-hidden="true" className={`inline-block shrink-0 ${className}`} style={swatch[part]} />;
}

export function BreakdownBar({ parts, height = 14 }: { parts: readonly { part: Part; amount: bigint }[]; height?: number }) {
  const total = parts.reduce((s, p) => s + p.amount, 0n);
  if (total <= 0n) return null;
  return (
    <div aria-hidden="true" className="flex w-full gap-[3px] overflow-hidden rounded-[8px]" style={{ height }}>
      {parts.filter((p) => p.amount > 0n).map((p) => (
        // La proporción para pintar: un `number` de presentación, nunca un importe (ADR-022 §3).
        <span key={p.part} className="block min-w-1.5 rounded-[3px]" style={{ ...swatch[p.part], flexGrow: Number((p.amount * 10_000n) / total), flexBasis: 0 }} />
      ))}
    </div>
  );
}

/** La cuota en sus partes: barra decorativa y lista con las cifras; sin seguros, la línea «Sin seguros declarados» (K-3). */
export function Breakdown({ principal, interest, insurance, hasInsurance, totalLabel, total }: { principal: bigint; interest: bigint; insurance: bigint; hasInsurance: boolean; totalLabel: string; total: bigint }) {
  const parts = [
    { part: "interest" as const, amount: interest },
    { part: "principal" as const, amount: principal },
    ...(hasInsurance ? [{ part: "insurance" as const, amount: insurance }] : []),
  ];
  const bar = [parts[1]!, parts[0]!, ...parts.slice(2)];
  const label = { principal: c.parts.principal, interest: c.parts.interest, insurance: c.parts.insurance };
  return (
    <div className="flex flex-col gap-3">
      <BreakdownBar parts={bar} />
      <dl aria-label={c.a11y.breakdown} className="flex flex-col">
        {parts.map((p) => (
          <div key={p.part} className="grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border py-2.5">
            <Swatch part={p.part} />
            <dt className="inline-flex items-center gap-1.5 text-[length:var(--body-m-size)] text-ink"><AppIcon name={partIcon[p.part]} weight="bold" size={14} className="shrink-0" />{label[p.part]}</dt>
            <dd className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(p.amount)}</dd>
          </div>
        ))}
        {!hasInsurance ? (
          <div className="grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-border py-2.5">
            <Swatch part="insurance" />
            <dt className="inline-flex items-center gap-1.5 text-[length:var(--body-m-size)] text-ink"><AppIcon name={partIcon.insurance} weight="bold" size={14} className="shrink-0" />{c.parts.insurance}</dt>
            <dd className="text-[length:var(--body-s-size)] text-ink-secondary italic">{c.parts.noInsurance}</dd>
          </div>
        ) : null}
        <div className="mt-0.5 grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-2.5 border-t-[1.5px] border-ink pt-2.5">
          <span aria-hidden="true" />
          <dt className="text-[length:var(--body-m-size)] font-semibold text-ink">{totalLabel}</dt>
          <dd className="text-[1.125rem] font-semibold tracking-[-0.01em] text-ink tabular-nums">{cop(total)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Nota con borde fino (`.nota-cap`): una limitación o un supuesto que se lee, no un aviso. */
export function Note({ icon = "info", children }: { icon?: AppIconName; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-pretty text-ink shadow-[inset_0_0_0_1px_var(--color-border-strong)]">
      <AppIcon name={icon} weight="regular" size={18} className="mt-px shrink-0 text-ink-secondary" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Un aviso con acciones (FR-053, C-5, la antigüedad del extracto). Tono de advertencia o neutro, con su ícono. */
export function ActionNotice({ tone = "warning", icon = "warning-circle", children, actions }: { tone?: "warning" | "info"; icon?: AppIconName; children: ReactNode; actions?: ReactNode }) {
  const box = tone === "warning" ? "bg-warning-subtle" : "bg-sunken";
  const ink = tone === "warning" ? "text-warning" : "text-ink-secondary";
  return (
    <div role="status" className={`flex flex-col gap-2.5 rounded-[16px] px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink ${box}`}>
      <span className="flex items-start gap-2.5">
        <AppIcon name={icon} weight="bold" size={20} className={`shrink-0 ${ink}`} />
        <span className="min-w-0 text-pretty">{children}</span>
      </span>
      {actions ? <span className="flex flex-wrap gap-2 pl-[30px]">{actions}</span> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Estados.
// ---------------------------------------------------------------------------------------------------------------------
export function CreditsLoadError() {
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

export function CreditNotFound() {
  return (
    <div className="pt-4">
      <DistributionState icon="magnifying-glass" tone="neutral" title={c.notFound.title} body={c.notFound.body}
        actions={<Link href={CREDITS_PATH} className={linkStyles.secondary}>{c.notFound.action}</Link>} />
    </div>
  );
}

/** La carga del detalle con la geometría de 09·1 (CLS = 0): héroe, próxima cuota y, a 1440, la columna derecha. */
export function CreditDetailSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-5 pt-4 pb-6 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-8 lg:pt-6">
      <div className="flex flex-col gap-4">
        <Skeleton height="236px" radius="22px" />
        <Skeleton height="300px" radius="22px" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton height="180px" radius="22px" />
        <Skeleton height="160px" radius="22px" />
      </div>
    </SkeletonGroup>
  );
}

/** La carga de la lista: tres filas de la altura final. */
export function CreditsListSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-3 pt-4 pb-6 lg:max-w-[46rem] lg:pt-6">
      <Skeleton width="180px" height="44px" radius="var(--radius-md)" />
      {[0, 1, 2].map((i) => <Skeleton key={i} height="104px" radius="22px" />)}
    </SkeletonGroup>
  );
}

/** La carga de la tabla: el encabezado de la leyenda y doce filas. */
export function CreditTableSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-2 pt-4 pb-6 lg:pt-6">
      <Skeleton height="64px" radius="16px" />
      {[...Array(12).keys()].map((i) => <Skeleton key={i} height="44px" radius="10px" />)}
    </SkeletonGroup>
  );
}

/** La carga del simulador: la columna de entradas y las dos alternativas. */
export function CreditSimulatorSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-4 pt-4 pb-6 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-x-8 lg:pt-6">
      <Skeleton height="420px" radius="22px" />
      <div className="flex flex-col gap-4">
        <Skeleton height="60px" radius="16px" />
        <div className="grid gap-4 lg:grid-cols-2"><Skeleton height="300px" radius="22px" /><Skeleton height="300px" radius="22px" /></div>
      </div>
    </SkeletonGroup>
  );
}

/** Encabezado mínimo de las rutas de un crédito mientras carga o cuando no se encuentra: «‹ Créditos» y el título. */
export function CreditRouteFrame({ title = c.title, children }: { title?: string; children: ReactNode }) {
  return (
    <>
      <CreditHeader title={title} back={{ href: CREDITS_PATH, label: c.back.list }} />
      {children}
    </>
  );
}
