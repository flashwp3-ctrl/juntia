// 012 PR B · T020 (FR-001, FR-004): la entrada a Proyecciones desde el resumen de Plan, con nombre y una frase, SIN
// cifras. Sin "use client": la pinta el servidor, como la de Flujo.
import Link from "next/link";
import { AppIcon } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";
import { PROJECTIONS_PATH } from "./paths";

const c = copy.projections;

export function ProjectionsEntry({ context }: { context: "me" | "us" }) {
  return (
    <div className="flex flex-col rounded-[var(--radius-lg)] border border-border bg-raised">
      <Link href={PROJECTIONS_PATH} className="flex min-h-[60px] items-center gap-3 rounded-[var(--radius-lg)] px-3.5 py-3 hover:bg-sunken">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-saving-subtle text-saving">
          <AppIcon name="chart-line-up" weight="duotone" size={20} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.entry.title}</span>
          <span className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.entry.label[context]}</span>
        </span>
        <AppIcon name="caret-right" weight="bold" size={16} className="ml-auto shrink-0 text-ink-secondary" />
      </Link>
    </div>
  );
}
