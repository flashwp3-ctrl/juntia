// 012 · Ayudas de las pruebas del dominio: buscar un mes y leer una banda como par [bajo, alto].
import type { Band, Line, MonthProjection, Projection } from "./types";

export function at(p: Projection, month: string): MonthProjection {
  const m = p.months.find(x => x.month === month);
  if (!m) throw new Error(`no month ${month}`);
  return m;
}
export const pair = (b: Band | null) => (b === null ? null : [b.low, b.high]);
export const linesOf = (p: Projection, f: (l: Line) => boolean) => p.months.flatMap(m => m.lines.filter(f));
export const plain = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? `${x}n` : x));
