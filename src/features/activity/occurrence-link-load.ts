// 007 PR A2b · T075 · Qué instancias cumple un movimiento, para el enlace de 07·13, sin columnas nuevas en las vistas de Actividad.
// 1) El vínculo directo, de la vista `occurrence_links` (solo lo que la persona puede ver). 2) La cadena de P6 (ADR-016 §8): los
// vínculos privados propios cuyo movimiento ya no está activo, todos (F155-2), y de cada uno, su instancia; se enlaza si su
// movimiento efectivo es este. Dos casos:
// - `moved`: un compartido que llegó con Mover a Pareja y lo ve su autora. La instancia privada se muestra con la tarjeta que solo
//   ella ve (07·13d).
// - `restored` (F155-3): un privado propio sin vínculo directo. Deshacer Mover a Pareja inserta un privado NUEVO con
//   `restored_from_transaction_id` (undo_reclassify_to_shared, 20261106000400_shared_money_functions.sql), y el vínculo sigue en
//   el original anulado. Ese privado restaurado es el movimiento efectivo y se enlaza como cualquier vínculo propio, sin la
//   tarjeta de «movido a la pareja».
// F155-6: el costo no crece con el historial. `my_transactions` no expone `restored_from_transaction_id`, así que un gasto
// restaurado no se distingue de uno corriente sin una columna nueva (no se agrega: ni vistas ni migración). Lo que sí se acota:
// - sin candidatos (ningún vínculo privado inactivo), ninguna lectura de instancias;
// - las instancias se leen agrupadas, una lectura por regla (`occurrencesBetween` en el rango de fechas de sus candidatos), no una
//   por vínculo;
// - como mucho CHAIN_CONCURRENCY lecturas a la vez.
// Una instancia reabierta (su movimiento se anuló) no se enlaza. Un fallo de lectura no rompe el detalle: no hay enlace.
import "server-only";
import { inactivePrivateLinks, occurrenceAt, occurrenceLinksOf, occurrencesBetween, type InactivePrivateLink, type OccurrenceTransport } from "@/lib/db/recurrences";
import { createClient } from "@/lib/supabase/server";
import type { ActivityOccurrenceLink } from "./occurrence-link";

export type OccurrenceChain = false | "moved" | "restored";
/** F155-6: lecturas de instancias de la cadena en vuelo a la vez, como mucho. */
export const CHAIN_CONCURRENCY = 3;

async function inBatches<T, R>(items: readonly T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...await Promise.all(items.slice(i, i + size).map(run)));
  return out;
}

export async function loadOccurrenceLinks(transactionId: string, { chain }: { chain: OccurrenceChain }): Promise<ActivityOccurrenceLink[]> {
  try {
    const c = await createClient();
    const direct = await occurrenceLinksOf(c, transactionId);
    const links: ActivityOccurrenceLink[] = [];
    for (const l of direct) {
      const o = await occurrenceAt(c, { ruleId: l.rule_id, position: l.position, plannedDate: l.planned_date, context: l.context });
      if (!o || o.state !== "confirmed" || o.reopened) continue;
      links.push({ ruleId: l.rule_id, name: l.rule_name ?? o.name, position: l.position, total: o.occurrence_count, plannedDate: l.planned_date, chained: false });
    }
    // Un privado con vínculo directo es el original: no es el final de una cadena.
    if (!chain || (chain === "restored" && links.length > 0)) return links;
    const seen = new Set(links.map((l) => `${l.ruleId}:${l.position}`));
    const candidates = (await inactivePrivateLinks(c)).filter((p) => !seen.has(`${p.rule_id}:${p.position}`));
    if (candidates.length === 0) return links;
    const byRule = new Map<string, InactivePrivateLink[]>();
    for (const p of candidates) byRule.set(p.rule_id, [...(byRule.get(p.rule_id) ?? []), p]);
    const groups = await inBatches([...byRule.entries()], CHAIN_CONCURRENCY, async ([ruleId, list]): Promise<OccurrenceTransport[]> => {
      const dates = list.map((p) => p.planned_date).sort();
      const positions = new Set(list.map((p) => p.position));
      const rows = await occurrencesBetween(c, { from: dates[0]!, to: dates[dates.length - 1]!, context: "me", ruleId });
      return rows.filter((o) => o.rule_id === ruleId && positions.has(o.position));
    });
    const done = new Set<string>();
    for (const o of groups.flat()) {
      const key = `${o.rule_id}:${o.position}`;
      if (done.has(key) || o.state !== "confirmed" || o.reopened || o.effective_transaction_id !== transactionId) continue;
      done.add(key);
      links.push({ ruleId: o.rule_id, name: o.name, position: o.position, total: o.occurrence_count, plannedDate: o.planned_date, chained: chain === "moved" });
    }
    return links;
  } catch {
    return [];
  }
}
