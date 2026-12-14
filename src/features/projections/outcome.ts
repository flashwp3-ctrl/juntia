// 012 PR B · T022, T023 y T033 (FR-060 a FR-069, FR-074; ADR-025 §6): los resultados de una escritura de Proyecciones,
// como en la 009 a la 011 (ok, rechazo confirmado, desconocido), con los errores JT921–JT929 y su copy en
// copy.projections.errors. JT922 trae la versión vigente y JT924 el id de la declaración vigente. Sin React: lo importan
// las Server Actions y las hojas.
import { DbError, mapDbError, type DbErrorKind } from "@/lib/db/errors";
import { copy } from "@/lib/copy/es";

export type ProjectionError = keyof typeof copy.projections.errors;
/** Lo que vuelve de una escritura: los supuestos, la marca de un bien o el escenario guardado o borrado. */
export type ProjectionSaved =
  | { kind: "assumptions"; assumptionId: string; context: "me" | "us"; declaredOn: string }
  | { kind: "mark"; ruleId: string; itemId: string | null; version: number }
  | { kind: "scenario"; scenarioId: string; version: number }
  | { kind: "scenarioDeleted"; scenarioId: string };
export type ProjectionOutcome =
  | { status: "ok"; value: ProjectionSaved }
  | { status: "rejected"; error: ProjectionError; currentVersion?: number; currentAssumptionId?: string | null }
  | { status: "unknown" };
export type ProjectionStatusOutcome = { state: "completed"; value: ProjectionSaved } | { state: "not_found" } | { state: "error" };

const UNKNOWN: ReadonlySet<DbErrorKind> = new Set(["network", "retryable", "retryExhausted", "unexpected"]);
const OWN: ReadonlySet<string> = new Set(Object.keys(copy.projections.errors));

export function projectionOutcomeFromError(error: unknown): Exclude<ProjectionOutcome, { status: "ok" }> {
  const mapped = error instanceof DbError ? error : mapDbError(error);
  if (UNKNOWN.has(mapped.kind)) return { status: "unknown" };
  const kind = (OWN.has(mapped.kind) ? mapped.kind : "unexpected") as ProjectionError;
  const out: { status: "rejected"; error: ProjectionError; currentVersion?: number; currentAssumptionId?: string | null } = { status: "rejected", error: kind };
  if (typeof mapped.detail?.currentVersion === "number") out.currentVersion = mapped.detail.currentVersion;
  if (mapped.detail && "currentDeclarationId" in mapped.detail) out.currentAssumptionId = mapped.detail.currentDeclarationId ?? null;
  return out;
}

/** Estos rechazos no dicen nada de la carga (la sesión, la pareja o un fallo sin más). Si llegan al reintentar una
 * escritura de resultado desconocido, no prueban que no se escribió: el desconocido se conserva con su carga y su clave. */
const PAYLOAD_INDEPENDENT: ReadonlySet<ProjectionError> = new Set(["notAuthenticated", "coupleNotActive", "unexpected"]);
export const keepsUnknown = (error: ProjectionError) => PAYLOAD_INDEPENDENT.has(error);

export const projectionErrorText = (error: ProjectionError) => copy.projections.errors[error];
