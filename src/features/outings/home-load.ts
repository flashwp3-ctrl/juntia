import "server-only";
// 006 · T068 · El plan de la tarjeta de Inicio (FR-040a; D3), con el cliente de la petición (RLS de quien lee). Lee
// `outings_list`, cuyo total calcula el servidor (en un plan de la pareja, el compartido; 27.5), y elige con homeSuggestion,
// la misma función de fechas y desempate que Anotar, con la fecha de Bogotá (research R19). En Nosotros solo puede salir un
// plan de la pareja (F44-1): se filtra aquí, en el servidor, antes de pasar nada a la vista. Un fallo de lectura no tumba
// Inicio: no hay tarjeta, igual que sin plan elegible.
import { todayInBogota } from "@/domain/transactions";
import { listOutings } from "@/lib/db/outings";
import { createClient } from "@/lib/supabase/server";
import { homeSuggestion, toSummary, type OutingSummary, type ViewContext } from "./model";

export async function loadHomePlan(context: ViewContext): Promise<OutingSummary | null> {
  try {
    const rows = (await listOutings(await createClient())).filter((row) => context === "me" || row.scope === "couple").map(toSummary);
    return homeSuggestion(rows, context, todayInBogota());
  } catch {
    return null;
  }
}
