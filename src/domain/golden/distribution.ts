// 008 · T023 · Dataset fijo de la Distribución mensual (specs/008-presupuesto-integral/contracts/dataset.md: DS-1 a DS-8
// y DS-10; SC-002; R20). Reexportado desde tests/fixtures/distribution/dataset.ts: el contenido vive aquí porque las
// pruebas de dominio no pueden importar de tests/ (regla juntia/domain-imports, maestro §7.2), igual que el de la 006 y
// el de la 007. Lo comparten el dominio (tabla de casos) y la integración (siembra por las funciones públicas).
//
// Todo es FICTICIO. Personas: Ana y Bruno (pareja) y Carla (tercera cuenta, sin pareja con ellos). Importes en PESOS
// enteros y en bigint; las funciones de abajo los pasan a unidades menores (× 100) solo para construir entradas.
// Los meses son desplazamientos relativos a M0, el mes real en que corre la prueba (0 = M0, -1 = M−1, 3 = M+3); el
// dominio usa M0 = DOMAIN_M0 y la integración el mes real de Bogotá.
//
// CADA ESPERADO ESTÁ ESCRITO A MANO (SC-002): los campos `expect`, `checks`, `rows` y `byFact` no se derivan de ningún
// código. Las funciones de este archivo solo construyen ENTRADAS (revisiones, filas de la cifra, hechos, cargas de
// contracts/db-api.md) a partir de los datos escritos; ninguna calcula un esperado.

// =====================================================================================================================
// Personas, pareja, metas y reglas recurrentes
// =====================================================================================================================
export type PersonKey = "ana" | "bruno" | "carla";
export const PEOPLE: Readonly<Record<PersonKey, Readonly<{ name: string }>>> = {
  ana: { name: "Ana" },
  bruno: { name: "Bruno" },
  carla: { name: "Carla" },
};
/** Clave de la pareja de Ana y Bruno. En el dominio es el `group_id`; la integración la cambia por el id real. */
export const COUPLE = "pareja";
export const COUPLE_MEMBERS: readonly PersonKey[] = ["ana", "bruno"];

export type GoalKey = string;
export type FixtureGoal = Readonly<{
  key: GoalKey;
  name: string;
  scope: "private" | "shared";
  /** Dueña de una meta privada; nulo en una compartida. */
  owner: PersonKey | null;
  targetPesos: bigint;
  /** Mes de la fecha objetivo, relativo a M0; nulo = sin fecha. */
  targetMonth: number | null;
  status?: "active" | "completed" | "archived";
}>;

export type RuleKey = string;
/** Regla recurrente con la que se confirma una instancia (vínculo ordinario, ADR-016 §7.5). */
export type FixtureRule = Readonly<{ key: RuleKey; name: string; scope: "private" | "shared"; owner: PersonKey | null; pesos: bigint }>;

// =====================================================================================================================
// Escrituras (siembra por las funciones públicas de contracts/db-api.md) y su esperado
// =====================================================================================================================
export type Destination = "day_to_day" | "commitments" | "goal" | "other";
export type FixtureAllocation =
  | Readonly<{ destination: "day_to_day" | "commitments"; pesos: bigint }>
  | Readonly<{ destination: "goal"; goal: GoalKey; pesos: bigint }>
  | Readonly<{ destination: "other"; label: string; pesos: bigint }>;
export type FixtureBase = Readonly<{ mode: "none" }> | Readonly<{ mode: "own"; pesos: bigint }> | Readonly<{ mode: "inherit" }>;
/** La carga de db-api («La carga»), con metas por clave e importes en pesos. */
export type FixturePayload = Readonly<{
  base?: FixtureBase;
  allocations: readonly FixtureAllocation[];
  provisionGoals?: readonly GoalKey[];
  /** Solo en Yo; ausente o nulo = no declarada. */
  sharedFigure?: bigint | null;
}>;
export type Op = "create" | "from_this_month" | "only_this_month" | "future_adjustment" | "clear_adjustment" | "review_base";
export type ExpectedBase =
  | Readonly<{ mode: "none" }>
  | Readonly<{ mode: "inherit" }>
  /** `writtenBy`: la escritura cuyo día es la fecha de la base (ADR-021 §3.6). */
  | Readonly<{ mode: "own"; pesos: bigint; writtenBy: string }>;
export type ExpectedRevision = Readonly<{
  kind: "standing" | "adjustment" | "adjustment_cleared";
  /** Mes relativo a M0; «current» = el mes en curso del día de la escritura (DS-10, a los 91 días). */
  month: number | "current";
  base: ExpectedBase;
  /** Escritura cuya carga es el contenido de la revisión (la propia si falta; revisar la base copia otra). */
  contentOf?: string;
}>;
/** Tramo de R8 con meses relativos a M0; `to` nulo = abierto. Importes en pesos; nulo = «no indicó». */
export type ExpectedSegment = Readonly<{ from: number; to: number | null; before: bigint | null; after: bigint | null }>;
export type WriteOk = Readonly<{
  op: Op;
  revisions: readonly ExpectedRevision[];
  /** Solo en escrituras de Yo con pareja activa: los tramos de R8 de la operación ([] = changes_figure falso). */
  segments?: readonly ExpectedSegment[];
}>;
export type WriteError = Readonly<{ error: string; detail?: string; detailMonth?: number }>;
export type FixtureWrite = Readonly<{
  id: string;
  who: PersonKey;
  context: "me" | "us";
  call: "save_distribution_standing" | "save_distribution_adjustment" | "clear_distribution_adjustment";
  /** Mes del ajuste o del retiro, relativo a M0. */
  month?: number;
  reviewBase?: boolean;
  /** Mes que se ve al revisar la vigente (p_review_month); «current» = el mes en curso de ese día. */
  reviewMonth?: number | "current";
  /** Día de la escritura en días desde el día inicial del escenario (solo por los núcleos …_at; 0 si falta). */
  dayOffset?: number;
  /** Día de la escritura como el día 1 de un mes relativo a M0 (DS-10, núcleos …_at). */
  dayMonthStart?: number;
  /** Pareja activa al escribir (la cifra se guarda con group_id); por defecto, sí para Ana y Bruno y no para Carla. */
  coupleActive?: boolean;
  payload?: FixturePayload;
  expect: WriteOk | WriteError;
}>;
export const isWriteError = (e: WriteOk | WriteError): e is WriteError => "error" in e;

/** Lo que rige un mes en un contexto, escrito a mano. */
export type MonthCheck = Readonly<{
  who: PersonKey;
  context: "me" | "us";
  month: number;
  /** Escritura (y su parte) cuya revisión rige; nulo = sin distribución. */
  rules: Readonly<{ write: string; part?: number }> | null;
  base?: Readonly<{ state: "none" }> | Readonly<{ state: "own" | "inherited"; pesos: bigint; writtenBy: string }>;
  /** «Sin asignar» de Yo: nulo = sin base (no se muestra). */
  unassigned?: bigint | null;
  /** La cifra de lo común en el Yo de su dueña (nulo = no declarada). */
  sharedFigure?: bigint | null;
}>;
export type Checkpoint = Readonly<{ after: string; months: readonly MonthCheck[] }>;

// =====================================================================================================================
// Hechos de dinero (siembra por las funciones de siempre) y su clasificación esperada
// =====================================================================================================================
export type UsageStatus = "applied" | "pending" | "approved" | "rejected" | "cancelled" | "removed";
export type FixtureUsage = Readonly<{ goal: GoalKey; member: PersonKey; pesos: bigint; status: UsageStatus }>;
type FactBase = Readonly<{ key: string; month: number; day: number; note?: string }>;
export type FixtureFact =
  | (FactBase & Readonly<{
      type: "expense"; scope: "private"; owner: PersonKey; pesos: bigint;
      link?: RuleKey; usages?: readonly FixtureUsage[]; status?: "active" | "voided"; plan?: string;
      origin?: "manual" | "restored_after_undo";
    }>)
  | (FactBase & Readonly<{
      type: "expense"; scope: "shared"; payer: PersonKey; pesos: bigint;
      /** Partes (transaction_allocations); una parte en 0 se escribe explícita. */
      shares: Readonly<Partial<Record<PersonKey, bigint>>>;
      link?: RuleKey; usages?: readonly FixtureUsage[]; status?: "active" | "voided";
      origin?: "manual" | "moved_to_couple";
    }>)
  | (FactBase & Readonly<{ type: "contribution" | "withdrawal"; goal: GoalKey; member: PersonKey; pesos: bigint; voided?: boolean; origin?: "manual" | "scheduled" }>)
  | (FactBase & Readonly<{ type: "income"; who: PersonKey; pesos: bigint }>)
  | (FactBase & Readonly<{ type: "settlement"; from: PersonKey; to: PersonKey; pesos: bigint }>);

export type ShownAs = "day_to_day" | "commitments" | "provisions" | "goals" | "shared" | "other";
/** Una fila esperada de lo ejecutado: destino mostrado, meta, importe y «Pagado con meta» (ausente = nulo). */
export type ExpectedRow = Readonly<{ shownAs: ShownAs; goal?: GoalKey; pesos: bigint; paidPesos?: bigint }>;
export type ContextKey = "ana" | "bruno" | "us";
/** Filas esperadas por contexto (Yo de Ana, Yo de Bruno, Nosotros). [] = ninguna fila. */
export type ExpectedRows = Readonly<Partial<Record<ContextKey, readonly ExpectedRow[]>>>;
/** Destino esperado de un hecho en cada contexto (null = ninguno), para SC-002 «sin solapes». */
export type ExpectedByFact = Readonly<Record<string, Readonly<Partial<Record<ContextKey, ExpectedRow | null>>>>>;
/** Lo que clasifica cada contexto: las marcas y «Lo de Nosotros» de la revisión que rige (escrito a mano). */
export type ClassifyInputs = Readonly<Partial<Record<ContextKey, Readonly<{ marks: readonly GoalKey[]; hasShared: boolean }>>>>;

export type FactChange =
  | Readonly<{ fact: string; set: Readonly<Record<string, unknown>> }>
  | Readonly<{ add: FixtureFact }>;
export type Correction = Readonly<{
  key: string;
  description: string;
  changes: readonly FactChange[];
  /** Filas esperadas después de la corrección (acumulativa), por mes relativo. Un contexto que no aparece no cambia. */
  rows: Readonly<Partial<Record<number, ExpectedRows>>>;
}>;

// =====================================================================================================================
// Referencia temporal del dominio
// =====================================================================================================================
/** M0 en las pruebas de dominio. */
export const DOMAIN_M0 = "2027-01-01";
/** Día inicial de cada escenario en el dominio (dayOffset 0). */
export const DOMAIN_DAY0 = "2027-01-05";

// =====================================================================================================================
// DS-1 · Base: vacía, $0, propia y heredada (precisión 3)
// =====================================================================================================================
export const DS1 = {
  writes: [
    { id: "ds1-ana-crea", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 1_000_000n }, allocations: [{ destination: "day_to_day", pesos: 400_000n }, { destination: "commitments", pesos: 300_000n }] },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 1_000_000n, writtenBy: "ds1-ana-crea" } }] } },
    { id: "ds1-ana-m2", who: "ana", context: "me", call: "save_distribution_adjustment", month: 2,
      payload: { base: { mode: "own", pesos: 1_500_000n }, allocations: [{ destination: "day_to_day", pesos: 600_000n }] },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 2, base: { mode: "own", pesos: 1_500_000n, writtenBy: "ds1-ana-m2" } }] } },
    { id: "ds1-ana-m3", who: "ana", context: "me", call: "save_distribution_adjustment", month: 3,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 500_000n }] },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 3, base: { mode: "inherit" } }] } },
    { id: "ds1-bruno-crea", who: "bruno", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "none" }, allocations: [{ destination: "day_to_day", pesos: 200_000n }] },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "none" } }] } },
    { id: "ds1-carla-crea", who: "carla", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 0n }, allocations: [{ destination: "day_to_day", pesos: 50_000n }] },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 0n, writtenBy: "ds1-carla-crea" } }] } },
    // 34.22: revisar la base de la vigente (sin cambiar el importe) renueva la fecha; M+3 (inherit) la hereda.
    { id: "ds1-ana-revisa-vigente", who: "ana", context: "me", call: "save_distribution_standing", reviewBase: true, reviewMonth: 0, dayOffset: 10,
      expect: { op: "review_base", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 1_000_000n, writtenBy: "ds1-ana-revisa-vigente" }, contentOf: "ds1-ana-crea" }] } },
    // Revisar la base propia del ajuste de M+2: solo M+2 cambia.
    { id: "ds1-ana-revisa-m2", who: "ana", context: "me", call: "save_distribution_adjustment", month: 2, reviewBase: true, dayOffset: 20,
      expect: { op: "review_base", revisions: [{ kind: "adjustment", month: 2, base: { mode: "own", pesos: 1_500_000n, writtenBy: "ds1-ana-revisa-m2" }, contentOf: "ds1-ana-m2" }] } },
  ] satisfies readonly FixtureWrite[],
  checks: [
    { after: "ds1-carla-crea", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds1-ana-crea" }, base: { state: "own", pesos: 1_000_000n, writtenBy: "ds1-ana-crea" }, unassigned: 300_000n },
      { who: "ana", context: "me", month: 1, rules: { write: "ds1-ana-crea" }, base: { state: "own", pesos: 1_000_000n, writtenBy: "ds1-ana-crea" }, unassigned: 300_000n },
      { who: "ana", context: "me", month: 2, rules: { write: "ds1-ana-m2" }, base: { state: "own", pesos: 1_500_000n, writtenBy: "ds1-ana-m2" }, unassigned: 900_000n },
      { who: "ana", context: "me", month: 3, rules: { write: "ds1-ana-m3" }, base: { state: "inherited", pesos: 1_000_000n, writtenBy: "ds1-ana-crea" }, unassigned: 500_000n },
      { who: "ana", context: "me", month: 4, rules: { write: "ds1-ana-crea" }, base: { state: "own", pesos: 1_000_000n, writtenBy: "ds1-ana-crea" }, unassigned: 300_000n },
      // Bruno: sin base → sin «Sin asignar» (el motivo lo muestra la interfaz); no es $0.
      { who: "bruno", context: "me", month: 0, rules: { write: "ds1-bruno-crea" }, base: { state: "none" }, unassigned: null },
      // Carla: base de $0 → «Sin asignar» = 0 − 50.000 (asignado de más).
      { who: "carla", context: "me", month: 0, rules: { write: "ds1-carla-crea" }, base: { state: "own", pesos: 0n, writtenBy: "ds1-carla-crea" }, unassigned: -50_000n },
    ] },
    { after: "ds1-ana-revisa-vigente", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds1-ana-revisa-vigente" }, base: { state: "own", pesos: 1_000_000n, writtenBy: "ds1-ana-revisa-vigente" }, unassigned: 300_000n },
      { who: "ana", context: "me", month: 2, rules: { write: "ds1-ana-m2" }, base: { state: "own", pesos: 1_500_000n, writtenBy: "ds1-ana-m2" } },
      { who: "ana", context: "me", month: 3, rules: { write: "ds1-ana-m3" }, base: { state: "inherited", pesos: 1_000_000n, writtenBy: "ds1-ana-revisa-vigente" } },
    ] },
    { after: "ds1-ana-revisa-m2", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds1-ana-revisa-vigente" }, base: { state: "own", pesos: 1_000_000n, writtenBy: "ds1-ana-revisa-vigente" } },
      { who: "ana", context: "me", month: 2, rules: { write: "ds1-ana-revisa-m2" }, base: { state: "own", pesos: 1_500_000n, writtenBy: "ds1-ana-revisa-m2" }, unassigned: 900_000n },
      { who: "ana", context: "me", month: 3, rules: { write: "ds1-ana-m3" }, base: { state: "inherited", pesos: 1_000_000n, writtenBy: "ds1-ana-revisa-vigente" } },
    ] },
  ] satisfies readonly Checkpoint[],
  /** Desactualización (FR-013), con el día inyectado en días desde DOMAIN_DAY0 / el día de la siembra. */
  staleness: [
    { description: "base de M0 escrita el día 0; hoy = día 90 → no", writtenAt: 0, today: 90, stale: false },
    { description: "base de M0 escrita el día 0; hoy = día 91 → desactualizada", writtenAt: 0, today: 91, stale: true },
    { description: "revisada el día 10 (vigente); hoy = día 91 → no", writtenAt: 10, today: 91, stale: false },
    { description: "ajuste de M+2 escrito el día 0; hoy = día 91 → desactualizada", writtenAt: 0, today: 91, stale: true },
    { description: "ajuste de M+2 revisado el día 20; hoy = día 91 → no", writtenAt: 20, today: 91, stale: false },
    { description: "revisado el día 20; hoy = día 110 → no (90 días justos)", writtenAt: 20, today: 110, stale: false },
    { description: "revisado el día 20; hoy = día 111 → desactualizada", writtenAt: 20, today: 111, stale: true },
  ],
} as const;

// =====================================================================================================================
// DS-2 · Vigencia, ajustes y horizonte
// =====================================================================================================================
const DS2_STANDING: FixturePayload = { base: { mode: "own", pesos: 2_000_000n }, allocations: [{ destination: "day_to_day", pesos: 800_000n }] };
export const DS2 = {
  writes: [
    { id: "ds2-crea", who: "ana", context: "me", call: "save_distribution_standing", payload: DS2_STANDING,
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 2_000_000n, writtenBy: "ds2-crea" } }] } },
    { id: "ds2-m4", who: "ana", context: "me", call: "save_distribution_adjustment", month: 4,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 900_000n }] },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 4, base: { mode: "inherit" } }] } },
    { id: "ds2-m12", who: "ana", context: "me", call: "save_distribution_adjustment", month: 12,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 1_000_000n }] },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 12, base: { mode: "inherit" } }] } },
    // 34.23: el último mes del horizonte es M+12; M+13 falla y dice hasta dónde llega.
    { id: "ds2-m13", who: "ana", context: "me", call: "save_distribution_adjustment", month: 13,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 1_000_000n }] },
      expect: { error: "JT604", detailMonth: 12 } },
    { id: "ds2-solo-m0", who: "ana", context: "me", call: "save_distribution_adjustment", month: 0,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 700_000n }] },
      expect: { op: "only_this_month", revisions: [{ kind: "adjustment", month: 0, base: { mode: "inherit" } }] } },
    // «Desde este mes» con un ajuste que rige M0: dos revisiones, una versión; la fecha de la base se conserva.
    { id: "ds2-desde-m0", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_000_000n }, allocations: [{ destination: "day_to_day", pesos: 850_000n }] },
      expect: { op: "from_this_month", revisions: [
        { kind: "adjustment_cleared", month: 0, base: { mode: "none" } },
        { kind: "standing", month: 0, base: { mode: "own", pesos: 2_000_000n, writtenBy: "ds2-crea" } },
      ] } },
    { id: "ds2-quita-m4", who: "ana", context: "me", call: "clear_distribution_adjustment", month: 4,
      expect: { op: "clear_adjustment", revisions: [{ kind: "adjustment_cleared", month: 4, base: { mode: "none" } }] } },
    { id: "ds2-quita-m5", who: "ana", context: "me", call: "clear_distribution_adjustment", month: 5, expect: { error: "JT607" } },
    // 34.17: un ajuste sin vigente se rechaza.
    { id: "ds2-bruno-sin-vigente", who: "bruno", context: "me", call: "save_distribution_adjustment", month: 1,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 100_000n }] },
      expect: { error: "JT606" } },
  ] satisfies readonly FixtureWrite[],
  checks: [
    { after: "ds2-m12", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds2-crea" } },
      { who: "ana", context: "me", month: 4, rules: { write: "ds2-m4" }, base: { state: "inherited", pesos: 2_000_000n, writtenBy: "ds2-crea" } },
      { who: "ana", context: "me", month: 5, rules: { write: "ds2-crea" } },
      { who: "ana", context: "me", month: 12, rules: { write: "ds2-m12" } },
    ] },
    { after: "ds2-solo-m0", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds2-solo-m0" }, base: { state: "inherited", pesos: 2_000_000n, writtenBy: "ds2-crea" }, unassigned: 1_300_000n },
      { who: "ana", context: "me", month: 1, rules: { write: "ds2-crea" }, unassigned: 1_200_000n },
    ] },
    { after: "ds2-desde-m0", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds2-desde-m0", part: 2 }, base: { state: "own", pesos: 2_000_000n, writtenBy: "ds2-crea" }, unassigned: 1_150_000n },
      { who: "ana", context: "me", month: 1, rules: { write: "ds2-desde-m0", part: 2 } },
      // FR-053: los ajustes de los meses siguientes no se tocan.
      { who: "ana", context: "me", month: 4, rules: { write: "ds2-m4" } },
      { who: "ana", context: "me", month: 12, rules: { write: "ds2-m12" } },
    ] },
    { after: "ds2-quita-m4", months: [
      { who: "ana", context: "me", month: 4, rules: { write: "ds2-desde-m0", part: 2 }, base: { state: "own", pesos: 2_000_000n, writtenBy: "ds2-crea" } },
      { who: "ana", context: "me", month: 12, rules: { write: "ds2-m12" } },
    ] },
  ] satisfies readonly Checkpoint[],
  /** Horizonte de M0: [M0, M+12]. */
  horizon: { first: 0, last: 12 },
} as const;

// =====================================================================================================================
// DS-3 · Lo común y Nosotros
// =====================================================================================================================
export const DS3 = {
  writes: [
    { id: "ds3-ana-yo", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 3_000_000n }, allocations: [{ destination: "day_to_day", pesos: 1_000_000n }], sharedFigure: 300_000n },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 3_000_000n, writtenBy: "ds3-ana-yo" } }],
        segments: [{ from: 0, to: null, before: null, after: 300_000n }] } },
    { id: "ds3-bruno-yo", who: "bruno", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 800_000n }], sharedFigure: 400_000n },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 2_500_000n, writtenBy: "ds3-bruno-yo" } }],
        segments: [{ from: 0, to: null, before: null, after: 400_000n }] } },
    { id: "ds3-nosotros", who: "ana", context: "us", call: "save_distribution_standing",
      payload: { allocations: [{ destination: "day_to_day", pesos: 300_000n }, { destination: "commitments", pesos: 200_000n }] },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "none" } }] } },
    // Bruno no declara en M+1.
    { id: "ds3-bruno-m1", who: "bruno", context: "me", call: "save_distribution_adjustment", month: 1,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 800_000n }], sharedFigure: null },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 1, base: { mode: "inherit" } }],
        segments: [{ from: 1, to: 1, before: 400_000n, after: null }] } },
    // Bruno declara $0 en M+2: cuenta como $0 (C-3).
    { id: "ds3-bruno-m2", who: "bruno", context: "me", call: "save_distribution_adjustment", month: 2,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 800_000n }], sharedFigure: 0n },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 2, base: { mode: "inherit" } }],
        segments: [{ from: 2, to: 2, before: 400_000n, after: 0n }] } },
    // Ninguno declara en M+3.
    { id: "ds3-ana-m3", who: "ana", context: "me", call: "save_distribution_adjustment", month: 3,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 1_000_000n }], sharedFigure: null },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 3, base: { mode: "inherit" } }],
        segments: [{ from: 3, to: 3, before: 300_000n, after: null }] } },
    { id: "ds3-bruno-m3", who: "bruno", context: "me", call: "save_distribution_adjustment", month: 3,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 800_000n }], sharedFigure: null },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 3, base: { mode: "inherit" } }],
        segments: [{ from: 3, to: 3, before: 400_000n, after: null }] } },
    // Ana cambia solo su base: nada de lo que ve Bruno cambia (changes_figure falso).
    { id: "ds3-ana-solo-base", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 3_200_000n }, allocations: [{ destination: "day_to_day", pesos: 1_000_000n }], sharedFigure: 300_000n },
      expect: { op: "from_this_month", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 3_200_000n, writtenBy: "ds3-ana-solo-base" } }],
        segments: [] } },
  ] satisfies readonly FixtureWrite[],
  checks: [
    { after: "ds3-bruno-m3", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds3-ana-yo" }, unassigned: 1_700_000n, sharedFigure: 300_000n },
      { who: "ana", context: "me", month: 3, rules: { write: "ds3-ana-m3" }, unassigned: 2_000_000n, sharedFigure: null },
      { who: "bruno", context: "me", month: 0, rules: { write: "ds3-bruno-yo" }, unassigned: 1_300_000n, sharedFigure: 400_000n },
      { who: "bruno", context: "me", month: 1, rules: { write: "ds3-bruno-m1" }, unassigned: 1_700_000n, sharedFigure: null },
      { who: "bruno", context: "me", month: 2, rules: { write: "ds3-bruno-m2" }, unassigned: 1_700_000n, sharedFigure: 0n },
    ] },
  ] satisfies readonly Checkpoint[],
  /** La cifra de cada uno como la ve Nosotros, por mes, después de «ds3-bruno-m3» (nulo = «no indicó»). */
  figures: {
    after: "ds3-bruno-m3",
    byMonth: [
      { month: 0, ana: 300_000n, bruno: 400_000n },
      { month: 1, ana: 300_000n, bruno: null },
      { month: 2, ana: 300_000n, bruno: 0n },
      { month: 3, ana: null, bruno: null },
      { month: 4, ana: 300_000n, bruno: 400_000n },
    ],
  },
  /** Sin distribución de Nosotros (34.21): después de «ds3-bruno-yo», el vacío muestra las dos cifras de M0. */
  figuresWithoutUs: { after: "ds3-bruno-yo", month: 0, ana: 300_000n, bruno: 400_000n },
  /** «Sin asignar» de Nosotros (FR-025), con la distribución de «ds3-nosotros» ($500.000 asignados). */
  usUnassigned: [
    { month: 0, result: { state: "computed", pesos: 200_000n, partial: false, missing: [] } },
    { month: 1, result: { state: "computed", pesos: -200_000n, partial: true, missing: ["bruno"] } },
    { month: 2, result: { state: "computed", pesos: -200_000n, partial: false, missing: [] } },
    { month: 3, result: { state: "no_figures" } },
  ],
} as const;

// =====================================================================================================================
// DS-4 · Lo ejecutado (FR-040 a FR-049; ADR-021 §4.4), M0
// =====================================================================================================================
export const DS4_GOALS: readonly FixtureGoal[] = [
  { key: "libros", name: "Fondo de libros", scope: "private", owner: "ana", targetPesos: 1_000_000n, targetMonth: null },
  { key: "soat", name: "SOAT", scope: "private", owner: "ana", targetPesos: 600_000n, targetMonth: 6 },
  { key: "viaje", name: "Viaje a la costa", scope: "shared", owner: null, targetPesos: 6_000_000n, targetMonth: 10 },
];
export const DS4_RULES: readonly FixtureRule[] = [
  { key: "arriendo-ana", name: "Arriendo", scope: "private", owner: "ana", pesos: 200_000n },
  { key: "internet", name: "Internet", scope: "shared", owner: null, pesos: 300_000n },
];
export const DS4 = {
  goals: DS4_GOALS,
  rules: DS4_RULES,
  /** Ana tiene «Lo de Nosotros» declarado y marca SOAT como provisión; Bruno no declara la cifra; Nosotros sin marcas. */
  writes: [
    { id: "ds4-ana-yo", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 5_000_000n }, allocations: [{ destination: "day_to_day", pesos: 1_000_000n }, { destination: "goal", goal: "soat", pesos: 200_000n }],
        provisionGoals: ["soat"], sharedFigure: 300_000n },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 5_000_000n, writtenBy: "ds4-ana-yo" } }] } },
    { id: "ds4-bruno-yo", who: "bruno", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 4_000_000n }, allocations: [{ destination: "day_to_day", pesos: 1_500_000n }], sharedFigure: null },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 4_000_000n, writtenBy: "ds4-bruno-yo" } }] } },
    { id: "ds4-nosotros", who: "ana", context: "us", call: "save_distribution_standing",
      payload: { allocations: [{ destination: "day_to_day", pesos: 600_000n }, { destination: "commitments", pesos: 300_000n }] },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "none" } }] } },
  ] satisfies readonly FixtureWrite[],
  classifyInputs: {
    ana: { marks: ["soat"], hasShared: true },
    bruno: { marks: [], hasShared: false },
    us: { marks: [], hasShared: false },
  } satisfies ClassifyInputs,
  facts: [
    { key: "F1", type: "expense", scope: "private", owner: "ana", pesos: 200_000n, month: 0, day: 1, note: "Gasto privado de Ana, sin vínculo" },
    { key: "F2", type: "expense", scope: "shared", payer: "ana", pesos: 1_000_000n, shares: { ana: 500_000n, bruno: 500_000n }, month: 0, day: 1,
      usages: [{ goal: "viaje", member: "ana", pesos: 800_000n, status: "applied" }, { goal: "viaje", member: "bruno", pesos: 200_000n, status: "approved" }],
      note: "Compartido 50/50, pagado entero con la meta compartida, fondos 80/20" },
    { key: "F3", type: "expense", scope: "shared", payer: "ana", pesos: 400_000n, shares: { ana: 0n, bruno: 400_000n }, month: 0, day: 1,
      usages: [{ goal: "viaje", member: "ana", pesos: 400_000n, status: "applied" }],
      note: "Asignado entero a Bruno, pagado con fondos de Ana (participación cero, precisión 1)" },
    { key: "F4", type: "contribution", goal: "libros", member: "ana", pesos: 100_000n, month: 0, day: 1, note: "Aporte a meta privada sin marca" },
    { key: "F5", type: "contribution", goal: "soat", member: "ana", pesos: 50_000n, month: 0, day: 1, note: "Aporte a meta marcada como provisión" },
    { key: "F6", type: "withdrawal", goal: "soat", member: "ana", pesos: 80_000n, month: 0, day: 1, note: "Retiro de la meta marcada como provisión" },
    { key: "F7", type: "contribution", goal: "viaje", member: "bruno", pesos: 60_000n, month: 0, day: 1, note: "Aporte de Bruno a la meta compartida" },
    { key: "F8", type: "expense", scope: "private", owner: "ana", pesos: 200_000n, link: "arriendo-ana", month: 0, day: 1, note: "Confirmado de una instancia privada" },
    { key: "F9", type: "expense", scope: "shared", payer: "bruno", pesos: 300_000n, shares: { ana: 150_000n, bruno: 150_000n }, link: "internet", month: 0, day: 1,
      note: "Vínculo ordinario a una instancia compartida, 50/50" },
    { key: "F10", type: "income", who: "ana", pesos: 2_000_000n, month: 0, day: 1 },
    { key: "F11", type: "settlement", from: "bruno", to: "ana", pesos: 100_000n, month: 0, day: 1 },
    { key: "F12", type: "income", who: "ana", pesos: 50_000n, month: 0, day: 1, note: "Reembolso anotado como ingreso (lleva la nota fija)" },
  ] satisfies readonly FixtureFact[],
  /** La tabla de dataset.md, hecho por hecho (SC-002 «sin solapes»): un solo destino por contexto. */
  byFact: {
    F1: { ana: { shownAs: "day_to_day", pesos: 200_000n }, bruno: null, us: null },
    F2: { ana: { shownAs: "shared", pesos: -300_000n, paidPesos: 800_000n }, bruno: { shownAs: "day_to_day", pesos: 300_000n, paidPesos: 200_000n },
      us: { shownAs: "day_to_day", pesos: 0n, paidPesos: 1_000_000n } },
    F3: { ana: { shownAs: "shared", pesos: -400_000n, paidPesos: 400_000n }, bruno: { shownAs: "day_to_day", pesos: 400_000n },
      us: { shownAs: "day_to_day", pesos: 0n, paidPesos: 400_000n } },
    F4: { ana: { shownAs: "goals", goal: "libros", pesos: 100_000n }, bruno: null, us: null },
    F5: { ana: { shownAs: "provisions", goal: "soat", pesos: 50_000n }, bruno: null, us: null },
    F6: { ana: { shownAs: "provisions", goal: "soat", pesos: -80_000n }, bruno: null, us: null },
    F7: { ana: null, bruno: { shownAs: "goals", goal: "viaje", pesos: 60_000n }, us: { shownAs: "goals", goal: "viaje", pesos: 60_000n } },
    F8: { ana: { shownAs: "commitments", pesos: 200_000n }, bruno: null, us: null },
    F9: { ana: { shownAs: "shared", pesos: 150_000n }, bruno: { shownAs: "commitments", pesos: 150_000n }, us: { shownAs: "commitments", pesos: 300_000n } },
    F10: { ana: null, bruno: null, us: null },
    F11: { ana: null, bruno: null, us: null },
    F12: { ana: null, bruno: null, us: null },
  } satisfies ExpectedByFact,
  /** Por destino y meta en M0. Σ = total_destinado_neto: Ana −80.000; Bruno 910.000; Nosotros 360.000. */
  rows: {
    0: {
      ana: [
        { shownAs: "day_to_day", pesos: 200_000n },
        { shownAs: "commitments", pesos: 200_000n },
        { shownAs: "provisions", goal: "soat", pesos: -30_000n },
        { shownAs: "goals", goal: "libros", pesos: 100_000n },
        { shownAs: "shared", pesos: -550_000n, paidPesos: 1_200_000n },
      ],
      bruno: [
        { shownAs: "day_to_day", pesos: 700_000n, paidPesos: 200_000n },
        { shownAs: "commitments", pesos: 150_000n },
        { shownAs: "goals", goal: "viaje", pesos: 60_000n },
      ],
      us: [
        { shownAs: "day_to_day", pesos: 0n, paidPesos: 1_400_000n },
        { shownAs: "commitments", pesos: 300_000n },
        { shownAs: "goals", goal: "viaje", pesos: 60_000n },
      ],
    },
  } satisfies Record<number, ExpectedRows>,
  totals: { 0: { ana: -80_000n, bruno: 910_000n, us: 360_000n } },
  /** M−1 no tiene distribución en ningún contexto (las revisiones no van antes de M0): sin marcas ni «Lo de Nosotros». */
  classifyInputsPast: { ana: { marks: [], hasShared: false }, bruno: { marks: [], hasShared: false }, us: { marks: [], hasShared: false } } satisfies ClassifyInputs,
  /** FR-048, acumulativas y en este orden; cada una con su esperado a mano y Σ que se mantiene. */
  corrections: [
    { key: "K1", description: "cambiar la fecha de F1 a M−1: sale de M0 y entra en M−1", changes: [{ fact: "F1", set: { month: -1 } }],
      rows: {
        0: {
          ana: [
            { shownAs: "commitments", pesos: 200_000n },
            { shownAs: "provisions", goal: "soat", pesos: -30_000n },
            { shownAs: "goals", goal: "libros", pesos: 100_000n },
            { shownAs: "shared", pesos: -550_000n, paidPesos: 1_200_000n },
          ],
          bruno: [
            { shownAs: "day_to_day", pesos: 700_000n, paidPesos: 200_000n },
            { shownAs: "commitments", pesos: 150_000n },
            { shownAs: "goals", goal: "viaje", pesos: 60_000n },
          ],
          us: [
            { shownAs: "day_to_day", pesos: 0n, paidPesos: 1_400_000n },
            { shownAs: "commitments", pesos: 300_000n },
            { shownAs: "goals", goal: "viaje", pesos: 60_000n },
          ],
        },
        [-1]: { ana: [{ shownAs: "day_to_day", pesos: 200_000n }], bruno: [], us: [] },
      } },
    { key: "K2", description: "anular el gasto privado de $200.000 (F1, ya en M−1)", changes: [{ fact: "F1", set: { status: "voided" } }],
      rows: {
        0: {
          ana: [
            { shownAs: "commitments", pesos: 200_000n },
            { shownAs: "provisions", goal: "soat", pesos: -30_000n },
            { shownAs: "goals", goal: "libros", pesos: 100_000n },
            { shownAs: "shared", pesos: -550_000n, paidPesos: 1_200_000n },
          ],
        },
        [-1]: { ana: [], bruno: [], us: [] },
      } },
    { key: "K3", description: "editar el compartido de $300.000 (F9) a $400.000, 200.000/200.000",
      changes: [{ fact: "F9", set: { pesos: 400_000n, shares: { ana: 200_000n, bruno: 200_000n } } }],
      rows: {
        0: {
          ana: [
            { shownAs: "commitments", pesos: 200_000n },
            { shownAs: "provisions", goal: "soat", pesos: -30_000n },
            { shownAs: "goals", goal: "libros", pesos: 100_000n },
            { shownAs: "shared", pesos: -500_000n, paidPesos: 1_200_000n },
          ],
          bruno: [
            { shownAs: "day_to_day", pesos: 700_000n, paidPesos: 200_000n },
            { shownAs: "commitments", pesos: 200_000n },
            { shownAs: "goals", goal: "viaje", pesos: 60_000n },
          ],
          us: [
            { shownAs: "day_to_day", pesos: 0n, paidPesos: 1_400_000n },
            { shownAs: "commitments", pesos: 400_000n },
            { shownAs: "goals", goal: "viaje", pesos: 60_000n },
          ],
        },
      } },
    { key: "K4", description: "anular el aporte de $100.000 a «Fondo de libros» (F4; 22.13)", changes: [{ fact: "F4", set: { voided: true } }],
      rows: {
        0: {
          ana: [
            { shownAs: "commitments", pesos: 200_000n },
            { shownAs: "provisions", goal: "soat", pesos: -30_000n },
            { shownAs: "shared", pesos: -500_000n, paidPesos: 1_200_000n },
          ],
        },
      } },
    { key: "K5", description: "«Quitar el uso de la meta» de F2 (22.17): vuelve a su importe sin uso",
      changes: [{ fact: "F2", set: { usages: [{ goal: "viaje", member: "ana", pesos: 800_000n, status: "removed" }, { goal: "viaje", member: "bruno", pesos: 200_000n, status: "removed" }] } }],
      rows: {
        0: {
          ana: [
            { shownAs: "commitments", pesos: 200_000n },
            { shownAs: "provisions", goal: "soat", pesos: -30_000n },
            { shownAs: "shared", pesos: 300_000n, paidPesos: 400_000n },
          ],
          bruno: [
            { shownAs: "day_to_day", pesos: 900_000n },
            { shownAs: "commitments", pesos: 200_000n },
            { shownAs: "goals", goal: "viaje", pesos: 60_000n },
          ],
          us: [
            { shownAs: "day_to_day", pesos: 1_000_000n, paidPesos: 400_000n },
            { shownAs: "commitments", pesos: 400_000n },
            { shownAs: "goals", goal: "viaje", pesos: 60_000n },
          ],
        },
      } },
    { key: "K6", description: "reembolso completo como anulación del gasto confirmado de una instancia (F8): sale de compromisos",
      changes: [{ fact: "F8", set: { status: "voided" } }],
      rows: {
        0: {
          ana: [
            { shownAs: "provisions", goal: "soat", pesos: -30_000n },
            { shownAs: "shared", pesos: 300_000n, paidPesos: 400_000n },
          ],
        },
      } },
    { key: "K7", description: "reembolso anotado como ingreso: no baja nada",
      changes: [{ add: { key: "F13", type: "income", who: "ana", pesos: 200_000n, month: 0, day: 1, note: "Reembolso del arriendo, anotado como ingreso" } }],
      rows: {
        0: {
          ana: [
            { shownAs: "provisions", goal: "soat", pesos: -30_000n },
            { shownAs: "shared", pesos: 300_000n, paidPesos: 400_000n },
          ],
          bruno: [
            { shownAs: "day_to_day", pesos: 900_000n },
            { shownAs: "commitments", pesos: 200_000n },
            { shownAs: "goals", goal: "viaje", pesos: 60_000n },
          ],
          us: [
            { shownAs: "day_to_day", pesos: 1_000_000n, paidPesos: 400_000n },
            { shownAs: "commitments", pesos: 400_000n },
            { shownAs: "goals", goal: "viaje", pesos: 60_000n },
          ],
        },
      } },
  ] satisfies readonly Correction[],
} as const;

// =====================================================================================================================
// DS-5 · Fondos ajenos pendientes (precisión 5; §15.5). Sin distribuciones: sin marcas ni «Lo de Nosotros».
// =====================================================================================================================
export const DS5 = {
  goals: [{ key: "hogar", name: "Arreglos de la casa", scope: "shared", owner: null, targetPesos: 3_000_000n, targetMonth: 8 }] satisfies readonly FixtureGoal[],
  classifyInputs: { ana: { marks: [], hasShared: false }, bruno: { marks: [], hasShared: false }, us: { marks: [], hasShared: false } } satisfies ClassifyInputs,
  /** El mismo gasto en cada variante: $600.000, 50/50; $200.000 de fondos de Ana aplicados y $300.000 de Bruno en `status`. */
  expense: (brunoStatus: UsageStatus, status: "active" | "voided" = "active"): FixtureFact => ({
    key: "G1", type: "expense", scope: "shared", payer: "ana", pesos: 600_000n, shares: { ana: 300_000n, bruno: 300_000n }, month: 0, day: 1, status,
    usages: [{ goal: "hogar", member: "ana", pesos: 200_000n, status: "applied" }, { goal: "hogar", member: "bruno", pesos: 300_000n, status: brunoStatus }],
  }),
  variants: [
    { key: "pendiente", brunoStatus: "pending", status: "active", rows: {
      ana: [{ shownAs: "day_to_day", pesos: 100_000n, paidPesos: 200_000n }],
      bruno: [{ shownAs: "day_to_day", pesos: 300_000n }],
      us: [{ shownAs: "day_to_day", pesos: 400_000n, paidPesos: 200_000n }] } },
    { key: "aprobado", brunoStatus: "approved", status: "active", rows: {
      ana: [{ shownAs: "day_to_day", pesos: 100_000n, paidPesos: 200_000n }],
      bruno: [{ shownAs: "day_to_day", pesos: 0n, paidPesos: 300_000n }],
      us: [{ shownAs: "day_to_day", pesos: 100_000n, paidPesos: 500_000n }] } },
    { key: "rechazado", brunoStatus: "rejected", status: "active", rows: {
      ana: [{ shownAs: "day_to_day", pesos: 100_000n, paidPesos: 200_000n }],
      bruno: [{ shownAs: "day_to_day", pesos: 300_000n }],
      us: [{ shownAs: "day_to_day", pesos: 400_000n, paidPesos: 200_000n }] } },
    { key: "retirado", brunoStatus: "cancelled", status: "active", rows: {
      ana: [{ shownAs: "day_to_day", pesos: 100_000n, paidPesos: 200_000n }],
      bruno: [{ shownAs: "day_to_day", pesos: 300_000n }],
      us: [{ shownAs: "day_to_day", pesos: 400_000n, paidPesos: 200_000n }] } },
    { key: "gasto anulado", brunoStatus: "pending", status: "voided", rows: { ana: [], bruno: [], us: [] } },
  ] satisfies readonly Readonly<{ key: string; brunoStatus: UsageStatus; status: "active" | "voided"; rows: ExpectedRows }>[],
} as const;

// =====================================================================================================================
// DS-6 · Comparativas de privacidad (FR-112; precisión 2). Para Bruno, byte a byte iguales en cada par.
// =====================================================================================================================
export const DS6 = {
  rules: [{ key: "mercado-ana", name: "Mercado", scope: "private", owner: "ana", pesos: 240_000n }] satisfies readonly FixtureRule[],
  goals: [{ key: "casa", name: "Cuota de la casa", scope: "shared", owner: null, targetPesos: 9_000_000n, targetMonth: 12 }] satisfies readonly FixtureGoal[],
  /** (a) Gasto compartido que viene de la recurrencia privada «mercado-ana» por Mover a Pareja, frente al mismo a mano. */
  a: {
    moved: { key: "A-movido", type: "expense", scope: "shared", payer: "ana", pesos: 240_000n, shares: { ana: 120_000n, bruno: 120_000n }, month: 0, day: 1,
      origin: "moved_to_couple" } satisfies FixtureFact,
    manual: { key: "A-manual", type: "expense", scope: "shared", payer: "ana", pesos: 240_000n, shares: { ana: 120_000n, bruno: 120_000n }, month: 0, day: 1,
      origin: "manual" } satisfies FixtureFact,
    /** Sin «Lo de Nosotros» en ningún Yo: los dos van al día a día de cada contexto. */
    rows: { ana: [{ shownAs: "day_to_day", pesos: 120_000n }], bruno: [{ shownAs: "day_to_day", pesos: 120_000n }], us: [{ shownAs: "day_to_day", pesos: 240_000n }] } satisfies ExpectedRows,
  },
  /** (b) Aporte de Ana confirmado desde un aporte programado, frente al manual equivalente. */
  b: {
    scheduled: { key: "B-programado", type: "contribution", goal: "casa", member: "ana", pesos: 150_000n, month: 0, day: 1, origin: "scheduled" } satisfies FixtureFact,
    manual: { key: "B-manual", type: "contribution", goal: "casa", member: "ana", pesos: 150_000n, month: 0, day: 1, origin: "manual" } satisfies FixtureFact,
    rows: { ana: [{ shownAs: "goals", goal: "casa", pesos: 150_000n }], bruno: [], us: [{ shownAs: "goals", goal: "casa", pesos: 150_000n }] } satisfies ExpectedRows,
  },
  /** (c) Ana con Yo sin «Lo de Nosotros», frente a Ana sin Yo: Bruno ve «no indicó» en los dos. */
  c: {
    withYo: [
      { id: "ds6-ana-yo-sin-cifra", who: "ana", context: "me", call: "save_distribution_standing",
        payload: { base: { mode: "own", pesos: 2_000_000n }, allocations: [{ destination: "day_to_day", pesos: 500_000n }], sharedFigure: null },
        expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 2_000_000n, writtenBy: "ds6-ana-yo-sin-cifra" } }], segments: [] } },
    ] satisfies readonly FixtureWrite[],
    withoutYo: [] satisfies readonly FixtureWrite[],
    /** Lo que ve Bruno de Ana, en M0 y M+1, en las dos variantes. */
    anaFigureForBruno: [{ month: 0, pesos: null }, { month: 1, pesos: null }],
  },
  /** T3: el privado restaurado al deshacer Mover a Pareja no tiene vínculo ordinario → día a día de Ana (ADR-021 §4.5). */
  t3: {
    fact: { key: "T3", type: "expense", scope: "private", owner: "ana", pesos: 240_000n, month: 0, day: 1, origin: "restored_after_undo" } satisfies FixtureFact,
    rows: { ana: [{ shownAs: "day_to_day", pesos: 240_000n }] } satisfies ExpectedRows,
  },
} as const;

// =====================================================================================================================
// DS-7 · Metas logradas o archivadas (34.18), provisión sin fecha (D-A) y planes (FR-034)
// =====================================================================================================================
export const DS7 = {
  goals: [
    { key: "curso", name: "Curso de inglés", scope: "private", owner: "ana", targetPesos: 900_000n, targetMonth: 5 },
    { key: "prima", name: "Seguro del carro", scope: "private", owner: "ana", targetPesos: 1_200_000n, targetMonth: 4 },
    { key: "archivada", name: "Bicicleta", scope: "private", owner: "ana", targetPesos: 700_000n, targetMonth: 3, status: "archived" },
    { key: "sin-fecha", name: "Colchón", scope: "private", owner: "ana", targetPesos: 400_000n, targetMonth: null },
  ] satisfies readonly FixtureGoal[],
  rules: [{ key: "gimnasio-ana", name: "Gimnasio", scope: "private", owner: "ana", pesos: 120_000n }] satisfies readonly FixtureRule[],
  /** Cambios en Metas entre escrituras (fuera de la distribución). */
  goalEvents: [
    { after: "ds7-crea", goal: "curso", set: { status: "archived" } },
    { after: "ds7-crea", goal: "prima", set: { targetMonth: null } },
  ],
  writes: [
    { id: "ds7-crea", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 700_000n }, { destination: "goal", goal: "curso", pesos: 100_000n }],
        provisionGoals: ["prima"] },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 2_500_000n, writtenBy: "ds7-crea" } }] } },
    // Archivada: se conserva con otro importe; la marca de la meta que perdió la fecha se conserva tal cual.
    { id: "ds7-conserva", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 700_000n }, { destination: "goal", goal: "curso", pesos: 150_000n }],
        provisionGoals: ["prima"] },
      expect: { op: "from_this_month", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 2_500_000n, writtenBy: "ds7-crea" } }] } },
    { id: "ds7-quita", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 700_000n }] },
      expect: { op: "from_this_month", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 2_500_000n, writtenBy: "ds7-crea" } }] } },
    { id: "ds7-vuelve-curso", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 700_000n }, { destination: "goal", goal: "curso", pesos: 150_000n }] },
      expect: { error: "JT609" } },
    { id: "ds7-vuelve-prima", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 700_000n }], provisionGoals: ["prima"] },
      expect: { error: "JT611", detail: "provisionNeedsDate" } },
    { id: "ds7-nueva-archivada", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 700_000n }, { destination: "goal", goal: "archivada", pesos: 50_000n }] },
      expect: { error: "JT609" } },
    { id: "ds7-marca-archivada", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 700_000n }], provisionGoals: ["archivada"] },
      expect: { error: "JT609" } },
    { id: "ds7-marca-sin-fecha", who: "ana", context: "me", call: "save_distribution_standing",
      payload: { base: { mode: "own", pesos: 2_500_000n }, allocations: [{ destination: "day_to_day", pesos: 700_000n }], provisionGoals: ["sin-fecha"] },
      expect: { error: "JT611", detail: "provisionNeedsDate" } },
  ] satisfies readonly FixtureWrite[],
  /** Con la revisión de «ds7-conserva» (prima marcada, sin fecha; sin «Lo de Nosotros»). */
  classifyInputs: { ana: { marks: ["prima"], hasShared: false } } satisfies ClassifyInputs,
  facts: [
    { key: "P-aporte", type: "contribution", goal: "prima", member: "ana", pesos: 90_000n, month: 0, day: 1, note: "Aporte a la provisión que perdió la fecha" },
    { key: "P-plan", type: "expense", scope: "private", owner: "ana", pesos: 80_000n, month: 0, day: 1, plan: "Paseo al río", note: "Gasto de un plan sin vínculo" },
    { key: "P-plan-vinculado", type: "expense", scope: "private", owner: "ana", pesos: 120_000n, month: 0, day: 1, plan: "Paseo al río", link: "gimnasio-ana",
      note: "Gasto de un plan con vínculo ordinario" },
  ] satisfies readonly FixtureFact[],
  rows: {
    ana: [
      { shownAs: "day_to_day", pesos: 80_000n },
      { shownAs: "commitments", pesos: 120_000n },
      { shownAs: "provisions", goal: "prima", pesos: 90_000n },
    ],
  } satisfies ExpectedRows,
} as const;

// =====================================================================================================================
// DS-8 · Pareja formada a mitad de la historia (ADR-021 §2.3)
// =====================================================================================================================
export const DS8 = {
  writes: [
    { id: "ds8-crea-sin-pareja", who: "ana", context: "me", call: "save_distribution_standing", coupleActive: false,
      payload: { base: { mode: "own", pesos: 2_000_000n }, allocations: [{ destination: "day_to_day", pesos: 600_000n }] },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 2_000_000n, writtenBy: "ds8-crea-sin-pareja" } }] } },
    { id: "ds8-m3-sin-pareja", who: "ana", context: "me", call: "save_distribution_adjustment", month: 3, coupleActive: false,
      payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 900_000n }] },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 3, base: { mode: "inherit" } }] } },
    // Se forma la pareja con Bruno; después, «Desde este mes» con $500.000 para lo común.
    { id: "ds8-desde-con-pareja", who: "ana", context: "me", call: "save_distribution_standing", coupleActive: true,
      payload: { base: { mode: "own", pesos: 2_000_000n }, allocations: [{ destination: "day_to_day", pesos: 600_000n }], sharedFigure: 500_000n },
      expect: { op: "from_this_month", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 2_000_000n, writtenBy: "ds8-crea-sin-pareja" } }],
        segments: [{ from: 0, to: 2, before: null, after: 500_000n }, { from: 4, to: null, before: null, after: 500_000n }] } },
  ] satisfies readonly FixtureWrite[],
  /** Lo que ve Bruno (y el Yo de Ana): $500.000 salvo en M+3, donde rige el ajuste sin pareja. */
  figures: [
    { month: 0, pesos: 500_000n }, { month: 1, pesos: 500_000n }, { month: 2, pesos: 500_000n },
    { month: 3, pesos: null }, { month: 4, pesos: 500_000n }, { month: 12, pesos: 500_000n },
  ],
  checks: [
    { after: "ds8-desde-con-pareja", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds8-desde-con-pareja" }, sharedFigure: 500_000n, unassigned: 900_000n },
      { who: "ana", context: "me", month: 3, rules: { write: "ds8-m3-sin-pareja" }, sharedFigure: null, unassigned: 1_100_000n },
      { who: "ana", context: "me", month: 4, rules: { write: "ds8-desde-con-pareja" }, sharedFigure: 500_000n },
    ] },
  ] satisfies readonly Checkpoint[],
} as const;

// =====================================================================================================================
// DS-10 · Ciclo mensual (FR-114; SC-009). Personas nuevas (Ana y Bruno del ciclo), núcleos …_at con el día simulado D.
// =====================================================================================================================
const DS10_ANA: FixturePayload = {
  base: { mode: "own", pesos: 4_000_000n },
  allocations: [{ destination: "day_to_day", pesos: 1_000_000n }, { destination: "commitments", pesos: 500_000n }, { destination: "goal", goal: "prov", pesos: 200_000n }],
  provisionGoals: ["prov"], sharedFigure: 600_000n,
};
export const DS10 = {
  goals: [
    { key: "prov", name: "Impuesto predial", scope: "private", owner: "ana", targetPesos: 1_500_000n, targetMonth: 9 },
    { key: "comun", name: "Vacaciones", scope: "shared", owner: null, targetPesos: 5_000_000n, targetMonth: 11 },
  ] satisfies readonly FixtureGoal[],
  rules: [
    { key: "seguro-ana", name: "Seguro", scope: "private", owner: "ana", pesos: 300_000n },
    { key: "agua", name: "Agua", scope: "shared", owner: null, pesos: 200_000n },
  ] satisfies readonly FixtureRule[],
  writes: [
    // 1. M0 · distribución y base (D = día inicial).
    { id: "ds10-ana-yo", who: "ana", context: "me", call: "save_distribution_standing", dayOffset: 0, payload: DS10_ANA,
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 4_000_000n, writtenBy: "ds10-ana-yo" } }],
        segments: [{ from: 0, to: null, before: null, after: 600_000n }] } },
    { id: "ds10-bruno-yo", who: "bruno", context: "me", call: "save_distribution_standing", dayOffset: 0,
      payload: { base: { mode: "own", pesos: 3_000_000n }, allocations: [{ destination: "day_to_day", pesos: 1_200_000n }], sharedFigure: null },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "own", pesos: 3_000_000n, writtenBy: "ds10-bruno-yo" } }], segments: [] } },
    { id: "ds10-nosotros", who: "ana", context: "us", call: "save_distribution_standing", dayOffset: 0,
      payload: { allocations: [{ destination: "day_to_day", pesos: 400_000n }, { destination: "commitments", pesos: 300_000n }, { destination: "goal", goal: "comun", pesos: 100_000n }] },
      expect: { op: "create", revisions: [{ kind: "standing", month: 0, base: { mode: "none" } }] } },
    // 4. Cierre de M0: con D en M+1, lo asignado de M0 es inmutable.
    { id: "ds10-escribe-m0-cerrado", who: "ana", context: "me", call: "save_distribution_adjustment", month: 0, dayMonthStart: 1,
      payload: { ...DS10_ANA, base: { mode: "inherit" } }, expect: { error: "JT603" } },
    // 5. M+1: un ajuste de M+2, «Solo este mes», «Desde este mes» y «Quitar ajuste» de M+2.
    { id: "ds10-m2", who: "ana", context: "me", call: "save_distribution_adjustment", month: 2, dayMonthStart: 1,
      payload: { ...DS10_ANA, base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 1_100_000n }, { destination: "commitments", pesos: 500_000n }, { destination: "goal", goal: "prov", pesos: 200_000n }] },
      expect: { op: "future_adjustment", revisions: [{ kind: "adjustment", month: 2, base: { mode: "inherit" } }], segments: [] } },
    { id: "ds10-solo-m1", who: "ana", context: "me", call: "save_distribution_adjustment", month: 1, dayMonthStart: 1,
      payload: { ...DS10_ANA, base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", pesos: 900_000n }, { destination: "commitments", pesos: 500_000n }, { destination: "goal", goal: "prov", pesos: 200_000n }] },
      expect: { op: "only_this_month", revisions: [{ kind: "adjustment", month: 1, base: { mode: "inherit" } }], segments: [] } },
    { id: "ds10-desde-m1", who: "ana", context: "me", call: "save_distribution_standing", dayMonthStart: 1,
      payload: { ...DS10_ANA, allocations: [{ destination: "day_to_day", pesos: 1_050_000n }, { destination: "commitments", pesos: 500_000n }, { destination: "goal", goal: "prov", pesos: 200_000n }] },
      expect: { op: "from_this_month", revisions: [
        { kind: "adjustment_cleared", month: 1, base: { mode: "none" } },
        { kind: "standing", month: 1, base: { mode: "own", pesos: 4_000_000n, writtenBy: "ds10-ana-yo" } },
      ], segments: [] } },
    { id: "ds10-quita-m2", who: "ana", context: "me", call: "clear_distribution_adjustment", month: 2, dayMonthStart: 1,
      expect: { op: "clear_adjustment", revisions: [{ kind: "adjustment_cleared", month: 2, base: { mode: "none" } }], segments: [] } },
    // 6. A los 91 días de la base: desactualizada; su revisión la quita (34.22).
    { id: "ds10-revisa", who: "ana", context: "me", call: "save_distribution_standing", reviewBase: true, reviewMonth: "current", dayOffset: 91,
      expect: { op: "review_base", revisions: [{ kind: "standing", month: "current", base: { mode: "own", pesos: 4_000_000n, writtenBy: "ds10-revisa" }, contentOf: "ds10-desde-m1" }],
        segments: [] } },
    // 7. Negativo: un día anterior al último de la raíz.
    { id: "ds10-dia-atras", who: "ana", context: "me", call: "save_distribution_standing", dayOffset: 90, payload: DS10_ANA, expect: { error: "JT612" } },
  ] satisfies readonly FixtureWrite[],
  checks: [
    { after: "ds10-desde-m1", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds10-ana-yo" } },
      { who: "ana", context: "me", month: 1, rules: { write: "ds10-desde-m1", part: 2 } },
      // «Desde este mes» reemplaza el ajuste del mes en curso y conserva el de M+2.
      { who: "ana", context: "me", month: 2, rules: { write: "ds10-m2" } },
    ] },
    { after: "ds10-quita-m2", months: [
      { who: "ana", context: "me", month: 0, rules: { write: "ds10-ana-yo" }, base: { state: "own", pesos: 4_000_000n, writtenBy: "ds10-ana-yo" }, unassigned: 1_700_000n },
      { who: "ana", context: "me", month: 1, rules: { write: "ds10-desde-m1", part: 2 }, base: { state: "own", pesos: 4_000_000n, writtenBy: "ds10-ana-yo" }, unassigned: 1_650_000n },
      { who: "ana", context: "me", month: 2, rules: { write: "ds10-desde-m1", part: 2 } },
    ] },
  ] satisfies readonly Checkpoint[],
  /** Paso 6: días desde el día inicial. La base de «ds10-ana-yo» (día 0) se conserva en «ds10-desde-m1». */
  staleness: [
    { description: "día 91, antes de revisar → desactualizada", writtenAt: 0, today: 91, stale: true },
    { description: "día 91, después de revisar → no", writtenAt: 91, today: 91, stale: false },
  ],
  classifyInputs: {
    ana: { marks: ["prov"], hasShared: true },
    bruno: { marks: [], hasShared: false },
    us: { marks: [], hasShared: false },
  } satisfies ClassifyInputs,
  /** 2. Los hechos de M0 (día 1 de M0, que no es futuro) y 5. los de M+1. */
  facts: [
    { key: "E1", type: "expense", scope: "private", owner: "ana", pesos: 150_000n, month: 0, day: 1 },
    { key: "E2", type: "expense", scope: "shared", payer: "ana", pesos: 500_000n, shares: { ana: 250_000n, bruno: 250_000n }, month: 0, day: 1 },
    { key: "E3", type: "expense", scope: "private", owner: "ana", pesos: 300_000n, link: "seguro-ana", month: 0, day: 1, note: "Instancia privada confirmada" },
    { key: "E4", type: "expense", scope: "shared", payer: "bruno", pesos: 200_000n, shares: { ana: 100_000n, bruno: 100_000n }, link: "agua", month: 0, day: 1,
      note: "Instancia compartida confirmada" },
    { key: "C1", type: "contribution", goal: "prov", member: "ana", pesos: 100_000n, month: 0, day: 1 },
    { key: "R1", type: "withdrawal", goal: "prov", member: "ana", pesos: 30_000n, month: 0, day: 1 },
    { key: "C2", type: "contribution", goal: "comun", member: "bruno", pesos: 80_000n, month: 0, day: 1 },
    { key: "E5", type: "expense", scope: "shared", payer: "ana", pesos: 400_000n, shares: { ana: 200_000n, bruno: 200_000n }, month: 0, day: 1,
      usages: [{ goal: "comun", member: "ana", pesos: 100_000n, status: "applied" }, { goal: "comun", member: "bruno", pesos: 120_000n, status: "approved" }],
      note: "Fondos propios aplicados y ajenos aprobados" },
    { key: "E6", type: "expense", scope: "shared", payer: "ana", pesos: 200_000n, shares: { ana: 100_000n, bruno: 100_000n }, month: 0, day: 1,
      usages: [{ goal: "comun", member: "bruno", pesos: 100_000n, status: "rejected" }], note: "Fondos ajenos rechazados" },
    { key: "E7", type: "expense", scope: "shared", payer: "bruno", pesos: 100_000n, shares: { ana: 50_000n, bruno: 50_000n }, month: 0, day: 1,
      usages: [{ goal: "comun", member: "ana", pesos: 50_000n, status: "cancelled" }], note: "Fondos ajenos retirados" },
    { key: "S1", type: "settlement", from: "bruno", to: "ana", pesos: 100_000n, month: 0, day: 1 },
    { key: "I1", type: "income", who: "ana", pesos: 3_000_000n, month: 0, day: 1 },
    { key: "E8", type: "expense", scope: "private", owner: "ana", pesos: 120_000n, month: 1, day: 1 },
    { key: "C3", type: "contribution", goal: "prov", member: "ana", pesos: 50_000n, month: 1, day: 1 },
    { key: "E9", type: "expense", scope: "shared", payer: "ana", pesos: 300_000n, shares: { ana: 150_000n, bruno: 150_000n }, month: 1, day: 1,
      usages: [{ goal: "comun", member: "ana", pesos: 60_000n, status: "applied" }] },
  ] satisfies readonly FixtureFact[],
  /** 2. Después de los hechos de M0. Σ: Ana 1.120.000; Bruno 660.000; Nosotros 1.260.000. */
  rowsAfterFacts: {
    0: {
      ana: [
        { shownAs: "day_to_day", pesos: 150_000n },
        { shownAs: "commitments", pesos: 300_000n },
        { shownAs: "provisions", goal: "prov", pesos: 70_000n },
        { shownAs: "shared", pesos: 600_000n, paidPesos: 100_000n },
      ],
      bruno: [
        { shownAs: "day_to_day", pesos: 480_000n, paidPesos: 120_000n },
        { shownAs: "commitments", pesos: 100_000n },
        { shownAs: "goals", goal: "comun", pesos: 80_000n },
      ],
      us: [
        { shownAs: "day_to_day", pesos: 980_000n, paidPesos: 220_000n },
        { shownAs: "commitments", pesos: 200_000n },
        { shownAs: "goals", goal: "comun", pesos: 80_000n },
      ],
    },
  } satisfies Record<number, ExpectedRows>,
  /** 3. Las correcciones de FR-048 en M0, acumulativas, con D en M0. */
  corrections: [
    { key: "Z1", description: "anulación de E1", changes: [{ fact: "E1", set: { status: "voided" } }],
      rows: { 0: { ana: [
        { shownAs: "commitments", pesos: 300_000n },
        { shownAs: "provisions", goal: "prov", pesos: 70_000n },
        { shownAs: "shared", pesos: 600_000n, paidPesos: 100_000n },
      ] } } },
    { key: "Z2", description: "edición de E2: $500.000 → $600.000, 300.000/300.000",
      changes: [{ fact: "E2", set: { pesos: 600_000n, shares: { ana: 300_000n, bruno: 300_000n } } }],
      rows: { 0: {
        ana: [
          { shownAs: "commitments", pesos: 300_000n },
          { shownAs: "provisions", goal: "prov", pesos: 70_000n },
          { shownAs: "shared", pesos: 650_000n, paidPesos: 100_000n },
        ],
        bruno: [
          { shownAs: "day_to_day", pesos: 530_000n, paidPesos: 120_000n },
          { shownAs: "commitments", pesos: 100_000n },
          { shownAs: "goals", goal: "comun", pesos: 80_000n },
        ],
        us: [
          { shownAs: "day_to_day", pesos: 1_080_000n, paidPesos: 220_000n },
          { shownAs: "commitments", pesos: 200_000n },
          { shownAs: "goals", goal: "comun", pesos: 80_000n },
        ],
      } } },
    { key: "Z3", description: "anulación del aporte C2 (22.13)", changes: [{ fact: "C2", set: { voided: true } }],
      rows: { 0: {
        bruno: [
          { shownAs: "day_to_day", pesos: 530_000n, paidPesos: 120_000n },
          { shownAs: "commitments", pesos: 100_000n },
        ],
        us: [
          { shownAs: "day_to_day", pesos: 1_080_000n, paidPesos: 220_000n },
          { shownAs: "commitments", pesos: 200_000n },
        ],
      } } },
    { key: "Z4", description: "reembolso completo como anulación de E3: sale de compromisos", changes: [{ fact: "E3", set: { status: "voided" } }],
      rows: { 0: { ana: [
        { shownAs: "provisions", goal: "prov", pesos: 70_000n },
        { shownAs: "shared", pesos: 650_000n, paidPesos: 100_000n },
      ] } } },
    { key: "Z5", description: "reembolso como ingreso: no baja nada",
      changes: [{ add: { key: "I2", type: "income", who: "ana", pesos: 300_000n, month: 0, day: 1, note: "Reembolso del seguro, anotado como ingreso" } }],
      rows: { 0: {
        ana: [
          { shownAs: "provisions", goal: "prov", pesos: 70_000n },
          { shownAs: "shared", pesos: 650_000n, paidPesos: 100_000n },
        ],
        bruno: [
          { shownAs: "day_to_day", pesos: 530_000n, paidPesos: 120_000n },
          { shownAs: "commitments", pesos: 100_000n },
        ],
        us: [
          { shownAs: "day_to_day", pesos: 1_080_000n, paidPesos: 220_000n },
          { shownAs: "commitments", pesos: 200_000n },
        ],
      } } },
    // 4. Con D en M+1: una corrección posterior sobre un gasto de M0 cambia lo ejecutado de M0 y nada de lo asignado.
    { key: "Z6", description: "con D en M+1, anulación de E7 (gasto de M0)", changes: [{ fact: "E7", set: { status: "voided" } }],
      rows: { 0: {
        ana: [
          { shownAs: "provisions", goal: "prov", pesos: 70_000n },
          { shownAs: "shared", pesos: 600_000n, paidPesos: 100_000n },
        ],
        bruno: [
          { shownAs: "day_to_day", pesos: 480_000n, paidPesos: 120_000n },
          { shownAs: "commitments", pesos: 100_000n },
        ],
        us: [
          { shownAs: "day_to_day", pesos: 980_000n, paidPesos: 220_000n },
          { shownAs: "commitments", pesos: 200_000n },
        ],
      } } },
  ] satisfies readonly Correction[],
  /** 5. Lo ejecutado de M+1, leído con D en M+1 (después de todas las correcciones). Σ: Ana 260.000; Bruno 150.000; Nosotros 240.000. */
  rowsMonth1: {
    1: {
      ana: [
        { shownAs: "day_to_day", pesos: 120_000n },
        { shownAs: "provisions", goal: "prov", pesos: 50_000n },
        { shownAs: "shared", pesos: 90_000n, paidPesos: 60_000n },
      ],
      bruno: [{ shownAs: "day_to_day", pesos: 150_000n }],
      us: [{ shownAs: "day_to_day", pesos: 240_000n, paidPesos: 60_000n }],
    },
  } satisfies Record<number, ExpectedRows>,
} as const;

// =====================================================================================================================
// Constructores de ENTRADAS (no calculan esperados)
// =====================================================================================================================
/** Pesos → unidades menores (× 100). */
export const minor = (pesos: bigint): bigint => pesos * 100n;
const pad = (n: number, w: number) => String(n).padStart(w, "0");
/** El primer día del mes `offset` meses después de m0 ('YYYY-MM-01'). */
export function monthAt(m0: string, offset: number): string {
  const idx = Number(m0.slice(0, 4)) * 12 + Number(m0.slice(5, 7)) - 1 + offset;
  return `${pad(Math.floor(idx / 12), 4)}-${pad((idx % 12) + 1, 2)}-01`;
}
/** 'YYYY-MM' del mes `offset` (forma de los tramos de R8). */
export const yearMonthAt = (m0: string, offset: number): string => monthAt(m0, offset).slice(0, 7);
/** Día civil desplazado n días (aritmética de enteros, sin zona). */
export function dayAt(day0: string, n: number): string {
  const [y, m, d] = day0.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** La carga de contracts/db-api.md («La carga»), con los importes como texto en unidades menores. */
export function toDbPayload(payload: FixturePayload, context: "me" | "us", goalId: (key: GoalKey) => string): Record<string, unknown> {
  const out: Record<string, unknown> = {
    allocations: payload.allocations.map((a) =>
      a.destination === "goal" ? { destination: "goal", goal_id: goalId(a.goal), amount_minor: String(minor(a.pesos)) }
        : a.destination === "other" ? { destination: "other", label: a.label, amount_minor: String(minor(a.pesos)) }
          : { destination: a.destination, amount_minor: String(minor(a.pesos)) }),
    provision_goal_ids: (payload.provisionGoals ?? []).map(goalId),
  };
  if (context === "me") {
    const base = payload.base ?? { mode: "none" };
    out.base = base.mode === "own" ? { mode: "own", amount_minor: String(minor(base.pesos)) } : { mode: base.mode };
    out.shared_figure_minor = payload.sharedFigure === undefined || payload.sharedFigure === null ? null : String(minor(payload.sharedFigure));
  } else if (payload.base) {
    out.base = { mode: payload.base.mode };
  }
  return out;
}

/** Revisión en la forma del dominio (src/domain/distribution), con metas por clave. */
export type BuiltRevision = {
  id: string; writeId: string; seq: number; part: number; op: Op;
  kind: "standing" | "adjustment" | "adjustment_cleared"; month: string;
  baseMode: "none" | "own" | "inherit"; baseMinor: bigint | null; baseWrittenOn: string | null;
  allocations: { destination: Destination; goalId: string | null; label: string | null; amountMinor: bigint }[];
  provisionGoalIds: string[]; sharedFigureMinor: bigint | null;
  /** Para la cifra de lo común (solo Yo): la pareja al escribir. */
  groupId: string | null;
};
/** El día de cada escritura en el dominio. */
export function writeDay(w: FixtureWrite, day0: string, m0: string): string {
  return w.dayMonthStart !== undefined ? monthAt(m0, w.dayMonthStart) : dayAt(day0, w.dayOffset ?? 0);
}
/**
 * Las revisiones de una raíz (persona y contexto) hasta la escritura `until` incluida: las escrituras aceptadas, en
 * orden, cada una con su `seq` y las revisiones que dice su esperado. El contenido es la carga de la escritura (o la de
 * `contentOf`); la fecha de la base es el día de `writtenBy`.
 */
export function buildRevisions(writes: readonly FixtureWrite[], who: PersonKey, context: "me" | "us",
  opts: Readonly<{ m0?: string; day0?: string; until?: string }> = {}): BuiltRevision[] {
  const m0 = opts.m0 ?? DOMAIN_M0, day0 = opts.day0 ?? DOMAIN_DAY0;
  const byId = new Map(writes.map((w) => [w.id, w]));
  const out: BuiltRevision[] = [];
  let seq = 0;
  for (const w of writes) {
    const root = context === "us" ? w.context === "us" : w.context === "me" && w.who === who;
    if (root && !isWriteError(w.expect)) {
      seq++;
      const ok = w.expect;
      ok.revisions.forEach((r, i) => {
        const src = byId.get(r.contentOf ?? w.id)!;
        const content = r.kind === "adjustment_cleared" ? null : src.payload ?? null;
        const couple = w.coupleActive ?? w.who !== "carla";
        out.push({
          id: `${w.id}#${i + 1}`, writeId: w.id, seq, part: i + 1, op: ok.op, kind: r.kind,
          month: r.month === "current" ? `${writeDay(w, day0, m0).slice(0, 8)}01` : monthAt(m0, r.month),
          baseMode: r.base.mode,
          baseMinor: r.base.mode === "own" ? minor(r.base.pesos) : null,
          baseWrittenOn: r.base.mode === "own" ? writeDay(byId.get(r.base.writtenBy)!, day0, m0) : null,
          allocations: (content?.allocations ?? []).map((a) => ({
            destination: a.destination, goalId: a.destination === "goal" ? a.goal : null, label: a.destination === "other" ? a.label : null, amountMinor: minor(a.pesos),
          })),
          provisionGoalIds: [...(content?.provisionGoals ?? [])],
          sharedFigureMinor: context === "me" && couple && content?.sharedFigure !== undefined && content?.sharedFigure !== null ? minor(content.sharedFigure) : null,
          groupId: context === "me" && couple ? COUPLE : null,
        });
      });
    }
    if (w.id === opts.until) break;
  }
  return out;
}

/** Hecho de dinero en la forma del oráculo del dominio (classify), con personas, metas y pareja por clave. */
export type BuiltFact =
  | { type: "expense"; id: string; date: string; status: "active" | "voided"; ownerUserId: string | null; groupId: string | null; amountMinor: bigint;
      shares: { userId: string; amountMinor: bigint }[];
      usages: { goalId: string; goalGroupId: string | null; memberUserId: string; amountMinor: bigint; status: UsageStatus }[];
      links: { ruleOwnerUserId: string | null; ruleGroupId: string | null; superseded: boolean }[] }
  | { type: "contribution" | "withdrawal"; id: string; date: string; goalId: string; goalGroupId: string | null; memberUserId: string; amountMinor: bigint; voided: boolean }
  | { type: "income" | "settlement"; id: string; date: string; amountMinor: bigint };
/** Aplica cambios de corrección (acumulativos) a la lista de hechos. */
export function applyChanges(facts: readonly FixtureFact[], changes: readonly FactChange[]): FixtureFact[] {
  let out = [...facts];
  for (const c of changes) {
    if ("add" in c) out.push(c.add);
    else out = out.map((f) => (f.key === c.fact ? ({ ...f, ...c.set } as FixtureFact) : f));
  }
  return out;
}
export function buildFacts(facts: readonly FixtureFact[], goals: readonly FixtureGoal[], rules: readonly FixtureRule[], m0 = DOMAIN_M0): BuiltFact[] {
  const goal = (key: GoalKey) => {
    const g = goals.find((x) => x.key === key);
    if (!g) throw new Error(`meta desconocida: ${key}`);
    return g;
  };
  const date = (f: FixtureFact) => `${monthAt(m0, f.month).slice(0, 8)}${pad(f.day, 2)}`;
  return facts.map((f): BuiltFact => {
    if (f.type === "expense") {
      const rule = f.link ? rules.find((r) => r.key === f.link) : undefined;
      if (f.link && !rule) throw new Error(`regla desconocida: ${f.link}`);
      return {
        type: "expense", id: f.key, date: date(f), status: f.status ?? "active",
        ownerUserId: f.scope === "private" ? f.owner : null, groupId: f.scope === "shared" ? COUPLE : null,
        amountMinor: minor(f.pesos),
        shares: f.scope === "shared" ? Object.entries(f.shares).map(([userId, pesos]) => ({ userId, amountMinor: minor(pesos as bigint) })) : [],
        usages: (f.usages ?? []).map((u) => ({ goalId: u.goal, goalGroupId: goal(u.goal).scope === "shared" ? COUPLE : null, memberUserId: u.member, amountMinor: minor(u.pesos), status: u.status })),
        links: rule ? [{ ruleOwnerUserId: rule.scope === "private" ? rule.owner : null, ruleGroupId: rule.scope === "shared" ? COUPLE : null, superseded: false }] : [],
      };
    }
    if (f.type === "contribution" || f.type === "withdrawal") {
      return { type: f.type, id: f.key, date: date(f), goalId: f.goal, goalGroupId: goal(f.goal).scope === "shared" ? COUPLE : null, memberUserId: f.member,
        amountMinor: minor(f.pesos), voided: f.voided ?? false };
    }
    return { type: f.type, id: f.key, date: date(f), amountMinor: minor(f.pesos) };
  });
}
