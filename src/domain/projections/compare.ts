// 012 · T003 · Comparar la base con hasta dos escenarios del mismo contexto (C-14; FR-065): con el horizonte más corto, la
// diferencia al final del horizonte por línea y extremo, en el orden pedido y sin veredicto.
import type { FlowContext } from "../cash-flow/types";
import { subtractBand } from "./balance";
import { assumptionsOf } from "./base";
import { project } from "./index";
import type { Band, MonthProjection, Projection, ProjectionInput, Scenario } from "./types";

export type Difference = Readonly<{
  balance: Band | null; netWorth: Band | null;
  debtTotal: bigint | null; investments: bigint | null; earmarked: bigint | null;
}>;
export type Comparison = Readonly<{
  horizonMonths: number;
  base: Projection;
  scenarios: readonly Readonly<{ scenarioId: string; name: string; projection: Projection; difference: Difference }>[];
}>;

const minus = (a: bigint | null, b: bigint | null) => (a === null && b === null ? null : (a ?? 0n) - (b ?? 0n));
const difference = (s: MonthProjection, b: MonthProjection): Difference => ({
  balance: subtractBand(s.balance, b.balance), netWorth: subtractBand(s.netWorth, b.netWorth),
  debtTotal: minus(s.debtTotal, b.debtTotal), investments: minus(s.investments, b.investments), earmarked: minus(s.earmarked, b.earmarked),
});

export function compare(input: ProjectionInput, options: Readonly<{ context: FlowContext; horizonMonths?: number; scenarios: readonly Scenario[] }>): Comparison {
  if (options.scenarios.length > 2) throw new RangeError("tooManyScenarios");
  const horizonMonths = Math.min(options.horizonMonths ?? assumptionsOf(input, options.context).defaultHorizonMonths,
    ...options.scenarios.map(s => s.horizonMonths));
  const base = project(input, { context: options.context, horizonMonths });
  return {
    horizonMonths, base,
    scenarios: options.scenarios.map(s => {
      const projection = project(input, { context: options.context, horizonMonths, scenario: s });
      return { scenarioId: s.id, name: s.name, projection, difference: difference(projection.months.at(-1)!, base.months.at(-1)!) };
    }),
  };
}
