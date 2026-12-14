// 012 · T003 · Entradas y salidas del dominio de Proyecciones y escenarios (ADR-025; data-model.md). TODO en PESOS ENTEROS
// (bigint), como la 009 a la 011: la frontera con la base es la única conversión y ningún importe pasa por `number`. Las
// personas se identifican con un `userId` opaco. Nada de esto se guarda: la proyección se calcula al leer.
import type { CreditMode, ProjectionFrequency } from "./vocabulary";
import type { CommitmentSource, FlowContext, FlowCredit, FlowGoal, FlowOccurrence, FlowRuleVersion, Member, Month } from "../cash-flow/types";
import type { B2 } from "../cash-flow/forecast";
import type { GroupKey } from "../cash-flow/liquidity";
import type { NetWorthItemInput } from "../net-worth";

export type { CreditMode, ProjectionFrequency } from "./vocabulary";

/** Un elemento de la 010 (cuenta, bien u otra deuda) con su contexto. */
export type ProjectionItem = NetWorthItemInput & Readonly<{
  context: FlowContext; name: string;
  /** Solo en cuentas. */
  availability: Exclude<GroupKey, "unspecified"> | null;
}>;
export type ProjectionGoal = FlowGoal & Readonly<{ target: bigint }>;
export type FixedAmount = Readonly<{ kind: "fixed"; amount: bigint }>;
export type RangeAmount = Readonly<{ kind: "range"; min: bigint; max: bigint }>;
export type Amount = FixedAmount | RangeAmount;
export type OtherExpenses = Readonly<{ kind: "none" }> | Amount;

/** Los supuestos de la base vigentes de un contexto (data-model.md). */
export type BaseAssumptions = Readonly<{
  /** Solo Yo. */
  startGroups: readonly GroupKey[] | null;
  otherExpenses: OtherExpenses;
  includePartnerShare: boolean | null;
  defaultHorizonMonths: number;
}>;
/** C-10: la recurrencia que paga un bien. `itemId` nulo = marca quitada. */
export type AssetPaymentMark = Readonly<{ ruleId: string; itemId: string | null }>;

/** Lo que entregará `projection_inputs`, ya en pesos. */
export type ProjectionInput = Readonly<{
  today: string;
  viewer: string;
  members: readonly Member[];
  /** Desde el día 1 del mes en curso; en Yo, también las de Nosotros. */
  occurrences: readonly FlowOccurrence[];
  versions: readonly FlowRuleVersion[];
  credits: readonly FlowCredit[];
  goals: readonly ProjectionGoal[];
  items: readonly ProjectionItem[];
  assumptions: Readonly<Partial<Record<FlowContext, BaseAssumptions>>>;
  marks: readonly AssetPaymentMark[];
  /** Las reglas con fin, con su proyección por regla (FR-023). */
  commitments: readonly CommitmentSource[];
}>;

// ---------------------------------------------------------------------------------------------------------------- Ajustes
type AdjustmentBase = Readonly<{ id: string; position: number; startsOn: string }>;
export type Adjustment = AdjustmentBase & (
  | Readonly<{ kind: "income_change"; ruleId: string; amount: bigint; endsOn: string | null }>
  | Readonly<{ kind: "income_new"; label: string; amount: Amount; frequency: ProjectionFrequency; endsOn: string | null; installments: number | null }>
  | Readonly<{ kind: "income_include_conditional"; ruleId: string; amount: bigint | null; endsOn: string | null }>
  | Readonly<{ kind: "expense_once"; label: string; amount: bigint; installments: number | null; shareFirstMemberBp: number | null }>
  | Readonly<{ kind: "expense_monthly"; ruleId: string | null; label: string | null; amount: Amount; endsOn: string | null; installments: number | null; shareFirstMemberBp: number | null }>
  | Readonly<{ kind: "credit_extra_payment"; creditId: string; amount: bigint; frequency: ProjectionFrequency; creditMode: CreditMode }>
  | Readonly<{ kind: "credit_hypothetical"; label: string; amount: bigint; rateEaMillionths: number; installments: number; shareFirstMemberBp: number | null }>
  | Readonly<{ kind: "goal_contribution"; goalId: string | null; label: string | null; goalTarget: bigint | null; amount: bigint; frequency: ProjectionFrequency; endsOn: string | null; installments: number | null }>
  | Readonly<{ kind: "asset_value"; itemId: string | null; label: string | null; amount: bigint; rateEaMillionths: number | null }>
  | Readonly<{ kind: "invest"; amount: bigint; rateEaMillionths: number | null }>
  | Readonly<{ kind: "base_override"; otherExpenses: OtherExpenses | null; includePartnerShare: boolean | null }>
);
export type AdjustmentKind = Adjustment["kind"];
export type Scenario = Readonly<{ id: string; context: FlowContext; name: string; horizonMonths: number; adjustments: readonly Adjustment[] }>;

/** `no_effect`: lo que apuntaba no está o no cae en el horizonte. No dice por qué (FR-066). `expired`: ya pasó (FR-069). */
export type AdjustmentStatus = Readonly<{ id: string; status: "applied" | "no_effect" | "expired" }>;

// ---------------------------------------------------------------------------------------------------------------- Salidas
/** Los dos extremos (ADR-017 §2): nunca un punto medio. Sin rangos, `low === high`. */
export type Band = Readonly<{ low: bigint; high: bigint }>;
export type MemberPart = Readonly<{ userId: string; amount: Amount }>;
export type LineSource =
  | "recurrence" | "credit_table" | "partner_share" | "other_expenses"
  | "adjustment" | "prepayment" | "hypothetical_credit" | "investment";
export type Line = Readonly<{
  direction: "in" | "out";
  source: LineSource;
  /** La regla, el crédito o el ajuste del que sale. */
  ref: string;
  /** Nula en lo que no tiene día («otros gastos», «tu parte»). */
  date: string | null;
  amount: Amount;
  /** Solo en Nosotros: la parte de cada uno. Suman exactamente `amount`. */
  parts: readonly MemberPart[] | null;
}>;

export type YourShareMonth = Readonly<{
  /** Saldos declarados de las cuentas de Nosotros por grupo: tu parte. */
  accounts: Readonly<Partial<Record<GroupKey, bigint>>>;
  assets: bigint | null;
  otherDebts: bigint | null;
  credits: readonly Readonly<{ creditId: string; balance: bigint; mine: bigint }>[];
  /** Aportes programados propios y de los ajustes a metas de Nosotros (FR-050). */
  goalContributions: bigint | null;
}>;

export type MonthProjection = Readonly<{
  month: Month;
  lines: readonly Line[];
  /** Entradas − salidas. */
  flow: Band;
  /** Nulo en Nosotros y en Yo sin punto de partida. */
  balance: Band | null;
  debts: readonly Readonly<{ creditId: string; balance: bigint }>[];
  debtTotal: bigint | null;
  otherDebts: bigint | null;
  otherAccounts: bigint | null;
  assets: readonly Readonly<{ itemId: string; value: bigint }>[];
  assetTotal: bigint | null;
  investments: bigint | null;
  netWorth: Band | null;
  /** Lo apartado para metas: nunca se resta del saldo (FR-022). */
  earmarked: bigint | null;
  /** Lo que sale en el mes en forma b2 (ADR-017 §4). */
  commitments: B2;
  /** Abonos de un escenario de Yo a créditos de Nosotros en el mes (FR-066). */
  contributedToUs: bigint | null;
  yourShare: YourShareMonth | null;
}>;

export type GoalProjection = Readonly<{
  id: string; name: string; supposed: boolean; target: bigint;
  balances: readonly bigint[];
  alreadyReached: boolean;
  /** Primer mes en que llegaría a su objetivo; nulo si no llega en el horizonte o ya había llegado. */
  reachedMonth: Month | null;
}>;
export type CreditSummary = Readonly<{
  creditId: string; name: string; supposed: boolean;
  balanceAtEnd: bigint;
  /** Intereses de las cuotas desde hoy hasta el cierre del horizonte. */
  horizonInterest: bigint;
  /** Fecha estimada de la última cuota o del abono que lo salda, aunque caiga después del horizonte. */
  estimatedEnd: string | null;
  estimatedInstallments: number | null;
  origin: "calculated" | "anchored";
  /** Desde esta fecha la cuota sale de la tabla simulada (FR-030). */
  simulatedFrom: string | null;
}>;
export type ClippedPrepayment = Readonly<{ adjustmentId: string; creditId: string; requested: bigint; applied: bigint; paysOff: boolean }>;
export type AfterHorizon = Readonly<{ ref: string; source: "recurrence" | "adjustment"; count: number; amount: B2; lastDate: string }>;
export type Alert =
  | Readonly<{ code: "balance_below_zero"; edge: "low" | "high"; month: Month }>
  | Readonly<{ code: "earmarked_exceeds_balance"; month: Month }>
  | Readonly<{ code: "several_one_off_expenses"; month: Month }>
  | Readonly<{ code: "no_other_expenses" }>
  | Readonly<{ code: "no_start_point" }>
  | Readonly<{ code: "stale_start_point"; count: number; of: number }>
  | Readonly<{ code: "unmarked_installments"; ruleId: string; count: number }>
  | Readonly<{ code: "mark_not_fixed"; ruleId: string }>
  | Readonly<{ code: "prepayment_clipped" } & ClippedPrepayment>;

export type StartPoint = Readonly<{ amount: bigint; oldestDate: string; staleCount: number; accountCount: number; groups: readonly GroupKey[] }>;
export type OutsideBase = Readonly<{ ruleId: string; date: string; reason: "conditional" | "unknown"; amount: FixedAmount | RangeAmount | null }>;

export type Projection = Readonly<{
  algorithmVersion: number;
  context: FlowContext;
  horizonMonths: number;
  startPoint: StartPoint | null;
  months: readonly MonthProjection[];
  goals: readonly GoalProjection[];
  credits: readonly CreditSummary[];
  outsideBase: readonly OutsideBase[];
  afterHorizon: readonly AfterHorizon[];
  adjustments: readonly AdjustmentStatus[];
  alerts: readonly Alert[];
  assumptions: Readonly<{ otherExpenses: OtherExpenses; includePartnerShare: boolean | null; startGroups: readonly GroupKey[] | null }>;
}>;
