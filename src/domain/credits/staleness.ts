// 009 · T003 · Desactualización del saldo del extracto (FR-044; C-4; 28.16): a los 90 días desde su fecha, calibrable
// aquí. El saldo calculado no se desactualiza. Mismo cálculo de días civiles que la base de la Distribución.
import { civilDays } from "../distribution/staleness";

export const STATEMENT_STALE_AFTER_DAYS = 90;

export function isStatementStale(statementDate: string, today: string): boolean {
  return civilDays(today) - civilDays(statementDate) > STATEMENT_STALE_AFTER_DAYS;
}
