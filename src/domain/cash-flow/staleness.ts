// 011 · T003 · Frescura del gasto esencial declarado (FR-064; C-13; ADR-024 §8). Desactualizado si han pasado MÁS días
// que el umbral desde su fecha, como la base de la Distribución (34.8). Constante versionada con el código, calibrable
// (28.16): cambiarla es un PR, no una migración. Los saldos usan isSnapshotStale de la 010 sin cambiarlo.
import { civilDays } from "../distribution/staleness";
import type { EssentialDeclaration, FlowContext } from "./types";

export const ESSENTIAL_STALE_AFTER_DAYS = 90;

export function isEssentialStale(declaredOn: string, today: string): boolean {
  return civilDays(today) - civilDays(declaredOn) > ESSENTIAL_STALE_AFTER_DAYS;
}

/** −1 si `a` rige antes que `b`: `declared_on`, luego `created_at` y luego `id`, el mayor (FR-061). */
export function compareDeclarations(a: EssentialDeclaration, b: EssentialDeclaration): number {
  if (a.declaredOn !== b.declaredOn) return a.declaredOn > b.declaredOn ? -1 : 1;
  if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt ? -1 : 1;
  if (a.id !== b.id) return a.id > b.id ? -1 : 1;
  return 0;
}

/** La declaración vigente del contexto; el resultado no depende del orden de lectura (F10). */
export function currentDeclaration(declarations: readonly EssentialDeclaration[], context: FlowContext): EssentialDeclaration | null {
  let best: EssentialDeclaration | null = null;
  for (const d of declarations) {
    if (d.context !== context) continue;
    if (best === null || compareDeclarations(d, best) < 0) best = d;
  }
  return best;
}
