// 011 · T003 · Cobertura teórica del fondo de emergencia (FR-060 a FR-064; C-10; ADR-024 §7; Plan R7).
// ⌊10 × Σ goal_balance(metas `emergency` activas del contexto) ÷ gasto esencial vigente⌋, en DÉCIMAS de mes, truncado,
// en enteros (bigint). Sin gasto esencial declarado, o sin ninguna meta de emergencia activa, no hay cifra (F8c, F8f);
// una meta activa con saldo 0 da 0,0 (F8e). Es «teórica»: lleva sus supuestos (el gasto declarado con su fecha, y que el
// dinero de la meta se puede usar) y nunca afirma solvencia (FR-063). Las marcas de la cuenta vinculada no cambian el
// cálculo (FR-062).
import { CoherenceError } from "./coherence";
import { flowGoalBalance, groupOf, liquidity, type GroupKey } from "./liquidity";
import { currentDeclaration, isEssentialStale } from "./staleness";
import type { EssentialDeclaration, FlowAccount, FlowContext, FlowGoal, GoalLink } from "./types";

export type CoverageAccountMark = Readonly<{
  goalId: string; itemId: string; group: GroupKey; asOfDate: string | null; stale: boolean; earmarkExceedsBalance: boolean;
}>;
export type Coverage =
  | Readonly<{ status: "noDeclaration"; emergencyBalance: bigint | null }>
  | Readonly<{ status: "noEmergencyGoal"; essential: EssentialDeclaration }>
  | Readonly<{
      status: "theoretical";
      /** Décimas de mes, truncadas: 13n se lee «1,3 meses». */
      tenths: bigint;
      emergencyBalance: bigint;
      essential: EssentialDeclaration;
      essentialStale: boolean;
      marks: readonly CoverageAccountMark[];
    }>;

/** ⌊10 × saldo ÷ gasto⌋ con enteros; `gasto` > 0. */
export function coverageTenths(balance: bigint, essential: bigint): bigint {
  if (essential <= 0n || balance < 0n) throw new RangeError("invalidCoverage");
  return (10n * balance) / essential;
}

export function coverage(input: Readonly<{
  context: FlowContext; viewer: string; today: string; goals: readonly FlowGoal[]; essential: readonly EssentialDeclaration[];
  accounts: readonly FlowAccount[]; links: readonly GoalLink[];
}>): Coverage {
  const emergency = input.goals.filter(g => g.context === input.context && g.goalType === "emergency" && g.status === "active");
  const balance = emergency.length === 0 ? null : emergency.reduce((s, g) => s + flowGoalBalance(g), 0n);
  const essential = currentDeclaration(input.essential, input.context);
  if (essential === null || essential.amount <= 0n) return { status: "noDeclaration", emergencyBalance: balance };
  if (balance === null) return { status: "noEmergencyGoal", essential };
  // Un saldo de meta negativo no casa con el ledger (TS-B1): CoherenceError, nunca el RangeError de coverageTenths.
  if (balance < 0n) throw new CoherenceError("emergencyBalance");
  const liq = liquidity({ context: input.context, viewer: input.viewer, today: input.today, accounts: input.accounts, goals: input.goals, links: input.links });
  const lines = liq.groups.flatMap(g => g.accounts);
  const marks: CoverageAccountMark[] = [];
  for (const g of [...emergency].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const link = input.links.find(l => l.goalId === g.id && l.itemId !== null);
    const line = link ? lines.find(l => l.id === link.itemId) : undefined;
    if (!link || !line) continue;
    marks.push({ goalId: g.id, itemId: line.id, group: groupOf(line), asOfDate: line.asOfDate, stale: line.stale, earmarkExceedsBalance: line.earmarkExceedsBalance });
  }
  return {
    status: "theoretical", tenths: coverageTenths(balance, essential.amount), emergencyBalance: balance, essential,
    essentialStale: isEssentialStale(essential.declaredOn, input.today), marks,
  };
}
