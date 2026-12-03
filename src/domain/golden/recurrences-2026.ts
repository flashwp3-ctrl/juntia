// 007 · T004 · Dataset fijo de Recurrentes (specs/007-recurrentes-calendario/contracts/dataset.md, D-1 a D-8; FR-090).
// Reexportado desde tests/fixtures/recurrences/dataset.ts. Escenarios e importes FICTICIOS, en pesos colombianos y en
// bigint; no son datos reales. Las personas son las de la 006 (Sara, Tomás y Ana). En el dominio, «hoy» se inyecta; en
// SQL e integración, las fechas se construyen desde el día real de la base con relativeTo(today) (research R18).

export type PersonKey = "sara" | "tomas" | "ana";
export const PEOPLE = {
  sara: { id: "11111111-1111-4111-8111-111111111111", joinOrder: 1, email: "sara@seed.test" },
  tomas: { id: "22222222-2222-4222-8222-222222222222", joinOrder: 2, email: "tomas@seed.test" },
  /** Tercera cuenta, sin pareja con Sara ni con Tomás: solo para la privacidad. */
  ana: { id: "33333333-3333-4333-8333-333333333333", joinOrder: null, email: "ana@seed.test" },
} as const;
export const COUPLE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

export type Unit = "once" | "day" | "week" | "month" | "semimonth";
export type DaySpec = Readonly<{ ref_day?: number; weekday?: number; semimonth_days?: readonly [number, number]; once_date?: string }>;
export type FixtureAmount =
  | Readonly<{ kind: "fixed"; amount: bigint }>
  | Readonly<{ kind: "range"; min: bigint; max: bigint }>
  | Readonly<{ kind: "unknown" }>;
export type FixtureRule = Readonly<{
  key: string;
  name: string;
  kind: "expense" | "income" | "goal_contribution";
  /** private: de owner; shared: de la pareja. */
  scope: "private" | "shared";
  owner: PersonKey;
  unit: Unit;
  interval: number;
  /** ISO, o un desplazamiento en días desde «hoy» cuando la fecha es relativa. */
  start: string | { daysFromToday: number };
  day: DaySpec;
  amount: FixtureAmount;
  category?: string;
  payer?: PersonKey;
  split?: "equal";
  income?: Readonly<{ type: "usual" | "extraordinary"; certainty: "fixed" | "estimated" | "conditional"; condition?: string }>;
  funding?: "reserved" | "transferred_declared";
  goalKey?: string;
  count?: number;
  endDate?: string;
}>;

/** D-1 · Gastos privados de Sara. */
export const D1: readonly FixtureRule[] = [
  { key: "arriendo", name: "Arriendo", kind: "expense", scope: "private", owner: "sara", unit: "month", interval: 1, start: "2026-01-05", day: { ref_day: 5 },
    amount: { kind: "fixed", amount: 1_800_000n }, category: "home" },
  { key: "servicios", name: "Servicios públicos", kind: "expense", scope: "private", owner: "sara", unit: "month", interval: 1, start: "2026-01-20", day: { ref_day: 20 },
    amount: { kind: "range", min: 180_000n, max: 240_000n }, category: "services" },
  { key: "gimnasio", name: "Gimnasio", kind: "expense", scope: "private", owner: "sara", unit: "month", interval: 1, start: "2026-01-31", day: { ref_day: 31 },
    amount: { kind: "fixed", amount: 120_000n }, category: "health" },
  { key: "cuota", name: "Cuota inicial del apartamento", kind: "expense", scope: "private", owner: "sara", unit: "month", interval: 1, start: "2026-01-10",
    day: { ref_day: 10 }, amount: { kind: "fixed", amount: 2_000_000n }, category: "home", count: 24 },
];

/** D-2 · Gastos compartidos de la pareja. Los fijos suman $160.000 (dataset.md, D-6). */
export const D2: readonly FixtureRule[] = [
  { key: "internet", name: "Internet", kind: "expense", scope: "shared", owner: "sara", unit: "month", interval: 1, start: "2026-01-12", day: { ref_day: 12 },
    amount: { kind: "fixed", amount: 95_000n }, category: "services", payer: "sara", split: "equal" },
  { key: "celular", name: "Plan de celular", kind: "expense", scope: "shared", owner: "tomas", unit: "month", interval: 1, start: "2026-01-08", day: { ref_day: 8 },
    amount: { kind: "fixed", amount: 65_000n }, category: "services", payer: "tomas", split: "equal" },
  { key: "mercado", name: "Mercado", kind: "expense", scope: "shared", owner: "sara", unit: "semimonth", interval: 1, start: "2026-01-01", day: { semimonth_days: [1, 16] },
    amount: { kind: "range", min: 180_000n, max: 240_000n }, category: "market", payer: "sara", split: "equal" },
];
export const D2_FIXED_SHARED_TOTAL = 160_000n;

/** D-3 · Fecha inicial pasada: el aviso de C-8 dice 4 con hoy 14 de noviembre de 2026. */
export const D3 = {
  today: "2026-11-14",
  rule: { key: "d3", name: "Cuota del curso", kind: "expense", scope: "private", owner: "sara", unit: "month", interval: 1, start: "2026-08-12", day: { ref_day: 12 },
    amount: { kind: "fixed", amount: 150_000n }, category: "other" } satisfies FixtureRule,
  expectedPast: 4,
  expectedDates: ["2026-08-12", "2026-09-12", "2026-10-12", "2026-11-12"],
  /** Variante: diaria desde hace 400 días, para el aviso previo y la igualdad recuento ↔ lista paginada (R10). */
  daily: { key: "d3-diaria", name: "Café de la oficina", kind: "expense", scope: "private", owner: "sara", unit: "day", interval: 1, start: { daysFromToday: -399 },
    day: {}, amount: { kind: "fixed", amount: 5_000n }, category: "restaurants" } satisfies FixtureRule,
  dailyPast: 400,
} as const;

/** D-4 · Ingresos (solo privados). La condición mide 140 caracteres exactos. */
export const D4_CONDITION = "Se paga si la empresa cumple la meta anual de ventas, y si sigo en el cargo al cierre del año fiscal; el monto lo decide la junta directiva.";
export const D4: readonly FixtureRule[] = [
  { key: "salario", name: "Salario", kind: "income", scope: "private", owner: "sara", unit: "semimonth", interval: 1, start: "2026-01-15", day: { semimonth_days: [15, 30] },
    amount: { kind: "fixed", amount: 3_500_000n }, income: { type: "usual", certainty: "fixed" } },
  { key: "bonificacion", name: "Bonificación", kind: "income", scope: "private", owner: "sara", unit: "month", interval: 12, start: "2026-12-20", day: { ref_day: 20 },
    amount: { kind: "unknown" }, income: { type: "extraordinary", certainty: "conditional", condition: D4_CONDITION } },
  { key: "clases", name: "Clases particulares", kind: "income", scope: "private", owner: "sara", unit: "week", interval: 1, start: "2026-01-07", day: { weekday: 3 },
    amount: { kind: "range", min: 200_000n, max: 320_000n }, income: { type: "usual", certainty: "estimated" } },
];

/** D-5 · Aporte programado de Sara a la meta compartida «Viaje», reserved. */
export const D5 = {
  goal: { key: "viaje", name: "Viaje", scope: "shared" as const, target: 6_000_000n },
  rule: { key: "aporte-viaje", name: "Aporte al viaje", kind: "goal_contribution", scope: "private", owner: "sara", unit: "month", interval: 1, start: "2026-01-05",
    day: { ref_day: 5 }, amount: { kind: "fixed", amount: 300_000n }, funding: "reserved", goalKey: "viaje" } satisfies FixtureRule,
} as const;

/** D-6 · Cadena de P6 y opción C. Cifras del total de Nosotros (b2). */
export const D6 = {
  linkedSharedKey: "celular",
  totals: {
    before: { fixed: 160_000n, rangeMin: 180_000n, rangeMax: 240_000n },
    linked: { fixed: 95_000n, rangeMin: 180_000n, rangeMax: 240_000n },
    undone: { fixed: 160_000n, rangeMin: 180_000n, rangeMax: 240_000n },
  },
  expense: { amount: 65_000n, category: "services", description: "Pago del plan" },
  chainLimit: 64,
  syntheticChainSteps: 65,
} as const;

/** D-7 · Omisiones y pausas (ADR-016 §6.4, casos A–D) y P7 (a). Año ficticio no bisiesto: 2027. */
export const D7 = {
  caseA: {
    rule: { unit: "month" as const, ref_day: 10, origin: "2027-01-01" },
    pauses: [{ started_on: "2027-02-01", ended_on: "2027-03-01" }, { started_on: "2027-04-20", ended_on: null as string | null }],
    resumeOn: "2027-06-01",
    steps: [
      { step: "a", position: 1, skippedOn: "2027-01-12", undoOn: "2027-05-02", expected: "pending" },
      { step: "b", position: 2, skippedOn: "2027-01-25", undoOn: "2027-05-02", expected: "notReversible" },
      { step: "c", position: 4, skippedOn: "2027-04-11", undoOn: "2027-05-02", expected: "pending" },
      { step: "d", position: 5, skippedOn: "2027-04-15", undoOn: "2027-05-02", expected: "notReversible" },
      { step: "f", position: 5, skippedOn: "2027-04-15", undoOn: "2027-06-05", expected: "notReversible" },
      { step: "g", position: 6, skippedOn: "2027-06-02", undoOn: "2027-06-05", expected: "forecast" },
    ],
  },
  caseB: { count: 5, pausedOn: "2027-05-09", endedOn: "2027-05-10" },
  caseC: { origin: "2026-12-01", ref_day: 15, skipPosition: 2, editTo: 25, pause: { started_on: "2027-01-05", ended_on: "2027-01-20" } },
  caseD: { origin: "2026-12-01", ref_day: 15, count: 2, skipPosition: 2, editTo: 25 },
  p7a: { skipped: { date: "2027-02-10", version: 1, amount: 100_000n }, editTo: { ref_day: 20, amount: 150_000n } },
  /** Caso E: mensual privada de Sara con fecha prevista dentro de 10 días (R11). */
  caseE: { daysAhead: 10 },
} as const;

/** D-8 · Volumen por pareja: 40 reglas, 24 meses de historia, hechos en el 30 % de las posiciones pasadas. */
export const D8 = { saraPrivate: 20, tomasPrivate: 10, shared: 10, historyMonths: 24, factShare: 0.3 } as const;
export function d8Rules(): FixtureRule[] {
  const out: FixtureRule[] = [];
  const make = (i: number, owner: PersonKey, scope: "private" | "shared"): FixtureRule => ({
    key: `d8-${scope}-${owner}-${i}`, name: `Volumen ${i + 1}`, kind: "expense", scope, owner, unit: "month", interval: 1, start: { daysFromToday: -730 },
    day: { ref_day: (i % 28) + 1 }, amount: i % 3 === 0 ? { kind: "range", min: 50_000n, max: 90_000n } : { kind: "fixed", amount: 10_000n * BigInt(i + 1) },
    category: "other", ...(scope === "shared" ? { payer: owner, split: "equal" as const } : {}),
  });
  for (let i = 0; i < D8.saraPrivate; i++) out.push(make(i, "sara", "private"));
  for (let i = 0; i < D8.tomasPrivate; i++) out.push(make(i, "tomas", "private"));
  for (let i = 0; i < D8.shared; i++) out.push(make(i, i % 2 ? "tomas" : "sara", "shared"));
  return out;
}

/** Ana: una regla privada propia, para comprobar que no ve nada de la pareja ni la pareja nada suyo. */
export const ANA_RULE: FixtureRule = { key: "ana-arriendo", name: "Arriendo de Ana", kind: "expense", scope: "private", owner: "ana", unit: "month", interval: 1,
  start: "2026-01-03", day: { ref_day: 3 }, amount: { kind: "fixed", amount: 1_200_000n }, category: "home" };

/** Fecha ISO desplazada n días (aritmética civil, sin zona). */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const t = Date.UTC(y, m - 1, d) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}
/** El inicio de una regla con fecha relativa, a partir del «hoy» real de la base (SQL e integración) o inyectado. */
export function startOf(rule: FixtureRule, today: string): string {
  return typeof rule.start === "string" ? rule.start : addDays(today, rule.start.daysFromToday);
}
