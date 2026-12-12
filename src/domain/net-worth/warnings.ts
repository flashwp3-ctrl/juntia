// 010 · T003 · Avisos al crear una otra deuda (FR-031, FR-036; Plan R10). Función pura: recibe el borrador y, SOLO del
// mismo contexto que quien escribe ya puede leer, los créditos y los elementos. Quien la alimenta
// (src/lib/db/net-worth.ts) nunca le pasa lo privado del otro. Es una ayuda, no una garantía: compara nombres, no bloquea
// y la base no la replica (FR-064).
import type { ItemClass, ItemType } from "./types";

export type NetWorthWarning = "possibleDoubleCount" | "offPlanBuilderBalance";

/** Sin distinguir mayúsculas, tildes ni espacios sobrantes. */
export function normalizeName(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export type WarningsInput = Readonly<{
  draft: Readonly<{ name: string; itemClass: ItemClass }>;
  /** Créditos del mismo contexto. */
  credits: readonly Readonly<{ name: string; status: "active" | "paid" | "archived" }>[];
  /** Elementos del mismo contexto. */
  items: readonly Readonly<{ itemType: ItemType; status: "active" | "archived" }>[];
}>;

export function netWorthWarnings(input: WarningsInput): NetWorthWarning[] {
  if (input.draft.itemClass !== "liability") return [];
  const out: NetWorthWarning[] = [];
  const name = normalizeName(input.draft.name);
  if (name !== "" && input.credits.some(c => c.status === "active" && normalizeName(c.name) === name)) out.push("possibleDoubleCount");
  if (input.items.some(i => i.status === "active" && i.itemType === "off_plan")) out.push("offPlanBuilderBalance");
  return out;
}
