// 007 · Las partes de un gasto compartido que se confirma con otro importe u otro reparto (07·8b; defecto de la corrida T079 de
// A2c, 6 dic 2026). La base no recalcula el reparto: `confirm_expense_occurrence` pasa a `create_shared_expense` o
// `create_expense_with_goal` las `parts` del borrador o, si no vienen, las de la versión, y `validate_shared_split` exige que
// sumen el importe y sigan el redondeo de ADR-002 v1 (JT110 `invalidSplit`). Las de la versión solo valen para el importe y el
// modo de la versión; con otro importe (el mes que Internet llega más caro, cualquier regla de rango) o con otro modo, la hoja
// las calcula aquí con el mismo `splitAmount` de Anotar, y la base las vuelve a validar.
import { splitAmount } from "@/domain/allocations";

type Draft = Record<string, unknown>;
type Version = { splitMode: string | null; splitPercents: number[] | null };
type Member = { userId: string; joinOrder: number };

/**
 * Las partes que debe llevar el borrador, o null si sirven las de la versión (ni importe ni modo cambiaron) o si no se pueden
 * calcular (sin los dos integrantes, o un reparto por importe, que no tiene regla para otro total: la hoja pide 50/50).
 * `fixedMinor` es el importe de la versión cuando es fijo: es el total si el borrador no trae `amount_minor`.
 */
export function occurrenceDraftParts(draft: Draft, version: Version, fixedMinor: string | null, members: readonly Member[] | null): Record<string, string> | null {
  if (!("amount_minor" in draft) && !("split_mode" in draft)) return null;
  const total = typeof draft.amount_minor === "string" ? draft.amount_minor : fixedMinor;
  const mode = typeof draft.split_mode === "string" ? draft.split_mode : version.splitMode;
  const percents = "split_percents" in draft ? (draft.split_percents as number[] | null) : version.splitPercents;
  if (total === null || !members || members.length !== 2 || (mode !== "equal" && mode !== "percent")) return null;
  // Como en la base: el primer porcentaje es de quien entró primero a la pareja (join_order 1), nunca del pagador.
  const ordered = [...members].sort((a, b) => a.joinOrder - b.joinOrder);
  if (mode === "percent" && (!percents || percents.length !== 2)) return null;
  const values = mode === "percent" ? { [ordered[0]!.userId]: percents![0]!, [ordered[1]!.userId]: percents![1]! } : {};
  try {
    return Object.fromEntries(splitAmount({ amountMinor: BigInt(total), currency: "COP" }, mode, ordered, values).map((p) => [p.userId, String(p.amount.amountMinor)]));
  } catch {
    return null;
  }
}

/**
 * F157-1: el reparto del borrador efectivo, lo que la hoja manda en Nosotros. Al pasar a 50/50 (desde porcentaje o desde partes
 * por importe) quita los porcentajes con el null de JSON: sin la clave, la base heredaría los de la versión y 50/50 con
 * porcentajes es JT110. Con otro importe u otro modo, añade las partes de `occurrenceDraftParts`.
 */
export function withEffectiveSplit(draft: Draft, version: Version, fixedMinor: string | null, members: readonly Member[] | null): Draft {
  const out: Draft = draft.split_mode === "equal" ? { ...draft, split_percents: null } : { ...draft };
  const parts = occurrenceDraftParts(out, version, fixedMinor, members);
  return parts ? { ...out, parts } : out;
}
