// 006 · T033 · Sugerencia de plan de Anotar y de la tarjeta de Inicio (FR-050, FR-040a; D1(b); research R19; F125-15).
// Puro: recibe «hoy» (fecha de America/Bogota, de todayInBogota) y nunca lee el reloj. Criterio literal:
// contracts/dataset.md D-10.

export type SuggestCandidate = Readonly<{
  id: string;
  startsOn: string | null;
  endsOn: string | null;
  createdAt: string;
  status: "active" | "closed";
  /** Compatible con el contexto de la hoja (FR-012). */
  compatible: boolean;
}>;

/** Elegible: activo, compatible, con al menos una fecha, y hoy dentro de sus fechas (las que tenga). */
function eligible(plan: SuggestCandidate, today: string) {
  if (plan.status !== "active" || !plan.compatible) return false;
  if (plan.startsOn === null && plan.endsOn === null) return false;
  return (plan.startsOn === null || plan.startsOn <= today) && (plan.endsOn === null || today <= plan.endsOn);
}

/**
 * El plan que se sugiere, o null. Desempate determinista: inicio más reciente (sin inicio, detrás de cualquiera con
 * inicio); a igualdad, `created_at` más reciente; a igualdad, el id mayor.
 */
export function pickSuggestedOuting<T extends SuggestCandidate>(plans: readonly T[], today: string): T | null {
  const ranked = plans.filter((plan) => eligible(plan, today)).sort((a, b) => {
    if (a.startsOn !== b.startsOn) {
      if (a.startsOn === null) return 1;
      if (b.startsOn === null) return -1;
      return a.startsOn > b.startsOn ? -1 : 1;
    }
    const created = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (created !== 0) return created;
    return a.id === b.id ? 0 : a.id > b.id ? -1 : 1;
  });
  return ranked[0] ?? null;
}
