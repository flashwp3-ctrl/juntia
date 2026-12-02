// 006 PR B · GET /api/planes/gasto/{id}?para=privado|compartido|mover: el plan de un gasto y los planes que admite según
// la finalidad (F130-5: el servidor filtra), para el campo «Plan» de Editar gasto
// (06·5f; FR-052) y el aviso de Mover a Pareja (06·9d; Q23). Con la RLS de quien lee: un gasto que no ve no tiene plan.
// 200 con `{ ok: true, current, plans }` y `Cache-Control: no-store`; 400 con un id o una finalidad no válidos; 401 sin sesión; 500 si falla.
import { expensePlan } from "@/features/outings/picker-load";
import { DbError, mapDbError } from "@/lib/db/errors";
import { getSessionClaims } from "@/lib/db/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const status = (code: number) => new Response(null, { status: code, headers: { "Cache-Control": "no-store" } });

const PURPOSES = { privado: "private", compartido: "shared", mover: "move" } as const;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asked = new URL(request.url).searchParams.get("para") ?? "";
  const purpose = Object.hasOwn(PURPOSES, asked) ? PURPOSES[asked as keyof typeof PURPOSES] : null;
  if (!UUID.test(id) || !purpose) return status(400);
  const client = await createClient();
  if (!(await getSessionClaims(client))) return status(401);
  try {
    return Response.json({ ok: true, ...(await expensePlan(client, id, purpose)) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return status((error instanceof DbError ? error : mapDbError(error)).kind === "notAuthenticated" ? 401 : 500);
  }
}
