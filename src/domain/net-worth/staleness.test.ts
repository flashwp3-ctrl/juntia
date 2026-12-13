// 010 · T002 · Desactualización por tipo (P10; FR-040 a FR-042; decisión 37.13): límites de 30, 31, 365 y 366 días y un
// umbral que no depende de la disponibilidad.
import { NW_TODAY, P10 } from "../golden/net-worth";
import { STALE_AFTER_DAYS, daysSince, isSnapshotStale } from "./staleness";
import { ITEM_TYPES } from "./types";

describe("isSnapshotStale (P10)", () => {
  it.each(P10.rows)("$name: $days días con umbral $threshold → $stale", (r) => {
    expect(STALE_AFTER_DAYS[r.itemType]).toBe(r.threshold);
    expect(daysSince(r.date, NW_TODAY)).toBe(r.days);
    expect(isSnapshotStale(r.itemType, r.date, NW_TODAY)).toBe(r.stale);
  });
  it("P10 da 4 desactualizados", () => {
    expect(P10.rows.filter(r => isSnapshotStale(r.itemType, r.date, NW_TODAY)).length).toBe(P10.staleCount);
  });
  it("todo tipo tiene umbral: 30, 90, 30 en deudas y 365 en bienes", () => {
    for (const t of ITEM_TYPES.asset) expect(STALE_AFTER_DAYS[t]).toBe(365);
    for (const t of ITEM_TYPES.liability) expect(STALE_AFTER_DAYS[t]).toBe(30);
    expect(ITEM_TYPES.account.map(t => STALE_AFTER_DAYS[t])).toEqual([30, 30, 30, 90, 90, 90, 90, 90]);
  });
});
