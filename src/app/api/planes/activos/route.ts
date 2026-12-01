// 006 PR B · GET /api/planes/activos?contexto=me|us: los planes activos que Anotar ofrece en ese contexto (06·5; FR-050;
// F130-5: el servidor filtra; en Yo, los personales; en Nosotros, los de la pareja). 200 con `{ ok: true, plans }` y
// `Cache-Control: no-store`; 400 sin un contexto válido; 401 sin sesión; 500 si falla la lectura, sin datos ni el
// mensaje técnico. Es GET y no Server Action: leer no debe refrescar la página ni competir con la escritura del gasto.
import { activePickerPlans } from "@/features/outings/picker-load";
import { DbError, mapDbError } from "@/lib/db/errors";
import { getSessionClaims } from "@/lib/db/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const status = (code: number) => new Response(null, { status: code, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  const context = new URL(request.url).searchParams.get("contexto");
  if (context !== "me" && context !== "us") return status(400);
  const client = await createClient();
  if (!(await getSessionClaims(client))) return status(401);
  try {
    return Response.json({ ok: true, plans: await activePickerPlans(client, context) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return status((error instanceof DbError ? error : mapDbError(error)).kind === "notAuthenticated" ? 401 : 500);
  }
}
