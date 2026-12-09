import "server-only";
// 007 PR A2a · Lecturas de Recurrentes con el cliente de la petición (src/lib/db/recurrences.ts; RLS de quien lee). Una sesión
// que ya no vale lleva a Entrar con `volver`; una regla que no se ve es `null`, igual que una inexistente (ADR-016 §11.4); cualquier
// otro fallo es el estado de error con Reintentar (07·15).
import { redirect } from "next/navigation";
import { DbError, mapDbError } from "@/lib/db/errors";
import { getGoal, listGoals } from "@/lib/db/goals";
import { listRecurringRules, occurrencesBetween, recurringEndPreview, recurringRuleDetail, type OccurrenceTransport } from "@/lib/db/recurrences";
import { isConsumed, originFor, plannedDateOf, type Calendar, type DaySpec } from "@/domain/recurrences/calendar";
import { today } from "@/features/activity/load";
import { createClient } from "@/lib/supabase/server";
import { amountOf, conditionOf, isVisibleState, occurrenceView, ruleView, versionConditionsOf, type ChangePreview, type DetailData, type RuleView, type VersionData, type VisibleOccurrenceState } from "./model";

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

type Member = { userId: string; name: string; isMe: boolean; joinOrder: number };
const dayOf = (v: Record<string, unknown>): DaySpec => {
  const out: DaySpec = {};
  if (typeof v.ref_day === "number") out.ref_day = v.ref_day;
  if (typeof v.weekday === "number") out.weekday = v.weekday;
  if (Array.isArray(v.semimonth_days)) out.semimonth_days = v.semimonth_days as number[];
  if (typeof v.once_date === "string") out.once_date = v.once_date;
  return out;
};

/**
 * El detalle de una regla (07·3) con lo que editar (07·4) y «Cambiar frecuencia» (07·5) necesitan: el calendario armado con las
 * versiones (el origen es el de §3.1, el mismo que calculó la base al crear), el corte c con «hoy» del servidor, las filas y los
 * hechos. Las filas: todas las por confirmar, la siguiente prevista y todas las resueltas, que el detalle muestra por tramos.
 * `null` si la regla no se ve, igual que si no existe (ADR-016 §11.4).
 */
const text = (x: unknown) => (x === null || x === undefined ? null : String(x));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 007 PR A2b (FR-012a): los datos de cada versión que confirmar usa como punto de partida. */
function versionData(v: Record<string, unknown>): VersionData {
  return {
    name: String(v.name ?? ""), categoryId: text(v.category_id), payerId: text(v.payer_user_id), splitMode: text(v.split_mode),
    splitPercents: Array.isArray(v.split_percents) ? (v.split_percents as number[]).map(Number) : null,
    parts: v.parts && typeof v.parts === "object" ? Object.fromEntries(Object.entries(v.parts as Record<string, unknown>).map(([k, x]) => [k, String(x)])) : null,
    fundingMode: v.funding_mode === "reserved" || v.funding_mode === "transferred_declared" ? v.funding_mode : null,
  };
}

export async function loadRecurrenceDetail(id: string, volver: string, members: Member[] | null): Promise<Loaded<DetailData | null>> {
  // Una dirección que no es un id es lo mismo que una regla que no existe.
  if (!UUID.test(id)) return { ok: true, value: null };
  try {
    return await guard(async () => {
      const client = await createClient();
      const detail = await recurringRuleDetail(client, id);
      const rule = ruleView(detail.rule);
      const now = today();
      const versions = [...detail.versions].sort((a, b) => a.version_no - b.version_no);
      const first: Record<string, unknown> = versions[0] ?? {};
      const latest: Record<string, unknown> = versions.at(-1) ?? {};
      const calendar: Calendar = {
        unit: rule.unit, interval: rule.interval, origin: originFor(rule.unit, rule.startDate, dayOf(first)),
        days: versions.map((v) => ({ from: Number(v.day_from_position ?? 1), ...dayOf(v) })), end_date: rule.endDate, count: rule.total,
      };
      const lastFact = detail.rule.last_fact_date;
      const to = [now, rule.nextDate, lastFact].filter((x): x is string => Boolean(x)).sort().at(-1)!;
      const [occurrences, goal] = await Promise.all([
        occurrencesBetween(client, { from: null, to, context: "any", ruleId: id }),
        // 007 PR A2c: solo la meta de la regla, por su id (antes, la lista de metas): su nombre y su estado (07·12, pausa).
        rule.goalId ? getGoal(client, rule.goalId) : Promise.resolve(null),
      ]);
      const c = occurrences.reduce((m, o) => (o.planned_date <= now && o.position > m ? o.position : m), 0);
      const facts = occurrences.filter((o) => o.occurrence_id !== null && isVisibleState(o.state))
        .map((o) => ({ position: o.position, plannedDate: o.planned_date, state: o.state as VisibleOccurrenceState }));
      // F161-1, como el calendario: cada fila con la condición de SU versión, nunca la de la vigente. El detalle ya trae todas las
      // versiones, así que no hace falta otra lectura (condición histórica, corregida en el PR de la solución de T093).
      const history = new Map([[id, versionConditionsOf(versions)]]);
      const view = (o: OccurrenceTransport) => occurrenceView(o, { condition: conditionOf(o, rule, history), archived: rule.state === "archived", withName: false });
      const pending = occurrences.filter((o) => o.state === "pending");
      const next = occurrences.find((o) => o.state === "forecast" && o.planned_date > now);
      // El historial completo (F147-7): el detalle lo muestra por tramos («Ver 12 más»), sin un límite silencioso.
      const resolved = occurrences.filter((o) => o.state === "confirmed" || o.state === "skipped" || o.state === "cancelled");
      const rows = [...pending, ...(next ? [next] : []), ...resolved].sort((a, b) => b.position - a.position)
        .map(view).filter((x): x is NonNullable<typeof x> => x !== null);
      const pauses = detail.pauses.map((p) => ({
        k: detail.consumed.filter((x) => isConsumed(x.planned_date, [p])).length, from: p.started_on, to: p.ended_on, reason: p.reason,
      }));
      let minCount: DetailData["minCount"] = null;
      if (rule.total !== null) {
        const top = facts.reduce<(typeof facts)[number] | null>((m, x) => (!m || x.position > m.position ? x : m), null);
        minCount = top && top.position > c ? { min: top.position, reason: top.state === "skipped" ? "skipped" : "fact" } : { min: Math.max(c, 1), reason: "arrived" };
      }
      const nameOf = (uid: unknown) => members?.find((m) => m.userId === uid)?.name ?? null;
      const edited = versions.length > 1 ? { name: nameOf(latest.created_by), date: String(latest.created_at ?? "").slice(0, 10) } : null;
      return {
        rule, today: now, c, lastDate: rule.total !== null ? plannedDateOf(calendar, rule.total) : null, rows, facts, pauses,
        goalName: goal?.name ?? null, goalStatus: goal?.status ?? null, members,
        createdBy: nameOf(first.created_by), editedBy: edited && edited.name ? { name: edited.name, date: edited.date } : null,
        version: latest, calendar, minCount,
        versions: versions.map((v) => ({ versionNo: v.version_no, conditional: v.certainty === "conditional",
          amount: amountOf({ amount_kind: String(v.amount_kind), amount_minor: text(v.amount_minor), amount_min_minor: text(v.amount_min_minor), amount_max_minor: text(v.amount_max_minor) }),
          data: versionData(v) })),
      } satisfies DetailData;
    }, volver);
  } catch (error) {
    if (error instanceof DbError && error.kind === "recurrenceNotFound") return { ok: true, value: null };
    throw error;
  }
}

/** La vista previa de «Cambiar frecuencia» (R19): c, N′ y la lista exacta que viaja de vuelta (R7). */
export async function loadChangePreview(id: string, volver: string): Promise<Loaded<ChangePreview | null>> {
  if (!UUID.test(id)) return { ok: true, value: null };
  try {
    return await guard(async () => {
      const p = await recurringEndPreview(await createClient(), { ruleId: id, mode: "change" });
      return { hasHistory: Boolean(p.has_history), c: Number(p.c ?? 0), nPrime: p.n_prime === null || p.n_prime === undefined ? null : Number(p.n_prime), expected: p.expected };
    }, volver);
  } catch (error) {
    if (error instanceof DbError && error.kind === "recurrenceNotFound") return { ok: true, value: null };
    throw error;
  }
}
