// 009 · T001 · Casos sintéticos de amortización S1 a S8 (specs/009-creditos-deudas/contracts/casos-sinteticos.md; 28.15,
// clase 1; ADR-022, «Evidencia»). COPIADOS del contrato, SIN recalcularlos: los calculó el gestor aparte, con un script de
// referencia fuera del repo. Si una cifra no coincide al peso con la implementación, gana la investigación, no la prueba
// (es el algoritmo y va al gestor, T004). Reexportado desde tests/fixtures/credits/cases.ts: vive aquí porque las pruebas
// de dominio no pueden importar de tests/ (regla juntia/domain-imports, maestro §7.2), como los demás datasets.
//
// TODO ES FICTICIO. Importes en PESOS ENTEROS (bigint); la base guarda unidades menores (× 100, ADR-002). Las fechas las
// elige este archivo (el contrato numera cuotas, no fija fechas): desembolso el 10 de enero de 2010, día de pago 10,
// primera cuota el 10 de febrero de 2010, así la cuota k vence el 10 del mes 2010-02 + (k − 1). Todas quedan en el pasado,
// para que la base acepte los abonos sin fecha futura.

export const CASE_RATE_EA_MILLIONTHS = 108_000; // 10,8 % E.A., S1 a S5 y S7, S8
/** Mensual de referencia del contrato, truncada a 30 decimales (texto, sin recalcular). */
export const CASE_RATE_MONTHLY_REF_30 = "0.008583006947708344005213549339";

export const CASE_START_DATE = "2010-01-10";
export const CASE_FIRST_DUE_DATE = "2010-02-10";
export const CASE_PAY_DAY = 10;

/** Fecha de vencimiento de la cuota k de los casos (día 10, nunca se recorta). */
export function caseDueDate(k: number): string {
  const month0 = 1 + (k - 1); // 2010-02 es el mes 1 desde enero de 2010
  const year = 2010 + Math.floor(month0 / 12);
  const month = (month0 % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}-10`;
}
/** El día siguiente al vencimiento de la cuota k (para un abono «un día después»). */
export function caseDayAfterDue(k: number): string {
  return caseDueDate(k).slice(0, 8) + "11";
}

export type CaseRow = Readonly<{ n: number; interest: bigint; principal: bigint; payment: bigint; balanceAfter: bigint }>;

// ---------------------------------------------------------------- S1 · Desembolso sin abonos
export const S1 = {
  principal: 95_000_000n,
  termMonths: 180,
  installment: 1_038_358n, // cuota del banco = teórica redondeada al peso
  rows: [
    { n: 1, interest: 815_386n, principal: 222_972n, payment: 1_038_358n, balanceAfter: 94_777_028n },
    { n: 2, interest: 813_472n, principal: 224_886n, payment: 1_038_358n, balanceAfter: 94_552_142n },
    { n: 24, interest: 766_952n, principal: 271_406n, payment: 1_038_358n, balanceAfter: 89_085_668n },
    { n: 25, interest: 764_623n, principal: 273_735n, payment: 1_038_358n, balanceAfter: 88_811_933n },
    { n: 179, interest: 17_597n, principal: 1_020_761n, payment: 1_038_358n, balanceAfter: 1_029_451n },
    { n: 180, interest: 8_836n, principal: 1_029_451n, payment: 1_038_287n, balanceAfter: 0n },
  ] as readonly CaseRow[],
  count: 180,
  totalInterest: 91_904_369n,
  totalPrincipal: 95_000_000n,
} as const;

// ---------------------------------------------------------------- S2 · abono de $4.000.000 tras la cuota 24, «plazo»
export const S2 = {
  prepayment: { afterInstallment: 24, amount: 4_000_000n, mode: "term" as const },
  balanceAfterPrepayment: 85_085_668n,
  rows: [
    { n: 24, interest: 766_952n, principal: 271_406n, payment: 1_038_358n, balanceAfter: 89_085_668n },
    { n: 25, interest: 730_291n, principal: 308_067n, payment: 1_038_358n, balanceAfter: 84_777_601n },
    { n: 166, interest: 10_371n, principal: 1_027_987n, payment: 1_038_358n, balanceAfter: 180_351n },
    { n: 167, interest: 1_548n, principal: 180_351n, payment: 181_899n, balanceAfter: 0n },
  ] as readonly CaseRow[],
  count: 167,
  totalInterest: 81_549_327n,
  interestSavedVsS1: 10_355_042n,
  installmentsPrincipal: 91_000_000n,
} as const;

// ---------------------------------------------------------------- S3 · el mismo abono, «cuota»
export const S3 = {
  prepayment: { afterInstallment: 24, amount: 4_000_000n, mode: "installment" as const },
  newInstallment: 991_735n, // sobre $85.085.668 y 156 cuotas
  rows: [
    { n: 25, interest: 730_291n, principal: 261_444n, payment: 991_735n, balanceAfter: 84_824_224n },
    { n: 26, interest: 728_047n, principal: 263_688n, payment: 991_735n, balanceAfter: 84_560_536n },
    { n: 179, interest: 16_807n, principal: 974_928n, payment: 991_735n, balanceAfter: 983_262n },
    { n: 180, interest: 8_439n, principal: 983_262n, payment: 991_701n, balanceAfter: 0n },
  ] as readonly CaseRow[],
  count: 180,
  totalInterest: 88_631_218n,
  interestSavedVsS1: 3_273_151n,
} as const;

// ---------------------------------------------------------------- S4 · Seguros que cambian
export const S4 = {
  insuranceInitial: 85_000n, // desde la cuota 1
  installment: 1_123_358n, // = 1.038.358 + 85.000
  changeFromInstallment: 13,
  insuranceNew: 92_000n,
  /** S4a: además, un evento de cuota del banco de $1.130.358; la tabla de capital e interés es idéntica a S1. */
  a: { bankInstallment: 1_130_358n, totalInsurance: 16_476_000n },
  /** S4b: sin evento de cuota; la parte de capital e interés baja a $1.031.358. */
  b: {
    installmentCi: 1_031_358n,
    rows: [
      { n: 24, interest: 767_642n, principal: 263_716n, payment: 1_031_358n, balanceAfter: 89_173_746n },
      { n: 180, interest: 31_006n, principal: 3_612_502n, payment: 3_643_508n, balanceAfter: 0n },
    ] as readonly CaseRow[],
    totalInterest: 93_340_590n,
    warns: true,
  },
} as const;

// ---------------------------------------------------------------- S5 · Punto de partida
export const S5 = {
  balance: 60_000_000n,
  remaining: 96,
  installment: 919_990n, // la teórica
  rows: [
    { n: 1, interest: 514_980n, principal: 405_010n, payment: 919_990n, balanceAfter: 59_594_990n },
    { n: 95, interest: 15_591n, principal: 904_399n, payment: 919_990n, balanceAfter: 912_094n },
    { n: 96, interest: 7_829n, principal: 912_094n, payment: 919_923n, balanceAfter: 0n },
  ] as readonly CaseRow[],
  totalInterest: 28_318_973n,
} as const;

// ---------------------------------------------------------------- S6 · Tasa 0
export const S6 = {
  principal: 10_000_000n,
  termMonths: 36,
  installment: 277_777n, // ⌊P / n⌋ (R2)
  lastPayment: 277_805n,
  totalInterest: 0n,
} as const;

// ---------------------------------------------------------------- S7 · Ancla a mitad de vida
export const S7 = {
  anchorAfterInstallment: 60,
  calculatedBalanceAt60: 77_596_277n,
  anchorBalance: 80_000_000n,
  anchorRemaining: 120,
  theoreticalAfterAnchor: 1_070_523n,
  warns: true,
  rows: [
    { n: 60, interest: 669_178n, principal: 369_180n, payment: 1_038_358n, balanceAfter: 77_596_277n },
    { n: 61, interest: 686_641n, principal: 351_717n, payment: 1_038_358n, balanceAfter: 79_648_283n },
    { n: 62, interest: 683_622n, principal: 354_736n, payment: 1_038_358n, balanceAfter: 79_293_547n },
    { n: 179, interest: 74_156n, principal: 964_202n, payment: 1_038_358n, balanceAfter: 7_675_615n },
    { n: 180, interest: 65_880n, principal: 7_675_615n, payment: 7_741_495n, balanceAfter: 0n },
  ] as readonly CaseRow[],
  anchorDifference: 2_403_723n,
  principalSinceAnchor: 80_000_000n,
} as const;

// ---------------------------------------------------------------- S8 · Abono mensual
export const S8 = {
  monthly: { fromInstallment: 24, amount: 300_000n, mode: "term" as const },
  rows: [
    { n: 25, interest: 762_048n, principal: 276_310n, payment: 1_038_358n, balanceAfter: 88_509_358n },
    { n: 122, interest: 18_018n, principal: 1_020_340n, payment: 1_038_358n, balanceAfter: 1_078_889n },
    { n: 123, interest: 6_685n, principal: 778_889n, payment: 785_574n, balanceAfter: 0n },
  ] as readonly CaseRow[],
  count: 123,
  prepaymentCount: 99,
  prepaymentTotal: 29_700_000n,
  totalInterest: 62_165_250n,
  interestSavedVsS1: 29_739_119n,
} as const;

// ---------------------------------------------------------------- S9 · «Cuota» después de «plazo» (corrección de PR B)
// S1, un abono de $4.000.000 «plazo» con la fecha de la cuota 24 (S2) y otro de $3.000.000 «cuota» con la fecha de la
// cuota 36, cada uno después de su cuota: la cuota se recalcula sobre las cuotas que le quedan a la tabla VIGENTE (la de
// S2, 167 − 36 = 131), no sobre las del plazo original (180 − 36 = 144, que daba $948.248, 180 cuotas y un «ahorro»
// frente a S2 de −$4.379.396). Cifras del gestor, con un motor independiente que reproduce S1 y S2 al peso.
export const S9 = {
  prepayments: [
    { afterInstallment: 24, amount: 4_000_000n, mode: "term" as const },
    { afterInstallment: 36, amount: 3_000_000n, mode: "installment" as const },
  ],
  expected: {
    remainingAtPrepayment: 131,
    newInstallment: 996_569n,
    rows: [
      { n: 24, interest: 766_952n, principal: 271_406n, payment: 1_038_358n, balanceAfter: 89_085_668n },
      { n: 25, interest: 730_291n, principal: 308_067n, payment: 1_038_358n, balanceAfter: 84_777_601n },
      { n: 36, interest: 699_924n, principal: 338_434n, payment: 1_038_358n, balanceAfter: 81_209_257n },
      { n: 37, interest: 671_271n, principal: 325_298n, payment: 996_569n, balanceAfter: 77_883_959n },
      { n: 38, interest: 668_479n, principal: 328_090n, payment: 996_569n, balanceAfter: 77_555_869n },
      { n: 166, interest: 16_889n, principal: 979_680n, payment: 996_569n, balanceAfter: 988_024n },
      { n: 167, interest: 8_480n, principal: 988_024n, payment: 996_504n, balanceAfter: 0n },
    ] as readonly CaseRow[],
    balanceAfterSecondPrepayment: 78_209_257n,
    count: 167,
    totalInterest: 79_931_362n,
    interestSavedVsS1: 11_973_007n,
    interestSavedVsS2: 1_617_965n,
    principalAmortized: 88_000_000n,
  },
} as const;

// ---------------------------------------------------------------- Validación sobre la tabla completa (FR-034)
export const FULL_TABLE = {
  /** Sobre S1: un abono que salda el crédito tras la cuota 30, por el saldo en esa fecha. */
  payoffAfterInstallment: 30,
  payoffAmount: 87_407_609n,
  /** Después, un abono con fecha pasada de $4.000.000 tras la cuota 24 se rechaza. */
  backdated: { afterInstallment: 24, amount: 4_000_000n },
} as const;

// ---------------------------------------------------------------- Barrido de V1 (referencia truncada a 30 decimales)
export const RATE_SWEEP_REF_30: readonly Readonly<{ eaMillionths: number; monthly30: string }>[] = [
  { eaMillionths: 0, monthly30: "0" },
  { eaMillionths: 1, monthly30: "0.000000083333295138913290877268" },
  { eaMillionths: 250_000, monthly30: "0.018769265121506027331890710787" },
  { eaMillionths: 1_000_000, monthly30: "0.059463094359295264561825294946" },
];

// ---------------------------------------------------------------- Tolerancia del aviso (ADR-022 §3.7)
export const WARNING = {
  s1Tolerance: 519n,
  noWarnBankInstallment: 1_038_800n,
  warnBankInstallment: 1_039_000n,
} as const;
