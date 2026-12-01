// 006 PR B · OutingCard (comp 06·1, aprobado el 25 nov 2026): portada de 116 px con el fallback (tinte por tipo, inicial
// gigante en serif recortada a la derecha e ícono Phosphor arriba a la izquierda; nunca foto: portadas trasladadas, P-1 d),
// y debajo el nombre en serif, las fechas en mono, «Gastaron»/«Gastaste» con el total y, si hay presupuesto, la barra con
// «Quedan» o «Se pasaron por» (texto y forma, nunca solo color) y «de $límite». La tarjeta entera enlaza al detalle.
import Link from "next/link";
import type { CSSProperties } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { budgetState } from "@/domain/budgets";
import { copy } from "@/lib/copy/es";
import { cop, dateRange, initialOf, outingIcon, outingTint } from "./format";
import type { OutingSummary } from "./model";

/** Rayado coral del excedido, con los tokens de peligro (como BudgetIndicator). */
const striped: CSSProperties = { backgroundImage: "repeating-linear-gradient(135deg, var(--color-status-danger) 0 4px, color-mix(in srgb, var(--color-status-danger) 55%, transparent) 4px 7px)" };

/** Lo visible de un plan sin foto: lo comparten la tarjeta, la fila del histórico y el héroe del detalle. */
export function OutingFallback({ plan, size }: { plan: Pick<OutingSummary, "name" | "outingType">; size: "card" | "hero" }) {
  const type = plan.outingType ?? "none";
  return (
    <span data-outing-fallback="" data-goal-tint={outingTint[type]} aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[var(--goal-tint-bg)]">
      <span className={`pointer-events-none absolute font-serif leading-none font-medium text-[color:var(--goal-tint-initial)] select-none ${size === "card" ? "-right-2 -bottom-10 text-[180px]" : "-right-4 -bottom-16 text-[300px] lg:text-[380px]"}`}>
        {initialOf(plan.name)}
      </span>
      <AppIcon name={outingIcon[type]} weight="duotone" size={size === "card" ? 24 : 32} className={`absolute text-[color:var(--goal-tint-icon)] ${size === "card" ? "top-3.5 left-3.5" : "top-5 left-5"}`} />
    </span>
  );
}

/** Barra y estado del presupuesto, en la tarjeta (forma compacta de 06·1). Sin presupuesto, nada (DEC-R01). */
export function CardBudget({ totalMinor, budgetMinor }: { totalMinor: bigint; budgetMinor: bigint | null }) {
  if (budgetMinor === null) return null;
  const state = budgetState(totalMinor, budgetMinor);
  const over = state === "over";
  const width = over ? 100 : Number((totalMinor * 10000n) / budgetMinor) / 100;
  return (
    <span className="mt-3 flex flex-col gap-1.5" data-budget-state={state}>
      <span className="relative h-1.5 w-full overflow-hidden rounded-full bg-sunken">
        <span className={`absolute inset-y-0 left-0 rounded-full ${over ? "" : state === "near" ? "bg-warning" : "bg-ink"}`} style={over ? { ...striped, width: "100%" } : { width: `${width}%` }} />
        {over ? <span aria-hidden="true" className="absolute inset-y-[-2px] w-0.5 bg-ink" style={{ left: `${Number((budgetMinor * 10000n) / totalMinor) / 100}%` }} /> : null}
      </span>
      <span className="flex items-center justify-between gap-2 text-[length:var(--label-s-size)] tabular-nums">
        <span className={`inline-flex items-center gap-1 font-semibold ${over ? "text-[var(--comp-danger-text-fg)]" : state === "near" ? "text-warning" : "text-ink"}`}>
          {over ? <AppIcon name="warning-circle" size={14} /> : null}
          {over ? copy.outings.budget.exceeded(cop(totalMinor - budgetMinor)) : copy.outings.budget.remaining(cop(budgetMinor - totalMinor))}
          {state === "near" ? <span className="sr-only"> · {copy.outings.budget.near}</span> : null}
        </span>
        <span className="text-ink-secondary">{copy.outings.list.budgetOf(cop(budgetMinor))}</span>
      </span>
    </span>
  );
}

export function OutingCard({ plan, className = "" }: { plan: OutingSummary; className?: string }) {
  const dates = dateRange(plan.startsOn, plan.endsOn);
  const label = copy.outings.list.spentLabel[plan.scope === "me" ? "private" : "shared"];
  const total = cop(plan.totalMinor);
  return (
    <Link
      href={`/actividad/planes/${plan.id}`}
      aria-label={copy.outings.list.card(plan.name, dates, `${label} ${total}`)}
      className={`group flex flex-col overflow-hidden rounded-[var(--radius-xl)] bg-raised shadow-raised outline-offset-2 ${className}`}
    >
      {/* Hueco de «Reabierto hoy» (06·9c, [P]): sin construir hasta que decidan los fundadores. El modelo no guarda cuándo se
          reabrió un plan (updated_at también cambia con una edición y audit_events no se lee); un plan reabierto vuelve a
          Activos sin la etiqueta. Pregunta llevada por el gerente el 1 dic 2026. */}
      <span className="relative block h-[116px] shrink-0"><OutingFallback plan={plan} size="card" /></span>
      <span className="flex flex-col px-3.5 pt-3 pb-3.5">
        <span className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 flex-col">
            <span className="line-clamp-2 font-serif text-[length:var(--title-m-size)] leading-[var(--title-m-line)] font-medium break-words text-ink">{plan.name}</span>
            <span className="mt-0.5 font-mono text-[length:var(--label-s-size)] text-ink-secondary">{dates}</span>
          </span>
          <span className="flex shrink-0 flex-col items-end">
            <span className="text-[length:var(--label-s-size)] text-ink-secondary">{label}</span>
            <span className="text-[length:var(--money-s-size)] leading-tight font-semibold text-ink tabular-nums">{total}</span>
          </span>
        </span>
        <CardBudget totalMinor={plan.totalMinor} budgetMinor={plan.budgetMinor} />
      </span>
    </Link>
  );
}
