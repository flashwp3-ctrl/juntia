// 007 PR A2a · T053. ADR-017 §2: fijo, rango con su rótulo de estimado (nunca el punto medio) y desconocido como texto,
// nunca $0 (P-5). El ingreso condicional lleva su rótulo también con importe conocido. Lo previsto va en tinta secundaria:
// nunca se suma ni se pinta como un hecho (ADR-017 §1).
import { formatMoney } from "@/domain/money";
import { copy } from "@/lib/copy/es";
import type { ForecastAmountValue } from "./model";

const money = (minor: string) => formatMoney({ amountMinor: BigInt(minor), currency: "COP" });

const tag = "inline-flex h-5 items-center rounded-[6px] bg-sunken px-[6px] text-[0.6875rem] font-semibold leading-none text-ink";

export function ForecastAmount({ amount, conditional = false, className = "" }: { amount: ForecastAmountValue; conditional?: boolean; className?: string }) {
  return (
    <span className={`inline-flex flex-wrap items-center justify-end gap-x-[6px] gap-y-1 ${className}`}>
      {amount.kind === "fixed" && <span className="tabular-nums">{money(amount.minor)}</span>}
      {amount.kind === "range" && (
        <>
          <span className="tabular-nums">{copy.recurrences.amount.range(money(amount.min), money(amount.max))}</span>
          <span className={tag}>{copy.recurrences.amount.estimated}</span>
        </>
      )}
      {amount.kind === "unknown" && <span className="italic">{copy.recurrences.amount.unknown}</span>}
      {conditional && <span className={tag}>{copy.recurrences.amount.conditional}</span>}
    </span>
  );
}
