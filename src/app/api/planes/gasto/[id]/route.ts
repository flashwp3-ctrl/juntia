// 006 PR B · GET /api/planes/gasto/{id}: el plan de un gasto y los planes activos, para el campo «Plan» de Editar gasto
// (06·5f; FR-052) y el aviso de Mover a Pareja (06·9d; Q23). Con la RLS de quien lee: un gasto que no ve no tiene plan.
// 200 con `{ ok: true, current, plans }` y `Cache-Control: no-store`; 400 con un id no válido; 401 sin sesión; 500 si falla.
import { expensePlan } from "@/features/outings/picker-load";
import { DbError, mapDbError } from "@/lib/db/errors";
import { getSessionClaims } from "@/lib/db/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const status = (code: number) => new Response(null, { status: code, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return status(400);
  const client = await createClient();
  if (!(await getSessionClaims(client))) return status(401);
  try {
    return Response.json({ ok: true, ...(await expensePlan(client, id)) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return status((error instanceof DbError ? error : mapDbError(error)).kind === "notAuthenticated" ? 401 : 500);
  }
}
