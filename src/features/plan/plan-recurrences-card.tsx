// 007 PR A2a (T057) y PR B1 (T089; 07·7f; FR-050; C-7; F142-9): la tarjeta «Recurrentes» de /plan. Arriba, el enlace a la
// lista; con algo por confirmar, aparte, la entrada a «Por confirmar» con el recuento de un solo contexto (en Yo, lo tuyo y lo de
// la pareja por separado, nunca sumados). Son dos enlaces hermanos, no uno dentro de otro. La pestaña Plan no lleva recuento.
import Link from "next/link";
import { AppIcon } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";
import type { PendingCounts } from "@/features/recurrences/pending-model";

const c = copy.recurrences.planCard;

/** `pending`: el recuento autorizado; `null` si no se pudo leer (la tarjeta no inventa un número). */
export function PlanRecurrencesCard({ context, pending }: { context: "me" | "us"; pending: PendingCounts | null }) {
  const own = context === "me" ? pending?.own ?? 0 : 0;
  const couple = pending?.couple ?? 0;
  const label = !pending || own + couple === 0 ? null : context === "me" ? c.pendingMe(own, couple) : c.pendingUs(couple);
  return (
    <div className="flex flex-col rounded-[var(--radius-lg)] border border-border bg-raised">
      <Link href="/plan/recurrentes" className="flex min-h-[60px] items-center gap-3 rounded-[var(--radius-lg)] px-3.5 py-3 hover:bg-sunken">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-sunken text-ink-secondary">
          <AppIcon name="repeat" weight="duotone" size={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.title}</span>
          <span className="text-[length:var(--body-s-size)] text-ink-secondary">{c.label}</span>
        </span>
        <AppIcon name="caret-right" weight="bold" size={16} className="shrink-0 text-ink-secondary" />
      </Link>
      {label ? (
        <Link href="/plan/recurrentes/por-confirmar" className="flex min-h-11 items-center gap-2 rounded-b-[var(--radius-lg)] border-t border-border px-3.5 py-2.5 pl-[66px] text-[length:var(--body-s-size)] text-ink hover:bg-sunken">
          <AppIcon name="clock" size={16} className="shrink-0 text-pending" />
          <span className="min-w-0 flex-1">{label}</span>
          <AppIcon name="caret-right" weight="bold" size={14} className="shrink-0 text-ink-secondary" />
        </Link>
      ) : null}
    </div>
  );
}
