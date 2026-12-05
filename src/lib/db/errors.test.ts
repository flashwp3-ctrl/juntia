// @vitest-environment node
// T024 / FR-060: cada código del contrato se traduce y lo desconocido es unexpected.
import { expect, it } from "vitest";
import { mapDbError } from "./errors";
import { copy } from "@/lib/copy/es";
const codes = {
  JT201: "goalNotFound", JT202: "goalNotOpen", JT203: "goalContextMismatch", JT204: "insufficientMemberFunds",
  JT205: "entryNotFound", JT206: "entryNotVoidable", JT207: "entryAlreadyVoided", JT208: "invalidEntryDate",
  JT209: "usageExceedsExpense", JT210: "requestNotFound", JT211: "notRequestParty", JT212: "requestResolved",
  JT213: "amountBelowGoalUsage", JT214: "goalTransitionNotAllowed", JT215: "invalidGoal", JT216: "invalidFundingMode",
  JT217: "withdrawalReasonRequired", JT218: "budgetNotFound", JT219: "budgetAlreadyExists", JT220: "goalNegative",
  JT221: "invalidBudget", JT222: "appendOnly", JT223: "invalidUsageAllocation", JT224: "oneGoalPerExpense",
  JT225: "goalUndoNotAvailable", JT226: "nothingToRemove",
  JT401: "recurrenceNotFound", JT402: "occurrenceChanged", JT403: "occurrenceAlreadyResolved", JT404: "occurrenceNotEligible",
  JT405: "linkNotAllowed", JT406: "recurrenceNotEditable", JT407: "recurrenceInvalid", JT408: "frequencyChangeEmpty",
  JT409: "occurrenceChainTooLong", JT410: "skipNotReversible", JT411: "occurrenceDateInFuture", JT412: "confirmKeyCollision",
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
};
// 004 contracts/errors.md: «23505 sobre budgets_one_per_key ... JT219 ... solicitud pendiente ... JT212».
it.each([["budgets_one_per_key","budgetAlreadyExists"],["goal_usage_confirmations_one_pending","requestResolved"]])("004: %s",(name,kind)=>{
  expect(mapDbError({code:"23505",message:`duplicate key value violates unique constraint "${name}"`}).kind).toBe(kind);
});
// 003 T007 · contracts/errors.md: «23505 sobre los índices de pareja se traduce a JT101».
it.each(["group_members_one_couple_per_person", "group_invitations_one_pending"])("%s se traduce sin filtrar mensaje técnico", name => {
  expect(mapDbError({ code: "23505", message: `duplicate key value violates unique constraint "${name}"` }).kind).toBe("alreadyInCouple");
});
it.each(Object.entries(codes))("%s → %s", (code, kind) => expect(mapDbError({ code, message: "technical detail" }).kind).toBe(kind));
it("HTTP, red y desconocidos sin filtrar mensaje técnico", () => {
  expect(mapDbError({ status: 401 }).kind).toBe("notAuthenticated");
  expect(mapDbError(new TypeError("fetch failed")).kind).toBe("network");
  expect(mapDbError({ code: "", message: "TypeError: fetch failed", details: "internal fetch stack" }).kind).toBe("network");
  expect(mapDbError({ code: "", message: "AbortError: The operation was aborted" }).kind).toBe("network");
  expect(mapDbError({ code: "PGRST500" }).kind).toBe("unexpected");
  expect(mapDbError({ code: "unknown", message: "private detail" }).message).not.toContain("private detail");
});

// 004 PR C (revisión del PR #68): JT204 lleva el disponible vigente en `detail` (contracts/errors.md); lo demás no se inventa.
it("JT204 conserva el disponible vigente del detail; un detail raro o ausente no da cifra", () => {
  expect(mapDbError({ code: "JT204", message: "insufficientMemberFunds", details: '{"available_minor":"85000000"}' }).detail).toEqual({ availableMinor: "85000000" });
  expect(mapDbError({ code: "JT204", message: "insufficientMemberFunds", details: '{"available_minor":85000000}' }).detail).toBeUndefined();
  expect(mapDbError({ code: "JT204", message: "insufficientMemberFunds", details: "no es json" }).detail).toBeUndefined();
  expect(mapDbError({ code: "JT204", message: "insufficientMemberFunds" }).detail).toBeUndefined();
  expect(mapDbError({ code: "JT202", message: "goalNotOpen", details: '{"available_minor":"1"}' }).detail).toBeUndefined();
});

// 006 PR B (06·4): JT305 trae en `detail` los ids de los gastos que cambiaron (contracts/db-api.md); solo ids válidos.
it("JT305 conserva los ids del detail; un detail raro o ausente no inventa ninguno", () => {
  const ids = ["e0000000-0000-4000-8000-000000000002"];
  expect(mapDbError({ code: "JT305", message: "outingSelectionChanged", details: JSON.stringify(ids) })).toMatchObject({ kind: "outingSelectionChanged", detail: { transactionIds: ids } });
  expect(mapDbError({ code: "JT305", message: "outingSelectionChanged", details: "[\"nope\"]" }).detail).toBeUndefined();
  expect(mapDbError({ code: "JT305", message: "outingSelectionChanged" }).detail).toBeUndefined();
});

// 007 · T023 (research R5, R7; F141-31): la lectura de una cadena demasiado larga, la colisión de la clave interior como
// reintento genérico en la pantalla y el interbloqueo entre una confirmación y una escritura manual como reintentable.
it("23514 de occurrenceChainTooLong se traduce; otro 23514 sigue siendo constraintViolation", () => {
  expect(mapDbError({ code: "23514", message: 'value for domain juntia_private.recurring_chain_steps violates check constraint "occurrenceChainTooLong"' }).kind).toBe("occurrenceChainTooLong");
  expect(mapDbError({ code: "23514", message: 'new row violates check constraint "transactions_amount_minor_check"' }).kind).toBe("constraintViolation");
});
it("40P01 entre una confirmación y una escritura manual es retryable (regresión)", () => {
  expect(mapDbError({ code: "40P01", message: "deadlock detected" }).kind).toBe("retryable");
});
it("confirmKeyCollision se muestra como el error genérico de reintento", () => {
  expect(mapDbError({ code: "JT412", message: "confirmKeyCollision" }).kind).toBe("confirmKeyCollision");
  expect(copy.recurrences.errors.confirmKeyCollision).toBe(copy.errors.unexpected);
});
it("cada error nuevo tiene su texto, sin el mensaje técnico", () => {
  for (const kind of Object.values(codes).filter((k) => /recurrence|occurrence|link|frequency|skip|confirmKey/.test(k))) {
    const text = (copy.recurrences.errors as Record<string, string>)[kind];
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toMatch(/JT4|occurrence|recurrence/);
  }
});

// Gate del PR #152 (run 47545187082): un 57014 (statement_timeout de `authenticated`, 8 s) llegaba como «unexpected» sin
// código y la falla no decía qué había pasado. El tipo sigue siendo «unexpected» (la pantalla no cambia: resultado
// desconocido), pero conserva el SQLSTATE en `code` y en el mensaje. Solo un SQLSTATE de cinco caracteres: un código
// ajeno a PostgreSQL (PGRST…, texto libre) no se copia.
it("57014 (statement_timeout) conserva el SQLSTATE; lo desconocido sin SQLSTATE no gana código", () => {
  const timeout = mapDbError({ code: "57014", message: "canceling statement due to statement timeout" });
  expect(timeout).toMatchObject({ kind: "unexpected", code: "57014" });
  expect(timeout.message).toContain("57014");
  expect(timeout.message).not.toContain("canceling statement");
  expect(mapDbError({ code: "XX000", message: "internal" })).toMatchObject({ kind: "unexpected", code: "XX000" });
  expect(mapDbError({ code: "PGRST500" }).code).toBeUndefined();
  expect(mapDbError({ code: "unknown", message: "private detail" }).code).toBeUndefined();
  expect(mapDbError({ code: "40P01", message: "deadlock detected" }).code).toBeUndefined();
});
