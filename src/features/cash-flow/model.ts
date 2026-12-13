// 011 PR B · T020 a T028 (comps 11·1 a 11·3; FR-001 a FR-101). El modelo de la pantalla de Flujo, armado en el servidor con
// lo que ya calculó el dominio (`cashFlow`, PR A) y lo descriptivo de la lectura (F191-01): nombres, autores, frecuencia y
// reparto. Sin React ni "use client": lo importan la carga del servidor, las pruebas y el arnés de capturas.
//
// Este módulo NO calcula cifras: copia las del dominio y les pone nombre. No suma, resta ni compara lo previsto con lo
// real, un saldo con lo previsto, lo propio con «tu parte», las cuotas de la tabla con las instancias ni los compromisos
// entre sí (ADR-024 §3; FR-020, FR-042, FR-072). Los únicos recuentos son de filas (cuántos ingresos, cuántas instancias).
// Lo único que decide es descriptivo: si una instancia ya está pendiente o todavía es futura, por su fecha prevista frente
// al hoy de la lectura (DB-B1), sin redefinir los estados de la 007.
import type { SplitMode } from "@/domain/allocations";
import {
  addMonths, currentDeclaration, flowGoalBalance, HORIZON_MONTHS, isEssentialStale, versionOf, type B2, type CashFlowInput, type CashFlow,
  type Difference, type FlowAmount, type FlowContext, type FlowRuleVersion, type GroupKey, type MonthKind,
  type RealShare, type ForecastShare,
} from "@/domain/cash-flow";
import type { Availability, ItemType } from "@/domain/net-worth";
import { currentSnapshot } from "@/domain/net-worth/snapshot";

/** Los nombres visibles de las personas de la lectura («me» y «partner» en la frontera; «ana» y «beto» en los casos). */
export type Names = Readonly<Record<string, string>>;

export type MovementRow = Readonly<{
  id: string; date: string; type: "income" | "expense"; amount: bigint; concept: string;
  /** «cuota n de N» cuando el movimiento está vinculado a su instancia (FR-018). */
  installment: Readonly<{ position: number; count: number | null }> | null;
  fromRecurrence: boolean;
  /** Solo en un gasto de la pareja: quién pagó y el reparto guardado. */
  payer: string | null; split: SplitLabel | null;
}>;
export type SplitLabel = Readonly<{ mode: SplitMode; percents: readonly number[] | null }>;
export type GoalRow = Readonly<{ id: string; goalName: string; date: string; amount: bigint; author: string | null }>;
export type PrepaymentRow = Readonly<{ id: string; creditId: string; creditName: string; date: string; amount: bigint; author: string | null }>;

export type RealModel = Readonly<{
  income: bigint | null; incomeCount: number; incomeNames: readonly string[];
  expenses: bigint | null; expenseCount: number; expenseNames: readonly string[];
  noSharedIncome: boolean;
  difference: Difference | null;
  prepayments: Readonly<{ total: bigint | null; items: readonly PrepaymentRow[] }>;
  contributions: Readonly<{ total: bigint | null; items: readonly GoalRow[] }>;
  withdrawals: Readonly<{ total: bigint | null; items: readonly GoalRow[] }>;
  movements: readonly MovementRow[];
}>;

export type InstanceRow = Readonly<{
  key: string; ruleId: string; position: number; occurrenceCount: number | null; name: string; kind: "expense" | "income" | "goal_contribution";
  date: string; amount: FlowAmount; conditional: boolean; conditionText: string | null;
  /** DB-B1: la fecha prevista ya llegó (hoy o antes) y sigue sin resolver. Si es posterior a hoy, es futura. */
  pending: boolean;
  payer: string | null; split: SplitLabel | null; goalName: string | null;
  /** Para decir «Anual» o «Trimestral» en la fila (11·1a); la mensual no se rotula. */
  frequency: Frequency | null;
  /** 11·1d: la recurrencia que el aviso de posible doble registro señala, sin vínculo con el crédito. */
  unlinkedCredit: boolean;
}>;
export type TableRow = Readonly<{
  key: string; creditId: string; creditName: string; n: number; termMonths: number | null; dueDate: string; amount: bigint;
  /** F3b: aviso neutro de posible doble registro; `ruleName` es la recurrencia que lo provoca, si se pudo nombrar. */
  possibleDouble: Readonly<{ ruleName: string | null }> | null;
}>;
export type ForecastModel = Readonly<{
  income: (B2 & Readonly<{ conditional: readonly InstanceRow[] }>) | null;
  expenses: B2 & Readonly<{ unknown: readonly InstanceRow[] }>;
  expenseNames: readonly string[];
  /** «Salario · 1 ene» bajo «Entra» (11·1c): los ingresos previstos que suman, con su fecha. */
  incomeItems: readonly Readonly<{ name: string; date: string }>[];
  table: Readonly<{ total: bigint | null; items: readonly TableRow[] }>;
  scheduled: Readonly<{ total: bigint | null; items: readonly InstanceRow[] }> | null;
  instances: readonly InstanceRow[];
  paidRule: readonly Readonly<{ creditId: string; creditName: string; ruleName: string | null }>[];
  /** Nada previsto en el mes (ninguna instancia, cuota de la tabla ni aporte). */
  nothing: boolean;
}>;

export type CommitmentModel = Readonly<{
  ruleId: string; name: string; remainingCount: number; remaining: B2; last: Readonly<{ position: number; plannedDate: string }> | null;
  occurrenceCount: number | null; frequency: Frequency | null; payer: string | null; split: SplitLabel | null; categoryId: string | null;
  pastUnresolved: readonly Readonly<{ position: number; plannedDate: string }>[];
}>;
export type Frequency = Readonly<{ unit: FlowRuleVersion["unit"]; interval: number; refDay: number | null; weekday: number | null; semimonthDays: readonly number[] | null }>;

export type AccountModel = Readonly<{
  id: string; name: string; itemType: ItemType; availability: Availability | null; maturityDate: string | null;
  value: bigint | null; asOfDate: string | null; stale: boolean; staleDays: number | null;
  earmarked: bigint | null; earmarkExceedsBalance: boolean;
  /** V-M4: en Nosotros, quién declaró el saldo vigente («· por Ana»; F191-01). */
  author: string | null;
  goals: readonly Readonly<{ id: string; name: string; balance: bigint; linkVersion: number; status: "active" | "completed" | "archived" }>[];
}>;
export type GroupModel = Readonly<{
  key: GroupKey; declaredTotal: bigint | null; oldestDate: string | null; staleCount: number; accounts: readonly AccountModel[];
}>;
export type LiquidityModel = Readonly<{
  groups: readonly GroupModel[];
  /** Solo en Yo con cuentas de Nosotros: «tu parte» por grupo, aparte; los grupos sin parte no se listan. */
  yourShare: readonly Readonly<{ key: GroupKey; viewerPart: bigint }>[] | null;
  /** Ninguna cuenta activa en el contexto (11·2d). */
  noAccounts: boolean;
  allStale: boolean;
}>;

export type EmergencyGoal = Readonly<{
  id: string; name: string; balance: bigint;
  account: Readonly<{ name: string; group: GroupKey; asOfDate: string | null; stale: boolean; earmarkExceedsBalance: boolean }> | null;
}>;
export type EssentialModel = Readonly<{ id: string; amount: bigint; declaredOn: string; author: string | null; stale: boolean }>;
export type CoverageModel = Readonly<{
  status: "noDeclaration" | "noEmergencyGoal" | "theoretical";
  /** Décimas de mes, truncadas; solo con `theoretical`. */
  tenths: bigint | null;
  emergencyBalance: bigint | null;
  goals: readonly EmergencyGoal[];
  essential: EssentialModel | null;
}>;

/** Lo que la hoja de vincular necesita: las metas del contexto y su vínculo vigente, con la versión de apertura. */
export type LinkableGoal = Readonly<{ id: string; name: string; status: "active" | "completed"; itemId: string | null; linkVersion: number | null }>;

export type FlowModel = Readonly<{
  context: FlowContext; month: string; today: string; kind: MonthKind;
  nav: Readonly<{ previous: string; next: string | null; current: string; last: string; futureIndex: number | null }>;
  /** Nada en el mes: ni real, ni registrado con fecha futura, ni previsto, ni avisos (11·1i). */
  empty: boolean;
  real: RealModel | null;
  futureDated: readonly MovementRow[];
  forecast: ForecastModel | null;
  pastUnresolvedCount: number | null;
  maturities: readonly Readonly<{ itemId: string; name: string; date: string }>[];
  yourShare: Readonly<{ real: RealShare | null; forecast: ForecastShare | null }> | null;
  /** C-15 · solo en el mes en curso (P-5). Una línea por compromiso, sin total. */
  commitments: readonly CommitmentModel[];
  liquidity: LiquidityModel;
  coverage: CoverageModel;
  linkable: readonly LinkableGoal[];
  /** La declaración vigente del gasto esencial del contexto, la que se congela al abrir la hoja (F181-01). */
  essentialCurrentId: string | null;
  names: Names;
}>;

const civil = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000;
const daysBetween = (from: string, to: string) => Math.round(civil(to) - civil(from));
const nameOf = (names: Names, person: string | null) => (person === null ? null : names[person] ?? null);

function splitOf(mode: SplitMode | null, percents: Readonly<Record<string, number>> | null, order: readonly string[]): SplitLabel | null {
  if (mode === null) return null;
  if (mode !== "percent" || percents === null) return { mode, percents: null };
  return { mode, percents: order.map((p) => percents[p] ?? 0) };
}

/** El concepto visible de un movimiento: su descripción o, sin ella, su categoría (F191-01). */
export type CategoryName = (categoryId: string) => string;

/** El modelo de la pantalla. `names` pone nombre a las personas; `category`, a las categorías. */
export function buildFlowModel(input: CashFlowInput, flow: CashFlow, names: Names, category: CategoryName): FlowModel {
  const order = [...input.members].sort((a, b) => a.joinOrder - b.joinOrder).map((m) => m.userId);
  const { month: mf } = flow;
  const current = input.today.slice(0, 7);
  const last = addMonths(current, HORIZON_MONTHS);
  const goalName = new Map(input.goals.map((g) => [g.id, g.name]));
  const creditOf = new Map(input.credits.map((c) => [c.id, c]));
  const movementOf = new Map(input.movements.map((m) => [m.id, m]));
  const occurrenceOf = new Map(input.occurrences.map((o) => [`${o.ruleId}#${o.position}`, o]));

  const movementRow = (id: string): MovementRow => {
    const m = movementOf.get(id)!;
    return {
      id: m.id, date: m.date, type: m.type, amount: m.amount, concept: m.description?.trim() || category(m.categoryId),
      // «Cuota n de N» solo para una recurrencia con fin (11·1a): sin fin, «Confirmado desde su recurrencia».
      installment: m.occurrence === null || m.occurrence.occurrenceCount === null ? null : { position: m.occurrence.position, count: m.occurrence.occurrenceCount },
      fromRecurrence: m.occurrence !== null,
      payer: m.context === "us" ? nameOf(names, m.payer) : null,
      split: m.context === "us" ? splitOf(m.splitMode, m.splitPercents, order) : null,
    };
  };

  const instanceRow = (item: { ruleId: string; position: number; occurrenceCount: number | null; name: string; kind: InstanceRow["kind"]; plannedDate: string; versionNo: number; amount: FlowAmount; conditionText: string | null }): InstanceRow => {
    const o = occurrenceOf.get(`${item.ruleId}#${item.position}`);
    const v = input.versions.find((x) => x.ruleId === item.ruleId && x.versionNo === item.versionNo) ?? null;
    const shared = o?.context === "us";
    return {
      key: `${item.ruleId}#${item.position}`, ruleId: item.ruleId, position: item.position, occurrenceCount: item.occurrenceCount,
      name: item.name, kind: item.kind, date: item.plannedDate, amount: item.amount,
      conditional: o?.certainty === "conditional", conditionText: item.conditionText,
      pending: item.plannedDate <= input.today,
      payer: shared && v ? nameOf(names, v.payer) : null,
      split: shared && v ? splitOf(v.splitMode, v.splitPercents, order) : null,
      goalName: o?.goalId ? goalName.get(o.goalId) ?? null : null,
      unlinkedCredit: false,
      frequency: v ? { unit: v.unit, interval: v.interval, refDay: v.refDay, weekday: v.weekday, semimonthDays: v.semimonthDays } : null,
    };
  };

  // --- Lo real ----------------------------------------------------------------------------------------------------------
  let real: RealModel | null = null;
  if (mf.real !== null) {
    const rows = mf.real.movements.map((m) => movementRow(m.id));
    const income = rows.filter((r) => r.type === "income");
    const expenses = rows.filter((r) => r.type === "expense");
    const goalRows = (items: typeof mf.real.contributions.items): GoalRow[] =>
      items.map((g) => ({ id: g.entryId, goalName: goalName.get(g.goalId) ?? "", date: g.date, amount: g.amount, author: nameOf(names, g.author) }));
    real = {
      income: mf.real.income, incomeCount: income.length, incomeNames: income.map((r) => r.concept),
      expenses: mf.real.expenses, expenseCount: expenses.length, expenseNames: expenses.map((r) => r.concept),
      noSharedIncome: mf.real.noSharedIncome, difference: mf.real.difference,
      prepayments: {
        total: mf.real.prepayments.total,
        items: mf.real.prepayments.items.map((p) => ({ id: p.eventId, creditId: p.creditId, creditName: p.creditName, date: p.date, amount: p.amount, author: nameOf(names, p.author) })),
      },
      contributions: { total: mf.real.contributions.total, items: goalRows(mf.real.contributions.items) },
      withdrawals: { total: mf.real.withdrawals.total, items: goalRows(mf.real.withdrawals.items) },
      movements: rows,
    };
  }

  // --- Lo previsto ------------------------------------------------------------------------------------------------------
  let forecast: ForecastModel | null = null;
  if (mf.forecast !== null) {
    const fc = mf.forecast;
    const instances = fc.items.map(instanceRow);
    const byKey = new Map(instances.map((i) => [i.key, i]));
    const pick = (items: readonly { ruleId: string; position: number }[]) => items.map((i) => byKey.get(`${i.ruleId}#${i.position}`)!);
    const linked = new Set(input.credits.map((c) => c.recurringRuleId).filter((x): x is string => x !== null));
    const table: TableRow[] = fc.tableInstallments.items.map((t) => {
      const credit = creditOf.get(t.creditId);
      // El aviso lo decide el dominio (`possibleDoubleCount`); aquí solo se busca el nombre de la recurrencia, por el mismo
      // criterio, para decir cuál es (11·1d). Si no se encuentra, el aviso sale sin nombre.
      const twin = t.possibleDoubleCount ? input.occurrences.find((o) => o.context === input.context && o.kind === "expense" && !linked.has(o.ruleId)
        && o.amount.kind === "fixed" && o.amount.amount === t.amount && o.plannedDate.slice(0, 7) === t.dueDate.slice(0, 7)
        && o.plannedDate.slice(8, 10) === t.dueDate.slice(8, 10)) : undefined;
      return {
        key: `${t.creditId}#${t.n}`, creditId: t.creditId, creditName: t.creditName, n: t.n, termMonths: credit?.terms.termMonths ?? null,
        dueDate: t.dueDate, amount: t.amount, possibleDouble: t.possibleDoubleCount ? { ruleName: twin?.name ?? null } : null,
      };
    });
    const twins = new Set(fc.tableInstallments.items.flatMap((t) => {
      if (!t.possibleDoubleCount) return [];
      const twin = input.occurrences.find((o) => o.context === input.context && o.kind === "expense" && !linked.has(o.ruleId)
        && o.amount.kind === "fixed" && o.amount.amount === t.amount && o.plannedDate === t.dueDate);
      return twin ? [twin.ruleId] : [];
    }));
    const marked = instances.map((i) => (twins.has(i.ruleId) ? { ...i, unlinkedCredit: true } : i));
    const expenseNames = [...new Set(instances.filter((i) => i.kind === "expense").map((i) => i.name))];
    forecast = {
      income: fc.income === null ? null : { fixed: fc.income.fixed, range: fc.income.range, conditional: pick(fc.income.conditional) },
      expenses: { fixed: fc.expenses.fixed, range: fc.expenses.range, unknown: pick(fc.expenses.unknown) },
      expenseNames,
      incomeItems: instances.filter((i) => i.kind === "income" && !i.conditional).map((i) => ({ name: i.name, date: i.date })),
      table: { total: fc.tableInstallments.total, items: table },
      scheduled: fc.scheduledContributions === null ? null : { total: fc.scheduledContributions.total, items: pick(fc.scheduledContributions.items) },
      instances: marked,
      paidRule: fc.paidRule.map((w) => ({ creditId: w.creditId, creditName: creditOf.get(w.creditId)?.name ?? "", ruleName: input.occurrences.find((o) => o.ruleId === w.ruleId)?.name ?? null })),
      nothing: instances.length === 0 && table.length === 0,
    };
  }

  // --- Compromisos con fin (solo en el mes en curso; P-5) -----------------------------------------------------------------
  const commitments: CommitmentModel[] = mf.kind !== "current" ? [] : flow.commitments.map((line) => {
    const source = input.commitments.find((s) => s.rule.ruleId === line.ruleId);
    const lastOcc = source?.occurrences.at(-1);
    // La versión de la última instancia da la frecuencia, quién paga y el reparto (descriptivo). El dominio ya comprobó
    // que cada instancia casa con su versión (F188-01); si no casara, la línea sale sin esa descripción.
    let v: FlowRuleVersion | null = null;
    try { v = lastOcc ? versionOf(lastOcc, input.versions) : null; } catch { v = null; }
    return {
      ruleId: line.ruleId, name: line.name, remainingCount: line.remainingCount, remaining: line.remaining, last: line.last,
      occurrenceCount: line.occurrenceCount,
      frequency: v ? { unit: v.unit, interval: v.interval, refDay: v.refDay, weekday: v.weekday, semimonthDays: v.semimonthDays } : null,
      payer: line.context === "us" && v ? nameOf(names, v.payer) : null,
      split: line.context === "us" && v ? splitOf(v.splitMode, v.splitPercents, order) : null,
      categoryId: v?.categoryId ?? null,
      pastUnresolved: line.pastUnresolved,
    };
  });

  // --- Dónde está el dinero ---------------------------------------------------------------------------------------------
  const goalsById = new Map(input.goals.map((g) => [g.id, g]));
  const linkOf = new Map(input.links.map((l) => [l.goalId, l]));
  const accountOf = new Map(input.accounts.map((a) => [a.id, a]));
  const groups: GroupModel[] = flow.liquidity.groups.map((g) => ({
    key: g.key, declaredTotal: g.declaredTotal, oldestDate: g.oldestDate, staleCount: g.staleCount,
    accounts: g.accounts.map((a): AccountModel => ({
      id: a.id, name: a.name, itemType: a.itemType, availability: a.availability, maturityDate: a.maturityDate,
      value: a.value, asOfDate: a.asOfDate, stale: a.stale, staleDays: a.stale && a.asOfDate ? daysBetween(a.asOfDate, input.today) : null,
      earmarked: a.earmarked, earmarkExceedsBalance: a.earmarkExceedsBalance,
      author: input.context === "us" ? nameOf(names, (currentSnapshot(accountOf.get(a.id)?.snapshots ?? []) as { author?: string } | null)?.author ?? null) : null,
      goals: a.goalIds.map((id) => {
        const goal = goalsById.get(id)!;
        return { id, name: goal.name, balance: flowGoalBalance(goal), linkVersion: linkOf.get(id)?.version ?? 0, status: goal.status };
      }),
    })),
  }));
  const accountsInContext = groups.reduce((n, g) => n + g.accounts.length, 0);
  const withBalance = groups.flatMap((g) => g.accounts).filter((a) => a.value !== null);
  const liquidity: LiquidityModel = {
    groups,
    yourShare: flow.liquidity.yourShare === null ? null
      : flow.liquidity.yourShare.filter((s): s is { key: GroupKey; viewerPart: bigint } => s.viewerPart !== null),
    noAccounts: accountsInContext === 0,
    allStale: withBalance.length > 0 && withBalance.every((a) => a.stale),
  };

  // --- Cobertura teórica ------------------------------------------------------------------------------------------------
  const cov = flow.coverage;
  const emergency = input.goals.filter((g) => g.context === input.context && g.goalType === "emergency" && g.status === "active")
    .sort((a, b) => (a.name !== b.name ? (a.name < b.name ? -1 : 1) : a.id < b.id ? -1 : 1));
  const lines = new Map(flow.liquidity.groups.flatMap((g) => g.accounts.map((a) => [a.id, { line: a, group: g.key }] as const)));
  const goals: EmergencyGoal[] = emergency.map((g) => {
    const link = linkOf.get(g.id);
    const hit = link?.itemId ? lines.get(link.itemId) : undefined;
    return {
      id: g.id, name: g.name, balance: flowGoalBalance(g),
      account: hit ? { name: hit.line.name, group: hit.group, asOfDate: hit.line.asOfDate, stale: hit.line.stale, earmarkExceedsBalance: hit.line.earmarkExceedsBalance } : null,
    };
  });
  const essential = cov.status === "noDeclaration" ? null : cov.essential;
  const coverage: CoverageModel = {
    status: cov.status,
    tenths: cov.status === "theoretical" ? cov.tenths : null,
    emergencyBalance: "emergencyBalance" in cov ? cov.emergencyBalance : null,
    goals,
    essential: essential === null ? null : {
      id: essential.id, amount: essential.amount, declaredOn: essential.declaredOn, author: nameOf(names, essential.author),
      stale: isEssentialStale(essential.declaredOn, input.today),
    },
  };
  const currentEssential = currentDeclaration(input.essential, input.context);

  const linkable: LinkableGoal[] = input.goals
    .filter((g): g is typeof g & { status: "active" | "completed" } => g.context === input.context && g.status !== "archived")
    .map((g) => ({ id: g.id, name: g.name, status: g.status, itemId: linkOf.get(g.id)?.itemId ?? null, linkVersion: linkOf.get(g.id)?.version ?? null }))
    .sort((a, b) => (a.name !== b.name ? (a.name < b.name ? -1 : 1) : a.id < b.id ? -1 : 1));

  // --- Vacío (11·1i) ----------------------------------------------------------------------------------------------------
  const realEmpty = real === null || (real.income === null && real.expenses === null && real.prepayments.total === null
    && real.contributions.total === null && real.withdrawals.total === null);
  const shareEmpty = mf.yourShare === null || ((mf.yourShare.real === null || (mf.yourShare.real.expenses === null && mf.yourShare.real.contributions === null))
    && (mf.yourShare.forecast === null || (mf.yourShare.forecast.expenses.fixed === null && mf.yourShare.forecast.expenses.range === null
      && mf.yourShare.forecast.tableInstallments === null && mf.yourShare.forecast.scheduledContributions === null)));
  const empty = realEmpty && mf.futureDated.length === 0 && (forecast === null || forecast.nothing) && (mf.pastUnresolvedCount ?? 0) === 0
    && mf.maturities.length === 0 && shareEmpty && commitments.length === 0;

  const monthIndex = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7));
  return {
    context: input.context, month: input.month, today: input.today, kind: mf.kind,
    nav: {
      previous: addMonths(input.month, -1), next: input.month >= last ? null : addMonths(input.month, 1), current, last,
      futureIndex: mf.kind === "future" ? monthIndex(input.month) - monthIndex(current) : null,
    },
    empty,
    real,
    futureDated: mf.futureDated.map((m) => movementRow(m.id)),
    forecast,
    pastUnresolvedCount: mf.pastUnresolvedCount,
    maturities: mf.maturities,
    yourShare: shareEmpty ? null : mf.yourShare,
    commitments,
    liquidity,
    coverage,
    linkable,
    essentialCurrentId: currentEssential?.id ?? null,
    names,
  };
}
