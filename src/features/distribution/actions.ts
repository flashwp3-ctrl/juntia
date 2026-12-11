"use server";
// 008 PR B · T046 / FR-004, FR-062; ADR-021 §6.7; research R12; F173-3, F173-6; contracts/ui.md, «Edición». Las escrituras
// de la distribución por src/lib/db/distribution.ts, con el cliente de la petición. El navegador envía lo que la persona
// decidió: el contexto, la versión que vio, el mes en curso que vio (`p_seen_month`), el mes de la pantalla y la carga
// completa del alcance; la clave de idempotencia nace por intento en el cliente y se repite al reintentar. La carga se
// reconstruye aquí campo por campo: lo que no es parte del contrato no viaja, tampoco `effective_revision_id` (F173-3).
// Invalidación con `ok` y con `completed` (ADR-020 G1 y G2): las dos son éxito.
import { revalidatePath } from "next/cache";
import {
  clearDistributionAdjustment, distributionHistory, distributionScreen, saveDistributionAdjustment, saveDistributionStanding,
  type DistributionAllocation, type DistributionHistoryPage, type DistributionPayload, type DistributionScreen,
} from "@/lib/db/distribution";
import { writeStatus } from "@/lib/db/write-status";
import { createClient } from "@/lib/supabase/server";
import { distributionOutcomeFromError, type DistributionOutcome, type DistributionStatusOutcome } from "./outcome";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MONTH = /^[0-9]{4}-(?:0[1-9]|1[0-2])-01$/;
const MINOR = /^[0-9]{1,14}$/;
const DESTINATIONS = new Set(["day_to_day", "commitments", "goal", "other"]);
const INVALID = { status: "rejected", error: "distributionInvalidPayload" } as const;
/** Las acciones de `idempotency_records` de cada escritura (juntia_private.distribution_write → begin_write). */
const ACTIONS = { standing: "save_distribution_standing", adjustment: "save_distribution_adjustment", clear: "clear_distribution_adjustment" } as const;

export type DistributionWriteKind = keyof typeof ACTIONS;
export type DistributionWriteInput = {
  kind: DistributionWriteKind; idempotencyKey: string; context: "me" | "us"; expectedVersion: number | null; seenMonth: string;
  /** El mes de la pantalla: el del ajuste o el que se revisa (R12). */
  month: string;
  payload: DistributionPayload | null; reviewBase?: boolean;
};
export type SavedDistribution = { version: number };

const record = (input: unknown): Record<string, unknown> | null => (typeof input === "object" && input !== null && !Array.isArray(input) ? (input as Record<string, unknown>) : null);

function parseAllocation(input: unknown): DistributionAllocation | null {
  const value = record(input);
  if (!value || typeof value.destination !== "string" || !DESTINATIONS.has(value.destination)) return null;
  if (typeof value.amount_minor !== "string" || !MINOR.test(value.amount_minor)) return null;
  const allocation: DistributionAllocation = { destination: value.destination as DistributionAllocation["destination"], amount_minor: value.amount_minor };
  if (value.destination === "goal") {
    if (typeof value.goal_id !== "string" || !UUID.test(value.goal_id)) return null;
    allocation.goal_id = value.goal_id;
  }
  if (value.destination === "other") {
    if (typeof value.label !== "string") return null;
    allocation.label = value.label;
  }
  return allocation;
}

/** La carga, reconstruida con solo los campos del contrato; la valida del todo la función (JT611). */
function parsePayload(input: unknown, context: "me" | "us"): DistributionPayload | null | undefined {
  if (input === null) return null;
  const value = record(input);
  if (!value || !Array.isArray(value.allocations) || !Array.isArray(value.provision_goal_ids)) return undefined;
  const allocations = value.allocations.map(parseAllocation);
  if (allocations.some((a) => a === null)) return undefined;
  if (!value.provision_goal_ids.every((id) => typeof id === "string" && UUID.test(id))) return undefined;
  const payload: DistributionPayload = { allocations: allocations as DistributionAllocation[], provision_goal_ids: value.provision_goal_ids as string[] };
  const base = record(value.base);
  if (base) {
    if (base.mode !== "none" && base.mode !== "own" && base.mode !== "inherit") return undefined;
    if (base.mode === "own" && (typeof base.amount_minor !== "string" || !MINOR.test(base.amount_minor))) return undefined;
    payload.base = base.mode === "own" ? { mode: "own", amount_minor: base.amount_minor as string } : { mode: base.mode };
  }
  if (context === "me") {
    const figure = value.shared_figure_minor;
    if (figure !== undefined && figure !== null && (typeof figure !== "string" || !MINOR.test(figure))) return undefined;
    payload.shared_figure_minor = (figure as string | null | undefined) ?? null;
  }
  return payload;
}

function parseWrite(input: unknown): DistributionWriteInput | null {
  const value = record(input);
  if (!value) return null;
  const { kind, idempotencyKey, context, expectedVersion, seenMonth, month, reviewBase } = value;
  if (kind !== "standing" && kind !== "adjustment" && kind !== "clear") return null;
  if (typeof idempotencyKey !== "string" || !UUID.test(idempotencyKey)) return null;
  if (context !== "me" && context !== "us") return null;
  if (expectedVersion !== null && (typeof expectedVersion !== "number" || !Number.isInteger(expectedVersion) || expectedVersion < 1)) return null;
  if (typeof seenMonth !== "string" || !MONTH.test(seenMonth) || typeof month !== "string" || !MONTH.test(month)) return null;
  if (reviewBase !== undefined && typeof reviewBase !== "boolean") return null;
  const payload = kind === "clear" ? null : parsePayload(value.payload, context);
  if (payload === undefined || (payload === null && kind !== "clear" && !reviewBase)) return null;
  return { kind, idempotencyKey, context, expectedVersion, seenMonth, month, payload, reviewBase: reviewBase === true };
}

const refresh = () => revalidatePath("/", "layout");

/** Guardar la vigente, un ajuste, revisar la base (R12) o quitar un ajuste (34.15). */
export async function saveDistributionAction(input: unknown): Promise<DistributionOutcome<SavedDistribution>> {
  const write = parseWrite(input);
  if (!write) return INVALID;
  const common = { idempotencyKey: write.idempotencyKey, context: write.context, expectedVersion: write.expectedVersion, seenMonth: write.seenMonth };
  try {
    const client = await createClient();
    const result = write.kind === "clear"
      ? await clearDistributionAdjustment(client, { ...common, month: write.month })
      : write.kind === "adjustment"
        ? await saveDistributionAdjustment(client, { ...common, month: write.month, payload: write.payload, reviewBase: write.reviewBase })
        : await saveDistributionStanding(client, { ...common, payload: write.payload, reviewBase: write.reviewBase, reviewMonth: write.reviewBase ? write.month : null });
    refresh();
    return { status: "ok", value: { version: Number(result.version) } };
  } catch (error) {
    return distributionOutcomeFromError(error);
  }
}

/** «Comprobar estado»: el resultado guardado de la propia intención (`write_status`), sin repetir nada. */
export async function checkDistributionWriteAction(input: unknown): Promise<DistributionStatusOutcome<SavedDistribution>> {
  const value = record(input);
  const kind = value?.kind;
  if (kind !== "standing" && kind !== "adjustment" && kind !== "clear") return { state: "error" };
  if (typeof value?.idempotencyKey !== "string" || !UUID.test(value.idempotencyKey)) return { state: "error" };
  try {
    const status = await writeStatus(await createClient(), ACTIONS[kind], value.idempotencyKey);
    if (status.state !== "completed") return { state: "not_found" };
    refresh();
    return { state: "completed", value: { version: Number(record(status.result)?.version ?? 0) } };
  } catch {
    return { state: "error" };
  }
}

/** La versión nueva para el conflicto (D-16): la misma lectura única que la pantalla. */
export async function readDistributionAction(input: unknown): Promise<{ status: "ok"; screen: DistributionScreen } | { status: "error" }> {
  const value = record(input);
  if (!value || (value.context !== "me" && value.context !== "us") || typeof value.month !== "string" || !MONTH.test(value.month)) return { status: "error" };
  try {
    return { status: "ok", screen: await distributionScreen(await createClient(), { context: value.context, month: value.month }) };
  } catch {
    return { status: "error" };
  }
}

/** Una página del historial (R7; D-17). */
export async function readDistributionHistoryAction(input: unknown): Promise<{ status: "ok"; page: DistributionHistoryPage } | { status: "error" }> {
  const value = record(input);
  if (!value || (value.context !== "me" && value.context !== "us")) return { status: "error" };
  const cursor = value.cursor;
  if (cursor !== undefined && cursor !== null && typeof cursor !== "string") return { status: "error" };
  try {
    return { status: "ok", page: await distributionHistory(await createClient(), { context: value.context, cursor: cursor ?? null, limit: 20 }) };
  } catch {
    return { status: "error" };
  }
}
