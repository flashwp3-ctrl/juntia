// 006 PR B · cómo se dicen en pantalla las fechas, los importes y el fallback de un plan (comps 06·1–06·9). Las fechas son
// días sin hora (AAAA-MM-DD) y los meses salen de la copy, como en src/lib/format.ts.
import type { CSSProperties } from "react";
import type { AppIconName } from "@/components/ui/app-icon";
import { formatMoney } from "@/domain/money";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import type { OutingSummary } from "./model";

export const cop = (minor: bigint) => formatMoney({ amountMinor: minor, currency: "COP" });

/**
 * F137-1 (revisión del #137): «Volver la devuelve a su sitio» (comp 12). El origen del detalle viaja en `?desde=`, validado
 * contra una lista cerrada: solo `inicio` vuelve a Inicio; cualquier otro valor, o ninguno, vuelve a la lista de Planes (el
 * destino de los accesos directos). Nunca una URL libre: no hay redirección abierta.
 */
export type PlanOrigin = "inicio";
export const planHref = (id: string, origin?: PlanOrigin) => `/actividad/planes/${id}${origin ? `?desde=${origin}` : ""}`;
export const planBackHref = (desde: unknown) => (desde === "inicio" ? "/" : "/actividad/planes");

const ymd = (date: string) => date.split("-").map(Number) as [number, number, number];
const withYear = (date: string) => `${shortDate(date)} ${ymd(date)[0]}`;

/** «5–9 dic 2026», «28 nov–2 dic 2026», «28 dic 2026–2 ene 2027», «14 feb 2027», «Desde…», «Hasta…» o «Sin fechas». */
export function dateRange(startsOn: string | null, endsOn: string | null) {
  if (!startsOn && !endsOn) return copy.outings.dates.none;
  if (!endsOn) return copy.outings.dates.since(withYear(startsOn!));
  if (!startsOn) return copy.outings.dates.until(withYear(endsOn));
  if (startsOn === endsOn) return withYear(startsOn);
  const [y1, m1, d1] = ymd(startsOn), [y2, m2] = ymd(endsOn);
  if (y1 !== y2) return `${withYear(startsOn)}–${withYear(endsOn)}`;
  if (m1 !== m2) return `${shortDate(startsOn)}–${shortDate(endsOn)} ${y2}`;
  return `${d1}–${ymd(endsOn)[2]} ${copy.dates.monthsShort[m1 - 1]} ${y1}`;
}

/**
 * Fallback sin foto (comp 06·1 `[P]`, que se aprueba viendo la pantalla): los tintes de GoalCard por tipo, con Salvia fuera
 * porque es el de ahorro. Viaje → Agua (travel), Salida → Adobe (home), Evento → Malva polvo (wedding), Otro → Piedra (other).
 */
export const outingTint: Record<NonNullable<OutingSummary["outingType"]> | "none", "travel" | "home" | "wedding" | "other"> = {
  trip: "travel", outing: "home", event: "wedding", other: "other", none: "other",
};
export const outingIcon: Record<NonNullable<OutingSummary["outingType"]> | "none", AppIconName> = {
  trip: "airplane-tilt", outing: "map-pin", event: "confetti", other: "dots-three", none: "dots-three",
};
/** Rayado coral del excedido, con los tokens de peligro (como BudgetIndicator). Lo comparten la tarjeta de 06·1 y la de Inicio. */
export const striped: CSSProperties = { backgroundImage: "repeating-linear-gradient(135deg, var(--color-status-danger) 0 4px, color-mix(in srgb, var(--color-status-danger) 55%, transparent) 4px 7px)" };
export const initialOf = (name: string) => name.trim().charAt(0).toLocaleUpperCase("es-CO");
