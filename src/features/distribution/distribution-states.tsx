"use client";
// 008 PR B · T047 (contracts/ui.md, «Ruta y navegación» y «Estados»; 08·2, 08·12; R17): el encabezado de la ruta hija de Plan,
// el esqueleto con la geometría final (CLS = 0), el error de carga sin ceros ni distribución vacía en su lugar y el mes más
// allá del horizonte, que no crea nada.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { ContextSelector } from "@/components/shell/context-selector";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy/es";
import { lowerMonth, monthParam } from "./model";

const c = copy.distribution;
export const DISTRIBUTION_PATH = "/plan/distribucion";
export const monthLong = (month: string) => `${lowerMonth(month)} de ${month.slice(0, 4)}`;

/**
 * El encabezado de 08·2: «‹ Plan» como enlace de 44 px de alto con nombre «Volver a Plan» (R17, nota 3), el selector de Yo y
 * Nosotros (por debajo de 1280, como PageHeader) y el título en serif que parte en dos líneas a 390 en vez de truncarse.
 */
export function DistributionHeader({ title, back = { href: "/plan", label: c.back.label, prefix: c.back.prefix } }: { title: string; back?: { href: string; label: string; prefix: string } }) {
  return (
    <header className="flex flex-col gap-2 pt-2 lg:pt-0">
      {/* flex-wrap: con el texto al 200 %, el selector baja a su propia línea en vez de salirse (T066). */}
      <div className="flex min-h-11 flex-wrap items-center gap-2">
        <Link href={back.href} className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] px-2 text-[length:var(--label-m-size)] font-medium text-ink-secondary hover:bg-sunken hover:text-ink">
          <AppIcon name="caret-left" weight="bold" size={16} />
          <span><span className="sr-only">{back.prefix}</span>{back.label}</span>
        </Link>
        <ContextSelector className="ml-auto shrink-0 xl:hidden" />
      </div>
      <h1 className="font-serif text-[clamp(1.875rem,8.6vw,2.25rem)] leading-[1.08] font-medium tracking-[var(--display-xl-tracking)] text-balance text-ink lg:text-[clamp(2.4375rem,3.7vw,var(--display-xl-size))] lg:leading-[var(--display-xl-line)]">
        {title}
      </h1>
    </header>
  );
}

/** El bloque de estado de la distribución: ficha de 88 px en Duotone, título serif, texto útil y, si hay, un solo llamado. */
export function DistributionState({ icon, title, body, tone = "saving", actions, headingLevel = 2 }: { icon: AppIconName; title: string; body: string; tone?: "saving" | "neutral" | "danger"; actions?: ReactNode; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const chip = tone === "saving" ? "bg-saving-subtle text-saving" : tone === "danger" ? "bg-danger-subtle text-danger" : "bg-sunken text-ink";
  return (
    <section className="mx-auto flex w-full max-w-[22rem] flex-col items-center gap-3 py-6 text-center lg:mx-0 lg:max-w-[26rem] lg:items-center lg:self-start">
      <span aria-hidden="true" className={`grid size-[88px] place-items-center rounded-[28px] ${chip}`}>
        <AppIcon name={icon} weight="duotone" size={42} />
      </span>
      <Heading className="font-serif text-[length:var(--title-l-size)] leading-[1.2] font-medium tracking-[var(--title-l-tracking)] text-balance text-ink">{title}</Heading>
      <p className="text-[length:var(--body-s-size)] leading-[1.5] text-pretty text-ink-secondary">{body}</p>
      {actions ? <div className="flex flex-col items-center gap-2 pt-1">{actions}</div> : null}
    </section>
  );
}

const primaryLink = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--comp-button-primary-bg)] px-[14px] py-2 text-center text-[length:var(--label-m-size)] font-semibold text-[var(--comp-button-primary-fg)] shadow-[var(--comp-button-primary-highlight),var(--comp-button-primary-edge)] hover:bg-primary-hover";
export const linkStyles = {
  primary: primaryLink,
  secondary: "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-raised px-[14px] py-2 text-[length:var(--label-m-size)] font-semibold text-ink shadow-raised hover:bg-sunken",
  chip: "inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] bg-sunken px-3 py-2 text-[length:var(--label-s-size)] font-semibold text-ink hover:bg-[var(--surface-pressed,var(--color-surface-sunken))]",
};

/** Error de carga (08·12): sin ceros ni la distribución vacía en su lugar; Reintentar vuelve a pedir al servidor. */
export function DistributionLoadError({ month }: { month: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="alert" className="pt-4">
      <DistributionState
        icon="wifi-slash" tone="danger" title={c.load.title(lowerMonth(month))} body={c.load.body}
        actions={<Button variant="secondary" icon="arrow-clockwise" loading={pending} loadingLabel={copy.primitives.loading} onClick={() => start(() => router.refresh())}>{copy.states.retry}</Button>}
      />
    </div>
  );
}

/** Un mes más allá del horizonte (US6.5; M-3): su estado y el camino al último mes, sin crear nada. */
export function BeyondHorizon({ lastMonth, context }: { lastMonth: string; context: "me" | "us" }) {
  return (
    <DistributionState
      icon="calendar-blank" tone="neutral" title={c.empty.beyond.title} body={c.empty.beyond.body(monthLong(lastMonth))}
      actions={<Link href={`${DISTRIBUTION_PATH}?mes=${monthParam(lastMonth)}`} data-context={context} className={linkStyles.secondary}>{c.empty.beyond.action(monthLong(lastMonth))}</Link>}
    />
  );
}

/**
 * La carga con la geometría de 08·4 (CLS = 0): el mes con sus flechas y su insignia, la base, «Sin asignar», las acciones y
 * tres destinos; a 1440, los destinos a la izquierda y lo demás a la derecha, como la vista.
 */
export function DistributionSkeleton() {
  return (
    <SkeletonGroup label={c.loading} className="flex flex-col gap-5 pt-4 pb-6 lg:pt-8">
      <div className="flex items-center justify-between gap-3">
        <Skeleton width="44px" height="44px" radius="var(--radius-md)" />
        <div className="flex flex-col items-center gap-1.5"><Skeleton width="128px" height="22px" /><Skeleton width="112px" height="18px" radius="999px" /></div>
        <Skeleton width="44px" height="44px" radius="var(--radius-md)" />
      </div>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-start lg:gap-x-10">
        <div className="order-2 flex flex-col gap-4 lg:order-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-3 border-b border-border pb-4">
              <div className="flex items-center gap-3"><Skeleton width="44px" height="44px" radius="13px" /><Skeleton width="40%" height="18px" /></div>
              <div className="grid grid-cols-2 gap-3"><Skeleton height="36px" /><Skeleton height="36px" /></div>
              <Skeleton height="8px" radius="999px" />
            </div>
          ))}
        </div>
        <div className="order-1 flex flex-col gap-3 lg:order-2">
          <Skeleton height="92px" radius="var(--radius-lg)" />
          <Skeleton height="104px" radius="var(--radius-lg)" />
          <Skeleton width="132px" height="44px" radius="var(--radius-md)" />
        </div>
      </div>
    </SkeletonGroup>
  );
}
