// 007 PR A2a · T053. Una instancia de una recurrencia: fecha, nombre, importe, estado, condición y «7 de 24» solo con N
// (FR-042; C-5: «cuota» nunca va en el indicador). Lo previsto y lo por confirmar llevan la ficha de contorno punteado,
// distinguible sin color (P-8), con el glifo de su categoría dentro (07·6a; M1 de la verificación por agentes); lo confirmado, la
// ficha de su categoría. La fila sola no trae acciones: en el detalle, la lista
// (instance-list.tsx) le pasa confirmar, vincular y omitir, o el deshacer de una omisión (A2b).
import Link from "next/link";
import type { ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { CategoryIcon, type Category, categoryLook, isKnownCategory } from "@/components/ui/category-icon";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { ForecastAmount } from "./forecast-amount";
import type { OccurrenceView, VisibleOccurrenceState } from "./model";

export type { OccurrenceView } from "./model";

const badges: Record<VisibleOccurrenceState, { icon: AppIconName; tone: string }> = {
  // Neutros: lo previsto y lo por confirmar no son un error ni una alerta (DESIGN_SYSTEM.md §2.1, regla 5).
  forecast: { icon: "calendar-blank", tone: "bg-sunken text-ink border-[length:var(--border-strong)] border-dashed border-border-emphasis" },
  pending: { icon: "clock", tone: "bg-[var(--comp-badge-pending-bg)] text-pending border-[length:var(--border-strong)] border-dashed border-border-emphasis" },
  confirmed: { icon: "check-circle", tone: "bg-sunken text-ink" },
  skipped: { icon: "minus-circle", tone: "bg-sunken text-ink" },
  cancelled: { icon: "x", tone: "bg-sunken text-ink" },
};

export function OccurrenceStateBadge({ state }: { state: VisibleOccurrenceState }) {
  const { icon, tone } = badges[state];
  return (
    // Gate de CI de 1d25c94 (PR #147): con el texto al 200 %, la insignia sin salto («Por confirmar») era más ancha que la
    // columna del importe (45 %) y desbordaba la fila; ahora se parte en líneas dentro de la columna.
    <span className={`${tone} inline-flex min-h-6 max-w-full items-center gap-[5px] self-start rounded-[8px] px-[9px] py-1 text-[0.6875rem] font-semibold leading-[1.15] tracking-[.06em]`}>
      <AppIcon name={icon} weight="bold" size={12} className="shrink-0" />
      {copy.recurrences.occurrenceState[state]}
    </span>
  );
}

const isCategory = (id: string | null): id is Category => isKnownCategory(id);

const categoryOf = (o: OccurrenceView): Category => (isCategory(o.categoryId) ? o.categoryId : o.kind === "income" ? "income" : "other");

/** 007 PR B2: también la usa el calendario (calendar/calendar.tsx), con la misma ficha. */
export function Chip({ occurrence }: { occurrence: OccurrenceView }) {
  if (occurrence.state === "confirmed") {
    if (occurrence.kind === "goal_contribution") return <CategoryIcon kind="saving" />;
    return <CategoryIcon kind="category" category={categoryOf(occurrence)} />;
  }
  // Lo que todavía no es un hecho: ficha neutra de contorno punteado (P-8) con el glifo de su categoría, o la alcancía de un aporte
  // (07·6a): el ingreso y el gasto ya no se ven iguales. El tipo también va en el texto de la fila, no solo en el glifo.
  const glyph: AppIconName = occurrence.kind === "goal_contribution" ? "piggy-bank" : categoryLook(categoryOf(occurrence)).icon;
  return (
    <span aria-hidden="true" data-forecast-mark="" data-glyph={glyph} className="inline-grid size-10 shrink-0 place-items-center rounded-[32%] border-[length:var(--border-strong)] border-dashed border-border-emphasis text-ink-secondary">
      <AppIcon name={glyph} size={20} />
    </span>
  );
}

/** B10: «Ver en Actividad», con la fila a la que pertenece en texto oculto, para que dos enlaces no se llamen igual. */
export function ActivityLink({ href, of, className }: { href: string; of: string; className: string }) {
  return (
    <Link href={href} className={className}>
      {copy.recurrences.detail.seeActivity}{" "}<span className="sr-only">{of}</span>
    </Link>
  );
}

export function OccurrenceRow({ occurrence, actions }: { occurrence: OccurrenceView; actions?: ReactNode }) {
  const { state, name, total, position, plannedDate, amount, condition, archived, reopened, activityHref } = occurrence;
  const notFact = state === "forecast" || state === "pending";
  const muted = state === "skipped" || state === "cancelled";
  // En el detalle (sin nombre), la fila se titula «7 de 24» con N y, sin N, con su fecha (07·3).
  const positionText = total !== null ? copy.recurrences.position(position, total) : null;
  const title = name ?? positionText ?? shortDate(plannedDate);
  const meta = [name || positionText ? shortDate(plannedDate) : null, name ? positionText : null].filter(Boolean).join(" · ");
  return (
    <li data-forecast={notFact ? "true" : "false"} data-state={state} className="flex min-h-[60px] flex-col gap-2.5 py-[10px]">
      <div className="flex items-start gap-3">
        <Chip occurrence={occurrence} />
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[0.9375rem] font-semibold ${muted ? "text-ink-secondary line-through decoration-1" : "text-ink"}`}>{title}</p>
          {meta && <p className="text-[0.8125rem] text-ink-secondary tabular-nums">{meta}</p>}
          {condition && <p className="text-[0.8125rem] text-ink-secondary">{copy.recurrences.detail.condition(condition)}</p>}
          {archived && <p className="text-[0.8125rem] text-ink-secondary">{copy.recurrences.detail.archivedRow}</p>}
          {reopened && state === "pending" && <p className="text-[0.8125rem] text-ink-secondary">{copy.recurrences.detail.reopenedRow}</p>}
          {activityHref && (
            <ActivityLink href={activityHref} of={`· ${[title, meta].filter(Boolean).join(" · ")}`}
              className="mt-1 inline-flex min-h-6 items-center text-[0.8125rem] font-semibold text-ink underline underline-offset-2" />
          )}
        </div>
        {/* Ronda 3 (gate de CI de 6d13953): a 360, «Entre $180.000 y $240.000 · estimado» desbordaba la fila; como en la lista
            (recurrences-list.tsx), la columna del importe no pasa del 45 % y el rango se parte en líneas. */}
        <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-1 text-right">
          <ForecastAmount amount={amount} conditional={condition !== null} className={`text-[0.9375rem] font-semibold ${notFact || muted ? "text-ink-secondary" : "text-ink"}`} />
          <OccurrenceStateBadge state={state} />
        </div>
      </div>
      {/* A2b: las acciones van en su propia franja, alineadas con el texto, para que a 390 no compitan con la columna del importe. */}
      {actions ? <div className="pl-[52px]">{actions}</div> : null}
    </li>
  );
}
