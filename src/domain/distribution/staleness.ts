// 008 · T025 · Desactualización de la base (FR-013; ADR-021 §3.6; C-2; 28.16). Se calcula al leer, con el día de hoy
// inyectado ('YYYY-MM-DD' de America/Bogota): desactualizada si han pasado más de 90 días desde la fecha de la base que
// rige el mes (la propia del ajuste o la heredada). El 90 es calibrable aquí.

export const BASE_STALE_AFTER_DAYS = 90;

/** Días civiles desde 1970-01-01 (algoritmo de días de un calendario proléptico gregoriano, con enteros). */
export function civilDays(iso: string): number {
  let y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7)), d = Number(iso.slice(8, 10));
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function isBaseStale(writtenOn: string, today: string): boolean {
  return civilDays(today) - civilDays(writtenOn) > BASE_STALE_AFTER_DAYS;
}
