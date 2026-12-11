// 008 · T025 · Horizonte y aritmética de meses (ADR-021 §3.4; 34.5, 34.23; FR-050). Meses como 'YYYY-MM-01' de
// America/Bogota, aritmética de enteros, sin fechas ni zonas. El 12 vive aquí y en distribution_horizon_months().

/** Primer día de un mes, 'YYYY-MM-01'. */
export type Month = string;

export const DISTRIBUTION_HORIZON_MONTHS = 12;

const pad = (n: number, width: number) => String(n).padStart(width, "0");
/** Índice absoluto de un mes (año × 12 + mes − 1). */
export function monthIndex(month: Month): number {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
}
export function monthFromIndex(index: number): Month {
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1, 2)}-01`;
}
/** El mes `k` meses después (o antes, con k negativo). */
export function addMonths(month: Month, k: number): Month {
  return monthFromIndex(monthIndex(month) + k);
}
/** [mes en curso, mes en curso + 12]: lo que se ve y se ajusta (una vigente no tiene horizonte). */
export function horizon(currentMonth: Month): readonly [Month, Month] {
  return [currentMonth, addMonths(currentMonth, DISTRIBUTION_HORIZON_MONTHS)];
}
export function isWithinHorizon(currentMonth: Month, month: Month): boolean {
  const [first, last] = horizon(currentMonth);
  return month >= first && month <= last;
}
