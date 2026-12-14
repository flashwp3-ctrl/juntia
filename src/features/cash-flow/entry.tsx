// 011 PR B · T020 (FR-001, FR-003): la entrada a Flujo desde el resumen de Plan, con nombre y una frase, sin cifras (Flujo
// solo lee; Inicio no cambia). Sin "use client": la pinta el servidor, como las de Créditos y Patrimonio.
import Link from "next/link";
import { AppIcon } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";
import { CASH_FLOW_PATH } from "./paths";

const c = copy.cashFlow;

export function CashFlowEntry({ context }: { context: "me" | "us" }) {
  return (
    <div className="flex flex-col rounded-[var(--radius-lg)] border border-border bg-raised">
      <Link href={CASH_FLOW_PATH} className="flex min-h-[60px] items-center gap-3 rounded-[var(--radius-lg)] px-3.5 py-3 hover:bg-sunken">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-saving-subtle text-saving">
          <AppIcon name="arrows-left-right" weight="duotone" size={20} className="rotate-90" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.entry.title}</span>
          <span className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.entry.label[context]}</span>
        </span>
        <AppIcon name="caret-right" weight="bold" size={16} className="shrink-0 text-ink-secondary" />
      </Link>
    </div>
  );
}
