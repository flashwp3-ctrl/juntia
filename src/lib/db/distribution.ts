// 008 · T028 · Adaptador de la Distribución mensual (contracts/db-api.md; ADR-021 §4.7 y §6; research R5, R6 punto 7).
// Dos lecturas (`distribution_screen`, `distribution_history`) y tres escrituras por sus envoltorios `public`, nunca por un
// núcleo con fecha simulada (esos solo existen para las pruebas con conexión directa). Importes como texto en el transporte,
// validados por planningMoney; sin cálculos financieros aquí (F173-6).
// Reintento (N-6; R5): la MISMA llamada, con la misma clave de idempotencia y la misma carga, ante 40P01 y 40001 (hasta 3
// intentos con espera corta y creciente, como withRetry; agotados, `retryExhausted`) y ante JT614 (espera creciente hasta
// 2 s en total; después, el error `distributionClockBehind`). Ante cualquier otro error, ninguno.
import type { SupabaseClient } from "@supabase/supabase-js";
import { DbError, mapDbError } from "./errors";
import { planningMoney } from "./planning";
import { requireClaims } from "./session";

export type DistributionContext = "me" | "us";
export type DistributionDestination = "day_to_day" | "commitments" | "goal" | "other";
export type DistributionShownAs = "day_to_day" | "commitments" | "provisions" | "goals" | "shared" | "other";

/** La carga (contracts/db-api.md, «La carga»): reemplaza, no fusiona. En `us`, la base es `none` o no viene. */
export type DistributionPayload = {
  base?: { mode: "none" | "own" | "inherit"; amount_minor?: string } | null;
  allocations: DistributionAllocation[];
  provision_goal_ids: string[];
  /** Solo en `me`; null = no declarada. */
  shared_figure_minor?: string | null;
};
export type DistributionAllocation = { destination: DistributionDestination; goal_id?: string; label?: string; amount_minor: string };

/** `completed` es la respuesta idempotente: la pantalla la trata igual que `ok` (ADR-020 G1). */
export type DistributionWriteResult = { status: "ok" | "completed"; version: number; revision_ids: string[]; recorded_at: string };

export type DistributionScreen = {
  context: DistributionContext; month: string; today: string; current_month: string; horizon_last_month: string;
  version: number | null; effective_revision_id: string | null;
  rule: { kind: "standing" | "adjustment"; month: string; base: { state: "none" | "own" | "inherited"; amount_minor: string | null; written_on: string | null } } | null;
  allocations: DistributionAllocation[]; provision_goal_ids: string[]; shared_figure_minor: string | null;
  goals: { id: string; name: string; active: boolean; has_target_month: boolean }[];
  destinations: { shown_as: DistributionShownAs; goal_id: string | null; label: string | null; assigned_minor: string | null;
    executed_minor: string | null; paid_with_goal_minor: string | null }[];
  /** Solo en `us`: los dos integrantes de la pareja activa, con su rango y su cifra o null. */
  figures: { person: "me" | "partner"; rank: 1 | 2; name: string; amount_minor: string | null }[] | null;
};

export type DistributionChoice = "first_distribution" | "from_now_on" | "this_month_only" | "one_future_month" | "adjustment_removed" | "base_reviewed";
export type DistributionHistoryRevision = {
  revision_ref: number; revision_effect: "distribution_set" | "month_adjustment_removed"; month: string;
  /** Solo en `me`. */
  base?: { mode: "none" | "own" | "inherit"; amount_minor: string | null; written_on: string | null };
  allocations: DistributionAllocation[]; provision_goal_ids: string[];
  /** Solo en `me`. */
  shared_figure_minor?: string | null;
};
export type DistributionHistoryEntry = {
  source: "us" | "me" | "partner"; recorded_at: string; author: "me" | "partner"; kind: "operation" | "figure_change";
  operation: { choice: DistributionChoice; month: string; version_before: number | null; version_after: number; revisions: DistributionHistoryRevision[] } | null;
  segments: { from: string; to: string | null; before_minor: string | null; after_minor: string | null }[] | null;
};
/** `newest` solo viene en la primera página (sin cursor); `next_cursor` es null en la última (R7). */
export type DistributionHistoryPage = { entries: DistributionHistoryEntry[]; next_cursor: string | null; newest: string | null };

/** 40P01 y 40001: intentos en total, como withRetry (spec 002, contracts/errors.md: «hasta 3 intentos»). */
export const DISTRIBUTION_DEADLOCK_ATTEMPTS = 3;
/** JT614: la espera total antes de devolver el error (research R5). */
export const DISTRIBUTION_CLOCK_BUDGET_MS = 2000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * La clausura conserva argumentos y clave: cada intento repite la misma llamada. Los dos presupuestos son independientes;
 * cualquier otro error, también `distributionClockBehind` agotado, sale tal cual por mapDbError.
 */
export async function withDistributionRetry<T>(request: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  let deadlocks = 0;
  let clockWaited = 0;
  let clockStep = 0;
  for (;;) {
    let result;
    try { result = await request(); } catch (error) { throw mapDbError(error); }
    if (!result.error && result.data !== null) return result.data;
    const error = mapDbError(result.error);
    if (error.kind === "retryable") {
      deadlocks += 1;
      if (deadlocks >= DISTRIBUTION_DEADLOCK_ATTEMPTS) throw new DbError("retryExhausted");
      await sleep(deadlocks * 50);
    } else if (error.kind === "distributionClockBehind") {
      const delay = Math.min(100 * 2 ** clockStep, DISTRIBUTION_CLOCK_BUDGET_MS - clockWaited);
      if (delay <= 0) throw error;
      clockStep += 1;
      clockWaited += delay;
      await sleep(delay);
    } else {
      throw error;
    }
  }
}

async function call<T>(c: SupabaseClient, name: string, args: Record<string, unknown>): Promise<T> {
  await requireClaims(c);
  return planningMoney(await withDistributionRetry<T>(() => c.rpc(name, args)));
}

// Lecturas.
/** Una sola llamada, una sola instantánea (ADR-021 §4.7). `month` como 'AAAA-MM-01'. */
export const distributionScreen = (c: SupabaseClient, i: { context: DistributionContext; month: string }) =>
  call<DistributionScreen>(c, "distribution_screen", { p_context: i.context, p_month: i.month });
/** Una página del historial (R7): sin cursor, la primera, con `newest`. `limit` de 1 a 50 (por omisión, 20 en el servidor). */
export const distributionHistory = (c: SupabaseClient, i: { context: DistributionContext; cursor?: string | null; limit?: number }) =>
  call<DistributionHistoryPage>(c, "distribution_history", {
    p_context: i.context, p_cursor: i.cursor ?? null, ...(i.limit === undefined ? {} : { p_limit: i.limit }),
  });

// Escrituras. Viajan la versión vista (`expectedVersion`, null al crear) y el mes en curso visto (`seenMonth`); nunca
// `effective_revision_id` (F173-3).
type DistributionWrite = { idempotencyKey: string; context: DistributionContext; expectedVersion: number | null; seenMonth: string };
const written = (i: DistributionWrite) => ({
  p_idempotency_key: i.idempotencyKey, p_context: i.context, p_expected_version: i.expectedVersion, p_seen_month: i.seenMonth,
});
/**
 * Crear, «Desde este mes» o, con `reviewBase`, revisar la base de la vigente (R12): entonces `payload` es null y
 * `reviewMonth` es el mes que se ve.
 */
export const saveDistributionStanding = (c: SupabaseClient, i: DistributionWrite & { payload: DistributionPayload | null; reviewBase?: boolean; reviewMonth?: string | null }) =>
  call<DistributionWriteResult>(c, "save_distribution_standing", {
    ...written(i), p_payload: i.payload, p_review_base: i.reviewBase ?? false, p_review_month: i.reviewMonth ?? null,
  });
/** «Solo este mes» o un mes futuro; con `reviewBase`, `payload` es null (R12). */
export const saveDistributionAdjustment = (c: SupabaseClient, i: DistributionWrite & { month: string; payload: DistributionPayload | null; reviewBase?: boolean }) =>
  call<DistributionWriteResult>(c, "save_distribution_adjustment", {
    ...written(i), p_month: i.month, p_payload: i.payload, p_review_base: i.reviewBase ?? false,
  });
/** «Quitar ajuste» de un mes futuro (34.15). */
export const clearDistributionAdjustment = (c: SupabaseClient, i: DistributionWrite & { month: string }) =>
  call<DistributionWriteResult>(c, "clear_distribution_adjustment", { ...written(i), p_month: i.month });
