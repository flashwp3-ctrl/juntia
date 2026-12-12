// 009 PR B · T024, T025, T030 (FR-031 a FR-034, FR-074, FR-090; ADR-022 §5 y §8): los tres resultados de una escritura de
// un crédito, como en la 008 (ok, rechazo confirmado, desconocido), con los errores de la 009 (JT701–JT713) y su copy en
// copy.credits.errors. Sin React: lo importan las Server Actions.
import { DbError, mapDbError, type DbErrorKind } from "@/lib/db/errors";
import { copy } from "@/lib/copy/es";

export type CreditError = keyof typeof copy.credits.errors;
export type CreditSaved = { creditId: string; version: number; creditStatus: "active" | "paid" | "archived" };
export type CreditOutcome =
  | { status: "ok"; value: CreditSaved }
  | { status: "rejected"; error: CreditError; currentVersion?: number }
  | { status: "unknown" };
export type CreditStatusOutcome = { state: "completed"; value: CreditSaved } | { state: "not_found" } | { state: "error" };

const UNKNOWN: ReadonlySet<DbErrorKind> = new Set(["network", "retryable", "retryExhausted", "unexpected"]);
const OWN: ReadonlySet<string> = new Set(Object.keys(copy.credits.errors));

export function creditOutcomeFromError(error: unknown): Exclude<CreditOutcome, { status: "ok" }> {
  const mapped = error instanceof DbError ? error : mapDbError(error);
  if (UNKNOWN.has(mapped.kind)) return { status: "unknown" };
  const kind = (OWN.has(mapped.kind) ? mapped.kind : "unexpected") as CreditError;
  const version = mapped.detail?.currentVersion;
  return typeof version === "number" ? { status: "rejected", error: kind, currentVersion: version } : { status: "rejected", error: kind };
}

export const creditErrorText = (error: CreditError) => copy.credits.errors[error];
