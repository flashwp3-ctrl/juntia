// 009 PR B: lecturas ficticias de `credit_detail` y `credits_screen` para las pruebas de componentes. Cifras inventadas
// (un crédito de $150.000.000 al 10,8 % E.A. a 180 cuotas), no datos reales.
import { monthlyRateE18, theoreticalInstallment } from "@/domain/credits";
import type { CreditDetail, CreditEventRecord, CreditListItem, CreditRecord, CreditsScreen } from "@/lib/db/credits";
import type { Member } from "./model";

export const TODAY = "2026-12-11";
export const CREDIT = "cccccccc-0000-4000-8000-000000000001";
export const RULE = "dddddddd-0000-4000-8000-000000000001";
export const ME = "eeeeeeee-0000-4000-8000-000000000001";
export const PARTNER = "eeeeeeee-0000-4000-8000-000000000002";
export const members: Member[] = [
  { userId: ME, name: "Ana", isMe: true, joinOrder: 1 },
  { userId: PARTNER, name: "Beto", isMe: false, joinOrder: 2 },
];

const RATE = 108_000;
export const INSTALLMENT = theoreticalInstallment(150_000_000n, 180, monthlyRateE18(RATE));

export function credit(over: Partial<CreditRecord> = {}): CreditRecord {
  return {
    id: CREDIT, context: "me", name: "Apartamento", legalHolder: null, startKind: "disbursement", startDate: "2025-01-05",
    principalMinor: 150_000_000n * 100n, rateEaMillionths: RATE, rateMonthlyE18: monthlyRateE18(RATE), installmentMinor: INSTALLMENT * 100n, insuranceMinor: 0n,
    termMonths: 180, firstDueDate: "2025-02-05", payDay: 5, algorithmVersion: 1, status: "active", recurringRuleId: null, version: 3,
    createdAt: "2025-01-05T12:00:00Z", updatedAt: "2026-12-01T12:00:00Z", ...over,
  };
}

let n = 0;
export function event(over: Partial<CreditEventRecord> & Pick<CreditEventRecord, "kind" | "effectiveDate" | "amountMinor">): CreditEventRecord {
  n += 1;
  return {
    id: `ffffffff-0000-4000-8000-${String(n).padStart(12, "0")}`, prepaymentMode: null, isAnchor: null, remainingMonths: null, author: "me",
    createdAt: `${over.effectiveDate}T15:00:00Z`, voidedAt: null, ...over,
  };
}

export function detail(over: Partial<CreditDetail> = {}, creditOver: Partial<CreditRecord> = {}): CreditDetail {
  return { today: TODAY, credit: credit(creditOver), events: [], shares: null, recurring: null, ...over };
}

export function listItem(over: Partial<CreditListItem> = {}): CreditListItem {
  return { ...credit(), events: [], shares: null, ...over };
}

export function screen(over: Partial<CreditsScreen> = {}): CreditsScreen {
  return { context: "me", today: TODAY, credits: [listItem()], sharedCredits: [], ...over };
}
