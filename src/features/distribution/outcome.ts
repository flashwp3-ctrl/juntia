// 008 PR B (T046; contracts/ui.md, «Estados»; contracts/db-api.md, «Errores»): los tres resultados de una escritura de la
// distribución, con los errores propios de la 008 (JT601–JT614) y su copy en copy.distribution.errors. Es el mismo protocolo
// que src/features/shared/write-result.ts (ok, rechazo confirmado, desconocido), en un tipo propio para no tocar los
// compartidos. Sin React: lo importan las Server Actions.
import { DbError, mapDbError, type DbErrorDetail, type DbErrorKind } from "@/lib/db/errors";
import { copy } from "@/lib/copy/es";

export type DistributionError = keyof typeof copy.distribution.errors;
export type DistributionDetail = Pick<DbErrorDetail, "currentVersion" | "lastMonth" | "reason">;
export type DistributionOutcome<T> =
  | { status: "ok"; value: T }
  | { status: "rejected"; error: DistributionError; detail?: DistributionDetail }
  | { status: "unknown" };
export type DistributionStatusOutcome<T> = { state: "completed"; value: T } | { state: "not_found" } | { state: "error" };

const UNKNOWN: ReadonlySet<DbErrorKind> = new Set(["network", "retryable", "retryExhausted", "unexpected"]);
const OWN: ReadonlySet<string> = new Set(Object.keys(copy.distribution.errors));

export function distributionOutcomeFromError(error: unknown): Exclude<DistributionOutcome<never>, { status: "ok" }> {
  const mapped = error instanceof DbError ? error : mapDbError(error);
  if (UNKNOWN.has(mapped.kind)) return { status: "unknown" };
  const kind = (OWN.has(mapped.kind) ? mapped.kind : "unexpected") as DistributionError;
  const detail: DistributionDetail = {};
  if (mapped.detail?.currentVersion !== undefined) detail.currentVersion = mapped.detail.currentVersion;
  if (mapped.detail?.lastMonth !== undefined) detail.lastMonth = mapped.detail.lastMonth;
  if (mapped.detail?.reason !== undefined) detail.reason = mapped.detail.reason;
  return Object.keys(detail).length > 0 ? { status: "rejected", error: kind, detail } : { status: "rejected", error: kind };
}

/** El texto de un rechazo: el motivo con copy propio (JT611 «provisionNeedsDate») gana al del código. */
export function rejectionMessage(error: DistributionError, detail?: DistributionDetail): string {
  if (detail?.reason === "provisionNeedsDate") return copy.distribution.errors.provisionNeedsDate;
  return copy.distribution.errors[error];
}
