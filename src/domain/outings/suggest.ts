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

/** Dónde se sugiere el plan: la fila «Plan» de Anotar o la tarjeta de Inicio. */
export type SuggestSurface = "annotate" | "home";

/**
 * Elegibilidad por contexto (`compatible` de SuggestCandidate). Anotar (Q18; F130-5): en Yo, solo los personales; en
 * Nosotros, solo los de la pareja. Inicio (FR-040a; D3 del 2 dic 2026): en Yo, los personales y los de la pareja; en
 * Nosotros, solo los de la pareja. Las fechas y el desempate son siempre los de pickSuggestedOuting.
 */
export function outingFitsContext(scope: "me" | "couple", context: "me" | "us", surface: SuggestSurface): boolean {
  if (context === "us") return scope === "couple";
  return surface === "home" || scope === "me";
}
