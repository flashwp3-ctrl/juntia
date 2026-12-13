// 011 PR B · T024 y T026 (FR-050, FR-060, FR-070, FR-074; ADR-024 §6): los tres resultados de una escritura de Flujo, como
// en la 009 y la 010 (ok, rechazo confirmado, desconocido), con los errores JT901–JT906 y su copy en copy.cashFlow.errors.
// JT903 trae la versión vigente del vínculo y JT905 la declaración vigente. Sin React: lo importan las Server Actions.
import { DbError, mapDbError, type DbErrorKind } from "@/lib/db/errors";
import { copy } from "@/lib/copy/es";

export type CashFlowError = keyof typeof copy.cashFlow.errors;
/** Lo que vuelve de una escritura: el vínculo (meta, cuenta y versión) o la declaración nueva. */
export type CashFlowSaved =
  | { kind: "link"; goalId: string; itemId: string | null; version: number }
  | { kind: "essential"; declarationId: string };
export type CashFlowOutcome =
  | { status: "ok"; value: CashFlowSaved }
  | { status: "rejected"; error: CashFlowError; currentVersion?: number; currentDeclarationId?: string | null }
  | { status: "unknown" };
export type CashFlowStatusOutcome = { state: "completed"; value: CashFlowSaved } | { state: "not_found" } | { state: "error" };

const UNKNOWN: ReadonlySet<DbErrorKind> = new Set(["network", "retryable", "retryExhausted", "unexpected"]);
const OWN: ReadonlySet<string> = new Set(Object.keys(copy.cashFlow.errors));

export function cashFlowOutcomeFromError(error: unknown): Exclude<CashFlowOutcome, { status: "ok" }> {
  const mapped = error instanceof DbError ? error : mapDbError(error);
  if (UNKNOWN.has(mapped.kind)) return { status: "unknown" };
  const kind = (OWN.has(mapped.kind) ? mapped.kind : "unexpected") as CashFlowError;
  const out: { status: "rejected"; error: CashFlowError; currentVersion?: number; currentDeclarationId?: string | null } = { status: "rejected", error: kind };
  if (typeof mapped.detail?.currentVersion === "number") out.currentVersion = mapped.detail.currentVersion;
  if (mapped.detail && "currentDeclarationId" in mapped.detail) out.currentDeclarationId = mapped.detail.currentDeclarationId ?? null;
  return out;
}

/** M1 de la pre-revisión del #193: estos rechazos no dicen nada de la carga (la sesión, la pareja o un fallo sin más). Si
 * llegan al reintentar una escritura de resultado desconocido, no prueban que no se escribió: el desconocido se conserva,
 * con su carga y su clave, y el aviso va dentro de él. Los demás (validación, conflicto, no encontrado) sí responden a la
 * carga y cierran el desconocido. */
const PAYLOAD_INDEPENDENT: ReadonlySet<CashFlowError> = new Set(["notAuthenticated", "coupleNotActive", "unexpected"]);
export const keepsUnknown = (error: CashFlowError) => PAYLOAD_INDEPENDENT.has(error);

export const cashFlowErrorText = (error: CashFlowError) => copy.cashFlow.errors[error];
