// 007 · PR C · GET /api/atajos: los atajos que quien anota ve (ADR-019 §3), leídos al abrir Anotar. La regla por contexto
// (P4) la aplica la hoja con presetsFor. 200 con `{ ok: true, presets }` y `Cache-Control: no-store`; 401 sin sesión;
// 500 si falla la lectura, sin datos ni el mensaje técnico. Es GET y no Server Action, como /api/planes/activos.
import { DbError, mapDbError } from "@/lib/db/errors";
import { listPresets } from "@/lib/db/presets";
import { getSessionClaims } from "@/lib/db/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const status = (code: number) => new Response(null, { status: code, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const client = await createClient();
  if (!(await getSessionClaims(client))) return status(401);
  try {
    return Response.json({ ok: true, presets: await listPresets(client) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return status((error instanceof DbError ? error : mapDbError(error)).kind === "notAuthenticated" ? 401 : 500);
  }
}
