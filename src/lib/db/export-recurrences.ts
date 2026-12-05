// 007 · FR-078 (ADR-016 §13; research R14; D6): las cuatro colecciones de Recurrentes de la exportación, leídas con la
// sesión y la RLS de quien exporta. Proyección explícita, como el resto del archivo: sin UUID internos, importes como
// texto. Cada regla lleva un `recurrence_ref` propio del archivo (1, 2, …, por fecha de creación) que la une con sus
// pausas, instancias y vínculos; `movement_ref` señala por su posición (1, 2, …) el movimiento de la misma exportación.
// `goal_status_events` no sale como colección propia (D6): el estado de la meta y la historia efectiva de pausas ya salen.
import type { SupabaseClient } from "@supabase/supabase-js";
import { copy } from "@/lib/copy/es";
import { DbError } from "./errors";
import type { PageOptions } from "./paginate";
import { planningMoney, planningPages } from "./planning";
import { withRetry } from "./retry";

type Parts = Record<string, string> | null;
type RuleRow = {
  id: string; kind: "expense" | "income" | "goal_contribution"; context: "me" | "us"; goal_id: string | null; unit: string; interval: number;
  start_date: string; end_date: string | null; occurrence_count: number | null; lifecycle: string; ended_on: string | null; archived_at: string | null;
  created_at: string; state: string; last_fact_date: string | null;
};
type VersionRow = {
  version_no: number; effective_from_position: number; day_from_position: number; name: string; amount_kind: string; amount_minor: string | null;
  amount_min_minor: string | null; amount_max_minor: string | null; income_type: string | null; certainty: string | null; condition_text: string | null;
  category_id: string | null; payer_user_id: string | null; split_mode: string | null; split_percents: number[] | null; parts: Parts;
  responsible_user_id: string | null; funding_mode: string | null; ref_day: number | null; weekday: number | null; semimonth_days: number[] | null;
  once_date: string | null; created_at: string;
};
type PauseRow = { reason: string; started_on: string; ended_on: string | null; derived: boolean };
type Detail = { versions: VersionRow[]; pauses: PauseRow[] } | null;
type OccurrenceRow = {
  rule_id: string; position: number; planned_date: string; version_no: number; state: string; reopened: boolean; occurrence_id: string | null;
  link_id: string | null; link_mode: string | null; effective_transaction_id: string | null; effective_goal_entry_id: string | null;
  effective_voided_at: string | null; unskipped_at: string | null;
};
type LinkRow = {
  link_id: string; rule_id: string; position: number; planned_date: string; version_no: number; mode: string; created_at: string;
  superseded_at: string | null; context: "me" | "us"; movement_type: string | null; movement_date: string | null; movement_amount_minor: string | null;
  movement_active: boolean | null;
};
export type RecurrenceExportContext = {
  name: (id: string | null) => string | null;
  goalName: (id: string) => string | null;
  categoryName: (id: string | null) => string | null;
  /** Posición (desde 1) del movimiento activo en `transactions`, o nula si no está en el archivo. */
  transactionIndex: (id: string) => number | null;
  /** Posición (desde 1) del aporte vigente en `goal_entries`, o nula si no está o está anulado. */
  entryIndex: (id: string) => number | null;
};

/** El último día del mes siguiente al de `today` (AAAA-MM-DD): el horizonte por omisión del calendario (Q14). */
export function exportHorizon(today: string) {
  const [year, month] = today.split("-").map(Number);
  return new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);
}

const PAGE = 500;
/** Todas las instancias del rango, por cursor (rule_id, position): ninguna página se pierde con el tope de PostgREST. */
async function occurrencesUntil(client: SupabaseClient, to: string) {
  const all: OccurrenceRow[] = [];
  let after: OccurrenceRow | null = null;
  for (;;) {
    let q = client.rpc("recurring_occurrences_between", { p_from: null, p_to: to, p_context: "any" }).select("*");
    if (after) q = q.or(`rule_id.gt.${after.rule_id},and(rule_id.eq.${after.rule_id},position.gt.${after.position})`);
    const page = planningMoney(await withRetry<OccurrenceRow[]>(() => q.order("rule_id").order("position").limit(PAGE)));
    all.push(...page);
    if (page.length < PAGE) return all;
    after = page.at(-1)!;
  }
}
async function linkHistory(client: SupabaseClient) {
  const all: LinkRow[] = [];
  let after: LinkRow | null = null;
  for (;;) {
    let q = client.from("recurring_link_history").select("*");
    if (after) q = q.or(`created_at.gt.${after.created_at},and(created_at.eq.${after.created_at},link_id.gt.${after.link_id})`);
    const page = planningMoney(await withRetry<LinkRow[]>(() => q.order("created_at").order("link_id").limit(PAGE)));
    all.push(...page);
    if (page.length < PAGE) return all;
    after = page.at(-1)!;
  }
}

export type RecurrenceReads = { rules: RuleRow[]; details: Detail[]; occurrences: OccurrenceRow[]; links: LinkRow[]; horizon: string };

/**
 * Las lecturas de Recurrentes, sin el armado. export.ts la arranca al principio, en paralelo con el resto del archivo,
 * para no sumar idas y vueltas en serie: el historial de vínculos va junto con las reglas, y los detalles junto con las
 * instancias (que solo necesitan la última fecha con hechos de las reglas).
 */
export async function readRecurrences(client: SupabaseClient, today: string, options: PageOptions = {}): Promise<RecurrenceReads> {
  const [unsorted, links] = await Promise.all([planningPages<RuleRow>(client, "recurring_rules_overview", {}, ["created_at"], options), linkHistory(client)]);
  const rules = unsorted.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  // Las de fecha ≤ exportación, las previstas hasta el horizonte y todas las que tienen hechos, aunque caigan después.
  const horizon = exportHorizon(today);
  const lastFact = rules.reduce((max, r) => (r.last_fact_date && r.last_fact_date > max ? r.last_fact_date : max), horizon);
  const [details, occurrences] = await Promise.all([
    Promise.all(rules.map((r) => withRetry<Detail>(() => client.rpc("recurring_rule_detail", { p_rule_id: r.id })))),
    occurrencesUntil(client, lastFact),
  ]);
  return { rules, details, occurrences, links, horizon };
}

export async function exportRecurrences(client: SupabaseClient, today: string, ctx: RecurrenceExportContext, options: PageOptions = {}) {
  return buildRecurrences(await readRecurrences(client, today, options), ctx);
}

/** Las cuatro colecciones a partir de las lecturas; sin ninguna llamada a la base. */
export function buildRecurrences({ rules, details, occurrences: read, links, horizon }: RecurrenceReads, ctx: RecurrenceExportContext) {
  const ref = new Map(rules.map((r, index) => [r.id, index + 1]));
  const refOf = (id: string) => { const value = ref.get(id); if (value === undefined) throw new DbError("unexpected"); return value; };

  const recurrences = rules.map((r, index) => {
    const detail = details[index];
    if (!detail) throw new DbError("unexpected");
    return {
      recurrence_ref: refOf(r.id), context: r.context, kind: r.kind, state: r.state, goal_name: r.goal_id ? ctx.goalName(r.goal_id) : null,
      unit: r.unit, interval: r.interval, start_date: r.start_date, end_date: r.end_date, occurrence_count: r.occurrence_count, ended_on: r.ended_on,
      archived_at: r.archived_at, created_at: r.created_at,
      versions: detail.versions.map((v) => ({
        version_no: v.version_no, effective_from_position: v.effective_from_position, day_from_position: v.day_from_position, name: v.name,
        amount_kind: v.amount_kind, amount_minor: v.amount_minor, amount_min_minor: v.amount_min_minor, amount_max_minor: v.amount_max_minor,
        income_type: v.income_type, certainty: v.certainty, condition_text: v.condition_text, category: v.category_id, category_name: ctx.categoryName(v.category_id),
        payer: v.payer_user_id ? ctx.name(v.payer_user_id) : null, split_mode: v.split_mode, split_percents: v.split_percents,
        parts: v.parts ? Object.entries(v.parts).map(([id, amount_minor]) => ({ person: ctx.name(id), amount_minor })) : null,
        responsible: v.responsible_user_id ? ctx.name(v.responsible_user_id) : null, funding_mode: v.funding_mode, ref_day: v.ref_day, weekday: v.weekday,
        semimonth_days: v.semimonth_days, once_date: v.once_date, created_at: v.created_at,
      })),
    };
  });
  // El historial efectivo (F141-11): las pausas guardadas y la `goal_inactive` derivada que aún no tiene fila.
  const recurrence_pauses = rules.flatMap((r, index) => details[index]!.pauses.map((p) => ({
    recurrence_ref: refOf(r.id), reason: p.reason, started_on: p.started_on, ended_on: p.ended_on, derived: p.derived,
  })));

  const occurrences = read.filter((o) => o.planned_date <= horizon || o.occurrence_id !== null)
    .sort((a, b) => refOf(a.rule_id) - refOf(b.rule_id) || a.position - b.position);

  // Un vínculo vigente cuyo movimiento efectivo sigue activo está en `transactions` o en `goal_entries`; el resto (los
  // sustituidos y los de las instancias reabiertas por D1) va a la colección histórica aparte (F103-9).
  const effectiveRef = (o: OccurrenceRow) => {
    if (o.effective_voided_at) return null;
    if (o.effective_transaction_id) { const index = ctx.transactionIndex(o.effective_transaction_id); return index ? { collection: "transactions", index } : null; }
    if (o.effective_goal_entry_id) { const index = ctx.entryIndex(o.effective_goal_entry_id); return index ? { collection: "goal_entries", index } : null; }
    return null;
  };
  const activeLinks = new Set(occurrences.filter((o) => o.link_id && effectiveRef(o)).map((o) => o.link_id));
  const historical = links.filter((l) => !activeLinks.has(l.link_id));
  const status = (l: LinkRow) => l.superseded_at ? copy.exportLinkStatus.superseded
    // En una programación compartida la clasificación nunca depende de un movimiento privado del otro (ADR-016 §13).
    : l.context === "us" ? copy.exportLinkStatus.voidedInContext : copy.exportLinkStatus.voided;
  const recurrence_link_history = historical.map((l) => ({
    recurrence_ref: refOf(l.rule_id), position: l.position, planned_date: l.planned_date, version_no: l.version_no, context: l.context, mode: l.mode,
    movement_type: l.movement_type, movement_date: l.movement_date, amount_minor: l.movement_amount_minor, status: status(l),
    created_at: l.created_at, superseded_at: l.superseded_at,
  }));
  const historyIndex = new Map(historical.map((l, index) => [l.link_id, index + 1]));

  const recurrence_occurrences = occurrences.map((o) => ({
    recurrence_ref: refOf(o.rule_id), position: o.position, planned_date: o.planned_date, version_no: o.version_no, state: o.state, reopened: o.reopened,
    unskipped: o.unskipped_at !== null, link_mode: o.link_mode,
    movement_ref: o.link_id ? effectiveRef(o) ?? (historyIndex.has(o.link_id) ? { collection: "recurrence_link_history", index: historyIndex.get(o.link_id)! } : null) : null,
  }));

  return { recurrences, recurrence_pauses, recurrence_occurrences, recurrence_link_history };
}
