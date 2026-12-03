import "server-only";
// 006 PR B · Lecturas de la fila «Plan» de Anotar y del campo «Plan» de Editar gasto (y de Mover a Pareja), con el cliente
// de la petición (RLS de quien lee). Van por GET (src/app/api/planes/…), no por Server Action: una Server Action es un POST
// que el router trata como una escritura y que puede refrescar la página; leer los planes al abrir la hoja no debe
// mover la hoja ni competir con la escritura del gasto (hallazgo del e2e:dev del PR B).
import type { SupabaseClient } from "@supabase/supabase-js";
import { outingFitsContext } from "@/domain/outings/suggest";
import { expenseOutings, listOutings, type OutingTransport } from "@/lib/db/outings";
import type { PickerPlan } from "./model";

const toPicker = (r: OutingTransport): PickerPlan => ({ id: r.id, scope: r.scope, name: r.name, startsOn: r.starts_on, endsOn: r.ends_on, status: r.status, createdAt: r.created_at });

export type PickerContext = "me" | "us";
/** Para qué se piden los planes de un gasto: su campo «Plan» (privado o compartido) o el aviso de Mover a Pareja. */
export type ExpensePlanPurpose = "private" | "shared" | "move";
const fitsContext = (scope: PickerPlan["scope"], context: PickerContext) => outingFitsContext(scope, context, "annotate");

/**
 * F130-5 (FR-050, F44-1): los planes activos que Anotar ofrece en ese contexto, filtrados en el servidor: en Yo, solo los
 * personales propios; en Nosotros, solo los de la pareja. La RLS sigue siendo la defensa adicional, no el filtro.
 */
export async function activePickerPlans(client: SupabaseClient, context: PickerContext): Promise<PickerPlan[]> {
  return (await listOutings(client)).filter((r) => r.status === "active" && fitsContext(r.scope, context)).map(toPicker);
}

/**
 * El plan actual del gasto (aunque esté cerrado) y los planes que admite según la finalidad (06·5f; FR-052; Q6): un privado,
 * los personales propios y los de la pareja; un compartido, solo los de la pareja; Mover a Pareja, ninguno (solo el actual).
 */
export async function expensePlan(client: SupabaseClient, transactionId: string, purpose: ExpensePlanPurpose): Promise<{ current: PickerPlan | null; plans: PickerPlan[] }> {
  const [links, rows] = await Promise.all([expenseOutings(client, [transactionId]), listOutings(client)]);
  const plans = rows.map(toPicker);
  const link = links[0];
  const current = link ? plans.find((p) => p.id === link.outing_id)
    ?? { id: link.outing_id, scope: link.outing_scope, name: link.outing_name, startsOn: null, endsOn: null, status: link.outing_status, createdAt: "" } : null;
  const offered = purpose === "move" ? [] : plans.filter((p) => p.status === "active" && (purpose === "private" || p.scope === "couple"));
  return { current, plans: offered };
}
