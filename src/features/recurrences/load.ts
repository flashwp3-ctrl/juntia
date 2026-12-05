import "server-only";
// 007 PR A2a · Lecturas de Recurrentes con el cliente de la petición (src/lib/db/recurrences.ts; RLS de quien lee). Una sesión
// que ya no vale lleva a Entrar con `volver`; una regla que no se ve es `null`, igual que una inexistente (ADR-016 §11.4); cualquier
// otro fallo es el estado de error con Reintentar (07·15).
import { redirect } from "next/navigation";
import { DbError, mapDbError } from "@/lib/db/errors";
import { listGoals } from "@/lib/db/goals";
import { listRecurringRules } from "@/lib/db/recurrences";
import { createClient } from "@/lib/supabase/server";
import { ruleView, type RuleView } from "./model";

export type Loaded<T> = { ok: true; value: T } | { ok: false };

export async function guard<T>(read: () => Promise<T>, volver: string): Promise<Loaded<T>> {
  try {
    return { ok: true, value: await read() };
  } catch (error) {
    const kind = (error instanceof DbError ? error : mapDbError(error)).kind;
    if (kind === "notAuthenticated") redirect(`/entrar?volver=${encodeURIComponent(volver)}`);
    if (kind === "recurrenceNotFound") throw error;
    return { ok: false };
  }
}

/** Todas las reglas que quien lee ve: las suyas privadas y las de la pareja. La lista las separa por contexto. */
export async function loadRecurrences(volver: string): Promise<Loaded<RuleView[]>> {
  return guard(async () => (await listRecurringRules(await createClient())).map(ruleView), volver);
}

/** En Nosotros solo lo compartido: lo privado no llega al cliente (FR-085). */
export const forContext = (rules: RuleView[], context: "me" | "us") => context === "us" ? rules.filter((r) => r.context === "us") : rules;

/** Las metas activas que quien crea puede usar en un aporte programado (ADR-018 §1): las suyas y las de la pareja. */
export async function loadActiveGoals(volver: string): Promise<Loaded<{ id: string; name: string; shared: boolean }[]>> {
  return guard(async () => (await listGoals(await createClient(), "me")).filter((g) => g.status === "active")
    .map((g) => ({ id: g.id, name: g.name, shared: g.goal_scope === "shared" })), volver);
}
