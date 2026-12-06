// 007 PR A2b · Datos de prueba de las hojas de una instancia (07·8–07·10), de contracts/dataset.md: personas ficticias (Sara,
// Tomás) e importes hipotéticos. Solo lo importan las pruebas.
import type { OccurrenceTarget } from "./model";

export const SARA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const TOMAS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const RULE = "11111111-1111-4111-8111-111111111111";
export const TX = "22222222-2222-4222-8222-222222222222";
export const ENTRY = "33333333-3333-4333-8333-333333333333";
export const TODAY = "2026-11-14";
export const minor = (pesos: number) => String(pesos * 100);
export const members = [
  { userId: SARA, name: "Sara", isMe: true, joinOrder: 1 },
  { userId: TOMAS, name: "Tomás", isMe: false, joinOrder: 2 },
];

export const target = (over: Partial<OccurrenceTarget> = {}): OccurrenceTarget => ({
  ruleId: RULE, position: 7, plannedDate: "2026-11-12", versionNo: 2, kind: "expense", context: "me", name: "Internet",
  amount: { kind: "fixed", minor: minor(95_000) }, certainty: null,
  version: { name: "Internet", categoryId: "services", payerId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null },
  ruleState: "active", total: null, goalId: null, ...over,
});

export const sharedTarget = (over: Partial<OccurrenceTarget> = {}) => target({
  context: "us",
  version: { name: "Internet", categoryId: "services", payerId: SARA, splitMode: "equal", splitPercents: null,
    parts: { [SARA]: minor(47_500), [TOMAS]: minor(47_500) }, fundingMode: null },
  ...over,
});

export const candidate = (over: Partial<{ transactionId: string | null; goalEntryId: string | null; date: string; amountMinor: string; categoryId: string | null; description: string | null }> = {}) => ({
  transactionId: TX, goalEntryId: null, date: "2026-11-10", amountMinor: minor(95_000), categoryId: "services", description: "Internet", ...over,
});
