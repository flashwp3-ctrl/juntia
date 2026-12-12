// 009 PR B · T023, T026 (FR-041, FR-044, FR-050, FR-053, FR-054, FR-056; K-1 a K-3; ADR-022 §6, §10). Lo que la interfaz
// dice de un crédito, derivado del contrato de salida del dominio (src/domain/credits, del PR A) sin recalcular nada por su
// cuenta. Puro y sin React: lo usan el servidor, los componentes del cliente y las pruebas.
//
// Reglas que este módulo fija para la pantalla:
// - Una cuota con vencimiento hasta hoy es «vencida según la tabla» (supuesto de pagos puntuales), nunca «pagada» (FR-056).
//   Las «registradas en Juntia» son solo las instancias confirmadas de la recurrencia vinculada, emparejadas por mes.
// - «Pagado» solo con un evento que saldó el crédito: un abono o un saldo del extracto en $0 (K-1). Si la tabla llega a su
//   última cuota sin evento, el estado es «Terminado según la tabla», con el mismo lenguaje de supuesto.
// - Sin seguros declarados (ningún evento de seguros por encima de $0), la pantalla dice «Sin seguros declarados» y la tabla
//   oculta la columna; nunca $0 (K-3).
import {
  buildSchedule, creditBalanceAt, creditShares, installmentWarning, isStatementStale, paidToDate,
  type CreditBalance, type CreditEvent, type CreditTerms, type InstallmentRow, type InstallmentWarning, type PaidToDate, type ScheduleResult, type ScheduleRow,
} from "@/domain/credits";
import { creditEvents, creditTerms, type CreditDetail, type CreditEventRecord, type CreditRecord } from "@/lib/db/credits";

export type CreditState = "active" | "finished" | "paid" | "archived";
export type InstallmentMark = "overdue" | "next" | "future";
export type Member = Readonly<{ userId: string; name: string; isMe: boolean; joinOrder: number }>;

export type RegisteredInstallment = Readonly<{ n: number | null; plannedDate: string; transactionId: string; transactionDate: string; amount: bigint }>;
export type ShareLine = Readonly<{ person: "me" | "partner"; name: string; initial: string; joinOrder: number; percent: number; balance: bigint; installment: bigint | null }>;
export type InstallmentChange = Readonly<{ by: "prepayment" | "bank"; date: string; total: bigint }>;
export type PrepaymentItem = Readonly<{ id: string; date: string; amount: bigint; mode: "term" | "installment"; author: "me" | "partner"; voidedAt: string | null; settled: boolean }>;
export type RuleNotice = Readonly<{ kind: "paused" | "ended" | "otherAmount" | null; ruleAmount: bigint | null }>;

export type CreditModel = Readonly<{
  credit: CreditRecord;
  today: string;
  terms: CreditTerms;
  /** Los eventos en la forma del dominio, anulados incluidos (el motor los ignora). */
  events: readonly CreditEvent[];
  schedule: ScheduleResult;
  installments: readonly InstallmentRow[];
  balance: CreditBalance;
  paid: PaidToDate;
  state: CreditState;
  paidOn: Readonly<{ date: string; by: "prepayment" | "statement" }> | null;
  next: InstallmentRow | null;
  /** El número de la última cuota de la tabla: el «de 180» de «Cuota 25 de 180». */
  lastN: number;
  remaining: number;
  /** Cuotas vencidas según la tabla desde el último punto de partida (las que suma «Pagado hasta hoy»). */
  overdueSinceAnchor: number;
  estimatedEnd: string | null;
  /** El tramo vigente parte de un saldo declarado al registrar el crédito, sin anclas posteriores. */
  fromStartAnchor: boolean;
  /** Fecha del último punto de partida (el alta desde el saldo de hoy o un ancla). Lo anterior es «sin desglosar». */
  anchorDate: string | null;
  lastStatement: CreditBalance["lastStatement"];
  statementStale: boolean;
  warning: InstallmentWarning;
  hasInsurance: boolean;
  /** Cuota del banco vigente hoy (con seguros), la que se compara con la recurrencia. */
  currentTotal: bigint;
  change: InstallmentChange | null;
  registered: readonly RegisteredInstallment[];
  registeredByN: ReadonlyMap<number, RegisteredInstallment>;
  rule: RuleNotice;
  /** El nombre de la recurrencia vinculada, si se puede leer. */
  ruleName: string | null;
  /** Los abonos, anulados incluidos, del más reciente al más antiguo. */
  prepayments: readonly PrepaymentItem[];
  shares: readonly ShareLine[] | null;
}>;

const rowDate = (r: ScheduleRow) => (r.kind === "installment" ? r.dueDate : r.date);
const month = (date: string) => date.slice(0, 7);

/** Cuota del banco vigente en una fecha: la del alta, cambiada por los eventos de cuota y por los abonos «cuota». */
function totalAt(schedule: ScheduleResult, initial: bigint, initialInsurance: bigint, date: string): { total: bigint; change: InstallmentChange | null } {
  let total = initial, insurance = initialInsurance, change: InstallmentChange | null = null;
  for (const r of schedule.rows) {
    if (rowDate(r) > date) break;
    if (r.kind === "insurance_change") insurance = r.amount;
    if (r.kind === "installment_change") { total = r.amount; change = { by: "bank", date: r.date, total }; }
    if (r.kind === "prepayment" && r.installmentCi !== null) { total = r.installmentCi + insurance; change = { by: "prepayment", date: r.date, total }; }
  }
  return { total, change };
}

function initialOf(name: string) {
  return (name.trim().charAt(0) || "·").toUpperCase();
}

export function buildCreditModel(detail: CreditDetail, members: readonly Member[] | null): CreditModel {
  const { credit, today } = detail;
  const terms = creditTerms(credit);
  const events = creditEvents(detail.events);
  const schedule = buildSchedule(terms, events);
  const installments = schedule.rows.filter((r): r is InstallmentRow => r.kind === "installment");
  const balance = creditBalanceAt(terms, events, today);
  const paid = paidToDate(terms, events, today);
  const next = balance.balance > 0n ? installments.find((r) => r.dueDate > today) ?? null : null;
  const last = installments.at(-1) ?? null;

  // «Pagado» solo por un evento (K-1): el último que dejó el saldo en cero hasta hoy.
  let paidOn: CreditModel["paidOn"] = null;
  if (balance.balance === 0n) {
    for (const r of schedule.rows) {
      if (rowDate(r) > today) break;
      if (r.kind === "prepayment" && r.balanceAfter === 0n) paidOn = { date: r.date, by: "prepayment" };
      if (r.kind === "anchor" && r.balanceAfter === 0n) paidOn = { date: r.date, by: "statement" };
      if (r.kind === "installment") paidOn = null;
    }
  }
  const state: CreditState = credit.status === "archived" ? "archived"
    : paidOn !== null || credit.status === "paid" ? "paid"
      : balance.balance === 0n ? "finished" : "active";

  const anchors = schedule.rows.filter((r) => r.kind === "anchor" && r.date <= today);
  const anchorDate = anchors.at(-1)?.kind === "anchor" ? (anchors.at(-1) as { date: string }).date : credit.startKind === "anchor" ? credit.startDate : null;
  const fromStartAnchor = credit.startKind === "anchor" && anchors.length === 0;
  const overdueSinceAnchor = installments.filter((r) => r.dueDate <= today && r.dueDate > paid.since).length;

  const hasInsurance = credit.insuranceMinor > 0n || detail.events.some((e) => e.kind === "insurance" && e.voidedAt === null && e.amountMinor > 0n);
  const { total: currentTotal, change } = totalAt(schedule, terms.installment, terms.insurance ?? 0n, today);

  const registered: RegisteredInstallment[] = (detail.recurring?.registered ?? []).map((x) => {
    const match = installments.find((r) => month(r.dueDate) === month(x.plannedDate));
    return { n: match?.n ?? null, plannedDate: x.plannedDate, transactionId: x.transactionId, transactionDate: x.transactionDate, amount: x.amountMinor / 100n };
  });
  const registeredByN = new Map<number, RegisteredInstallment>();
  for (const r of registered) if (r.n !== null && !registeredByN.has(r.n)) registeredByN.set(r.n, r);

  const r = detail.recurring;
  const ruleAmount = r?.amountMinor == null ? null : r.amountMinor / 100n;
  const rule: RuleNotice = !r ? { kind: null, ruleAmount: null }
    : r.lifecycle !== "open" || (r.endDate !== null && r.endDate < today) ? { kind: "ended", ruleAmount }
      : r.paused ? { kind: "paused", ruleAmount }
        : ruleAmount !== null && ruleAmount !== currentTotal && state === "active" ? { kind: "otherAmount", ruleAmount }
          : { kind: null, ruleAmount };

  return {
    credit, today, terms, events, schedule, installments, balance, paid, state, paidOn, next,
    lastN: last?.n ?? credit.termMonths,
    remaining: installments.filter((x) => x.dueDate > today).length,
    overdueSinceAnchor,
    estimatedEnd: balance.balance > 0n ? last?.dueDate ?? null : null,
    fromStartAnchor, anchorDate,
    lastStatement: balance.lastStatement,
    statementStale: balance.lastStatementDate !== null && isStatementStale(balance.lastStatementDate, today),
    warning: installmentWarning(schedule),
    hasInsurance, currentTotal, change, registered, registeredByN, rule, ruleName: r?.name ?? null,
    prepayments: detail.events.filter((e) => e.kind === "prepayment").map((e) => ({
      id: e.id, date: e.effectiveDate, amount: e.amountMinor / 100n, mode: e.prepaymentMode ?? "term", author: e.author, voidedAt: e.voidedAt,
      settled: e.voidedAt === null && schedule.rows.some((x) => x.kind === "prepayment" && x.eventId === e.id && x.balanceAfter === 0n),
    })).sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1)),
    shares: shareLines(detail, members, balance.balance, next ? next.payment + next.insurance : null),
  };
}

/** La responsabilidad acordada (FR-075): la parte de cada uno del saldo y de la cuota, con el reparto de ADR-002. */
function shareLines(detail: CreditDetail, members: readonly Member[] | null, balance: bigint, installment: bigint | null): ShareLine[] | null {
  const shares = detail.shares;
  if (!shares || shares.length === 0 || shares.reduce((s, x) => s + x.percent, 0) !== 100) return null;
  const order = (s: (typeof shares)[number], i: number) => s.joinOrder ?? i + 1;
  const people = shares.map((s, i) => ({ userId: s.person, joinOrder: order(s, i), percent: s.percent }));
  const ofBalance = new Map(creditShares(balance, people).map((x) => [x.userId, x.amount]));
  const ofInstallment = installment === null ? null : new Map(creditShares(installment, people).map((x) => [x.userId, x.amount]));
  return shares.map((s, i) => {
    const member = members?.find((m) => (s.person === "me" ? m.isMe : !m.isMe));
    const name = member?.name ?? "";
    return {
      person: s.person, name, initial: initialOf(name), joinOrder: order(s, i), percent: s.percent,
      balance: ofBalance.get(s.person) ?? 0n, installment: ofInstallment?.get(s.person) ?? null,
    };
  }).sort((a, b) => a.joinOrder - b.joinOrder);
}

/** La marca de una cuota (FR-056): vencida según la tabla, la próxima o futura. Nunca «pagada». */
export function markOf(row: InstallmentRow, model: Pick<CreditModel, "today" | "next">): InstallmentMark {
  if (model.next && row.n === model.next.n) return "next";
  return row.dueDate <= model.today ? "overdue" : "future";
}

/** El autor de un evento, con el nombre de la pareja en Nosotros. */
export function authorName(event: Pick<CreditEventRecord, "author">, members: readonly Member[] | null, meLabel: string) {
  if (event.author === "me") return meLabel;
  return members?.find((m) => !m.isMe)?.name ?? "";
}

/** Para la lista (R6): el saldo de hoy y la próxima cuota de cada crédito, del mismo motor. */
export function listFigures(item: CreditDetail["credit"] & { events: readonly CreditEventRecord[] }, today: string) {
  const terms = creditTerms(item);
  const events = creditEvents(item.events);
  const balance = creditBalanceAt(terms, events, today).balance;
  const next = balance > 0n ? buildSchedule(terms, events).rows.find((r): r is InstallmentRow => r.kind === "installment" && r.dueDate > today) ?? null : null;
  return { balance, next };
}
