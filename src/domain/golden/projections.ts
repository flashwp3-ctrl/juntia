// 012 · T001 · Casos sintéticos de Proyecciones y escenarios E1 a E10, con todas sus variantes
// (specs/012-proyecciones-escenarios/contracts/casos-sinteticos.md; SC-001; ADR-025 V1). Los RESULTADOS ESPERADOS están
// COPIADOS del contrato, SIN recalcularlos: los calculó aparte la sesión de documentación de la spec. Si una cifra no
// coincide al peso con la implementación, gana la investigación, no la prueba, y va al gestor (T004). Las cuentas salen
// de P1 y F6 (./cash-flow, ./net-worth) y los créditos de S1, S2 y S6 de la 009 (./credits).
// Reexportado desde tests/fixtures/projections/cases.ts: vive aquí porque las pruebas de dominio no pueden importar de
// tests/ (regla juntia/domain-imports, maestro §7.2).
//
// TODO ES FICTICIO. Importes en PESOS ENTEROS (bigint). «Hoy» común: 20 de diciembre de 2026 (America/Bogota). Las ENTRADAS
// son la transcripción de los datos del contrato; los identificadores, las posiciones y lo que el contrato no fija los
// elige este archivo. En particular, E5 no da cuentas de Beto y sin punto de partida no habría patrimonio (FR-040): lleva
// una cuenta ficticia de $10.000.000, que no cambia ninguna de las diferencias que el caso afirma.
import type { CreditTerms } from "../credits";
import type { FlowContext, FlowCredit, FlowOccurrence, FlowRuleVersion } from "../cash-flow/types";
import type { Adjustment, BaseAssumptions, ProjectionGoal, ProjectionInput, ProjectionItem, Scenario } from "../projections/types";
import {
  ANA, BETO, CF_TODAY, HOUSING_TERMS, MEMBERS, anaAccounts, anaGoals, contribution, freeCredit, housingCredit, oc, pct,
  usAccounts, ver,
} from "./cash-flow";
import { S1, S6 } from "./credits";

export const PJ_TODAY = CF_TODAY;
export { ANA, BETO, MEMBERS };

// =====================================================================================================================
// Resultados esperados (copiados del contrato). Bandas como [bajo, alto].
// =====================================================================================================================
export type Pair = readonly [bigint, bigint];

export const E1 = {
  startPoint: 5_830_000n, oldest: "2026-11-05", stale: 1, withBalance: 3,
  months: ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04"],
  net: [[1_819_999n, 2_305_000n], [2_123_043n, 2_608_044n], [2_123_043n, 2_608_044n], [2_123_043n, 2_608_044n], [2_123_043n, 2_608_044n]] as readonly Pair[],
  balance: [[7_649_999n, 8_135_000n], [9_773_042n, 10_743_044n], [11_896_085n, 13_351_088n], [14_019_128n, 15_959_132n], [16_142_171n, 18_567_176n]] as readonly Pair[],
  debt: [7_222_230n, 6_944_453n, 6_666_676n, 6_388_899n, 6_111_122n],
  netWorth: [[24_877_769n, 25_362_770n], [27_278_589n, 28_248_591n], [29_679_409n, 31_134_412n], [32_080_229n, 34_020_233n], [34_481_049n, 36_906_054n]] as readonly Pair[],
  earmarked: [4_900_000n, 5_200_000n, 5_500_000n, 5_800_000n, 6_100_000n],
  otherAssets: 24_450_000n,
  outsideBase: 2_000_000n,
  share: {
    onDemand: 175_001n, term: 6_000_000n,
    loan: [85_085_668n, 84_777_601n, 84_466_890n, 84_153_512n, 83_837_444n],
    ana: [42_542_834n, 42_388_801n, 42_233_445n, 42_076_756n, 41_918_722n],
    beto: [42_542_834n, 42_388_800n, 42_233_445n, 42_076_756n, 41_918_722n],
  },
} as const;
export const E1B = { april: [21_342_171n, 22_167_176n] as Pair } as const;
export const E1C = { april: [24_368_892n, 26_668_892n] as Pair } as const;
export const E1D = { april: [17_342_171n, 19_767_176n] as Pair, over: 1_200_000n } as const;
export const E1E = { december: [7_499_999n, 7_985_000n] as Pair, april: [15_992_171n, 18_417_176n] as Pair } as const;
export const E1F = { april: [17_542_171n, 19_967_176n] as Pair, gymApril: [16_342_171n, 18_767_176n] as Pair } as const;
export const E1G = { otherAccounts: 24_450_000n, debtApril: 6_111_122n, earmarkedApril: 6_100_000n } as const;
export const E2 = { february: [5_096_085n, 6_551_088n] as Pair, april: [9_342_171n, 11_767_176n] as Pair, lower: 6_800_000n } as const;
export const E2B = { april: [11_042_171n, 13_467_176n] as Pair, lower: 5_100_000n, after: 1 } as const;
export const E3 = {
  net: [[2_123_043n, 2_608_044n], [-4_076_957n, -3_591_956n], [-4_076_957n, -3_591_956n], [-4_076_957n, -3_591_956n]] as readonly Pair[],
  balance: [[9_773_042n, 10_743_044n], [5_696_085n, 7_151_088n], [1_619_128n, 3_559_132n], [-2_457_829n, -32_824n]] as readonly Pair[],
  negativeMonth: "2027-04",
} as const;
export const E4 = {
  december: [9_649_999n, 10_135_000n] as Pair, march: [20_319_128n, 22_259_132n] as Pair, april: [26_742_171n, 29_167_176n] as Pair,
  over: 10_600_000n,
} as const;
export const E5 = {
  end: "2031-12",
  base: { loan: 67_719_740n, interest: 40_935_552n, endsOn: "2039-12", lastN: 180 },
  pay: { loan: 61_040_009n, interest: 38_255_821n, endsOn: "2038-11", lastN: 167, netWorthOver: 2_679_731n },
  invest: { value: 6_154_457n, netWorthOver: 2_154_457n, first: [4_028_829n, 4_057_866n, 4_087_112n], rateE18: 7_207_323_316_136_690n },
  balanceOver: -4_000_000n,
  installment: 1_038_358n,
} as const;
export const E5B = { value: 4_000_000n, netWorthOver: 0n } as const;
export const E5C = {
  installment: 991_735n, saving: 46_623n, loan: 64_679_091n, interest: 39_097_523n, balanceOver: -1_202_620n, netWorthOver: 1_838_029n,
  endsOn: "2039-12", lastN: 180, lastPayment: 991_701n,
} as const;
export const E5D = {
  rows: [
    { n: 25, date: "2027-01-15", payment: 1_038_358n, extra: 2_000_000n, balanceAfter: 86_811_933n },
    { n: 26, date: "2027-02-15", payment: 1_038_358n, extra: 2_000_000n, balanceAfter: 84_518_682n },
    { n: 57, date: "2029-09-15", payment: 1_038_358n, extra: 2_000_000n, balanceAfter: 2_772_468n },
    { n: 58, date: "2029-10-15", payment: 1_038_358n, extra: 1_757_906n, balanceAfter: 0n },
  ],
  paidOff: "2029-10", suppressedAfterPayoff: 26, interest: 13_976_410n, balanceOver: -40_760_598n, netWorthOver: 26_959_142n,
} as const;
export const E5E = { requested: 8_000_000n, applied: 6_944_453n, balanceOver: -6_111_122n } as const;
export const E6 = {
  months: ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08"],
  property: [30_000_000n, 31_640_000n, 33_280_000n, 34_920_000n, 36_560_000n, 38_200_000n, 39_840_000n, 39_840_000n, 39_840_000n],
  netWorth: [40_350_001n, 41_990_001n, 43_630_001n, 45_270_001n, 46_910_001n, 48_550_001n, 50_190_001n, 50_190_001n, 50_190_001n],
  commitment: [null, 1_640_000n, 1_640_000n, 1_640_000n, 1_640_000n, 1_640_000n, 1_640_000n, null, null],
  partEach: 820_000n,
  delivery: {
    july: 60_350_001n, august: 60_569_489n, installment: 2_117_247n, firstInterest: 1_897_759n, firstPrincipal: 219_488n,
    firstBalance: 199_780_512n, lastInstallment: 2_116_986n, rateE18: 9_488_792_934_582_974n, augustOverBase: 10_379_488n,
    partAna: 1_058_624n, partBeto: 1_058_623n,
  },
} as const;
export const E6B = { property: 30_000_000n, netWorth: 40_350_001n, unmarked: 6 } as const;
export const E6C = { rateE18: 4_867_550_565_343_037n, augustGain: 1_216_887n, augustValue: 251_216_887n, augustNetWorth: 61_786_376n } as const;
export const E7 = {
  viaje: { month: "2027-06", balance: 6_800_000n }, fondo: { month: "2028-12", balance: 10_100_000n }, boda: { month: "2030-04", balance: 20_000_000n },
  aprilEarmarked: 11_300_000n, aprilLowNoSalary: -2_457_829n,
} as const;
export const E7C = { fondo: 6_500_000n, boda: 6_000_000n } as const;
export const E8 = { march: [15_569_128n, 17_509_132n] as Pair, marchOver: 1_550_000n, april: [17_442_171n, 19_867_176n] as Pair, aprilOver: 1_300_000n } as const;
export const E9B = {
  months: ["2027-01", "2027-02", "2027-04"],
  loan: [82_777_601n, 82_449_724n, 81_785_503n],
  mine: [41_388_801n, 41_224_862n, 40_892_752n],
  baseLoan: [84_777_601n, 84_466_890n, 83_837_444n],
  baseMine: [42_388_801n, 42_233_445n, 41_918_722n],
  contributed: 2_000_000n, shareDropJanuary: 1_000_000n, lastN: 160, sharedInstallment: 519_179n,
} as const;

// =====================================================================================================================
// Constructores de las entradas.
// =====================================================================================================================
const fixed = (amount: bigint) => ({ kind: "fixed", amount }) as const;
const range = (min: bigint, max: bigint) => ({ kind: "range", min, max }) as const;

const pad = (n: number) => String(n).padStart(2, "0");
/** Fechas del día `day` de cada mes de 2027-01 en adelante, hasta 2032-02 (cubre los 60 meses). */
function monthsFrom2027(day: number, count = 62): string[] {
  return [...Array(count)].map((_, i) => `${2027 + Math.floor(i / 12)}-${pad((i % 12) + 1)}-${pad(day)}`);
}
function monthly(ruleId: string, kind: FlowOccurrence["kind"], context: FlowContext, day: number, amount: FlowOccurrence["amount"],
  firstPosition: number, o: Partial<{ goalId: string }> = {}): FlowOccurrence[] {
  return monthsFrom2027(day).map((date, i) => oc(ruleId, kind, context, firstPosition + i, date, "forecast", amount, o));
}

const SALARIO = fixed(6_200_000n);
/** Las instancias de Ana en Yo. `gymDecember` es E1e: el Gimnasio del 5 de diciembre sigue sin resolver. */
function anaOccurrences(o: { gymDecember?: "pending" | "confirmed"; gymEnded?: boolean } = {}): FlowOccurrence[] {
  return [
    oc("r-salario", "income", "me", 12, "2026-12-01", "confirmed", SALARIO),
    oc("r-gym", "expense", "me", 12, "2026-12-05", o.gymDecember ?? "confirmed", fixed(150_000n)),
    oc("r-ingles", "expense", "me", 1, "2026-12-18", "skipped", fixed(200_000n)),
    oc("r-prima", "income", "me", 2, "2026-12-20", "pending", fixed(3_100_000n)),
    oc("r-internet", "expense", "me", 12, "2026-12-22", "forecast", fixed(120_000n)),
    oc("r-aporte-fe", "goal_contribution", "me", 1, "2026-12-25", "forecast", fixed(300_000n), { goalId: "g-fondo" }),
    oc("r-servicios", "expense", "me", 12, "2026-12-26", "forecast", range(180_000n, 240_000n)),
    oc("r-honorarios", "income", "me", 1, "2026-12-28", "forecast", range(800_000n, 1_200_000n)),
    oc("r-seguro", "expense", "me", 1, "2026-12-28", "forecast", fixed(1_450_000n)),
    oc("r-bono", "income", "me", 1, "2026-12-30", "forecast", fixed(2_000_000n), { certainty: "conditional" }),
    ...monthly("r-salario", "income", "me", 1, SALARIO, 13),
    ...(o.gymEnded ? [] : monthly("r-gym", "expense", "me", 5, fixed(150_000n), 13)),
    ...monthly("r-internet", "expense", "me", 22, fixed(120_000n), 13),
    ...monthly("r-aporte-fe", "goal_contribution", "me", 25, fixed(300_000n), 2, { goalId: "g-fondo" }),
    ...monthly("r-servicios", "expense", "me", 26, range(180_000n, 240_000n), 13),
    // La prima es semestral y el seguro, anual.
    ...["2027-06-20", "2027-12-20"].map((d, i) => oc("r-prima", "income", "me", 3 + i, d, "forecast", fixed(3_100_000n))),
    oc("r-seguro", "expense", "me", 2, "2027-12-28", "forecast", fixed(1_450_000n)),
  ];
}
function anaVersions(): FlowRuleVersion[] {
  return [
    ...["r-salario", "r-gym", "r-internet", "r-servicios", "r-ingles", "r-prima", "r-aporte-fe", "r-honorarios", "r-seguro"].map(r => ver(r)),
    ver("r-bono", 1, { conditionText: "si se cumple la meta del trimestre" }),
  ];
}
function sharedOccurrences(): FlowOccurrence[] {
  return [
    oc("r-arriendo", "expense", "us", 12, "2026-12-01", "confirmed", fixed(2_400_000n)),
    oc("r-cuota-vivienda", "expense", "us", 24, "2026-12-15", "confirmed", fixed(S1.installment)),
    oc("r-admin", "expense", "us", 12, "2026-12-27", "forecast", fixed(350_000n)),
    oc("r-energia", "expense", "us", 12, "2026-12-29", "forecast", range(140_000n, 190_001n)),
    ...monthly("r-arriendo", "expense", "us", 1, fixed(2_400_000n), 13),
    ...monthly("r-cuota-vivienda", "expense", "us", 15, fixed(S1.installment), 25),
    ...monthly("r-admin", "expense", "us", 27, fixed(350_000n), 13),
    ...monthly("r-energia", "expense", "us", 29, range(140_000n, 190_001n), 13),
  ];
}
const equal = (ruleId: string, payer: string) => ver(ruleId, 1, { payer, splitMode: "equal" });
const sharedVersions = () => [equal("r-arriendo", BETO), equal("r-cuota-vivienda", BETO), equal("r-admin", ANA), equal("r-energia", ANA)];

type Accounts = ReturnType<typeof anaAccounts>;
const asItems = (accounts: Accounts): ProjectionItem[] => accounts.map(a => ({
  id: a.id, context: a.context, name: a.name, itemClass: "account", itemType: a.itemType, availability: a.availability,
  status: a.status, snapshots: a.snapshots, shares: a.shares,
}));

export function pjGoals(): ProjectionGoal[] {
  const [viaje, fondo] = anaGoals();
  return [{ ...viaje!, name: "Viaje", target: 6_800_000n }, { ...fondo!, name: "Fondo de emergencia", target: 10_000_000n }];
}
export const ANA_ASSUMPTIONS: BaseAssumptions = {
  startGroups: ["on_demand"], otherExpenses: { kind: "range", min: 900_000n, max: 1_300_000n }, includePartnerShare: true,
  defaultHorizonMonths: 12,
};

export type AnaOptions = Partial<{
  otherExpenses: BaseAssumptions["otherExpenses"];
  includePartnerShare: boolean;
  gymDecember: "pending" | "confirmed";
  gymEnded: boolean;
  /** E1g: las cuentas «a la vista», todas sin saldo. */
  noStart: boolean;
  today: string;
}>;
/** E1 · lo de Ana (Yo) y lo de Nosotros, que en Yo alimenta «tu parte». */
export function anaWorld(o: AnaOptions = {}): ProjectionInput {
  const items = [...asItems(anaAccounts()), ...asItems(usAccounts())]
    .map(i => (o.noStart && i.context === "me" && i.availability === "on_demand" ? { ...i, snapshots: [] } : i));
  return {
    today: o.today ?? PJ_TODAY, viewer: ANA, members: MEMBERS,
    occurrences: [...anaOccurrences(o), ...sharedOccurrences()],
    versions: [...anaVersions(), ...sharedVersions()],
    credits: [freeCredit(), housingCredit()],
    goals: pjGoals(),
    items,
    assumptions: {
      me: { ...ANA_ASSUMPTIONS, otherExpenses: o.otherExpenses ?? ANA_ASSUMPTIONS.otherExpenses, includePartnerShare: o.includePartnerShare ?? true },
    },
    marks: [],
    commitments: [],
  };
}
/** E9 · el mismo mundo sin nada privado de Ana. */
export function withoutPrivate(input: ProjectionInput): ProjectionInput {
  return {
    ...input,
    occurrences: input.occurrences.filter(x => x.context === "us"),
    versions: input.versions.filter(v => sharedVersions().some(s => s.ruleId === v.ruleId) || v.ruleId === "r-constructora"),
    credits: input.credits.filter(c => c.context === "us"),
    goals: input.goals.filter(g => g.context === "us"),
    items: input.items.filter(i => i.context === "us"),
    assumptions: { us: input.assumptions.us },
  };
}

// ----------------------------------------------------------------------------------------------------------- Beto (E5)
/** S1 de la 009 como crédito de Yo de Beto, con la primera cuota el 2025-01-15. */
export const BETO_TERMS: CreditTerms = HOUSING_TERMS;
export const BETO_CREDIT: FlowCredit = {
  id: "cr-beto", context: "me", name: "Crédito de Beto", status: "active", terms: BETO_TERMS, events: [], recurringRuleId: null, shares: null,
};
/** `linked` es E5c y E5d: la recurrencia «Cuota del crédito», fija, día 15. */
export function betoWorld(o: { linked?: boolean } = {}): ProjectionInput {
  const rule = "r-cuota-beto";
  return {
    today: PJ_TODAY, viewer: BETO, members: MEMBERS,
    occurrences: o.linked ? [
      oc(rule, "expense", "me", 24, "2026-12-15", "confirmed", fixed(S1.installment)),
      ...monthly(rule, "expense", "me", 15, fixed(S1.installment), 25),
    ] : [],
    versions: o.linked ? [ver(rule)] : [],
    credits: [{ ...BETO_CREDIT, recurringRuleId: o.linked ? rule : null }],
    goals: [],
    items: [{
      id: "a-beto", context: "me", name: "Ahorros", itemClass: "account", itemType: "savings", availability: "on_demand",
      status: "active", snapshots: [{ id: "s-beto", asOfDate: "2026-12-18", createdAt: "2026-12-18T10:00:00.000000Z", amount: 10_000_000n, voided: false }], shares: null,
    }],
    assumptions: { me: { startGroups: ["on_demand"], otherExpenses: { kind: "none" }, includePartnerShare: true, defaultHorizonMonths: 60 } },
    marks: [],
    commitments: [],
  };
}

// ------------------------------------------------------------------------------------------- Inmueble sobre planos (E6)
export const PROPERTY_ID = "i-planos";
export function planosWorld(o: { marked?: boolean } = {}): ProjectionInput {
  const rule = "r-constructora";
  // La cuota 18 (2026-12-05) está confirmada; quedan 6 sin resolver, de enero a junio de 2027 (la 24 y última).
  const open = monthsFrom2027(5, 6).map((d, i) => oc(rule, "expense", "us", 19 + i, d, "forecast", fixed(1_640_000n), { count: 24 }));
  const occurrences = [oc(rule, "expense", "us", 18, "2026-12-05", "confirmed", fixed(1_640_000n), { count: 24, name: "Cuota inicial constructora" }),
    ...open.map(x => ({ ...x, name: "Cuota inicial constructora" }))];
  return {
    today: PJ_TODAY, viewer: ANA, members: MEMBERS,
    occurrences,
    versions: [equal(rule, ANA)],
    credits: [],
    goals: [],
    items: [
      ...asItems(usAccounts()),
      {
        id: PROPERTY_ID, context: "us", name: "Apartamento sobre planos", itemClass: "asset", itemType: "off_plan", availability: null,
        status: "active", snapshots: [{ id: "s-planos", asOfDate: "2026-12-06", createdAt: "2026-12-06T10:00:00.000000Z", amount: 30_000_000n, voided: false }],
        shares: pct(50, 50),
      },
    ],
    assumptions: {},
    marks: o.marked === false ? [] : [{ ruleId: rule, itemId: PROPERTY_ID }],
    commitments: [{
      rule: { ruleId: rule, name: "Cuota inicial constructora", kind: "expense", context: "us", unit: "month", endDate: null, occurrenceCount: 24 },
      occurrences,
    }],
  };
}

// ---------------------------------------------------------------------------------------------------------- Escenarios
export const scenario = (name: string, horizonMonths: number, adjustments: Adjustment[], context: FlowContext = "me"): Scenario =>
  ({ id: `sc-${name}`, context, name, horizonMonths, adjustments: adjustments.map((a, i) => ({ ...a, position: i + 1 })) });

const base = (id: string) => ({ id, position: 1 });

export const ADJ = {
  lessOther: { ...base("x-menos"), kind: "base_override", otherExpenses: { kind: "range", min: 600_000n, max: 1_000_000n }, includePartnerShare: null, startsOn: "2027-01-01" },
  lessOtherMarch: { ...base("x-menos-marzo"), kind: "base_override", otherExpenses: { kind: "range", min: 500_000n, max: 900_000n }, includePartnerShare: null, startsOn: "2027-03-01" },
  gym200: { ...base("x-gym"), kind: "expense_monthly", ruleId: "r-gym", label: null, amount: { kind: "fixed", amount: 200_000n }, startsOn: "2027-01-01", endsOn: null, installments: null, shareFirstMemberBp: null },
  gymRemoveMarch: { ...base("x-gym-quitar"), kind: "expense_monthly", ruleId: "r-gym", label: null, amount: { kind: "fixed", amount: 0n }, startsOn: "2027-03-01", endsOn: null, installments: null, shareFirstMemberBp: null },
  trip: { ...base("x-viaje"), kind: "expense_once", label: "Viaje", amount: 6_800_000n, startsOn: "2027-02-10", installments: null, shareFirstMemberBp: null },
  tripInstallments: { ...base("x-viaje-4"), kind: "expense_once", label: "Viaje", amount: 6_800_000n, startsOn: "2027-02-10", installments: 4, shareFirstMemberBp: null },
  noSalary: { ...base("x-sin-salario"), kind: "income_change", ruleId: "r-salario", amount: 0n, startsOn: "2027-02-01", endsOn: null },
  secondIncome: { ...base("x-ingreso"), kind: "income_new", label: "Segundo ingreso", amount: { kind: "fixed", amount: 4_300_000n }, frequency: "monthly", startsOn: "2027-03-15", endsOn: null, installments: null },
  bonus: { ...base("x-bono"), kind: "income_include_conditional", ruleId: "r-bono", amount: null, startsOn: "2026-12-30", endsOn: null },
  payTerm: { ...base("x-abono"), kind: "credit_extra_payment", creditId: "cr-beto", amount: 4_000_000n, frequency: "once", creditMode: "term", startsOn: "2026-12-21" },
  payInstallment: { ...base("x-abono-cuota"), kind: "credit_extra_payment", creditId: "cr-beto", amount: 4_000_000n, frequency: "once", creditMode: "payment", startsOn: "2026-12-21" },
  payMonthly: { ...base("x-abono-mensual"), kind: "credit_extra_payment", creditId: "cr-beto", amount: 2_000_000n, frequency: "monthly", creditMode: "term", startsOn: "2027-01-15" },
  payTooMuch: { ...base("x-abono-s6"), kind: "credit_extra_payment", creditId: "cr-libre", amount: 8_000_000n, frequency: "once", creditMode: "term", startsOn: "2027-01-20" },
  invest: { ...base("x-invertir"), kind: "invest", amount: 4_000_000n, startsOn: "2026-12-21", rateEaMillionths: 90_000 },
  investNoRate: { ...base("x-invertir-0"), kind: "invest", amount: 4_000_000n, startsOn: "2026-12-21", rateEaMillionths: null },
  delivered: { ...base("x-entregado"), kind: "asset_value", itemId: PROPERTY_ID, label: null, amount: 250_000_000n, startsOn: "2027-07-01", rateEaMillionths: null },
  deliveredRate: { ...base("x-entregado-6"), kind: "asset_value", itemId: PROPERTY_ID, label: null, amount: 250_000_000n, startsOn: "2027-07-01", rateEaMillionths: 60_000 },
  mortgage: { ...base("x-hipoteca"), kind: "credit_hypothetical", label: "Crédito de entrega", amount: 200_000_000n, rateEaMillionths: 120_000, installments: 240, startsOn: "2027-08-15", shareFirstMemberBp: 5000 },
  toTrip: { ...base("x-aporte-viaje"), kind: "goal_contribution", goalId: "g-viaje", label: null, goalTarget: null, amount: 800_000n, frequency: "monthly", startsOn: "2027-01-02", endsOn: null, installments: 6 },
  wedding: { ...base("x-boda"), kind: "goal_contribution", goalId: null, label: "Boda", goalTarget: 20_000_000n, amount: 500_000n, frequency: "monthly", startsOn: "2027-01-02", endsOn: null, installments: null },
  rentMarch: { ...base("x-arriendo-1"), kind: "income_new", label: "Arriendo", amount: { kind: "fixed", amount: 1_800_000n }, frequency: "monthly", startsOn: "2027-03-05", endsOn: "2027-03-31", installments: null },
  rentMay: { ...base("x-arriendo-2"), kind: "income_new", label: "Arriendo", amount: { kind: "fixed", amount: 1_800_000n }, frequency: "monthly", startsOn: "2027-05-05", endsOn: null, installments: null },
  administration: { ...base("x-administracion"), kind: "expense_monthly", ruleId: null, label: "Administración del apartamento", amount: { kind: "fixed", amount: 250_000n }, startsOn: "2027-03-05", endsOn: null, installments: null, shareFirstMemberBp: null },
  payHousing: { ...base("x-abono-vivienda"), kind: "credit_extra_payment", creditId: "cr-vivienda", amount: 2_000_000n, frequency: "once", creditMode: "term", startsOn: "2027-01-20" },
} as const satisfies Record<string, Adjustment>;

export { S6, contribution };
