// 010 PR B · T020 (FR-083, FR-090; ADR-023 §4): los tres resultados de una escritura de Patrimonio, como en la 008 y la 009
// (ok, rechazo confirmado, desconocido), con los errores JT801–JT811 y su copy en copy.netWorth.errors. JT802 trae la versión
// vigente y JT808 los elementos cuya foto confirmada cambió (F182-02). Sin React: lo importan las Server Actions.
import { DbError, mapDbError, type DbErrorKind, type StaleConfirm } from "@/lib/db/errors";
import { copy } from "@/lib/copy/es";

export type NetWorthError = keyof typeof copy.netWorth.errors;
/** JT808 con el autor de la foto vigente nueva, relativo a quien escribe («me» también si fue otra pestaña suya). El servidor
 *  no lo trae en el detalle del error: la acción lo lee del elemento (M3 de la pre-revisión del #187). */
export type NetWorthStaleConfirm = StaleConfirm & Readonly<{ currentAuthor?: "me" | "partner" | null }>;
/** Lo que vuelve de una escritura: el elemento y su versión cuando la escritura cambió el elemento. */
export type NetWorthSaved = { itemId: string | null; version: number | null };
export type NetWorthOutcome =
  | { status: "ok"; value: NetWorthSaved }
  | { status: "rejected"; error: NetWorthError; currentVersion?: number; staleConfirms?: readonly NetWorthStaleConfirm[] }
  | { status: "unknown" };
export type NetWorthStatusOutcome = { state: "completed"; value: NetWorthSaved } | { state: "not_found" } | { state: "error" };

const UNKNOWN: ReadonlySet<DbErrorKind> = new Set(["network", "retryable", "retryExhausted", "unexpected"]);
const OWN: ReadonlySet<string> = new Set(Object.keys(copy.netWorth.errors));

export function netWorthOutcomeFromError(error: unknown): Exclude<NetWorthOutcome, { status: "ok" }> {
  const mapped = error instanceof DbError ? error : mapDbError(error);
  if (UNKNOWN.has(mapped.kind)) return { status: "unknown" };
  const kind = (OWN.has(mapped.kind) ? mapped.kind : "unexpected") as NetWorthError;
  const out: { status: "rejected"; error: NetWorthError; currentVersion?: number; staleConfirms?: readonly NetWorthStaleConfirm[] } = { status: "rejected", error: kind };
  if (typeof mapped.detail?.currentVersion === "number") out.currentVersion = mapped.detail.currentVersion;
  if (mapped.detail?.staleConfirms) out.staleConfirms = mapped.detail.staleConfirms;
  return out;
}

export const netWorthErrorText = (error: NetWorthError) => copy.netWorth.errors[error];
