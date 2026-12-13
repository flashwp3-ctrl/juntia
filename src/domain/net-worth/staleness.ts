// 010 · T003 · Desactualización por tipo (FR-040 a FR-042; C-13; decisión 37.13; ADR-023 §7). Desactualizado si han
// pasado MÁS días que el umbral desde la fecha de la foto. El umbral depende SOLO del tipo, nunca de la disponibilidad.
// Constantes versionadas con el código, calibrables con evidencia de uso: cambiarlas es un PR, no una migración. Mismo
// cálculo de días civiles que la Distribución y los créditos.
import { civilDays } from "../distribution/staleness";
import type { ItemType } from "./types";

export const STALE_AFTER_DAYS: Readonly<Record<ItemType, number>> = {
  savings: 30, checking: 30, cash: 30,
  cdt: 90, investment_fund: 90, stocks: 90, voluntary_pension: 90, other_account: 90,
  credit_card: 30, informal_debt: 30, other_liability: 30,
  home: 365, investment_property: 365, off_plan: 365, vehicle: 365, other_asset: 365,
};

export function daysSince(asOfDate: string, today: string): number {
  return civilDays(today) - civilDays(asOfDate);
}

export function isSnapshotStale(itemType: ItemType, asOfDate: string, today: string): boolean {
  return daysSince(asOfDate, today) > STALE_AFTER_DAYS[itemType];
}
