// 010 · T003 · Dominio del patrimonio (ADR-023 §3 y §7; Plan R5, R6 y R10). Funciones puras: el día de hoy llega como
// parámetro, los importes son pesos enteros en bigint (FR-071) y ninguno pasa por `number`. Reutiliza creditBalanceAt y
// creditShares de la 009 sin modificarlos; no usa splitAmount.
export * from "./types";
export * from "./snapshot";
export * from "./shares";
export * from "./staleness";
export * from "./totals";
export * from "./warnings";
