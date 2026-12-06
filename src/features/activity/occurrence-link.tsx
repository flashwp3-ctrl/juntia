// 007 PR A2b · T075 · El enlace de un movimiento a la instancia de recurrencia que cumple (07·13 [P]): una fila enlazada en el
// detalle del movimiento, nunca en la fila de Actividad, y solo para quien ve la regla (la lectura `occurrence_links` ya lo filtra).
// Sin vínculos no se pinta nada: el movimiento se ve igual a cualquier otro. La cadena de P6 (07·13d): a quien movió a la pareja un
// gasto que cumplía su recurrencia privada, una tarjeta que solo ella ve. Cumple: FR-019, FR-018a; F101-2; ADR-016 §8 y §9.
import Link from "next/link";
import { AppIcon } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";

export type ActivityOccurrenceLink = { ruleId: string; name: string; position: number; total: number | null; plannedDate: string; chained: boolean };

const t = copy.recurrences.activityLink;
// La regla FR-010 vigila las llamadas a `.from(` (Supabase); la copy se lee aparte.
const fromRule = t.from;
const row = "flex min-h-12 items-center gap-3 rounded-[14px] bg-sunken px-3.5 py-2.5 text-ink hover:bg-[color-mix(in_srgb,var(--color-surface-sunken)_80%,var(--color-text-primary)_6%)]";

export function OccurrenceLinks({ links }: { links: ActivityOccurrenceLink[] }) {
  if (links.length === 0) return null;
  return (
    <section aria-label={t.label} className="flex flex-col gap-2">
      {links.map((l) => {
        const href = `/plan/recurrentes/${l.ruleId}`;
        if (l.chained) {
          return (
            <Link key={`${l.ruleId}-${l.position}`} href={href} className={row}>
              <AppIcon name="lock-simple" weight="bold" size={18} className="shrink-0 text-ink-secondary" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[length:var(--body-m-size)] font-semibold">{t.privateTitle(l.name)}</span>
                <span className="text-[length:var(--body-s-size)] leading-[var(--body-s-line)] text-ink-secondary">{t.privateBody}</span>
              </span>
              <AppIcon name="caret-right" weight="bold" size={14} className="shrink-0 text-ink-secondary" />
            </Link>
          );
        }
        const where = l.total !== null ? copy.recurrences.position(l.position, l.total) : shortDate(l.plannedDate);
        return (
          <Link key={`${l.ruleId}-${l.position}`} href={href} className={row}>
            <AppIcon name="repeat" weight="bold" size={18} className="shrink-0 text-ink-secondary" />
            <span className="min-w-0 flex-1 text-[length:var(--body-m-size)] font-semibold break-words">{/* La posición o la fecha no se parten entre líneas («8 nov», «6 de 6»). */}{fromRule(l.name, "").trimEnd()} <span className="whitespace-nowrap">{where}</span></span>
            <AppIcon name="caret-right" weight="bold" size={14} className="shrink-0 text-ink-secondary" />
          </Link>
        );
      })}
    </section>
  );
}
