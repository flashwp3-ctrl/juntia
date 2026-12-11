// 008 PR B · T050 (contracts/ui.md, «Entrada desde Plan»; 08·1, variante (a); D-2; US1.4). La tarjeta «Distribución mensual» de
// /plan: una frase de estado, sin cifra, sin «$0» sin distribución y sin recuento en la pestaña. Sale solo de la lectura propia
// del contexto (`distribution_screen` de quien mira): nada de la distribución del otro. En Nosotros nunca dice «Base por
// revisar» (R18). Si la lectura falló, la tarjeta lleva solo su nombre y no inventa un estado.
import Link from "next/link";
import { AppIcon } from "@/components/ui/app-icon";
import type { DistributionScreen } from "@/lib/db/distribution";
import { copy } from "@/lib/copy/es";
import { DISTRIBUTION_PATH } from "./distribution-states";
import { entryPhrase } from "./model";

const c = copy.distribution.entry;

export function DistributionEntry({ screen }: { screen: DistributionScreen | null }) {
  const phrase = screen ? entryPhrase(screen) : null;
  const review = phrase?.title === c.review;
  return (
    <div className="flex flex-col rounded-[var(--radius-lg)] border border-border bg-raised">
      <Link href={DISTRIBUTION_PATH} className="flex min-h-[60px] items-center gap-3 rounded-[var(--radius-lg)] px-3.5 py-3 hover:bg-sunken">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-saving-subtle text-saving">
          <AppIcon name="sliders-horizontal" weight="duotone" size={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.title}</span>
          {phrase ? (
            <span className={`inline-flex items-center gap-1 text-[length:var(--body-s-size)] ${review ? "font-medium text-ink" : "text-ink-secondary"}`}>
              {review ? <AppIcon name="clock" weight="bold" size={14} className="shrink-0 text-pending" /> : null}
              {phrase.title}
            </span>
          ) : null}
          {phrase?.detail ? <span className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{phrase.detail}</span> : null}
        </span>
        <AppIcon name="caret-right" weight="bold" size={16} className="shrink-0 text-ink-secondary" />
      </Link>
    </div>
  );
}
