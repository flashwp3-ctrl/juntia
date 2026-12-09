import "server-only";
// 007 PR B1 · T089 · Lecturas de «Por confirmar» con el cliente de la petición (RLS de quien lee; src/lib/db/recurrences.ts).
// Una página: recurring_pending con PENDING_PAGE + 1 de límite (la fila de más solo dice que hay otra), las reglas visibles
// (recurring_rules_overview) para armar la hoja de confirmar y, si hay aportes, el estado de sus metas. Los recuentos son los de
// recurring_pending_counts, del contexto (FR-050). La condición de una instancia de otra versión sale del detalle de su regla (F161-1).
import { getGoal } from "@/lib/db/goals";
import { homePendingModule, listRecurringRules, recurringPendingCounts, recurringPendingPage, recurringRuleDetail, type HomePendingTransport } from "@/lib/db/recurrences";
import { createClient } from "@/lib/supabase/server";
import { guard, type Loaded } from "./load";
import { ruleView, rulesNeedingHistory, versionConditionsOf } from "./model";
import { PENDING_PAGE, pendingPageOf, type PendingCounts, type PendingCursor, type PendingPage } from "./pending-model";

export async function readPendingPage(context: "me" | "us", after: PendingCursor | null): Promise<PendingPage> {
  const client = await createClient();
  const cursor = after ? { planned_date: after.plannedDate, rule_id: after.ruleId, position: after.position } : null;
  const [rows, rules] = await Promise.all([recurringPendingPage(client, context, cursor, PENDING_PAGE + 1), listRecurringRules(client)]);
  const shown = rows.slice(0, PENDING_PAGE);
  const views = new Map(rules.map((r) => [r.id, ruleView(r)]));
  const goalIds = [...new Set(shown.flatMap((o) => (o.kind === "goal_contribution" && o.goal_id ? [o.goal_id] : [])))];
  // F161-1, como el calendario: la condición de una instancia de otra versión sale del detalle de su regla; solo las reglas de la
  // página que lo necesitan, una lectura por regla y en paralelo con las metas.
  const [goals, history] = await Promise.all([
    Promise.all(goalIds.map(async (id): Promise<[string, string | undefined]> => [id, (await getGoal(client, id))?.status])),
    Promise.all(rulesNeedingHistory(shown, views).map(async (id) => [id, versionConditionsOf((await recurringRuleDetail(client, id)).versions)] as const)),
  ]);
  return pendingPageOf(rows, views, new Map(goals.filter((g): g is [string, string] => typeof g[1] === "string")), new Map(history));
}

/** El recuento autorizado del contexto: en Yo, `own` y `couple` por separado; en Nosotros, solo `couple`. */
export async function readPendingCounts(context: "me" | "us"): Promise<PendingCounts> {
  const counts = await recurringPendingCounts(await createClient(), context);
  return context === "me" ? { own: Number(counts.own ?? 0), couple: Number(counts.couple ?? 0) } : { couple: Number(counts.couple ?? 0) };
}

const VOLVER = "/plan/recurrentes/por-confirmar";

export async function loadPendingScreen(context: "me" | "us"): Promise<Loaded<{ page: PendingPage; counts: PendingCounts }>> {
  return guard(async () => {
    const [page, counts] = await Promise.all([readPendingPage(context, null), readPendingCounts(context)]);
    return { page, counts };
  }, VOLVER);
}

/** Para las entradas de la lista y de /plan: un fallo no tumba la pantalla, solo deja la entrada sin recuento. */
export async function loadPendingCounts(context: "me" | "us", volver: string): Promise<PendingCounts | null> {
  const loaded = await guard(() => readPendingCounts(context), volver);
  return loaded.ok ? loaded.value : null;
}

/**
 * 007 PR B1 · T090: el módulo de Inicio (home_pending_module). Nunca tumba Inicio: si la lectura falla, el módulo no se pinta, como
 * el bloque de metas. Solo recuentos y la lista opaca de entradas; sin importes (P3 (a)).
 */
export async function loadHomePending(context: "me" | "us"): Promise<HomePendingTransport | null> {
  try {
    const m = await homePendingModule(await createClient(), context);
    if (!m || !Array.isArray(m.entries)) return null;
    return { ...(context === "me" ? { own: Number(m.own ?? 0) } : {}), couple: Number(m.couple ?? 0), entries: m.entries, show: m.show === true };
  } catch {
    return null;
  }
}
