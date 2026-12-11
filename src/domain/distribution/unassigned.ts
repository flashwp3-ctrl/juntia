// 008 · T025 · «Sin asignar» de Yo y de Nosotros (FR-012, FR-016, FR-025; DEC-R01; C-3). Ninguna fabrica ceros: sin base
// no hay «Sin asignar» de Yo, y si nadie declaró la cifra de lo común, Nosotros tiene un estado propio.
import type { Allocation, ResolvedBase } from "./resolve";

const total = (allocations: readonly Pick<Allocation, "amountMinor">[]) => allocations.reduce((sum, a) => sum + a.amountMinor, 0n);

/** Yo: nulo sin base; si no, base − Σ asignaciones − la cifra de lo común declarada (negativo = asignado de más). */
export function unassignedMe(base: ResolvedBase, allocations: readonly Pick<Allocation, "amountMinor">[], sharedFigureMinor: bigint | null): bigint | null {
  if (base.state === "none") return null;
  return base.amountMinor - total(allocations) - (sharedFigureMinor ?? 0n);
}

export type DeclaredFigure = Readonly<{ personId: string; amountMinor: bigint | null }>;
export type UsUnassigned =
  | Readonly<{ state: "no_figures" }>
  | Readonly<{ state: "computed"; amountMinor: bigint; partial: boolean; missing: readonly string[] }>;

/**
 * Nosotros: si nadie declaró, «sin cifras declaradas» (sin parcial ni $0). Si no, Σ declaradas − Σ asignaciones, parcial
 * si alguien no declaró, con quién; la falta nunca se suma como $0, y un $0 declarado sí cuenta.
 */
export function unassignedUs(figures: readonly DeclaredFigure[], allocations: readonly Pick<Allocation, "amountMinor">[]): UsUnassigned {
  const declared = figures.filter((f) => f.amountMinor !== null);
  if (declared.length === 0) return { state: "no_figures" };
  const missing = figures.filter((f) => f.amountMinor === null).map((f) => f.personId);
  return { state: "computed", amountMinor: total(declared.map((f) => ({ amountMinor: f.amountMinor! }))) - total(allocations), partial: missing.length > 0, missing };
}
