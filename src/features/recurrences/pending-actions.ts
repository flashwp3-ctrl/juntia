"use server";
// 007 PR B1 · Server Actions de los avisos (T089, T090), con el cliente de la petición y nunca con la clave secreta
// (contracts/db-api.md). «Cargar más» de «Por confirmar» lee la página siguiente por el cursor (R10). Descartar el módulo de
// Inicio devuelve al servidor la lista opaca de entradas que él dio (R11): el servidor guarda solo la intersección con lo que esa
// persona ve en ese momento, así que una lista ajena, inventada o mal formada no guarda nada ni revela nada.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DbError, mapDbError } from "@/lib/db/errors";
import { dismissHomePending } from "@/lib/db/recurrences";
import { createClient } from "@/lib/supabase/server";
import { readPendingPage } from "./pending-load";
import type { PendingCursor, PendingPage } from "./pending-model";
import { isKey } from "./rule-payload";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isContext = (v: unknown): v is "me" | "us" => v === "me" || v === "us";

function cursorOf(raw: unknown): PendingCursor | null {
  if (typeof raw !== "object" || raw === null) return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.plannedDate !== "string" || !DATE.test(c.plannedDate) || !isKey(c.ruleId) || !Number.isInteger(c.position) || (c.position as number) < 1) return null;
  return { plannedDate: c.plannedDate, ruleId: c.ruleId, position: c.position as number };
}

function sessionGone(error: unknown) {
  return (error instanceof DbError ? error : mapDbError(error)).kind === "notAuthenticated";
}

export async function loadMorePendingAction(context: unknown, after: unknown): Promise<{ ok: true; page: PendingPage } | { ok: false }> {
  const cursor = cursorOf(after);
  if (!isContext(context) || !cursor) return { ok: false };
  try {
    return { ok: true, page: await readPendingPage(context, cursor) };
  } catch (error) {
    if (sessionGone(error)) redirect(`/entrar?volver=${encodeURIComponent("/plan/recurrentes/por-confirmar")}`);
    return { ok: false };
  }
}

export async function dismissHomePendingAction(context: unknown, entries: unknown): Promise<{ ok: boolean }> {
  if (!isContext(context) || !Array.isArray(entries)) return { ok: false };
  // Sin tope de longitud (F160-1): ni R11 ni C-8 lo ponen y `home_pending_module` puede devolver más. Lo que protege es la
  // intersección en SQL con lo que esa persona ve ahora; el tamaño se mide en T093, no se limita aquí.
  try {
    await dismissHomePending(await createClient(), context, entries);
    // Inicio vuelve a leer el módulo (ya con `show` en falso) en la próxima visita, sin esperar a la caché del enrutador.
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    if (sessionGone(error)) redirect(`/entrar?volver=${encodeURIComponent("/")}`);
    return { ok: false };
  }
}
