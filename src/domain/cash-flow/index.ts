// 011 · T003 · Dominio de Flujo y liquidez (ADR-024; Plan R1, R5 a R7). Capa de SOLO LECTURA calculada al leer: no guarda
// nada y no cambia ninguna métrica de §5.1. Funciones puras: el día de hoy llega como parámetro y ningún importe pasa por
// `number`. Reutiliza sin modificarlos splitAmount (allocations), creditSchedule y creditShares (009), itemLine,
// netWorthShares e isSnapshotStale (010) y goalBalance (Metas).
//
// Política de DEC-R17, «describir, no inferir» (ADR-024 §3): la respuesta NO tiene campos que sumen, resten o comparen lo
// previsto con lo real, un saldo con lo previsto, lo propio con «tu parte», las cuotas de la tabla con las instancias,
// un abono con los gastos, ni los compromisos con fin entre sí. Tampoco «disponible», margen ni saldo acumulado.
//
// Contrato de salida para Proyecciones y escenarios (ADR-024 §9): `cashFlow` es la única función que compone el flujo de
// un mes; ninguna spec lo reimplementa.
import { coverage, type Coverage } from "./coverage";
import { prepaymentsOf, type Prepayment } from "./credits";
import { commitments, CoherenceError, forecast, forecastShare, type CommitmentLine, type Forecast, type ForecastShare } from "./forecast";
import { liquidity, type Liquidity } from "./liquidity";
import {
  futureDated, inHorizon, monthBounds, monthKind, realFlow, realShare, unresolvedCount,
  type MonthKind, type MovementLine, type RealFlow, type RealShare,
} from "./month";
import type { CashFlowInput, FlowContext } from "./types";

export * from "./types";
export * from "./month";
export * from "./forecast";
export * from "./credits";
export * from "./liquidity";
export * from "./coverage";
export * from "./staleness";

export const CASH_FLOW_ALGORITHM_VERSION = 1;

export type Maturity = Readonly<{ itemId: string; name: string; date: string }>;
export type MonthFlow = Readonly<{
  context: FlowContext; month: string; kind: MonthKind;
  /** Lo registrado (hasta hoy en el mes en curso). `null` en un mes futuro. */
  real: (RealFlow & Readonly<{ prepayments: Readonly<{ total: bigint | null; items: readonly Prepayment[] }> }>) | null;
  /** Registrado con fecha posterior a hoy: lista, sin suma (FR-011). */
  futureDated: readonly MovementLine[];
  /** Lo previsto (lo que queda del mes en curso, o un mes futuro). `null` en un mes pasado. */
  forecast: Forecast | null;
  /** Solo en un mes pasado: cuántas instancias siguen sin resolver, sin importes (FR-023). */
  pastUnresolvedCount: number | null;
  /** FR-044 · vencimientos de cuentas del contexto en el mes: aviso con su fecha, sin importe. */
  maturities: readonly Maturity[];
  /** Solo en Yo con pareja: «tu parte de lo de Nosotros», aparte; nunca sumada a lo propio (FR-072). */
  yourShare: Readonly<{ real: RealShare | null; forecast: ForecastShare | null }> | null;
}>;
export type CashFlow = Readonly<{
  algorithmVersion: number;
  month: MonthFlow;
  liquidity: Liquidity;
  coverage: Coverage;
  /** C-15 · una línea por compromiso; no hay total entre ellos. */
  commitments: readonly CommitmentLine[];
}>;

/**
 * F188-01 · lo que debe casar antes de calcular: cada instancia con su versión exacta y cada vínculo meta–cuenta con su
 * meta. Vacío si todo casa. Quien lee la base relee una vez lo que falta y, si sigue sin casar, muestra un error claro.
 */
export function coherenceProblems(input: CashFlowInput): string[] {
  const problems: string[] = [];
  const versions = new Set(input.versions.map(v => `${v.ruleId}#${v.versionNo}`));
  for (const o of [...input.occurrences, ...input.commitments.flatMap(c => c.occurrences)]) {
    if (!versions.has(`${o.ruleId}#${o.versionNo}`)) problems.push(`version ${o.ruleId}#${o.versionNo}`);
  }
  const goals = new Set(input.goals.map(g => g.id));
  for (const l of input.links) if (l.itemId !== null && !goals.has(l.goalId)) problems.push(`link ${l.goalId}`);
  return [...new Set(problems)].sort();
}

export function cashFlowMonth(input: CashFlowInput): MonthFlow {
  if (!inHorizon(input.month, input.today)) throw new RangeError("outOfHorizon");
  const kind = monthKind(input.month, input.today);
  const { first, last } = monthBounds(input.month);
  const real = kind === "future" ? null : {
    ...realFlow(input),
    prepayments: (() => {
      const items = prepaymentsOf(input);
      return { total: items.length === 0 ? null : items.reduce((s, p) => s + p.amount, 0n), items };
    })(),
  };
  const fc = kind === "past" ? null : forecast(input);
  const couple = input.context === "me" && input.members.length > 1;
  return {
    context: input.context, month: input.month, kind, real,
    futureDated: futureDated(input),
    forecast: fc,
    pastUnresolvedCount: kind === "past" ? unresolvedCount(input) : null,
    maturities: input.accounts
      .filter(a => a.context === input.context && a.status === "active" && a.maturityDate !== null && a.maturityDate >= first && a.maturityDate <= last)
      .map(a => ({ itemId: a.id, name: a.name, date: a.maturityDate! }))
      .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.itemId < b.itemId ? -1 : 1)),
    yourShare: couple ? {
      real: kind === "future" ? null : realShare(input),
      forecast: kind === "past" ? null : forecastShare(input),
    } : null,
  };
}

export function cashFlow(input: CashFlowInput): CashFlow {
  const problems = coherenceProblems(input);
  if (problems.length > 0) throw new CoherenceError(problems.join(", "));
  return {
    algorithmVersion: CASH_FLOW_ALGORITHM_VERSION,
    month: cashFlowMonth(input),
    liquidity: liquidity(input),
    coverage: coverage(input),
    commitments: commitments({ context: input.context, today: input.today, sources: input.commitments, credits: input.credits }),
  };
}
