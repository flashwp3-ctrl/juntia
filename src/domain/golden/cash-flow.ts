// 011 · T001 · Casos sintéticos de Flujo y liquidez F1 a F11, con F1b, F1c, F2b, F3b, F6b y F11a a F11g
// (specs/011-flujo-liquidez/contracts/casos-sinteticos.md; SC-001; ADR-024 V1). Los RESULTADOS ESPERADOS están COPIADOS
// del contrato, SIN recalcularlos: los calculó aparte la sesión de documentación de la spec. Si una cifra no coincide al
// peso con la implementación, gana la investigación, no la prueba, y va al gestor (T004). Las cuotas salen de S1, S2 y S6
// de la 009 (./credits) y las cuentas, de P1 y P5 de la 010 (./net-worth), con el formato de sus fixtures.
// Reexportado desde tests/fixtures/cash-flow/cases.ts: vive aquí porque las pruebas de dominio no pueden importar de
// tests/ (regla juntia/domain-imports, maestro §7.2).
//
// TODO ES FICTICIO. Importes en PESOS ENTEROS (bigint), la unidad del dominio. «Hoy» común: 20 de diciembre de 2026
// (America/Bogota). Ana entró primero a la pareja; Beto, después; Caro, sola. Las ENTRADAS de cada escenario (movimientos,
// instancias, versiones, créditos, cuentas y metas) son la transcripción de las tablas del contrato; los identificadores,
// las posiciones de las recurrencias y las fechas que el contrato no fija los elige este archivo.
import type { CreditTerms, ShareMember } from "../credits";
import type { Availability, ItemType } from "../net-worth";
import type {
  CashFlowInput, CommitmentSource, EssentialDeclaration, FlowAccount, FlowAmount, FlowContext, FlowCredit, FlowCreditEvent,
  FlowGoal, FlowGoalEntry, FlowMovement, FlowSnapshot, FlowOccurrence, FlowRuleVersion, GoalLink, Member, OccurrenceState,
} from "../cash-flow/types";
import { CASE_RATE_EA_MILLIONTHS, S1, S2, S6 } from "./credits";
import { P1, P5 } from "./net-worth";

export const CF_TODAY = "2026-12-20";
export const ANA = "ana";
export const BETO = "beto";
export const MEMBERS: readonly Member[] = [{ userId: ANA, joinOrder: 1 }, { userId: BETO, joinOrder: 2 }];

// =====================================================================================================================
// Resultados esperados (copiados del contrato).
// =====================================================================================================================
export const F1 = {
  real: { income: 6_550_000n, expenses: 1_084_477n, difference: 5_465_523n, contributions: 500_000n },
  forecast: {
    incomeFixed: 3_100_000n, incomeRange: { min: 800_000n, max: 1_200_000n }, conditional: [{ amount: 2_000_000n, condition: "si se cumple la meta del trimestre" }],
    expensesFixed: 1_570_000n, expensesRange: { min: 180_000n, max: 240_000n }, scheduledContributions: 300_000n,
  },
  /** Cifras que NO pueden existir (real + previsto; previsto − previsto). */
  forbidden: [9_650_000n, 1_530_000n],
} as const;
export const F1B = { prepayment: 1_000_000n, prepaymentDate: "2026-12-15", forbiddenDifference: 4_465_523n } as const;
export const F1C = {
  rows: [
    { id: "f1c-almuerzo", date: "2026-12-20", amount: 45_000n },
    { id: "f1c-regalo", date: "2026-12-24", amount: 95_000n },
    { id: "f1c-matricula", date: "2027-01-05", amount: 60_000n },
  ],
  expenses: 1_129_477n, contributions: 500_000n, difference: 5_420_523n,
} as const;
export const F2 = {
  real: { expenses: 3_968_359n, prepayments: 4_000_000n },
  forecast: { fixed: 350_000n, range: { min: 140_000n, max: 190_001n } },
  share: {
    ana: { real: 1_999_180n, fixed: 175_000n, range: { min: 70_000n, max: 95_001n } },
    beto: { real: 1_969_179n, fixed: 175_000n, range: { min: 70_000n, max: 95_000n } },
  },
  /** Lo propio de Ana + su parte: nunca un campo. */
  forbiddenCombined: 3_083_657n,
} as const;
export const F2B = {
  december: { versionNo: 1, amount: 350_000n, ana: 175_000n, beto: 175_000n },
  january: { versionNo: 2, amount: 400_000n, ana: 240_000n, beto: 160_000n },
} as const;
export const F3 = {
  housingInstallment: S1.installment, // 1.038.358
  housingShare: { ana: 519_179n, beto: 519_179n },
  freeInstallment: S6.installment, // 277.777
} as const;
export const F3B = { recurrentFixed: 3_788_358n, table: 1_038_358n, forbiddenCombined: 4_826_716n } as const;
export const F4 = {
  me: { incomeFixed: 6_200_000n, expensesFixed: 270_000n, expensesRange: { min: 180_000n, max: 240_000n }, table: 277_777n, scheduledContributions: 300_000n, maturity: "2027-01-15" },
  us: { fixed: 3_788_358n, range: { min: 140_000n, max: 190_001n } },
  share: {
    ana: { fixed: 1_894_179n, range: { min: 70_000n, max: 95_001n } },
    beto: { fixed: 1_894_179n, range: { min: 70_000n, max: 95_000n } },
  },
  lastOpenable: "2027-12", firstClosed: "2028-01",
} as const;
export const F5 = { income: 6_200_000n, expenses: 2_421_677n, difference: 3_778_323n, contributions: 500_000n, unresolved: 1 } as const;
export const F6 = {
  groups: [
    { key: "on_demand", total: 5_830_000n, oldest: "2026-11-05", stale: 1, withBalance: 3 },
    { key: "term", total: 8_000_000n, oldest: "2026-11-30", stale: 0, withBalance: 1 },
    { key: "restricted", total: 15_300_000n, oldest: "2026-10-15", stale: 0, withBalance: 1 },
    { key: "unspecified", total: 1_150_000n, oldest: "2026-12-10", stale: 0, withBalance: 1 },
  ],
  /** Lo que nunca puede ser un campo: a la vista − previsto (5.830.000 − 1.570.000) ni la suma de los cuatro grupos. */
  forbidden: [4_260_000n, 30_280_000n],
} as const;
export const F6B = {
  us: { on_demand: 350_001n, term: 10_000_000n },
  ana: { on_demand: 175_001n, term: 6_000_000n },
  beto: { on_demand: 175_000n, term: 4_000_000n },
  maturity: "2027-06-01",
} as const;
export const F7 = {
  viaje: 2_000_000n, fondo: 2_600_000n, ahorros: 3_250_000n,
  a: { earmarked: 2_000_000n, forbiddenFree: 1_250_000n },
  b: { earmarked: 4_600_000n, forbiddenShortfall: -1_350_000n },
  assets: 30_280_000n,
} as const;
export const F8 = {
  a: { balance: 2_600_000n, essential: 1_950_000n, tenths: 13n },
  b: { extraGoal: 1_300_000n, balance: 3_900_000n, tenths: 20n },
  d: { balance: 1_000_000n, essential: 3_000_000n, tenths: 3n },
  e: { tenths: 0n },
} as const;
export const F10 = {
  rows: [
    { declaredOn: "2026-09-21", days: 90, stale: false },
    { declaredOn: "2026-09-15", days: 96, stale: true },
  ],
} as const;
export const F11 = {
  a: { remainingCount: 12, total: 18_000_000n, last: "2027-12-10", lastPosition: 24, count: 24, decemberReal: 1_500_000n, januaryFixed: 1_500_000n, januaryShare: 750_000n },
  b: { total: 19_200_000n, januaryFixed: 1_600_000n, januaryAna: 960_000n, januaryBeto: 640_000n, decemberRealShare: 750_000n },
  c: { remainingCount: 13, total: 19_500_000n, decemberFixed: 1_500_000n },
  e: { remainingCount: 2, range: { min: 1_800_000n, max: 2_200_000n }, last: "2027-02-05" },
  g: { remainingCount: 12, total: 18_000_000n, past: [{ position: 11, plannedDate: "2026-11-10" }] },
} as const;

// =====================================================================================================================
// Constructores de las entradas.
// =====================================================================================================================
const fixed = (amount: bigint): FlowAmount => ({ kind: "fixed", amount });
const range = (min: bigint, max: bigint): FlowAmount => ({ kind: "range", min, max });

export function mv(id: string, type: "income" | "expense", context: FlowContext, date: string, amount: bigint,
  o: Partial<{ viewerShare: bigint | null; occ: { ruleId: string; position: number; occurrenceCount: number | null } }> = {}): FlowMovement {
  return {
    id, type, context, date, amount, viewerShare: o.viewerShare ?? null, occurrence: o.occ ?? null,
    description: id, categoryId: type === "income" ? "salary" : "other", payer: null, splitMode: null, splitPercents: null,
  };
}
export function oc(ruleId: string, kind: FlowOccurrence["kind"], context: FlowContext, position: number, plannedDate: string,
  state: OccurrenceState, amount: FlowAmount, o: Partial<{ versionNo: number; count: number | null; certainty: FlowOccurrence["certainty"]; name: string; goalId: string }> = {}): FlowOccurrence {
  return {
    ruleId, kind, context, position, plannedDate, versionNo: o.versionNo ?? 1, state, occurrenceCount: o.count ?? null, name: o.name ?? ruleId,
    amount, certainty: o.certainty ?? (kind === "income" ? (amount.kind === "range" ? "estimated" : "fixed") : null), goalId: o.goalId ?? null,
  };
}
export function ver(ruleId: string, versionNo = 1, o: Partial<Omit<FlowRuleVersion, "ruleId" | "versionNo">> = {}): FlowRuleVersion {
  return {
    ruleId, versionNo, payer: o.payer ?? null, splitMode: o.splitMode ?? null, splitPercents: o.splitPercents ?? null, parts: o.parts ?? null,
    conditionText: o.conditionText ?? null, categoryId: o.categoryId ?? null, unit: o.unit ?? "month", interval: o.interval ?? 1,
    refDay: o.refDay ?? null, weekday: o.weekday ?? null, semimonthDays: o.semimonthDays ?? null,
  };
}
const equal = (ruleId: string, payer: string, versionNo = 1) => ver(ruleId, versionNo, { payer, splitMode: "equal" });

let snapIds = 0;
export const snap = (amount: bigint, date: string): FlowSnapshot =>
  ({ id: `s${++snapIds}`, asOfDate: date, createdAt: `2026-12-19T10:00:00.${String(snapIds).padStart(6, "0")}Z`, amount, voided: false, author: ANA });
export function account(id: string, name: string, context: FlowContext, itemType: ItemType, availability: Availability | null, amount: bigint | null,
  date: string | null, o: Partial<{ maturityDate: string; shares: ShareMember[]; status: "active" | "archived" }> = {}): FlowAccount {
  return {
    id, context, name, itemType, availability, maturityDate: o.maturityDate ?? null, status: o.status ?? "active",
    snapshots: amount === null ? [] : [snap(amount, date!)], shares: o.shares ?? null,
  };
}
export const pct = (ana: number, beto: number): ShareMember[] => [{ userId: ANA, joinOrder: 1, percent: ana }, { userId: BETO, joinOrder: 2, percent: beto }];

let entryIds = 0;
export const contribution = (member: string, amount: bigint, date: string): FlowGoalEntry =>
  ({ id: `e${++entryIds}`, kind: "contribution", memberUserId: member, amount, entryDate: date, voidsEntryId: null });
export const withdrawal = (member: string, amount: bigint, date: string): FlowGoalEntry =>
  ({ id: `e${++entryIds}`, kind: "withdrawal", memberUserId: member, amount, entryDate: date, voidsEntryId: null });
export const usage = (amount: bigint): FlowGoalEntry => ({ id: `e${++entryIds}`, kind: "usage", memberUserId: null, amount, entryDate: null, voidsEntryId: null });
export const voidOf = (entry: FlowGoalEntry): FlowGoalEntry => ({ id: `e${++entryIds}`, kind: "void", memberUserId: null, amount: null, entryDate: null, voidsEntryId: entry.id });
export const goal = (id: string, context: FlowContext, goalType: string, entries: FlowGoalEntry[], status: FlowGoal["status"] = "active"): FlowGoal =>
  ({ id, context, name: id, goalType, status, entries });
export const declaration = (id: string, context: FlowContext, amount: bigint, declaredOn: string, createdAt = "2026-12-01T10:00:00.000000Z"): EssentialDeclaration =>
  ({ id, context, amount, declaredOn, author: ANA, createdAt });

// ---------------------------------------------------------------------------------------------------------------- Créditos
/** Vivienda, de Nosotros = S1 de la 009 (primera cuota el 2025-01-15, día de pago 15; como P4 de la 010). */
export const HOUSING_TERMS: CreditTerms = {
  startKind: "disbursement", startDate: "2024-12-15", principal: S1.principal, rateEaMillionths: CASE_RATE_EA_MILLIONTHS,
  installment: S1.installment, termMonths: S1.termMonths, firstDueDate: "2025-01-15", payDay: 15, insurance: 0n,
};
/** Libre inversión, de Ana = S6 de la 009 (tasa 0, 36 cuotas, primera el 2026-03-10, día de pago 10). */
export const FREE_TERMS: CreditTerms = {
  startKind: "disbursement", startDate: "2026-02-10", principal: S6.principal, rateEaMillionths: 0,
  installment: S6.installment, termMonths: S6.termMonths, firstDueDate: "2026-03-10", payDay: 10, insurance: 0n,
};
/** El abono de S2 («plazo»), registrado por Ana el día siguiente a la cuota 24. */
export const HOUSING_PREPAYMENT: FlowCreditEvent = {
  id: "ev-s2", kind: "prepayment", date: "2026-12-16", createdAt: "2026-12-16T10:00:00.000000Z", amount: S2.prepayment.amount, mode: "term", author: ANA,
};
export function housingCredit(o: Partial<{ ruleId: string | null; status: FlowCredit["status"] }> = {}): FlowCredit {
  return {
    id: "cr-vivienda", context: "us", name: "Vivienda", status: o.status ?? "active", terms: HOUSING_TERMS, events: [HOUSING_PREPAYMENT],
    recurringRuleId: o.ruleId === undefined ? "r-cuota-vivienda" : o.ruleId, shares: pct(50, 50),
  };
}
export function freeCredit(events: FlowCreditEvent[] = []): FlowCredit {
  return { id: "cr-libre", context: "me", name: "Libre inversión", status: "active", terms: FREE_TERMS, events, recurringRuleId: null, shares: null };
}

// ----------------------------------------------------------------------------------------------------------- Mundo de Ana
const SALARIO = 6_200_000n;
export const BONUS_CONDITION = "si se cumple la meta del trimestre";

function anaMovements(): FlowMovement[] {
  return [
    // F5 · noviembre
    mv("n-salario", "income", "me", "2026-11-01", SALARIO, { occ: { ruleId: "r-salario", position: 11, occurrenceCount: null } }),
    mv("n-mercado", "expense", "me", "2026-11-04", 610_000n),
    mv("n-gym", "expense", "me", "2026-11-05", 150_000n, { occ: { ruleId: "r-gym", position: 11, occurrenceCount: null } }),
    mv("n-cuota9", "expense", "me", "2026-11-10", S6.installment),
    mv("n-restaurante", "expense", "me", "2026-11-15", 263_900n),
    mv("n-ropa", "expense", "me", "2026-11-20", 1_000_000n),
    mv("n-internet", "expense", "me", "2026-11-22", 120_000n, { occ: { ruleId: "r-internet", position: 11, occurrenceCount: null } }),
    // F1 · diciembre
    mv("d-salario", "income", "me", "2026-12-01", SALARIO, { occ: { ruleId: "r-salario", position: 12, occurrenceCount: null } }),
    mv("d-bici", "income", "me", "2026-12-12", 350_000n),
    mv("d-mercado", "expense", "me", "2026-12-03", 420_000n),
    mv("d-gym", "expense", "me", "2026-12-05", 150_000n, { occ: { ruleId: "r-gym", position: 12, occurrenceCount: null } }),
    mv("d-cuota10", "expense", "me", "2026-12-10", S6.installment),
    mv("d-varios", "expense", "me", "2026-12-14", 236_700n),
  ];
}
function anaOccurrences(): FlowOccurrence[] {
  return [
    // noviembre (F5): una sola sin resolver, Servicios públicos del 26
    oc("r-salario", "income", "me", 11, "2026-11-01", "confirmed", fixed(SALARIO)),
    oc("r-gym", "expense", "me", 11, "2026-11-05", "confirmed", fixed(150_000n)),
    oc("r-internet", "expense", "me", 11, "2026-11-22", "confirmed", fixed(120_000n)),
    oc("r-servicios", "expense", "me", 11, "2026-11-26", "pending", range(180_000n, 240_000n)),
    // diciembre (F1)
    oc("r-salario", "income", "me", 12, "2026-12-01", "confirmed", fixed(SALARIO)),
    oc("r-gym", "expense", "me", 12, "2026-12-05", "confirmed", fixed(150_000n)),
    oc("r-ingles", "expense", "me", 1, "2026-12-18", "skipped", fixed(200_000n)),
    oc("r-prima", "income", "me", 2, "2026-12-20", "pending", fixed(3_100_000n)),
    oc("r-internet", "expense", "me", 12, "2026-12-22", "forecast", fixed(120_000n)),
    oc("r-aporte-fe", "goal_contribution", "me", 1, "2026-12-25", "forecast", fixed(300_000n), { goalId: "g-fondo" }),
    oc("r-servicios", "expense", "me", 12, "2026-12-26", "forecast", range(180_000n, 240_000n)),
    oc("r-honorarios", "income", "me", 1, "2026-12-28", "forecast", range(800_000n, 1_200_000n)),
    oc("r-seguro", "expense", "me", 1, "2026-12-28", "forecast", fixed(1_450_000n)),
    oc("r-bono", "income", "me", 1, "2026-12-30", "forecast", fixed(2_000_000n), { certainty: "conditional" }),
    // enero de 2027 (F4)
    oc("r-salario", "income", "me", 13, "2027-01-01", "forecast", fixed(SALARIO)),
    oc("r-gym", "expense", "me", 13, "2027-01-05", "forecast", fixed(150_000n)),
    oc("r-internet", "expense", "me", 13, "2027-01-22", "forecast", fixed(120_000n)),
    oc("r-aporte-fe", "goal_contribution", "me", 2, "2027-01-25", "forecast", fixed(300_000n), { goalId: "g-fondo" }),
    oc("r-servicios", "expense", "me", 13, "2027-01-26", "forecast", range(180_000n, 240_000n)),
  ];
}
function anaVersions(): FlowRuleVersion[] {
  return [
    ...["r-salario", "r-gym", "r-internet", "r-servicios", "r-ingles", "r-prima", "r-aporte-fe", "r-honorarios", "r-seguro"].map(r => ver(r)),
    ver("r-bono", 1, { conditionText: BONUS_CONDITION }),
  ];
}
/** F6 · las cuentas de Ana (P1 de la 010 y tres más; la Billetera con su foto del 2026-11-05, a propósito). */
export function anaAccounts(): FlowAccount[] {
  const [ahorros, , cdt] = P1.items;
  return [
    account("a-ahorros", "Ahorros", "me", "savings", "on_demand", ahorros.amount, ahorros.date),
    account("a-billetera", "Billetera", "me", "cash", "on_demand", 180_000n, "2026-11-05"),
    account("a-fondo", "Fondo de inversión", "me", "investment_fund", "on_demand", 2_400_000n, "2026-12-01"),
    account("a-corriente", "Corriente", "me", "checking", "on_demand", null, null),
    account("a-cdt", "CDT a 180 días", "me", "cdt", "term", cdt.amount, cdt.date, { maturityDate: "2027-01-15" }),
    account("a-pension", "Pensión voluntaria", "me", "voluntary_pension", "restricted", 15_300_000n, "2026-10-15"),
    account("a-acciones", "Acciones", "me", "stocks", null, 1_150_000n, "2026-12-10"),
  ];
}
/** F6b · cuentas de Nosotros (P5 de la 010). */
export function usAccounts(): FlowAccount[] {
  return [
    account("u-efectivo", P5.cash.name, "us", "cash", "on_demand", P5.cash.amount, P5.cash.date, { shares: pct(50, 50) }),
    account("u-cdt", "CDT de los dos", "us", "cdt", "term", 10_000_000n, "2026-12-01", { maturityDate: "2027-06-01", shares: pct(60, 40) }),
  ];
}
/** Metas de Ana: Viaje ($2.000.000 al 20 de diciembre, con los aportes de F5 y F1) y Fondo de emergencia ($2.600.000). */
export function anaGoals(): FlowGoal[] {
  return [
    goal("g-viaje", "me", "travel", [contribution(ANA, 1_000_000n, "2026-06-01"), contribution(ANA, 500_000n, "2026-11-02"), contribution(ANA, 500_000n, "2026-12-02")]),
    goal("g-fondo", "me", "emergency", [contribution(ANA, F8.a.balance, "2026-06-01")]),
  ];
}
/** Meta compartida de emergencia (F8d). */
export function usGoals(): FlowGoal[] {
  return [goal("g-casa", "us", "emergency", [contribution(ANA, 600_000n, "2026-07-01"), contribution(BETO, 400_000n, "2026-07-02")])];
}

// --------------------------------------------------------------------------------------------------------- Mundo de Nosotros
/** F2 · gastos de la pareja en diciembre, con el reparto GUARDADO de quien lee. */
function usMovements(viewer: string): FlowMovement[] {
  const rows: [string, string, bigint, bigint, bigint, { ruleId: string; position: number; occurrenceCount: number | null } | undefined][] = [
    ["u-arriendo", "2026-12-01", 2_400_000n, 1_200_000n, 1_200_000n, { ruleId: "r-arriendo", position: 12, occurrenceCount: null }],
    ["u-mercado", "2026-12-06", 380_001n, 190_001n, 190_000n, undefined],
    ["u-cena", "2026-12-09", 150_000n, 90_000n, 60_000n, undefined],
    ["u-cuota", "2026-12-15", S1.installment, 519_179n, 519_179n, { ruleId: "r-cuota-vivienda", position: 24, occurrenceCount: null }],
  ];
  return rows.map(([id, date, amount, ana, beto, occ]) => mv(id, "expense", "us", date, amount, { viewerShare: viewer === ANA ? ana : beto, occ }));
}
function usOccurrences(o: { housingRule?: "linked" | "ended" | "active" } = {}): FlowOccurrence[] {
  const housing = o.housingRule ?? "linked";
  const out = [
    oc("r-arriendo", "expense", "us", 12, "2026-12-01", "confirmed", fixed(2_400_000n)),
    oc("r-cuota-vivienda", "expense", "us", 24, "2026-12-15", "confirmed", fixed(S1.installment)),
    oc("r-admin", "expense", "us", 12, "2026-12-27", "forecast", fixed(350_000n)),
    oc("r-energia", "expense", "us", 12, "2026-12-29", "forecast", range(140_000n, 190_001n)),
    oc("r-arriendo", "expense", "us", 13, "2027-01-01", "forecast", fixed(2_400_000n)),
    oc("r-admin", "expense", "us", 13, "2027-01-27", "forecast", fixed(350_000n)),
    oc("r-energia", "expense", "us", 13, "2027-01-29", "forecast", range(140_000n, 190_001n)),
  ];
  if (housing !== "ended") out.push(oc("r-cuota-vivienda", "expense", "us", 25, "2027-01-15", "forecast", fixed(S1.installment)));
  return out;
}
function usVersions(): FlowRuleVersion[] {
  return [equal("r-arriendo", BETO), equal("r-cuota-vivienda", BETO), equal("r-admin", ANA), equal("r-energia", ANA)];
}

export type WorldOptions = Partial<{
  /** F3: la recurrencia de la vivienda vinculada (base), desvinculada y terminada, o desvinculada y activa (F3b). */
  housingRule: "linked" | "ended" | "active";
  housingStatus: FlowCredit["status"];
  freeEvents: FlowCreditEvent[];
  extraMovements: FlowMovement[];
  today: string;
  links: GoalLink[];
  essential: EssentialDeclaration[];
  goals: FlowGoal[];
}>;
function credits(o: WorldOptions): FlowCredit[] {
  const ruleId = (o.housingRule ?? "linked") === "linked" ? "r-cuota-vivienda" : null;
  return [freeCredit(o.freeEvents ?? []), housingCredit({ ruleId, status: o.housingStatus })];
}
export const ESSENTIAL: readonly EssentialDeclaration[] = [
  declaration("ess-ana", "me", F8.a.essential, "2026-12-01"),
  declaration("ess-us", "us", F8.d.essential, "2026-12-01"),
];

/** El Yo de Ana en `month`: lo propio y, con `context: "us"`, lo de Nosotros para «tu parte». */
export function anaWorld(month: string, o: WorldOptions = {}): CashFlowInput {
  return {
    context: "me", month, today: o.today ?? CF_TODAY, viewer: ANA, members: MEMBERS,
    movements: [...anaMovements(), ...usMovements(ANA), ...(o.extraMovements ?? [])],
    occurrences: [...anaOccurrences(), ...usOccurrences(o)],
    versions: [...anaVersions(), ...usVersions()],
    credits: credits(o),
    goals: o.goals ?? [...anaGoals(), ...usGoals()],
    accounts: [...anaAccounts(), ...usAccounts()],
    links: o.links ?? [],
    essential: o.essential ?? ESSENTIAL,
    commitments: [],
  };
}
/** Nosotros en `month`, leído por `viewer`: solo lo compartido. */
export function usWorld(month: string, viewer: string = ANA, o: WorldOptions = {}): CashFlowInput {
  return {
    context: "us", month, today: o.today ?? CF_TODAY, viewer, members: MEMBERS,
    movements: [...usMovements(viewer), ...(o.extraMovements ?? [])],
    occurrences: usOccurrences(o),
    versions: usVersions(),
    credits: credits(o).filter(c => c.context === "us"),
    goals: o.goals ?? usGoals(),
    accounts: usAccounts(),
    links: o.links ?? [],
    essential: (o.essential ?? ESSENTIAL).filter(d => d.context === "us"),
    commitments: [],
  };
}
/** El Yo de Beto: lo suyo (vacío aquí) y lo de Nosotros. */
export function betoWorld(month: string, o: WorldOptions = {}): CashFlowInput {
  const us = usWorld(month, BETO, o);
  return { ...us, context: "me", essential: [], goals: us.goals };
}

// ------------------------------------------------------------------------------------------------------------------ F2b
/** «Administración» con la instancia de diciembre fijada en la versión 1 y la versión 2 (60/40, $400.000) desde enero. */
export function f2bWorld(month: string, viewer: string, context: FlowContext = "us"): CashFlowInput {
  const base = context === "us" ? usWorld(month, viewer) : viewer === ANA ? anaWorld(month) : betoWorld(month);
  return {
    ...base,
    occurrences: base.occurrences
      .filter(x => x.ruleId !== "r-admin")
      .concat([
        oc("r-admin", "expense", "us", 12, "2026-12-27", "forecast", fixed(F2B.december.amount), { versionNo: 1 }),
        oc("r-admin", "expense", "us", 13, "2027-01-27", "forecast", fixed(F2B.january.amount), { versionNo: 2 }),
      ]),
    versions: [
      ...base.versions.filter(v => v.ruleId !== "r-admin"),
      ver("r-admin", 1, { payer: ANA, splitMode: "equal" }),
      ver("r-admin", 2, { payer: ANA, splitMode: "percent", splitPercents: { [ANA]: 60, [BETO]: 40 } }),
    ],
  };
}

// ------------------------------------------------------------------------------------------------------------------ F11
export type F11Variant = "a" | "b" | "c" | "d" | "f" | "g";
const CUOTA_INICIAL = 1_500_000n;
const cuotaDate = (k: number) => {
  const idx = 2026 * 12 + (k - 1); // la cuota 1 es enero de 2026
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}-10`;
};
function cuotaInicial(v: F11Variant): CommitmentSource | null {
  if (v === "d") return null;
  const occurrences: FlowOccurrence[] = [];
  for (let k = 1; k <= 24; k++) {
    let state: OccurrenceState = k <= 12 ? "confirmed" : "forecast";
    if (v === "c" && k === 12) state = "pending";
    if (v === "g" && k === 11) state = "pending";
    if (v === "f" && k > 12) state = "outside";
    const second = v === "b" && k >= 13;
    occurrences.push(oc("r-cuota-inicial", "expense", "us", k, cuotaDate(k), state, fixed(second ? 1_600_000n : CUOTA_INICIAL),
      { count: 24, versionNo: second ? 2 : 1, name: "Cuota inicial · Apartamento" }));
  }
  return {
    rule: { ruleId: "r-cuota-inicial", name: "Cuota inicial · Apartamento", kind: "expense", context: "us", unit: "month", endDate: null, occurrenceCount: 24 },
    occurrences,
  };
}
/** F11e · «Matrícula», de Ana: estimada, mensual el día 5, desde el 2026-11-05, 4 cuotas; la 1 y la 2 confirmadas. */
export function matricula(): CommitmentSource {
  const dates = ["2026-11-05", "2026-12-05", "2027-01-05", "2027-02-05"];
  return {
    rule: { ruleId: "r-matricula", name: "Matrícula", kind: "expense", context: "me", unit: "month", endDate: null, occurrenceCount: 4 },
    occurrences: dates.map((d, i) => oc("r-matricula", "expense", "me", i + 1, d, i < 2 ? "confirmed" : "forecast", range(900_000n, 1_100_000n), { count: 4, name: "Matrícula" })),
  };
}
/** F11, fixture independiente: solo estas recurrencias, la misma pareja y el mismo «hoy». */
export function f11World(month: string, viewer: string, context: FlowContext, v: F11Variant = "a"): CashFlowInput {
  const source = cuotaInicial(v);
  const inMonth = source === null ? [] : source.occurrences.filter(x => x.plannedDate.slice(0, 7) === month);
  const confirmedDec = source !== null && v !== "c";
  const movements = confirmedDec
    ? [mv("f11-dic", "expense", "us", "2026-12-10", CUOTA_INICIAL, { viewerShare: 750_000n, occ: { ruleId: "r-cuota-inicial", position: 12, occurrenceCount: 24 } })]
    : [];
  const versions = [ver("r-cuota-inicial", 1, { payer: ANA, splitMode: "equal" })];
  if (v === "b") versions.push(ver("r-cuota-inicial", 2, { payer: ANA, splitMode: "percent", splitPercents: { [ANA]: 60, [BETO]: 40 } }));
  const mat = matricula();
  const matInMonth = context === "me" && viewer === ANA ? mat.occurrences.filter(x => x.plannedDate.slice(0, 7) === month) : [];
  return {
    context, month, today: CF_TODAY, viewer, members: MEMBERS,
    movements, occurrences: [...inMonth, ...matInMonth], versions: [...versions, ver("r-matricula")],
    credits: [], goals: [], accounts: [], links: [], essential: [],
    commitments: [...(source && context === "us" ? [source] : []), ...(context === "me" && viewer === ANA ? [mat] : [])],
  };
}
