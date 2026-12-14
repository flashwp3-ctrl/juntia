// 012 · T003 · La banda (ADR-025 §3.2 y §3.3; FR-021, FR-022): extremo por extremo, nunca un punto medio. El bajo suma los
// ingresos en su mínimo y los gastos en su máximo; el alto, al revés.
import type { Amount, Band, Line } from "./types";

export const lowOf = (a: Amount) => (a.kind === "fixed" ? a.amount : a.min);
export const highOf = (a: Amount) => (a.kind === "fixed" ? a.amount : a.max);

export function flowOf(lines: readonly Line[]): Band {
  let low = 0n, high = 0n;
  for (const l of lines) {
    if (l.direction === "in") { low += lowOf(l.amount); high += highOf(l.amount); }
    else { low -= highOf(l.amount); high -= lowOf(l.amount); }
  }
  return { low, high };
}

export const addBand = (a: Band, b: Band): Band => ({ low: a.low + b.low, high: a.high + b.high });
export const shiftBand = (a: Band, x: bigint): Band => ({ low: a.low + x, high: a.high + x });
export const subtractBand = (a: Band | null, b: Band | null): Band | null =>
  (a === null || b === null ? null : { low: a.low - b.low, high: a.high - b.high });

/** Un orden de líneas que no depende del orden de lectura. */
export function compareLines(a: Line, b: Line): number {
  const key = (l: Line) => [l.date ?? "", l.source, l.ref, l.direction, String(lowOf(l.amount)), String(highOf(l.amount))].join("|");
  const x = key(a), y = key(b);
  return x < y ? -1 : x > y ? 1 : 0;
}
