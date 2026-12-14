const kinds = {
  JT201: "goalNotFound", JT202: "goalNotOpen", JT203: "goalContextMismatch", JT204: "insufficientMemberFunds",
  JT205: "entryNotFound", JT206: "entryNotVoidable", JT207: "entryAlreadyVoided", JT208: "invalidEntryDate",
  JT209: "usageExceedsExpense", JT210: "requestNotFound", JT211: "notRequestParty", JT212: "requestResolved",
  JT213: "amountBelowGoalUsage", JT214: "goalTransitionNotAllowed", JT215: "invalidGoal", JT216: "invalidFundingMode",
  JT217: "withdrawalReasonRequired", JT218: "budgetNotFound", JT219: "budgetAlreadyExists", JT220: "goalNegative",
  JT221: "invalidBudget", JT222: "appendOnly", JT223: "invalidUsageAllocation", JT224: "oneGoalPerExpense",
  JT225: "goalUndoNotAvailable", JT226: "nothingToRemove",
  // 006 Planes (migración 20261130120000_outings.sql).
  JT301: "outingNotFound", JT302: "outingClosed", JT303: "invalidOutingName", JT304: "invalidOutingDates",
  JT305: "outingSelectionChanged", JT306: "outingIncompatible", JT307: "outingRelayDenied",
  // 007 Recurrentes (research R7; migración 20261203120200_recurring_functions.sql). confirmKeyCollision es interno: la
  // pantalla lo muestra como el error genérico de reintento.
  JT401: "recurrenceNotFound", JT402: "occurrenceChanged", JT403: "occurrenceAlreadyResolved", JT404: "occurrenceNotEligible",
  JT405: "linkNotAllowed", JT406: "recurrenceNotEditable", JT407: "recurrenceInvalid", JT408: "frequencyChangeEmpty",
  JT409: "occurrenceChainTooLong", JT410: "skipNotReversible", JT411: "occurrenceDateInFuture", JT412: "confirmKeyCollision",
  // 007 PR C Atajos (ADR-019; migración 20261210120000_capture_presets.sql). JT502 trae en `detail` el contexto lleno.
  JT501: "presetNotFound", JT502: "presetLimitReached", JT503: "presetInvalid",
  // 008 Distribución mensual (contracts/db-api.md, «Errores»; migración 20261211120100_distribution_functions.sql). JT601 trae
  // en `detail` la versión actual, JT604 el último mes del horizonte y JT611 puede traer «provisionNeedsDate». JT612 solo
  // sale de los núcleos `…_at` (pruebas); JT614 lo reintenta src/lib/db/distribution.ts antes de llegar a la pantalla.
  JT601: "distributionVersionConflict", JT602: "distributionMonthChanged", JT603: "distributionPastMonth",
  JT604: "distributionBeyondHorizon", JT605: "distributionNotFound", JT606: "distributionMissing",
  JT607: "distributionNoAdjustmentToClear", JT608: "distributionSharedFigureWithoutCouple", JT609: "distributionGoalInactive",
  JT610: "distributionGoalOutOfContext", JT611: "distributionInvalidPayload", JT612: "distributionSimulatedDayInPast",
  JT613: "distributionReviewScopeMismatch", JT614: "distributionClockBehind",
  // 009 Créditos y deudas (ADR-022 §5; migración 20261211130100_credits_functions.sql). JT702 trae en `detail` la versión
  // actual del crédito; JT704 trae el motivo técnico, que la pantalla no muestra.
  JT701: "creditNotFound", JT702: "creditVersionConflict", JT703: "creditArchived", JT704: "creditInvalid",
  JT705: "creditPrepaymentExceedsBalance", JT706: "creditInstallmentBelowInterest", JT707: "creditInsuranceExceedsInstallment",
  JT708: "creditEventInFuture", JT709: "creditEventBeforeAnchor", JT710: "creditEventNotFound", JT711: "creditEventAlreadyVoided",
  JT712: "creditLinkNotAllowed", JT713: "creditSharesInvalid",
  // 010 Cuentas, activos y patrimonio (ADR-023 §4; migración 20261212130100_net_worth_functions.sql). JT802 trae en `detail`
  // la versión actual del elemento; JT804, el motivo técnico, que la pantalla no muestra; JT808, los elementos de un
  // «sin cambio» que ya no confirman la foto vigente, con su foto vigente nueva (R3). JT811 es el mismo para un crédito
  // inexistente que para uno que quien escribe no ve (data-model, «El vínculo no revela nada»).
  JT801: "netWorthItemNotFound", JT802: "netWorthVersionConflict", JT803: "netWorthItemArchived", JT804: "netWorthInvalid",
  JT805: "netWorthSnapshotInFuture", JT806: "netWorthSnapshotNotFound", JT807: "netWorthSnapshotAlreadyVoided",
  JT808: "netWorthConfirmStale", JT809: "netWorthLinkNotAllowed", JT810: "netWorthSharesInvalid", JT811: "netWorthCreditNotFound",
  // 011 Flujo y liquidez (ADR-024 §6; migración 20261212140100_cash_flow_functions.sql). JT901 y JT902 son los mismos para
  // una meta o una cuenta inexistentes que para unas que quien escribe no ve. JT903 trae en `detail` la versión vigente
  // del vínculo (0 si la meta no tiene fila); JT904, el campo; JT905, el id de la declaración vigente (vacío si no hay).
  JT901: "cashFlowGoalNotFound", JT902: "cashFlowAccountNotFound", JT903: "cashFlowLinkConflict", JT904: "cashFlowInvalid",
  JT905: "cashFlowEssentialConflict", JT906: "cashFlowLinkNotAllowed",
  // 012 Proyecciones y escenarios (ADR-025; migración 20261214120100_projections_functions.sql). JT921 y JT925 son los
  // mismos para algo inexistente que para algo que quien escribe no ve. JT922 trae en `detail` la versión vigente (0 si no
  // hay fila); JT924, el id de la declaración vigente (vacío si no hay); JT923, el campo o el id del ajuste; JT925 y
  // JT928, el id del ajuste.
  JT921: "projectionScenarioNotFound", JT922: "projectionVersionConflict", JT923: "projectionInvalid",
  JT924: "projectionAssumptionsConflict", JT925: "projectionReferenceNotFound", JT926: "projectionScenarioLimit",
  JT927: "projectionNameTaken", JT928: "projectionOverlap", JT929: "projectionMarkNotAllowed",
  JT101: "alreadyInCouple", JT102: "invitationNotFound", JT103: "invitationAlreadyAccepted", JT104: "invitationInvalid",
  JT105: "coupleNotActive", JT106: "nothingToSettle", JT107: "settlementExceedsPending", JT108: "invalidEmail",
  JT109: "invalidTokenHash", JT110: "invalidSplit", JT111: "notCoupleMember", JT112: "settlementNotFound",
  JT113: "settlementVoided", JT114: "invalidSettlementDate", JT115: "moveNotAllowed", JT116: "moveFundedByGoal",
  JT117: "undoNotAvailable", JT118: "invalidSplitMode", JT119: "invalidCoupleTransition",
  JT001: "notAuthenticated", JT002: "invalidAmount", JT003: "amountOutOfRange", JT004: "invalidType",
  JT005: "invalidCategory", JT006: "invalidDate", JT007: "descriptionTooLong", JT008: "idempotencyKeyReused",
  JT009: "invalidIdempotencyKey", JT010: "transactionNotFound", JT011: "versionConflict", JT012: "transactionVoided",
  JT013: "immutableField", JT014: "invalidDisplayName", JT015: "invalidTheme", JT017: "invalidVoidReason",
  "40P01": "retryable", "40001": "retryable", "23514": "constraintViolation", "23503": "constraintViolation",
  "23505": "constraintViolation", "42501": "forbidden", PGRST301: "notAuthenticated",
} as const;
export type DbErrorKind = (typeof kinds)[keyof typeof kinds] | "unexpected" | "network" | "retryExhausted"
  /** 011 · F188-01: la lectura de un mes no casa (una versión o un vínculo que falta) ni tras releer una vez. */
  | "cashFlowIncoherent"
  /** 012 · T011: la lectura de una proyección no casa (una versión o un vínculo) ni tras releer una vez. */
  | "projectionIncoherent";
/** 004 PR C (revisión del PR #68): datos del rechazo que el servidor da en `detail`; JT204 trae el disponible vigente. */
export type DbErrorDetail = { availableMinor?: string; transactionIds?: string[]; presetScope?: "me" | "couple";
  /** 008 · JT601 (y 009 · JT702): la versión actual. JT604: el último mes admitido. JT611: el motivo con copy propio. */
  currentVersion?: number; lastMonth?: string; reason?: "provisionNeedsDate";
  /** 010 · JT808: por elemento, la foto vigente que ahora rige (nula si se anularon todas), con su importe en minor. */
  staleConfirms?: readonly StaleConfirm[];
  /** 011 · JT905: la declaración del gasto esencial que ahora rige (nula si no hay ninguna). */
  currentDeclarationId?: string | null;
  /** 012 · JT923, JT925 y JT928: el ajuste (o, en JT923, el campo) que la base rechazó. */
  adjustmentId?: string; field?: string };
export type StaleConfirm = Readonly<{ itemId: string; currentSnapshotId: string | null; currentAmountMinor: string | null; currentAsOfDate: string | null }>;
export class DbError extends Error {
  /**
   * `code`: el SQLSTATE de un error que no tiene tipo propio (gate del PR #152, run 47545187082: un 57014 por el
   * statement_timeout de `authenticated` llegaba como «unexpected» sin código). Solo diagnóstico: la pantalla decide por
   * `kind`; el mensaje lleva el código, nunca el texto técnico de PostgreSQL.
   */
  constructor(readonly kind: DbErrorKind, readonly detail?: DbErrorDetail, readonly code?: string) {
    super(code === undefined ? kind : `${kind} (SQLSTATE ${code})`);
    this.name = "DbError";
  }
}
/** Un SQLSTATE de PostgreSQL: cinco caracteres en mayúsculas y dígitos (no PGRST…, no texto libre). */
const SQLSTATE_RE = /^[0-9A-Z]{5}$/;
/** El `detail` de JT204 (`{"available_minor":"…"}`, contracts/errors.md): solo un entero en texto; cualquier otra cosa se ignora. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 006 · El `detail` de JT305 (contracts/db-api.md): los ids de los gastos que cambiaron, que quien llama ya ve. */
function selectionDetail(error: object): DbErrorDetail | undefined {
  const raw = "details" in error ? error.details : "detail" in error ? error.detail : undefined;
  if (typeof raw !== "string") return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 && parsed.length <= 200 && parsed.every((id) => typeof id === "string" && UUID_RE.test(id)) ? { transactionIds: parsed as string[] } : undefined;
  } catch {
    return undefined;
  }
}
/** 007 · El `detail` de JT502: «me» o «couple», el contexto que llegó al límite (ADR-019 P1). */
function presetDetail(error: object): DbErrorDetail | undefined {
  const raw = "details" in error ? error.details : "detail" in error ? error.detail : undefined;
  return raw === "me" || raw === "couple" ? { presetScope: raw } : undefined;
}
/** 008 · El `detail` de JT601, JT604 y JT611 (contracts/db-api.md, «Errores»); cualquier otra forma se ignora. */
function distributionDetail(code: string, error: object): DbErrorDetail | undefined {
  const raw = "details" in error ? error.details : "detail" in error ? error.detail : undefined;
  if (typeof raw !== "string") return undefined;
  if (code === "JT601" || code === "JT702" || code === "JT802" || code === "JT903" || code === "JT922") return /^[0-9]{1,9}$/.test(raw) ? { currentVersion: Number(raw) } : undefined;
  if (code === "JT604") return /^[0-9]{4}-(?:0[1-9]|1[0-2])-01$/.test(raw) ? { lastMonth: raw } : undefined;
  return code === "JT611" && raw === "provisionNeedsDate" ? { reason: "provisionNeedsDate" } : undefined;
}
/** 011 · El `detail` de JT905: el id de la declaración vigente, o vacío si no hay ninguna; cualquier otra forma se ignora. */
function essentialDetail(error: object): DbErrorDetail | undefined {
  const raw = "details" in error ? error.details : "detail" in error ? error.detail : undefined;
  if (raw === "" || raw === null) return { currentDeclarationId: null };
  return typeof raw === "string" && UUID_RE.test(raw) ? { currentDeclarationId: raw } : undefined;
}
/** 010 · El `detail` de JT808: una lista corta de elementos que quien escribe ya ve; cualquier otra forma se ignora. */
function staleConfirmsDetail(error: object): DbErrorDetail | undefined {
  const raw = "details" in error ? error.details : "detail" in error ? error.detail : undefined;
  if (typeof raw !== "string") return undefined;
  const nullable = (v: unknown, re: RegExp) => (v === null ? null : typeof v === "string" && re.test(v) ? v : undefined);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 200) return undefined;
    const out: StaleConfirm[] = [];
    for (const x of parsed) {
      const r = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
      const itemId = nullable(r.item_id, UUID_RE), currentSnapshotId = nullable(r.current_snapshot_id, UUID_RE);
      const currentAmountMinor = nullable(r.current_amount_minor, /^[0-9]{1,14}$/), currentAsOfDate = nullable(r.current_as_of_date, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
      if (typeof itemId !== "string" || currentSnapshotId === undefined || currentAmountMinor === undefined || currentAsOfDate === undefined) return undefined;
      out.push({ itemId, currentSnapshotId, currentAmountMinor, currentAsOfDate });
    }
    return { staleConfirms: out };
  } catch {
    return undefined;
  }
}
/** 012 · El `detail` de JT923, JT925 y JT928: el id de un ajuste o, en JT923, el nombre de un campo. */
function projectionDetail(error: object): DbErrorDetail | undefined {
  const raw = "details" in error ? error.details : "detail" in error ? error.detail : undefined;
  if (typeof raw !== "string") return undefined;
  if (UUID_RE.test(raw)) return { adjustmentId: raw };
  return /^[A-Za-z]{1,40}$/.test(raw) ? { field: raw } : undefined;
}
function detailOf(error: object): DbErrorDetail | undefined {
  const raw = "details" in error ? error.details : "detail" in error ? error.detail : undefined;
  if (typeof raw !== "string") return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    const value = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>).available_minor : undefined;
    return typeof value === "string" && /^[0-9]{1,19}$/.test(value) ? { availableMinor: value } : undefined;
  } catch {
    return undefined;
  }
}
export function mapDbError(error: unknown): DbError {
  if (error instanceof DbError) return error;
  if (error instanceof TypeError || (error instanceof Error && error.name === "AbortError")) return new DbError("network");
  if (typeof error === "object" && error !== null) {
    if ("status" in error && error.status === 401) return new DbError("notAuthenticated");
    if ("code" in error && error.code === "23505" && "message" in error && typeof error.message === "string") {
      if (/unique constraint "budgets_one_per_key"/.test(error.message)) return new DbError("budgetAlreadyExists");
      if (/unique constraint "goal_usage_confirmations_one_pending"/.test(error.message)) return new DbError("requestResolved");
    }
    // 007 (research R5): una lectura que recorre una cadena de más de 64 pasos falla con el dominio recurring_chain_steps,
    // cuya restricción se llama occurrenceChainTooLong (23514); las escrituras dan JT409, el mismo error.
    if ("code" in error && error.code === "23514" && "message" in error && typeof error.message === "string"
      && /"occurrenceChainTooLong"/.test(error.message)) return new DbError("occurrenceChainTooLong");
    if ("code" in error && error.code === "23505" && "message" in error && typeof error.message === "string"
      && /unique constraint "(?:group_members_one_couple_per_person|group_invitations_one_pending)"/.test(error.message)) return new DbError("alreadyInCouple");
    if ("code" in error && typeof error.code === "string" && Object.hasOwn(kinds, error.code)) return new DbError(kinds[error.code as keyof typeof kinds], error.code === "JT204" ? detailOf(error) : error.code === "JT305" ? selectionDetail(error) : error.code === "JT502" ? presetDetail(error) : /^JT(?:6(?:01|04|11)|702|802|903|922)$/.test(error.code) ? distributionDetail(error.code, error) : error.code === "JT808" ? staleConfirmsDetail(error) : error.code === "JT905" || error.code === "JT924" ? essentialDetail(error) : /^JT92[358]$/.test(error.code) ? projectionDetail(error) : undefined);
    // PostgREST envuelve los fallos de fetch en un objeto con code vacío.
    if ("code" in error && error.code === "" && "message" in error && typeof error.message === "string"
      && /^(?:TypeError: (?:fetch failed|Failed to fetch|Load failed)|AbortError:|FetchError:)/.test(error.message)) return new DbError("network");
    if ("code" in error && typeof error.code === "string" && SQLSTATE_RE.test(error.code)) return new DbError("unexpected", undefined, error.code);
  }
  return new DbError("unexpected");
}
