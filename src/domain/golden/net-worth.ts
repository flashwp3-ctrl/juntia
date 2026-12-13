// 010 · T001 · Casos sintéticos del patrimonio P1 a P10, con P2b, P4b, P5b y P8b
// (specs/010-cuentas-activos-patrimonio/contracts/casos-sinteticos.md; SC-001). COPIADOS del contrato, SIN recalcularlos:
// los calculó aparte la sesión de documentación de la spec. Si una cifra no coincide al peso con la implementación, gana
// la investigación, no la prueba, y va al gestor (T004). Reexportado desde tests/fixtures/net-worth/cases.ts: vive aquí
// porque las pruebas de dominio no pueden importar de tests/ (regla juntia/domain-imports, maestro §7.2).
//
// TODO ES FICTICIO. Importes en PESOS ENTEROS (bigint), la unidad del dominio (FR-071); la base guarda unidades menores.
// «Hoy» común: 20 de diciembre de 2026 (America/Bogota). Ana entró primero a la pareja; Beto, después; Caro, sola.
// El crédito de P4 y P5 es S1 de la 009 (src/domain/golden/credits.ts), con fechas propias de este contrato.
import { CASE_RATE_EA_MILLIONTHS, S1 } from "./credits";

export const NW_TODAY = "2026-12-20";

/** P1 · Yo, solo cuentas (Ana). `amount: null` es «sin foto». */
export const P1 = {
  items: [
    { name: "Ahorros", itemType: "savings", amount: 3_250_000n, date: "2026-12-18" },
    { name: "Billetera", itemType: "cash", amount: 180_000n, date: "2026-12-01" },
    { name: "CDT a 180 días", itemType: "cdt", amount: 8_000_000n, date: "2026-11-30" },
    { name: "Corriente", itemType: "checking", amount: null, date: null },
  ],
  assets: 11_430_000n, debts: null, net: 11_430_000n,
} as const;

/** P2 · La foto vigente de «Ahorros», en el orden en que se registraron. */
export const P2 = {
  snapshots: [
    { n: 1, date: "2026-11-01", amount: 2_900_000n, voided: false },
    { n: 2, date: "2026-12-10", amount: 3_120_000n, voided: false },
    { n: 3, date: "2026-12-10", amount: 3_050_000n, voided: false },
    { n: 4, date: "2026-12-15", amount: 3_400_000n, voided: true },
    { n: 5, date: "2026-11-20", amount: 9_999_900n, voided: false },
  ],
  current: 3, currentAmount: 3_050_000n,
  /** Si se anula también la 3. */
  afterVoiding3: 2, afterVoiding3Amount: 3_120_000n,
} as const;

/** P2b · «Sin cambio» sobre una foto vieja: el lote entero se rechaza. */
export const P2B = {
  ahorrosSeen: 3_050_000n, billeteraSeen: 180_000n,
  betoNew: 2_700_000n, anaBilleteraNew: 150_000n,
  /** Tras el rechazo rige la de Beto. */
  currentAfterReject: 2_700_000n,
} as const;

/** P3 · Patrimonio neto negativo. */
export const P3 = {
  items: [
    { name: "Ahorros", itemClass: "account", itemType: "savings", amount: 1_200_000n },
    { name: "Tarjeta", itemClass: "liability", itemType: "credit_card", amount: 2_450_000n },
  ],
  assets: 1_200_000n, debts: 2_450_000n, net: -1_250_000n,
} as const;

/** P4 · Nosotros: un bien con su crédito (S1 de la 009, primera cuota el 15 de enero de 2025, día de pago 15). */
export const P4_CREDIT = {
  startKind: "disbursement" as const, startDate: "2024-12-15", principal: S1.principal, rateEaMillionths: CASE_RATE_EA_MILLIONTHS,
  installment: S1.installment, termMonths: S1.termMonths, firstDueDate: "2025-01-15", payDay: 15,
};
export const P4 = {
  items: [
    { name: "Apartamento", itemClass: "asset", itemType: "home", amount: 230_000_000n, date: "2026-08-01" },
    { name: "CDT de los dos", itemClass: "account", itemType: "cdt", amount: 10_000_000n, date: "2026-12-01" },
  ],
  creditBalance: 89_085_668n,
  assets: 240_000_000n, debts: 89_085_668n, net: 150_914_332n,
  /** «Valor menos lo que se debe» del apartamento, estimado. */
  apartmentEquity: 140_914_332n,
} as const;

/** P4b · Crédito pagado o archivado: deudas «ninguna»; con el crédito activo y el CDT archivado, otro resultado. */
export const P4B = {
  paidOrArchived: { assets: 240_000_000n, debts: null, net: 240_000_000n },
  cdtArchived: { assets: 230_000_000n, net: 140_914_332n },
} as const;

/** P5 · Participación y residuos. Porcentajes de Ana y Beto. */
export const P5 = {
  cash: { name: "Efectivo de la casa", itemClass: "account", itemType: "cash", amount: 350_001n, date: "2026-12-19" },
  rows: [
    { name: "Apartamento", value: 230_000_000n, ana: 50, beto: 50, anaPart: 115_000_000n, betoPart: 115_000_000n },
    { name: "CDT de los dos", value: 10_000_000n, ana: 60, beto: 40, anaPart: 6_000_000n, betoPart: 4_000_000n },
    { name: "Efectivo de la casa", value: 350_001n, ana: 50, beto: 50, anaPart: 175_001n, betoPart: 175_000n },
  ],
  credit: { value: 89_085_668n, ana: 60, beto: 40, anaPart: 53_451_401n, betoPart: 35_634_267n },
  us: { assets: 240_350_001n, debts: 89_085_668n, net: 151_264_333n },
  ana: { assets: 121_175_001n, debts: 53_451_401n, net: 67_723_600n },
  beto: { assets: 119_175_000n, debts: 35_634_267n, net: 83_540_733n },
} as const;

/** P5b · Bienes por encima del tope de un gasto: el reparto de patrimonio no falla. */
export const P5B = [
  { name: "Finca", value: 1_234_567_891n, ana: 60, beto: 40, anaPart: 740_740_735n, betoPart: 493_827_156n },
  { name: "Edificio", value: 999_999_999_999n, ana: 50, beto: 50, anaPart: 500_000_000_000n, betoPart: 499_999_999_999n },
] as const;
/** El tope de una foto en unidades menores (data-model.md). */
export const NW_MAX_SNAPSHOT_MINOR = 99_999_999_999_900n;

/** P6 · La vista de Yo de Ana: lo suyo y su parte, sin campo combinado. */
export const P6 = { ownNet: 11_430_000n, shareNet: 67_723_600n, forbiddenCombined: 79_153_600n } as const;

/** P7 · Las metas no suman. */
export const P7 = { goalBalance: 2_000_000n, assets: 11_430_000n } as const;

/** P8 · Inmueble sobre planos (Beto, Yo). */
export const P8 = {
  item: { name: "Apartamento sobre planos", itemClass: "asset", itemType: "off_plan", amount: 42_000_000n, date: "2026-12-05", finalPrice: 310_000_000n },
  assets: 42_000_000n, debts: null, net: 42_000_000n,
} as const;

/** P8b · Lo que falta pagarle a la constructora no es deuda. */
export const P8B = {
  liability: { name: "Saldo constructora", itemClass: "liability", itemType: "other_liability", amount: 268_000_000n, date: "2026-12-05" },
  assets: 42_000_000n, debts: 268_000_000n, net: -226_000_000n,
} as const;

/** P10 · Desactualización por tipo, al 20 de diciembre de 2026. */
export const P10 = {
  rows: [
    { name: "Ahorros", itemType: "savings", threshold: 30, date: "2026-11-20", days: 30, stale: false },
    { name: "Ahorros 2", itemType: "savings", threshold: 30, date: "2026-11-19", days: 31, stale: true },
    { name: "Billetera", itemType: "cash", threshold: 30, date: "2026-11-05", days: 45, stale: true },
    { name: "CDT", itemType: "cdt", threshold: 90, date: "2026-11-30", days: 20, stale: false },
    { name: "Fondo", itemType: "investment_fund", threshold: 90, date: "2026-10-01", days: 80, stale: false, availability: "on_demand" },
    { name: "Tarjeta", itemType: "credit_card", threshold: 30, date: "2026-11-10", days: 40, stale: true },
    { name: "Apartamento", itemType: "home", threshold: 365, date: "2026-08-01", days: 141, stale: false },
    { name: "Carro", itemType: "vehicle", threshold: 365, date: "2025-12-20", days: 365, stale: false },
    { name: "Moto", itemType: "vehicle", threshold: 365, date: "2025-12-19", days: 366, stale: true },
  ],
  staleCount: 4,
} as const;
