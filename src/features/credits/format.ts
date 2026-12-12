// 009 PR B · T031: cómo se dicen en Créditos los pesos, la tasa y las fechas (comps 09·1 a 09·3). Los importes del dominio
// llegan en pesos enteros (bigint): nunca pasan por `number` (ADR-022 §3). Los meses salen del módulo de copy, como
// src/lib/format.ts.
import { copy } from "@/lib/copy/es";

const thousands = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

function group(value: bigint): string {
  // Intl.NumberFormat acepta bigint: los separadores de miles sin pasar por `number`.
  return thousands.format(value);
}

/** «$1.038.358». */
export function cop(value: bigint): string {
  return value < 0n ? `−$${group(-value)}` : `$${group(value)}`;
}

/** «+$120.000» o «−$120.000»: una diferencia, con signo siempre. */
export function signed(value: bigint): string {
  return value > 0n ? `+${cop(value)}` : cop(value);
}

/** «10,8» desde millonésimas (108000), sin ceros de más. */
export function rateText(millionths: number): string {
  const whole = Math.trunc(millionths / 10_000);
  const frac = String(millionths % 10_000).padStart(4, "0").replace(/0+$/, "");
  return frac ? `${whole},${frac}` : String(whole);
}

/** «10,8 % E.A.». */
export const rateLabel = (millionths: number) => copy.credits.meta.rate(rateText(millionths));

/** Una tasa escrita («10,8», «10.8», «10,85») a millonésimas, o null si no es válida (de 0 a 100, hasta 4 decimales). */
export function parseRate(input: string): number | null {
  const text = input.trim().replace(/\s|%/g, "").replace(".", ",");
  const match = /^(\d{1,3})(?:,(\d{1,4}))?$/.exec(text);
  if (!match) return null;
  const value = Number(match[1]) * 10_000 + Number((match[2] ?? "").padEnd(4, "0"));
  return value <= 1_000_000 ? value : null;
}

const parts = (date: string) => date.split("-").map(Number);

/** «5 dic 2026». */
export function dateLabel(date: string): string {
  const [year, month, day] = parts(date);
  return `${day} ${copy.dates.monthsShort[month - 1]} ${year}`;
}

/** «nov 2039»: la terminación estimada. */
export function monthYear(date: string): string {
  const [year, month] = parts(date);
  return `${copy.dates.monthsShort[month - 1]} ${year}`;
}

/** Pesos enteros de un AmountInput (number) a bigint, sin decimales. */
export const toPesos = (value: number | null) => (value === null ? null : BigInt(Math.trunc(value)));
