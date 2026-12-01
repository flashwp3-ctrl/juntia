import "server-only";
// 006 PR B · lecturas de Planes con el cliente de la petición (src/lib/db/outings.ts; RLS de quien lee). Las cifras del
// detalle salen de una sola lectura (`outing_detail`, research R3) y las calcula el dominio (`planFigures` o
// `privatePlanFigures`). Una sesión que ya no vale lleva a Entrar con `volver`; un plan que no se ve es `null`, igual que
// uno inexistente (contracts/db-api.md, regla 4); cualquier otro fallo es el estado de error con Reintentar.
import { redirect } from "next/navigation";
import { planFigures, privatePlanFigures, type PlanFigures, type PrivatePlanFigures } from "@/domain/outings/figures";
import { DbError, mapDbError } from "@/lib/db/errors";
import { listOutings, outingCandidates, outingDeletePreview, outingDetail, outingExpenses, type OutingCandidateTransport,
  type OutingExpenseTransport, type OutingTransport } from "@/lib/db/outings";
import type { PageOptions } from "@/lib/db/paginate";
import { createClient } from "@/lib/supabase/server";
import type { OutingSummary } from "./model";

type Loaded<T> = { ok: true; value: T } | { ok: false };

async function guard<T>(read: () => Promise<T>, volver: string): Promise<Loaded<T>> {
  try {
    return { ok: true, value: await read() };
  } catch (error) {
    const kind = (error instanceof DbError ? error : mapDbError(error)).kind;
    if (kind === "notAuthenticated") redirect(`/entrar?volver=${encodeURIComponent(volver)}`);
    if (kind === "outingNotFound") throw error;
    return { ok: false };
  }
}
/** Un plan que quien lee no ve, o que no existe: `null`. */
async function orNull<T>(read: () => Promise<Loaded<T>>): Promise<Loaded<T | null>> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof DbError && error.kind === "outingNotFound") return { ok: true, value: null };
    throw error;
  }
}

export const toSummary = (row: OutingTransport): OutingSummary => ({
  id: row.id, scope: row.scope, name: row.name, startsOn: row.starts_on, endsOn: row.ends_on,
  budgetMinor: row.budget_minor === null ? null : BigInt(row.budget_minor), outingType: row.outing_type, status: row.status,
  version: row.version, totalMinor: BigInt(row.total_minor), createdAt: row.created_at,
});

/** Todos los planes que quien lee ve (la pantalla los agrupa con groupOutings, y Anotar con pickerState). */
export async function loadOutings(volver: string): Promise<Loaded<OutingSummary[]>> {
  return guard(async () => (await listOutings(await createClient())).map(toSummary), volver);
}

export type OutingDetailView = Readonly<{
  outing: OutingSummary & { updatedAt: string };
  figures: ({ kind: "shared" } & PlanFigures) | ({ kind: "private" } & PrivatePlanFigures);
  /** Línea aparte de privados propios en un plan compartido (Q6, Q9): solo para su dueña; `null` si no hay ninguno. */
  ownPrivate: { amountMinor: bigint; count: number } | null;
}>;

/** El detalle: cifras del dominio sobre una sola lectura. `null` si el plan no se ve. */
export async function loadOutingDetail(id: string, volver: string): Promise<Loaded<OutingDetailView | null>> {
  return orNull(() => guard(async () => {
    const detail = await outingDetail(await createClient(), id);
    const raw = detail.outing as unknown as OutingTransport & { updated_at: string };
    const outing = { ...toSummary({ ...raw, total_minor: detail.total_minor }), updatedAt: raw.updated_at };
    const figures = outing.scope === "me" ? { kind: "private" as const, ...privatePlanFigures(detail) } : { kind: "shared" as const, ...planFigures(detail) };
    const ownPrivate = detail.own_private_minor === null || !detail.own_private_count ? null
      : { amountMinor: BigInt(detail.own_private_minor), count: detail.own_private_count };
    return { outing, figures, ownPrivate };
  }, volver));
}

/** Los gastos del plan, paginados por cursor como Actividad. */
export async function loadOutingExpenses(id: string, volver: string, options: PageOptions = {}): Promise<Loaded<OutingExpenseTransport[]>> {
  return guard(async () => outingExpenses(await createClient(), id, options), volver);
}

/** «Añadir gastos»: compatibles, activos y sin plan, primero los de las fechas. */
export async function loadOutingCandidates(id: string, volver: string): Promise<Loaded<OutingCandidateTransport[]>> {
  return guard(async () => outingCandidates(await createClient(), id), volver);
}

/** El número de la confirmación de eliminar: los gastos activos que quien elimina ve (FR-044; Q14). */
export async function loadDeletePreview(id: string, volver: string): Promise<Loaded<number | null>> {
  return orNull(() => guard(async () => (await outingDeletePreview(await createClient(), id)).visible_count, volver));
}
