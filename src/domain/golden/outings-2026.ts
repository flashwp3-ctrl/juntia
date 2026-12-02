// 006 · T002 · Dataset fijo de Planes (specs/006-planes/contracts/dataset.md; FR-080). Reexportado desde tests/fixtures/outings/dataset.ts. Cifras HIPOTÉTICAS, en pesos
// colombianos y en bigint; no son datos reales ni forman parte del dataset dorado de MVP-1. Las pruebas de dominio,
// integración y pgTAP lo usan tal cual; los comps pueden usar otras cifras.

export type PersonKey = "sara" | "tomas" | "ana";
export const PEOPLE = {
  sara: { id: "11111111-1111-4111-8111-111111111111", joinOrder: 1 },
  tomas: { id: "22222222-2222-4222-8222-222222222222", joinOrder: 2 },
  /** Tercera cuenta, sin relación con la pareja: solo para RLS. */
  ana: { id: "33333333-3333-4333-8333-333333333333", joinOrder: null },
} as const;

export type SplitMode = "equal" | "percent" | "amount";
export type FixtureExpense = Readonly<{
  key: string;
  category: string;
  /** A, en pesos. */
  amount: bigint;
  payer: PersonKey;
  scope: "shared" | "private";
  split?: SplitMode;
  /** Asignaciones originales en pesos (transaction_allocations), solo compartidos. */
  allocation?: Readonly<{ sara: bigint; tomas: bigint }>;
  voided?: boolean;
  /** Etiquetado en el plan del caso; false = el gasto existe pero sin plan. */
  tagged?: boolean;
  /** Usos de meta vivos, por meta, en pesos (U). */
  goalUsage?: Readonly<Record<string, bigint>>;
}>;

/** D-1 · «Cartagena», compartido, 5–9 dic 2026, presupuesto 3.000.000. */
export const D1 = {
  name: "Cartagena",
  scope: "couple",
  startsOn: "2026-12-05",
  endsOn: "2026-12-09",
  budget: 3_000_000n,
  expenses: [
    { key: "C1", category: "transport", amount: 900_000n, payer: "sara", scope: "shared", split: "equal", allocation: { sara: 450_000n, tomas: 450_000n }, tagged: true },
    { key: "C2", category: "other", amount: 800_000n, payer: "tomas", scope: "shared", split: "equal", allocation: { sara: 400_000n, tomas: 400_000n }, tagged: true },
    { key: "C3", category: "restaurants", amount: 180_000n, payer: "sara", scope: "shared", split: "equal", allocation: { sara: 90_000n, tomas: 90_000n }, tagged: true },
    { key: "C4", category: "restaurants", amount: 220_000n, payer: "tomas", scope: "shared", split: "equal", allocation: { sara: 110_000n, tomas: 110_000n }, tagged: true },
    { key: "C5", category: "entertainment", amount: 200_000n, payer: "sara", scope: "shared", split: "percent", allocation: { sara: 140_000n, tomas: 60_000n }, tagged: true },
    { key: "C6", category: "market", amount: 100_000n, payer: "tomas", scope: "shared", split: "amount", allocation: { sara: 40_000n, tomas: 60_000n }, tagged: true },
    { key: "V1", category: "transport", amount: 50_000n, payer: "sara", scope: "shared", split: "equal", allocation: { sara: 25_000n, tomas: 25_000n }, voided: true, tagged: true },
    { key: "P1", category: "shopping", amount: 150_000n, payer: "sara", scope: "private", tagged: true },
    { key: "N1", category: "market", amount: 75_000n, payer: "tomas", scope: "shared", split: "equal", allocation: { sara: 37_500n, tomas: 37_500n }, tagged: false },
  ] as const satisfies readonly FixtureExpense[],
  expected: {
    total: 2_400_000n,
    budgetState: "within",
    displayedPercent: 80,
    remaining: 600_000n,
    categories: [
      { category: "transport", amount: 900_000n, percent: 38 },
      { category: "other", amount: 800_000n, percent: 33 },
      { category: "restaurants", amount: 400_000n, percent: 17 },
      { category: "entertainment", amount: 200_000n, percent: 8 },
      { category: "market", amount: 100_000n, percent: 4 },
    ],
    paid: { sara: 1_280_000n, tomas: 1_120_000n },
    share: { sara: 1_230_000n, tomas: 1_170_000n },
    difference: { sara: 50_000n, tomas: -50_000n },
    /** Solo para Sara; para Tomás la línea no existe, ni con cero. */
    ownPrivateSara: 150_000n,
  },
} as const;

/** Variantes de presupuesto sobre D-1: un gasto compartido C7 en transport, pagado por Sara, 50/50. */
export const D1_BUDGET_VARIANTS = [
  { name: "near", c7: 150_000n, total: 2_550_000n, state: "near", remaining: 450_000n },
  { name: "over", c7: 900_000n, total: 3_300_000n, state: "over", exceeded: 300_000n },
  { name: "none", c7: null, total: 2_400_000n, state: "none", budget: null },
] as const;

/** D-2 · «Boda de Ana», compartido, sin presupuesto (US-2, escenario 6). */
export const D2 = {
  name: "Boda de Ana",
  scope: "couple",
  budget: null,
  expenses: [
    { key: "B1", category: "shopping", amount: 400_000n, payer: "sara", scope: "shared", split: "equal", allocation: { sara: 200_000n, tomas: 200_000n }, tagged: true, goalUsage: { Regalos: 400_000n } },
    { key: "B2", category: "restaurants", amount: 300_000n, payer: "sara", scope: "shared", split: "equal", allocation: { sara: 150_000n, tomas: 150_000n }, tagged: true },
    { key: "B3", category: "transport", amount: 160_000n, payer: "tomas", scope: "shared", split: "equal", allocation: { sara: 80_000n, tomas: 80_000n }, tagged: true },
  ] as const satisfies readonly FixtureExpense[],
  expected: {
    total: 860_000n,
    shopping: 400_000n,
    goalLines: [{ goal: "Regalos", amount: 400_000n }],
    paid: { sara: 300_000n, tomas: 160_000n },
    share: { sara: 230_000n, tomas: 230_000n },
    difference: { sara: 70_000n, tomas: -70_000n },
  },
} as const;

/**
 * D-3 · Matriz de Q24 (spec, US-2). Gasto compartido A = 400.000 pagado por Sara, 50/50, meta compartida «Regalos».
 * U es la suma de los usos vivos. Cada caso se comprueba con invariancia por etiqueta y transición de financiación.
 */
export const D3_A = 400_000n;
export const D3 = [
  { name: "uso parcial de fondos propios", u: 150_000n, goalLine: 150_000n, paidSara: 250_000n, share: [125_000n, 125_000n] },
  { name: "solicitud pendiente sin fondos propios", u: 0n, goalLine: null, paidSara: 400_000n, share: [200_000n, 200_000n] },
  { name: "solicitud pendiente con 100.000 propios", u: 100_000n, goalLine: 100_000n, paidSara: 300_000n, share: [150_000n, 150_000n] },
  { name: "solicitud aprobada (dos asientos vivos)", u: 250_000n, goalLine: 250_000n, paidSara: 150_000n, share: [75_000n, 75_000n] },
  { name: "solicitud rechazada o cancelada", u: 100_000n, goalLine: 100_000n, paidSara: 300_000n, share: [150_000n, 150_000n] },
  { name: "quitar el uso desde un solo uso", u: 0n, goalLine: null, paidSara: 400_000n, share: [200_000n, 200_000n] },
  { name: "quitar el uso desde la aprobada", u: 0n, goalLine: null, paidSara: 400_000n, share: [200_000n, 200_000n] },
  { name: "anular el gasto desde la aprobada", u: null, goalLine: null, paidSara: null, share: null },
  { name: "editar el gasto con un uso vivo", u: 150_000n, goalLine: 150_000n, paidSara: null, share: null },
] as const;

/** D-4 · plan_share con uso de meta (FR-080, F95-2). */
export const D4 = [
  { name: "50/50, base impar", a: 400_001n, allocation: { sara: 200_001n, tomas: 200_000n }, u: 150_000n, share: { sara: 125_001n, tomas: 125_000n } },
  { name: "Porcentaje 70/30", a: 400_000n, allocation: { sara: 280_000n, tomas: 120_000n }, u: 150_000n, share: { sara: 175_000n, tomas: 75_000n } },
  { name: "Importe", a: 400_000n, allocation: { sara: 300_000n, tomas: 100_000n }, u: 150_000n, share: { sara: 187_500n, tomas: 62_500n } },
  { name: "Importe con 0", a: 400_000n, allocation: { sara: 400_000n, tomas: 0n }, u: 100_000n, share: { sara: 300_000n, tomas: 0n } },
] as const;

/** D-5 · «Ir al pueblo», privado de Sara, sin fechas ni presupuesto (US-4). */
export const D5 = {
  name: "Ir al pueblo",
  scope: "me",
  expenses: [
    { key: "G1", category: "transport", amount: 60_000n, payer: "sara", scope: "private", tagged: false },
    { key: "G2", category: "market", amount: 85_000n, payer: "sara", scope: "private", tagged: false },
    { key: "G3", category: "restaurants", amount: 45_000n, payer: "sara", scope: "private", tagged: false },
    { key: "G4", category: "other", amount: 30_000n, payer: "sara", scope: "private", tagged: false },
  ] as const satisfies readonly FixtureExpense[],
  expected: { total: 220_000n },
} as const;

/** D-6 · Histórico y bloqueo (US-5). */
export const D6 = {
  closedShared: "Cartagena 2024",
  editC3To: 200_000n,
  totalAfterEdit: 2_420_000n,
  voidC4Delta: -220_000n,
  closedPrivate: "Ir al pueblo 2025",
} as const;

/** D-7 · Eliminar con privados (US-3, escenarios 3 y 4; ADR-015 V5). */
export const D7 = {
  sharedKeys: ["C1", "C3"],
  privateKeys: ["P1"],
  preview: { sara: 3, tomas: 2 },
  sharedCountInEvent: 2,
} as const;

/** D-8 · Volumen. */
export const D8 = { count: 200, amount: 10_000n, total: 2_000_000n } as const;

/** D-9 · Deshacer de Mover a Pareja (D2 (a) y F125-5). */
export const D9 = {
  base: { plan: "Ir al pueblo", expense: { key: "G", category: "market", amount: 85_000n } },
  f125_5: { expense: { key: "H", category: "restaurants", amount: 40_000n } },
  cases: [
    { id: "F1", original: null, windowTag: "Cartagena", restored: null, skipped: null },
    { id: "F2", original: "Ir al pueblo", windowTag: "Cartagena", restored: "Ir al pueblo", skipped: null },
    { id: "F3", original: "Cartagena", windowTag: "Boda de Ana", restored: "Cartagena", skipped: null },
    { id: "F4", original: "Cartagena", windowTag: "(quitada)", restored: "Cartagena", skipped: null },
    { id: "F5", original: "Cartagena 2024", windowTag: null, restored: "Cartagena 2024", skipped: null },
    { id: "F6", original: "Cartagena", windowTag: "(plan eliminado)", restored: null, skipped: null },
    { id: "F7", original: "Cartagena", windowTag: "Boda de Ana", restored: "Cartagena", skipped: null, repeat: true },
  ],
} as const;

/** D-10 · Sugerencia de Anotar y tarjeta de Inicio (D1 (b)). «Hoy» en America/Bogota. */
export const D10 = {
  today: "2026-12-06",
  plans: [
    { key: "E1", startsOn: "2026-12-05", endsOn: "2026-12-09", createdAt: "2026-11-01T12:00:00-05:00", status: "active", eligible: true },
    { key: "E2", startsOn: "2026-12-05", endsOn: null, createdAt: "2026-11-03T12:00:00-05:00", status: "active", eligible: true },
    { key: "E3", startsOn: null, endsOn: "2026-12-10", createdAt: "2026-11-04T12:00:00-05:00", status: "active", eligible: true },
    { key: "E4", startsOn: null, endsOn: null, createdAt: "2026-11-05T12:00:00-05:00", status: "active", eligible: false },
    { key: "E5", startsOn: "2026-12-07", endsOn: "2026-12-09", createdAt: "2026-11-06T12:00:00-05:00", status: "active", eligible: false },
    { key: "E6", startsOn: "2026-12-01", endsOn: "2026-12-09", createdAt: "2026-11-07T12:00:00-05:00", status: "closed", eligible: false },
  ],
  expected: "E2",
  midnight: { endsOn: "2026-12-06", stillAt: "2026-12-07T04:59:00Z", goneAt: ["2026-12-07T05:00:00Z", "2026-12-07T05:01:00Z"] },
} as const;
