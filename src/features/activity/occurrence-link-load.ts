// 007 PR A2b · T075 · Qué instancias cumple un movimiento, para el enlace de 07·13, sin columnas nuevas en las vistas de Actividad.
// 1) El vínculo directo, de la vista `occurrence_links` (solo lo que la persona puede ver). 2) La cadena de P6, solo con `chain`
// (un privado propio, o un compartido que llegó con Mover a Pareja y lo ve su autora): los vínculos privados propios cuyo
// movimiento ya no está activo, y de cada uno, su instancia; se enlaza si su movimiento efectivo es este. Una instancia reabierta
// (su movimiento se anuló) no se enlaza. Un fallo de lectura no rompe el detalle: no hay enlace (nunca un error en Actividad).
import "server-only";
import { inactivePrivateLinks, occurrenceAt, occurrenceLinksOf } from "@/lib/db/recurrences";
import { createClient } from "@/lib/supabase/server";
import type { ActivityOccurrenceLink } from "./occurrence-link";

export async function loadOccurrenceLinks(transactionId: string, { chain }: { chain: boolean }): Promise<ActivityOccurrenceLink[]> {
  try {
    const c = await createClient();
    const direct = await occurrenceLinksOf(c, transactionId);
    const links: ActivityOccurrenceLink[] = [];
    for (const l of direct) {
      const o = await occurrenceAt(c, { ruleId: l.rule_id, position: l.position, plannedDate: l.planned_date, context: l.context });
      if (!o || o.state !== "confirmed" || o.reopened) continue;
      links.push({ ruleId: l.rule_id, name: l.rule_name ?? o.name, position: l.position, total: o.occurrence_count, plannedDate: l.planned_date, chained: false });
    }
    if (!chain) return links;
    const seen = new Set(links.map((l) => `${l.ruleId}:${l.position}`));
    const candidates = (await inactivePrivateLinks(c)).filter((p) => !seen.has(`${p.rule_id}:${p.position}`));
    const found = await Promise.all(candidates.map((p) => occurrenceAt(c, { ruleId: p.rule_id, position: p.position, plannedDate: p.planned_date, context: "me" })));
    for (const o of found) {
      if (!o || o.state !== "confirmed" || o.effective_transaction_id !== transactionId) continue;
      links.push({ ruleId: o.rule_id, name: o.name, position: o.position, total: o.occurrence_count, plannedDate: o.planned_date, chained: true });
    }
    return links;
  } catch {
    return [];
  }
}
