// 007 · T034 · Sugerencias de vínculo (ADR-016 §7.6; research R8). El filtro duro (tipo, contexto, activo, sin vínculo)
// lo aplica quien llama; aquí, la ventana y el orden determinista. Gemela de public.recurring_link_suggestions.
import { addDays, type Unit } from "./calendar";

const INTERVAL_DAYS: Record<Exclude<Unit, "once">, number> = { day: 1, week: 7, semimonth: 15, month: 30 };
/** w: la mitad del intervalo en días, entre 3 y 15; 15 en una sola fecha. */
export function suggestionWindow(unit: Unit, interval: number): number {
  if (unit === "once") return 15;
  const days = unit === "semimonth" ? INTERVAL_DAYS.semimonth : INTERVAL_DAYS[unit] * interval;
  return Math.min(15, Math.max(3, Math.floor(days / 2)));
}

export type SuggestionAmount = { kind: "fixed"; amount: bigint } | { kind: "range"; min: bigint; max: bigint } | { kind: "unknown" };
export type SuggestionCandidate = { id: string; date: string; amountMinor: bigint; categoryId: string | null; createdAt: string };
export const MAX_SUGGESTIONS = 3;

function amountMatches(a: SuggestionAmount, value: bigint): boolean {
  if (a.kind === "fixed") return value === a.amount;
  if (a.kind === "range") return value >= a.min && value <= a.max;
  return false;
}
const distance = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b));

/** Ventana d ± w y nunca después de hoy; orden: importe, categoría, distancia, created_at más reciente, id. */
export function rankSuggestions(instance: { plannedDate: string; unit: Unit; interval: number; amount: SuggestionAmount; categoryId?: string | null },
  candidates: readonly SuggestionCandidate[], today: string): string[] {
  const w = suggestionWindow(instance.unit, instance.interval);
  const from = addDays(instance.plannedDate, -w), to = addDays(instance.plannedDate, w);
  const key = (c: SuggestionCandidate) => [
    amountMatches(instance.amount, c.amountMinor) ? 0 : 1,
    instance.categoryId != null && c.categoryId === instance.categoryId ? 0 : 1,
    distance(c.date, instance.plannedDate),
  ] as const;
  return candidates
    .filter((c) => c.date >= from && c.date <= to && c.date <= today)
    .sort((x, y) => {
      const [a, b] = [key(x), key(y)];
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
      if (x.createdAt !== y.createdAt) return Date.parse(y.createdAt) - Date.parse(x.createdAt);
      return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
    })
    .slice(0, MAX_SUGGESTIONS)
    .map((c) => c.id);
}
