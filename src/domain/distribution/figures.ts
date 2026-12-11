// 008 · T025 · La cifra de lo común como la ve Nosotros y los tramos del historial común (ADR-021 §2.3; research R8).
// Gemela del bloque `-- @twin: distribution_spans` de juntia_private.distribution_write y distribution_figures: el mismo
// algoritmo sobre las mismas filas (la tabla (a)–(f) de R8 es común con 17d).
import { addMonths, type Month } from "./horizon";
import { resolveMonth, type RevisionKind } from "./resolve";

/** Una fila de distribution_shared_figures: la copia de kind, month, seq y part de su revisión, la pareja y el importe. */
export type FigureRow = Readonly<{ kind: RevisionKind; month: Month; seq: number; part: number; groupId: string | null; amountMinor: bigint | null }>;
/** La misma fila comparada con la pareja activa (`in_couple` del gemelo SQL). */
export type CoupleFigureRow = Readonly<{ kind: RevisionKind; month: Month; seq: number; part: number; inCouple: boolean; amountMinor: bigint | null }>;
/** Un tramo de R8, en la forma de la API: meses 'AAAA-MM', `to` nulo = abierto; importes como texto, nulo = «no indicó». */
export type FigureSegment = Readonly<{ from: string; to: string | null; before_minor: string | null; after_minor: string | null }>;

export function toCoupleRows(rows: readonly FigureRow[], groupId: string): CoupleFigureRow[] {
  return rows.map((r) => ({ kind: r.kind, month: r.month, seq: r.seq, part: r.part, inCouple: r.groupId !== null && r.groupId === groupId, amountMinor: r.amountMinor }));
}

/** La cifra que rige `month` para la pareja: la de la fila que rige si es de esa pareja y tiene importe; si no, nulo («no indicó»). */
export function figureProjection(rows: readonly FigureRow[], groupId: string, month: Month): bigint | null {
  return projected(toCoupleRows(rows, groupId), month);
}

function projected(rows: readonly CoupleFigureRow[], month: Month): bigint | null {
  const rule = resolveMonth(rows, month);
  return rule !== null && rule.inCouple ? rule.amountMinor : null;
}

/**
 * Los tramos canónicos de R8 entre la proyección de antes y la de después de una operación, desde el mes de referencia
 * `fromMonth` hasta M* = máx(fromMonth, mes de cualquier fila de después) + 1, que vale para todo lo que sigue. Un tramo
 * es una racha maximal de meses consecutivos con cambio y el mismo par (antes, después); el último es abierto si llega a M*.
 */
export function figureSegments(before: readonly CoupleFigureRow[], after: readonly CoupleFigureRow[], fromMonth: Month): FigureSegment[] {
  let mStar = fromMonth;
  for (const r of after) if (r.month > mStar) mStar = r.month;
  mStar = addMonths(mStar, 1);
  const text = (v: bigint | null) => (v === null ? null : v.toString());
  const out: { from: Month; to: Month; before: bigint | null; after: bigint | null }[] = [];
  let open: (typeof out)[number] | null = null;
  for (let m = fromMonth; m <= mStar; m = addMonths(m, 1)) {
    const b = projected(before, m), a = projected(after, m);
    if (b === a) {
      open = null;
    } else if (open !== null && open.before === b && open.after === a) {
      open.to = m;
    } else {
      open = { from: m, to: m, before: b, after: a };
      out.push(open);
    }
  }
  return out.map((s) => ({ from: s.from.slice(0, 7), to: s.to === mStar ? null : s.to.slice(0, 7), before_minor: text(s.before), after_minor: text(s.after) }));
}
