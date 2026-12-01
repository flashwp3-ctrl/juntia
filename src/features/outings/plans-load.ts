import "server-only";
// 006 PR B · El plan de cada gasto de Actividad (06·5g), aparte de las lecturas de Planes: Actividad no carga las cifras
// de los planes (y así no depende del dominio de presupuestos).
import { expenseOutings } from "@/lib/db/outings";
import { createClient } from "@/lib/supabase/server";

/** 06·5g: el plan de cada gasto pedido (con la RLS de quien lee). Un fallo no tumba Actividad: las filas salen sin plan. */
export async function loadExpensePlans(transactionIds: readonly string[]): Promise<Record<string, string>> {
  if (transactionIds.length === 0) return {};
  try {
    const links = await expenseOutings(await createClient(), transactionIds);
    return Object.fromEntries(links.map((link) => [link.transaction_id, link.outing_name]));
  } catch {
    return {};
  }
}
