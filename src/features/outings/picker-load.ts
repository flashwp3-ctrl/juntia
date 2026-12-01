import "server-only";
// 006 PR B · Lecturas de la fila «Plan» de Anotar y del campo «Plan» de Editar gasto (y de Mover a Pareja), con el cliente
// de la petición (RLS de quien lee). Van por GET (src/app/api/planes/…), no por Server Action: una Server Action es un POST
// que el router trata como una escritura y que puede refrescar la página; leer los planes al abrir la hoja no debe
// mover la hoja ni competir con la escritura del gasto (hallazgo del e2e:dev del PR B).
import type { SupabaseClient } from "@supabase/supabase-js";
import { expenseOutings, listOutings, type OutingTransport } from "@/lib/db/outings";
import type { PickerPlan } from "./model";

const toPicker = (r: OutingTransport): PickerPlan => ({ id: r.id, scope: r.scope, name: r.name, startsOn: r.starts_on, endsOn: r.ends_on, status: r.status, createdAt: r.created_at });

/** Los planes activos que quien anota ve; la hoja filtra por su contexto (FR-050). */
export async function activePickerPlans(client: SupabaseClient): Promise<PickerPlan[]> {
  return (await listOutings(client)).filter((r) => r.status === "active").map(toPicker);
}

/** El plan actual del gasto (aunque esté cerrado) y los planes activos (06·5f; FR-052). */
export async function expensePlan(client: SupabaseClient, transactionId: string): Promise<{ current: PickerPlan | null; plans: PickerPlan[] }> {
  const [links, rows] = await Promise.all([expenseOutings(client, [transactionId]), listOutings(client)]);
  const plans = rows.map(toPicker);
  const link = links[0];
  const current = link ? plans.find((p) => p.id === link.outing_id)
    ?? { id: link.outing_id, scope: link.outing_scope, name: link.outing_name, startsOn: null, endsOn: null, status: link.outing_status, createdAt: "" } : null;
  return { current, plans: plans.filter((p) => p.status === "active") };
}
