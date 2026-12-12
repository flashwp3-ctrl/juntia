// 009 · T003 · Responsabilidad acordada de un crédito de Nosotros (FR-075; ADR-022 §7). Solo informativa: reparte el
// saldo o la cuota en pesos enteros con el mayor residuo y el desempate por orden de ingreso de ADR-002 (splitAmount).
// Nunca crea deuda ni toca Balance.
import { splitAmount } from "../allocations";

export type ShareMember = Readonly<{ userId: string; joinOrder: number; percent: number }>;
export type CreditShare = Readonly<{ userId: string; amount: bigint }>;

/** `amount` en pesos; devuelve pesos, en el orden de ingreso. */
export function creditShares(amount: bigint, members: readonly ShareMember[]): CreditShare[] {
  if (members.length === 0 || members.reduce((s, m) => s + m.percent, 0) !== 100 || amount < 0n) throw new RangeError("invalidShares");
  const ordered = [...members].sort((a, b) => a.joinOrder - b.joinOrder);
  if (amount === 0n) return ordered.map(m => ({ userId: m.userId, amount: 0n }));
  const values = Object.fromEntries(ordered.map(m => [m.userId, m.percent]));
  return splitAmount({ amountMinor: amount * 100n, currency: "COP" }, "percent", ordered, values)
    .map(p => ({ userId: p.userId, amount: p.amount.amountMinor / 100n }));
}
