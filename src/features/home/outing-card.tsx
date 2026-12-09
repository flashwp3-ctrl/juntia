// 006 · T068 · Tarjeta del plan en curso en Inicio (FR-040a; comp 12 «Planes en Inicio», aprobado el 2 dic 2026; D3).
// Horizontal: franja con el fallback del tipo (tinte, inicial en serif recortada e ícono Phosphor; nunca foto ni el verde de
// ahorro) y, al lado, el nombre en serif, «En curso · {fechas}» en mono, «Gastaron»/«Gastaste» con el total del plan y, solo
// si tiene presupuesto, la barra con «Quedan» o «Se pasaron por» y «de $X» (texto y forma, nunca solo color). 146 px con
// presupuesto y 104 sin él (158/116 a 1440); crece con el texto al 200 % y el nombre pasa a dos líneas (en la columna
// estrecha puede partirse dentro de la palabra: a 390 y 200 % ni «Cartagena» cabe en una línea; F137-5).
// El total es el de `outings_list`, calculado en el servidor: en un plan de la pareja, el compartido (27.5), también en Yo;
// los privados de quien mira no aparecen aquí. Toda la tarjeta es un solo enlace al detalle; su nombre accesible es su texto
// visible (la barra, que repite lo que dicen «Quedan» o «Se pasaron por», no lo alarga). En Yo, el ícono de una o dos
// personas distingue un plan personal de uno de la pareja, sin texto de privacidad.
import Link from "next/link";
import type { ReactNode } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { budgetState } from "@/domain/budgets";
import { copy } from "@/lib/copy/es";
import { cop, dateRange, initialOf, outingIcon, outingTint, planHref, striped } from "@/features/outings/format";
import type { OutingSummary, ViewContext } from "@/features/outings/model";
import { HomePlanLink } from "@/features/outings/plan-journey";
import { HomePlanMorph, PlanOpening, type HomeSlot } from "@/features/outings/plan-morph";

type Size = "m" | "l";

function Stripe({ plan, size }: { plan: OutingSummary; size: Size }) {
  const type = plan.outingType ?? "none";
  return (
    <span data-outing-fallback="" data-goal-tint={outingTint[type]} aria-hidden="true"
      className={`relative shrink-0 self-stretch overflow-hidden bg-[var(--goal-tint-bg)] ${size === "l" ? "w-[104px]" : "w-[72px]"}`}>
      <span className={`pointer-events-none absolute font-serif leading-none font-medium text-[color:var(--goal-tint-initial)] select-none ${size === "l" ? "-bottom-12 left-[17px] text-[13.625rem]" : "-bottom-[34px] left-3 text-[9.4375rem]"}`}>
        {initialOf(plan.name)}
      </span>
      <AppIcon name={outingIcon[type]} weight="duotone" size={22} className="absolute top-3 left-3 text-[color:var(--goal-tint-icon)]" />
    </span>
  );
}

function Budget({ totalMinor, budgetMinor }: { totalMinor: bigint; budgetMinor: bigint }) {
  const state = budgetState(totalMinor, budgetMinor);
  const over = state === "over";
  const width = over ? 100 : Number((totalMinor * 10000n) / budgetMinor) / 100;
  return (
    <span data-budget-state={state} className="flex flex-col">
      <span aria-hidden="true" className="mt-2 flex h-2.5 flex-col justify-center">
        <span className="relative h-1.5 w-full overflow-hidden rounded-full bg-sunken">
          <span className={`absolute inset-y-0 left-0 rounded-full ${over ? "" : state === "near" ? "bg-warning" : "bg-ink"}`} style={over ? { ...striped, width: "100%" } : { width: `${width}%` }} />
          {over ? <span className="absolute inset-y-[-2px] w-0.5 bg-ink" style={{ left: `${Number((budgetMinor * 10000n) / totalMinor) / 100}%` }} /> : null}
        </span>
      </span>
      <span className="mt-1.5 flex min-h-[18px] flex-wrap items-baseline justify-between gap-x-2 tabular-nums">
        <span className={`inline-flex items-center gap-1 text-[0.8125rem] font-semibold ${over ? "text-[var(--comp-danger-text-fg)]" : state === "near" ? "text-warning" : "text-ink"}`}>
          {over ? <AppIcon name="warning-circle" size={14} /> : null}
          {over ? copy.outings.budget.exceeded(cop(totalMinor - budgetMinor)) : copy.outings.budget.remaining(cop(budgetMinor - totalMinor))}
          {state === "near" ? <span className="sr-only"> · {copy.outings.budget.near}</span> : null}
        </span>{" "}
        <span className="text-[length:var(--label-s-size)] text-ink-secondary">{copy.outings.list.budgetOf(cop(budgetMinor))}</span>
      </span>
    </span>
  );
}

/** `slot`: en qué sitio de Inicio está la copia; solo la visible lleva el nombre de la continuidad (D4). */
export function HomePlanCard({ plan, context, size, slot = "empty" }: { plan: OutingSummary; context: ViewContext; size: Size; slot?: HomeSlot }) {
  const scope = plan.scope === "me" ? "me" : "couple";
  const hasBudget = plan.budgetMinor !== null;
  const height = size === "l" ? (hasBudget ? "min-h-[158px]" : "min-h-[116px]") : hasBudget ? "min-h-[146px]" : "min-h-[104px]";
  return (
    <HomePlanLink
      planId={plan.id}
      href={planHref(plan.id, "inicio")}
      data-budget={hasBudget ? "set" : "none"}
      className={`flex overflow-hidden rounded-[var(--radius-xl)] bg-raised shadow-raised outline-offset-2 motion-safe:transition-transform motion-safe:duration-[80ms] motion-safe:active:scale-[.98] motion-safe:has-[[data-plan-opening]]:scale-[.98] ${height}`}
    >
      <HomePlanMorph id={plan.id} slot={slot}><Stripe plan={plan} size={size} /></HomePlanMorph>
      <span className={`@container/plan flex min-w-0 flex-1 flex-col justify-center ${size === "l" ? "px-5 pt-[18px] pb-5" : "px-4 pt-3 pb-3.5"}`}>
        <span className="flex items-center gap-2">
          <span className={`min-w-0 flex-1 truncate font-serif leading-[1.1] font-medium text-ink @max-[13rem]/plan:line-clamp-2 @max-[13rem]/plan:whitespace-normal @max-[13rem]/plan:hyphens-auto @max-[13rem]/plan:[overflow-wrap:anywhere] ${size === "l" ? "text-[1.5rem]" : "text-[1.25rem]"}`}>{plan.name}</span>{" "}
          {context === "me" ? <AppIcon name={scope === "me" ? "user" : "users"} weight="bold" size={16} label={copy.outings.home.scope[scope]} className="shrink-0 text-ink-secondary" /> : null}{" "}
          <PlanOpening name={plan.name} />
        </span>{" "}
        <span className="mt-1 font-mono text-[length:var(--label-s-size)] leading-4 text-ink-secondary">
          <span className="font-semibold text-ink">{copy.outings.home.inProgress}</span>{` · ${dateRange(plan.startsOn, plan.endsOn)}`}
        </span>{" "}
        <span className="mt-2.5 flex min-h-[22px] flex-wrap items-baseline gap-x-1.5 gap-y-1 tabular-nums">
          <span className="text-[0.8125rem] text-ink-secondary">{copy.outings.list.spentLabel[scope === "me" ? "private" : "shared"]}</span>{" "}
          <span className="text-[1.125rem] leading-[1.2] font-semibold text-ink">{cop(plan.totalMinor)}</span>
        </span>{" "}
        {plan.budgetMinor !== null ? <Budget totalMinor={plan.totalMinor} budgetMinor={plan.budgetMinor} /> : null}
      </span>
    </HomePlanLink>
  );
}

/**
 * Los tres sitios del comp 12, con una sola copia visible (las demás con `display: none`, fuera del árbol de accesibilidad y
 * de la tabulación): `before`, en móvil, debajo de lo apartado y antes de «Anotar gasto»; `after`, en móvil con menos de
 * 810 px de alto útil (740 hasta el lote de UX de diciembre), justo después de «Anotar gasto», para no empujarlo fuera de la primera pantalla; `lg`, desde 1024, en
 * la fila del héroe (columnas 8 a 12, alineada abajo; con la raíz al 200 %, debajo del héroe, como la rejilla de Inicio).
 * `empty`: Inicio sin movimientos del mes (no lo cubre el comp), un solo sitio antes del estado vacío. Sin plan, nada.
 *
 * Lote de UX de diciembre (fundadores: la lista de Planes, que solo vive en Actividad › Planes por D6, «se siente
 * escondida»): debajo de la tarjeta, «Ver todos los planes» enlaza a esa lista. No es un destino nuevo de la navegación
 * (maestro 28.8 y §15.3): enlaza a uno que ya existe, como «Ver todas» al pie de la pila de metas: mismo estilo, con `-mr-2`
 * para alinear el texto con la tarjeta (queda 8 px a la derecha del de Metas). Es una propuesta `[P]`
 * fuera del comp 12, que no la cubre ni la prohíbe, aprobada por el fundador el 9 dic 2026 («Lo apruebo»; PR #165,
 * specs/006-planes/evidence.md §6). La tarjeta sigue siendo un solo enlace: el nuevo va fuera de ella.
 * Pantallas bajas: con los 44 px del enlace, el umbral sube de 740 a 810 px de alto útil: el borde de «Anotar gasto» medido en
 * CI en Nosotros (696,7 px), la barra (74) y unos 37 px de holgura, la que el diseño tenía sin el enlace (evidence.md §6). `plan-morph.tsx` repite esta media query: cambian juntas.
 */
export function HomePlanSlot({ plan, context, position }: { plan: OutingSummary | null; context: ViewContext; position: "before" | "after" | "lg" | "empty" }) {
  if (!plan) return null;
  const where = {
    before: "lg:hidden [@media(max-height:809px)]:hidden",
    after: "hidden [@media(max-height:809px)]:block lg:hidden [@media(max-height:809px)]:lg:hidden",
    lg: "hidden lg:block lg:@min-[55.75rem]/home:col-span-5 lg:@min-[55.75rem]/home:col-start-8 lg:@min-[55.75rem]/home:self-end",
    empty: "lg:max-w-[560px]",
  }[position];
  return (
    <div data-home-plan={position} className={where}>
      <HomePlanCard plan={plan} context={context} size={position === "lg" ? "l" : "m"} slot={position} />
      <div className="flex justify-end">
        <Link href="/actividad/planes" data-home-plans-all="" className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] px-2 text-[length:var(--label-m-size)] font-semibold text-ink underline underline-offset-4 hover:bg-sunken">
          {copy.outings.home.seeAll}
        </Link>
      </div>
    </div>
  );
}

/**
 * La fila del héroe desde 1024 (comp 12 a 1440): el héroe en las columnas 1 a 7 y la tarjeta en las 8 a 12. Sin plan, el
 * héroe queda exactamente como hoy, sin envoltorio.
 */
export function HeroRow({ plan, context, children }: { plan: OutingSummary | null; context: ViewContext; children: ReactNode }) {
  if (!plan) return <>{children}</>;
  return (
    <div data-home-hero-row="" className="flex flex-col gap-6 lg:gap-10 lg:@min-[55.75rem]/home:grid lg:@min-[55.75rem]/home:grid-cols-12 lg:@min-[55.75rem]/home:gap-x-10 lg:@min-[55.75rem]/home:gap-y-0 [&>section]:lg:@min-[55.75rem]/home:col-span-7 [&>section]:lg:@min-[55.75rem]/home:self-end">
      {children}
      <HomePlanSlot plan={plan} context={context} position="lg" />
    </div>
  );
}
