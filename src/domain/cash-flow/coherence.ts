// 011 · El error de coherencia del dominio de Flujo (F188-01). Cualquier dato que no casa (una versión que falta, un reparto
// o una participación vacíos, un saldo de meta negativo) sale como CoherenceError: la frontera lo traduce a
// `cashFlowIncoherent` y nunca muestra cifras parciales ni un RangeError crudo (TS-B1 del #191). En su propio módulo para
// que credits.ts, liquidity.ts y coverage.ts lo usen sin un ciclo con forecast.ts.
export class CoherenceError extends Error {
  constructor(readonly detail: string) { super(`cashFlowIncoherent: ${detail}`); this.name = "CoherenceError"; }
}
