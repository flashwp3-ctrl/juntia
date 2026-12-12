// 010 · T003 · Reparto de la participación de un elemento de Nosotros (FR-051, FR-072; Plan R5). Mayor residuo en pesos
// enteros y el desempate de ADR-002 (nota 20.8: el empate va a quien entró antes en la pareja), SIN tope: un bien puede
// valer más de $999.999.999, el tope de splitAmount (y por tanto de creditShares). Los créditos siguen con creditShares.
// Solo informativo: nunca crea deuda ni toca Balance.
import type { CreditShare, ShareMember } from "../credits";

export type { ShareMember };
export type NetWorthShare = CreditShare;

/** `amount` en pesos (≥ 0); devuelve pesos, en el orden de ingreso. Las partes suman exactamente `amount`. */
export function netWorthShares(amount: bigint, members: readonly ShareMember[]): NetWorthShare[] {
  if (members.length === 0 || amount < 0n || new Set(members.map(m => m.userId)).size !== members.length
    || new Set(members.map(m => m.joinOrder)).size !== members.length
    || members.some(m => !Number.isInteger(m.percent) || m.percent < 0 || m.percent > 100)
    || members.reduce((s, m) => s + m.percent, 0) !== 100) throw new RangeError("invalidShares");
  const ordered = [...members].sort((a, b) => a.joinOrder - b.joinOrder);
  const parts = ordered.map(m => {
    const numerator = amount * BigInt(m.percent);
    return { userId: m.userId, joinOrder: m.joinOrder, amount: numerator / 100n, remainder: numerator % 100n };
  });
  let remaining = amount - parts.reduce((s, p) => s + p.amount, 0n);
  for (const p of [...parts].sort((a, b) => a.remainder === b.remainder ? a.joinOrder - b.joinOrder : a.remainder > b.remainder ? -1 : 1)) {
    if (remaining === 0n) break;
    p.amount++; remaining--;
  }
  return parts.map(p => ({ userId: p.userId, amount: p.amount }));
}
