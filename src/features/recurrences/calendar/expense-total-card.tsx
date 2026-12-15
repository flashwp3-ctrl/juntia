// 007 PR B2 · T087 · El total de gastos del mes (07·6, Q15 (b), variante b2; FR-045–FR-047; ADR-017 §4; P-2, P-3, P-5). Solo en
// el calendario y por contexto: en Yo, los gastos privados propios; en Nosotros, los compartidos (P2 (a)). Los fijos y los
// estimados por separado, nunca un único número que sume rangos (regla 2); la ausencia sin cifra (regla 1); un desconocido dice
// que la cifra es incompleta (regla 3). La ficha punteada dice «previsto», distinguible de lo real sin color (P-8). Nunca junto a
// una cifra real (regla 6): la tarjeta no lee movimientos.
import { formatMoney } from "@/domain/money";
import { copy } from "@/lib/copy/es";
import { monthName } from "@/lib/format";
import type { ExpenseTotalView } from "./calendar-model";

const t = copy.recurrences.total;
const money = (minor: string) => formatMoney({ amountMinor: BigInt(minor), currency: "COP" });

export function ExpenseTotalCard({ context, month, total }: { context: "me" | "us"; month: string; total: ExpenseTotalView }) {
  const id = `total-${context}-${month}`;
  const absent = total.includedCount === 0;
  return (
    <section aria-labelledby={id} data-forecast="true"
      className="flex flex-col gap-1.5 rounded-[var(--radius-lg)] border-[length:var(--border-strong)] border-dashed border-border-emphasis px-4 py-3.5">
      <p id={id} className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">{t.label[context](monthName(month))}</p>
      {absent ? (
        <p className="text-[length:var(--body-s-size)] text-ink-secondary">{t.absence}</p>
      ) : (
        <>
          {total.fixedCount > 0 ? (
            <p className="text-[length:var(--body-m-size)] text-ink tabular-nums">
              <strong className="font-semibold">{money(total.fixedMinor)}</strong>{t.fixedCount(total.fixedCount)}
            </p>
          ) : null}
          {total.rangeCount > 0 ? (
            <p className="text-[length:var(--body-m-size)] text-ink tabular-nums">{t.estimated(total.rangeCount, money(total.rangeMinMinor), money(total.rangeMaxMinor))}</p>
          ) : null}
          {total.unknownCount > 0 ? <p className="text-[length:var(--body-s-size)] text-ink">{t.unknown(total.unknownCount)}</p> : null}
          <p className="text-[length:var(--body-s-size)] text-ink-secondary">{t.note[context]}</p>
          {/* B2: qué filas de la lista cuentan, en una línea aparte; el rótulo y la nota de P-3 quedan literales. */}
          <p className="text-[length:var(--body-s-size)] text-ink-secondary">{t.scope[context]}</p>
        </>
      )}
    </section>
  );
}
