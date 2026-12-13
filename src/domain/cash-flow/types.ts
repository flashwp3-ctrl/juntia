// 011 · T003 · Entradas y salidas del dominio de Flujo y liquidez (ADR-024; data-model.md, «Cifras derivadas»).
// TODO en PESOS ENTEROS (bigint), como la 009 y la 010: la frontera con la base (src/lib/db/cash-flow.ts) divide entre 100
// al leer y es la única conversión. Ningún importe pasa por `number`.
//
// Las personas se identifican con un `userId` opaco: la frontera usa «me» para quien lee y «partner» para la otra persona,
// como los repartos de credits_screen y net_worth_screen; ningún identificador real llega al dominio.
import type { SplitMode } from "../allocations";
import type { CreditEvent, CreditTerms, ShareMember } from "../credits";
import type { Availability, ItemType, Snapshot } from "../net-worth";

export type FlowContext = "me" | "us";
/** 'YYYY-MM'. */
export type Month = string;
export type Member = Readonly<{ userId: string; joinOrder: number }>;

/** Forma del importe de una instancia (ADR-017 §1), ya resuelta a la versión exacta de la instancia. */
export type FlowAmount =
  | Readonly<{ kind: "fixed"; amount: bigint }>
  | Readonly<{ kind: "range"; min: bigint; max: bigint }>
  | Readonly<{ kind: "unknown" }>;

/** Estados de la proyección autorizada de la 007 (ADR-016 §5). Sin resolver = `forecast` o `pending`. */
export type OccurrenceState = "forecast" | "pending" | "confirmed" | "skipped" | "cancelled" | "consumed" | "outside";

/** Una fila de `recurring_occurrences_between`, tal como la devuelve la 007, con el importe de SU versión. */
export type FlowOccurrence = Readonly<{
  ruleId: string;
  kind: "expense" | "income" | "goal_contribution";
  context: FlowContext;
  position: number;
  plannedDate: string;
  versionNo: number;
  state: OccurrenceState;
  /** N de «cuota n de N»; nulo si la regla no tiene número de cuotas. */
  occurrenceCount: number | null;
  name: string;
  amount: FlowAmount;
  certainty: "fixed" | "estimated" | "conditional" | null;
  goalId: string | null;
}>;

/** Los datos de una versión exacta (`rule_id + version_no`) que `recurring_occurrences_between` no trae (F188-03). */
export type FlowRuleVersion = Readonly<{
  ruleId: string;
  versionNo: number;
  payer: string | null;
  splitMode: SplitMode | null;
  /** Porcentaje de cada persona (modo `percent`). */
  splitPercents: Readonly<Record<string, number>> | null;
  /** Partes por importe, en pesos (modo `amount`). */
  parts: Readonly<Record<string, bigint>> | null;
  conditionText: string | null;
  // Descriptivo (F191-01): lo muestran los comps; ninguna cifra lo usa.
  categoryId: string | null;
  /** La frecuencia de la regla («Anual», «mensual, el día 10»): unidad e intervalo de la regla; el día, de la versión. */
  unit: "once" | "day" | "week" | "month" | "semimonth";
  interval: number;
  refDay: number | null;
  weekday: number | null;
  semimonthDays: readonly number[] | null;
}>;

/** Un movimiento registrado del mes (activo, no anulado). */
export type FlowMovement = Readonly<{
  id: string;
  type: "income" | "expense";
  /** `me`: ingreso o gasto privado de quien lee; `us`: gasto de la pareja, por su importe completo. */
  context: FlowContext;
  date: string;
  amount: bigint;
  /** Solo en `us`: la asignación guardada de quien lee (`transaction_allocations`). */
  viewerShare: bigint | null;
  /** El vínculo con la instancia que lo creó, si lo hay: «cuota n de N» (FR-018). */
  occurrence: Readonly<{ ruleId: string; position: number; occurrenceCount: number | null }> | null;
  // Descriptivo (F191-01): el concepto visible es la descripción o, sin ella, la categoría. Ninguna cifra lo usa.
  description: string | null;
  categoryId: string;
  /** Solo en un gasto de la pareja: quién pagó y el reparto guardado (el de la transacción, no el de la regla). */
  payer: string | null;
  splitMode: SplitMode | null;
  splitPercents: Readonly<Record<string, number>> | null;
}>;

export type FlowCreditEvent = CreditEvent & Readonly<{ author: string }>;
export type FlowCredit = Readonly<{
  id: string;
  context: FlowContext;
  name: string;
  status: "active" | "paid" | "archived";
  terms: CreditTerms;
  /** Eventos NO anulados, como los entrega credits_screen. */
  events: readonly FlowCreditEvent[];
  recurringRuleId: string | null;
  /** Solo en Nosotros: la responsabilidad acordada (009, FR-075). */
  shares: readonly ShareMember[] | null;
}>;

/** Un movimiento del ledger de una meta (ADR-010). Importes en pesos. */
export type FlowGoalEntry = Readonly<{
  id: string;
  kind: "contribution" | "withdrawal" | "usage" | "void";
  memberUserId: string | null;
  amount: bigint | null;
  entryDate: string | null;
  voidsEntryId: string | null;
}>;
export type FlowGoal = Readonly<{
  id: string;
  context: FlowContext;
  /** Descriptivo (F191-01): el nombre de la meta; con `status`, identifica la meta vinculada. */
  name: string;
  goalType: string;
  status: "active" | "completed" | "archived";
  entries: readonly FlowGoalEntry[];
}>;

/** Una foto de la 010 con su autor (11·2b, «por Ana»): descriptivo; las cifras usan solo lo de `Snapshot`. */
export type FlowSnapshot = Snapshot & Readonly<{ author: string }>;
/** Una cuenta de la 010 (clase `account`), con sus fotos no anuladas. */
export type FlowAccount = Readonly<{
  id: string;
  context: FlowContext;
  name: string;
  itemType: ItemType;
  availability: Availability | null;
  maturityDate: string | null;
  status: "active" | "archived";
  snapshots: readonly FlowSnapshot[];
  shares: readonly ShareMember[] | null;
}>;

/** Vínculo meta–cuenta (C-9). `itemId` nulo = desvinculada (la fila se conserva). */
export type GoalLink = Readonly<{ goalId: string; itemId: string | null; version: number }>;

export type EssentialDeclaration = Readonly<{
  id: string;
  context: FlowContext;
  amount: bigint;
  /** 'YYYY-MM-DD' en America/Bogota. */
  declaredOn: string;
  /** Quien declaró la vigente (FR-061, FR-074): «me» o «partner», como en los contratos anteriores. Descriptivo. */
  author: string;
  /** UTC de ancho fijo: se compara como texto. */
  createdAt: string;
}>;

/** Una regla candidata a compromiso con fin (C-15) y su proyección por regla (`p_rule_id`). */
export type CommitmentRule = Readonly<{
  ruleId: string;
  name: string;
  kind: "expense" | "income" | "goal_contribution";
  context: FlowContext;
  unit: "once" | "day" | "week" | "month" | "semimonth";
  endDate: string | null;
  occurrenceCount: number | null;
}>;
export type CommitmentSource = Readonly<{ rule: CommitmentRule; occurrences: readonly FlowOccurrence[] }>;

/** Lo que entrega la lectura `cash_flow_month`, ya en pesos. */
export type CashFlowInput = Readonly<{
  context: FlowContext;
  month: Month;
  today: string;
  /** Quien lee. */
  viewer: string;
  /** La pareja activa, por orden de ingreso; vacía sin pareja. */
  members: readonly Member[];
  /** Del mes. En `me`: lo propio y, con `context: "us"`, los gastos de la pareja (para «tu parte»). */
  movements: readonly FlowMovement[];
  /** Instancias del mes. En `me`: también las de Nosotros (para «tu parte»). */
  occurrences: readonly FlowOccurrence[];
  versions: readonly FlowRuleVersion[];
  /** En `me`: los propios y, con `context: "us"`, los de Nosotros. */
  credits: readonly FlowCredit[];
  goals: readonly FlowGoal[];
  accounts: readonly FlowAccount[];
  links: readonly GoalLink[];
  essential: readonly EssentialDeclaration[];
  commitments: readonly CommitmentSource[];
}>;
