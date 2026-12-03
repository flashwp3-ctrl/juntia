"use client";
// 006 PR B · T055–T058 · Detalle de un plan (06·3, 06·3h; FR-020–FR-034). Héroe con el fallback por tipo (nunca foto:
// portadas trasladadas, P-1 d), el número héroe «Gastaron en…» o «Gastaste en…» (nunca «Total gastado»: DEC-G04), los
// privados propios aparte y sin sumar (Q6; solo en Yo, F44-1), el presupuesto con texto y forma (nunca «te alcanza»:
// DEC-R17), «En qué se fue», «Quién pagó» sin «debe» y con la meta como su propia línea (06·3h), y los gastos. A 390, una
// columna con el héroe a sangre; desde lg, el héroe y las acciones a la izquierda y las cifras a la derecha (06·3f).
import Link from "next/link";
import { useState, type CSSProperties, type MouseEvent } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CategoryIcon, type Category } from "@/components/ui/category-icon";
import { budgetState } from "@/domain/budgets";
import { overlineClass } from "@/features/goals/goal-card";
import type { CoupleMemberView } from "@/features/home/couple-home-view";
import { copy } from "@/lib/copy/es";
import { dayLabel } from "@/lib/format";
import { ExpenseRow as ActivityExpenseRow } from "@/components/ui/expense-row";
import { todayInBogota } from "@/domain/transactions";
import { SharedRow } from "@/features/shared/shared-row";
import { useOptionalContextChoice } from "@/components/shell/context-selector";
import { writeContextCookie } from "@/lib/context-preference";
import { cop, dateRange } from "./format";
import type { DetailExpense, OutingDetailPage } from "./load";
import { OutingFallback } from "./outing-card";
import { PlanBackLink } from "./plan-journey";
import { PlanMorph } from "./plan-morph";
import { OutingFormSheet } from "./outing-form-sheet";
import { OutingStatusControls } from "./outing-status";
import { OutingExpensePicker } from "./outing-expense-picker";
import { useRouter } from "next/navigation";
import { useOptionalAnnotate } from "@/features/expenses/annotate-provider";

type Person = { userId: string; name: string; order: 1 | 2; isMe: boolean };
const card = "rounded-[var(--radius-xl)] bg-raised p-4 shadow-raised lg:p-5";
const cardTitle = "font-serif text-[length:var(--title-m-size)] leading-[var(--title-m-line)] font-medium text-ink";
const striped: CSSProperties = { backgroundImage: "repeating-linear-gradient(135deg, var(--color-status-danger) 0 4px, color-mix(in srgb, var(--color-status-danger) 55%, transparent) 4px 7px)" };
const pct = (part: bigint, whole: bigint) => (whole === 0n ? 0 : Number((part * 10000n) / whole) / 100);
const CATEGORY_LIMIT = 6;
const FIRST_ROWS = 5;
/** Desde lg se ven 8 (06·3f); las filas 6 a 8 se ocultan por debajo de lg mientras la lista no se abre. */
const FIRST_ROWS_LG = 8;
const PAGE = 20;

function people(data: OutingDetailPage, couple: readonly CoupleMemberView[] | null): Person[] {
  return [...data.members].sort((a, b) => a.joinOrder - b.joinOrder).map((m, index) => {
    const known = couple?.find((c) => c.userId === m.userId);
    return { userId: m.userId, name: known?.name ?? copy.outings.detail.unknownPerson, order: (index === 0 ? 1 : 2) as 1 | 2, isMe: known?.isMe ?? false };
  });
}

function Hero({ data, back }: { data: OutingDetailPage; back: string }) {
  const { outing } = data;
  return (
    // D4: el héroe es el destino de la continuidad `plan-photo-{id}` desde la tarjeta de Inicio y desde la de la lista.
    <PlanMorph id={outing.id}>
    <div className="relative isolate flex min-h-[300px] flex-col justify-end overflow-hidden px-5 pt-[max(72px,env(safe-area-inset-top))] pb-10 text-ink lg:aspect-[4/5] lg:min-h-0 lg:rounded-[var(--radius-xl)] lg:px-6 lg:pb-6">
      <OutingFallback plan={outing} size="hero" />
      <PlanBackLink planId={outing.id} href={back} aria-label={copy.outings.detail.back} className="absolute top-[max(16px,env(safe-area-inset-top))] left-4 z-10 grid size-11 place-items-center rounded-[13px] bg-raised text-ink shadow-raised hover:bg-sunken lg:hidden">
        <AppIcon name="caret-left" weight="bold" size={18} />
      </PlanBackLink>
      <div className="relative flex flex-col gap-2">
        <p className="flex flex-wrap items-center gap-1.5">
          <span className={`${overlineClass} inline-flex items-center gap-1 rounded-full bg-raised/85 px-2 py-1 text-ink`}>
            <AppIcon name={outing.scope === "couple" ? "users-three" : "lock-simple"} size={13} />
            {copy.outings.detail.scope[outing.scope]}
          </span>
          {outing.status === "closed" ? <span className={`${overlineClass} rounded-full bg-ink px-2 py-1 text-canvas`}>{copy.outings.detail.closedBadge}</span> : null}
          {outing.outingType ? <span className="rounded-full bg-raised/60 px-2 py-1 text-[length:var(--label-s-size)] font-semibold text-ink">{copy.outings.types[outing.outingType]}</span> : null}
        </p>
        <h1 id="plan-title" className="max-w-[16ch] font-serif text-[clamp(2.5rem,11vw,3.25rem)] leading-[1.02] font-medium tracking-[-0.02em] break-words text-balance">{outing.name}</h1>
        <p className="font-mono text-[length:var(--label-m-size)] text-ink">{dateRange(outing.startsOn, outing.endsOn)}</p>
      </div>
    </div>
    </PlanMorph>
  );
}

function Total({ data }: { data: OutingDetailPage }) {
  const { outing } = data;
  return (
    <section aria-label={copy.outings.hero[outing.scope === "me" ? "private" : "shared"](outing.name)} className="flex flex-col gap-0.5">
      <p className="text-[length:var(--label-m-size)] text-ink-secondary">{copy.outings.hero[outing.scope === "me" ? "private" : "shared"](outing.name)}</p>
      <p className="text-[clamp(2.25rem,10vw,2.75rem)] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">{cop(outing.totalMinor)}</p>
    </section>
  );
}

function OwnPrivate({ data, partner }: { data: OutingDetailPage; partner: string | null }) {
  if (!data.ownPrivate) return null;
  const rows = data.expenses.filter((e) => e.ownPrivate);
  return (
    <section aria-labelledby="own-private-title" data-own-private="" className="flex flex-col gap-3 rounded-[var(--radius-xl)] border-[1.5px] border-dashed border-border-emphasis p-4">
      <p className="flex items-center justify-between gap-2">
        <span className={`${overlineClass} inline-flex items-center gap-1 rounded-full bg-sunken px-2 py-1 text-ink`}><AppIcon name="lock-simple" size={13} />{copy.outings.detail.privateBadge}</span>
        <span className="inline-flex items-center gap-1 text-[length:var(--label-s-size)] text-ink-secondary"><AppIcon name="eye" size={14} />{copy.outings.detail.privateOnlyYou}</span>
      </p>
      <div className="flex items-start justify-between gap-3">
        <h2 id="own-private-title" className="text-[length:var(--body-m-size)] font-semibold text-ink">{copy.outings.detail.privateTitle}</h2>
        <p className="text-[length:var(--money-s-size)] font-semibold text-ink tabular-nums">{cop(data.ownPrivate.amountMinor)}</p>
      </div>
      <p className="-mt-2 text-[length:var(--label-s-size)] text-ink-secondary">{copy.outings.detail.privateNote(partner)}</p>
      {rows.length > 0 ? <ul className="flex flex-col">{rows.map((e) => <PlanExpenseRow key={e.id} expense={e} people={[]} />)}</ul> : null}
    </section>
  );
}

function Budget({ totalMinor, budgetMinor }: { totalMinor: bigint; budgetMinor: bigint | null }) {
  if (budgetMinor === null) return null; // DEC-R01: ni barra, ni $0, ni restante.
  const state = budgetState(totalMinor, budgetMinor);
  const over = state === "over";
  const percent = Math.round(pct(totalMinor, budgetMinor));
  return (
    <section aria-labelledby="plan-budget" data-budget-state={state} className={`${card} flex flex-col gap-2.5`}>
      <p className="flex items-center justify-between gap-2">
        <span id="plan-budget" className={`${overlineClass} text-ink-secondary`}>{copy.outings.detail.budget}</span>
        <span className="text-[length:var(--label-m-size)] font-semibold text-ink tabular-nums">{cop(budgetMinor)}</span>
      </p>
      <span className="relative h-2 w-full overflow-hidden rounded-full bg-sunken">
        <span className={`absolute inset-y-0 left-0 rounded-full ${over ? "" : state === "near" ? "bg-warning" : "bg-ink"}`} style={over ? { ...striped, width: "100%" } : { width: `${pct(totalMinor, budgetMinor)}%` }} />
        {over ? <span aria-hidden="true" className="absolute inset-y-[-2px] w-0.5 bg-ink" style={{ left: `${pct(budgetMinor, totalMinor)}%` }} /> : null}
      </span>
      <p className="flex items-center justify-between gap-2 tabular-nums">
        <span className={`inline-flex items-center gap-1.5 text-[length:var(--body-m-size)] font-semibold ${over ? "text-[var(--comp-danger-text-fg)]" : "text-ink"}`}>
          {over ? <AppIcon name="warning-circle" size={17} /> : null}
          {over ? copy.outings.budget.exceeded(cop(totalMinor - budgetMinor)) : copy.outings.budget.remaining(cop(budgetMinor - totalMinor))}
        </span>
        <span className="text-[length:var(--label-s-size)] text-ink-secondary">{percent} %</span>
      </p>
      {state === "near" ? <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-warning-subtle px-2 py-0.5 text-[length:var(--label-s-size)] font-semibold text-ink"><AppIcon name="warning" size={13} className="text-warning" />{copy.outings.budget.near}</p> : null}
    </section>
  );
}

function Categories({ categories }: { categories: OutingDetailPage["figures"]["categories"] }) {
  const [all, setAll] = useState(false);
  if (categories.length === 0) return null;
  const extra = categories.length - CATEGORY_LIMIT;
  const shown = all || extra <= 0 ? categories : categories.slice(0, CATEGORY_LIMIT);
  const restPercent = extra > 0 ? categories.slice(CATEGORY_LIMIT).reduce((sum, c) => sum + c.percent, 0) : 0;
  return (
    <section aria-labelledby="plan-categories" className={card}>
      <h2 id="plan-categories" className={cardTitle}>{copy.outings.detail.categories}</h2>
      <ul className="mt-2 flex flex-col divide-y divide-border-subtle">
        {shown.map((c) => (
          <li key={c.categoryId} className="flex min-h-12 items-center gap-3 py-1.5">
            <CategoryIcon kind="category" category={c.categoryId as Category} size="sm" />
            <span className="min-w-0 flex-1 truncate text-[length:var(--body-m-size)] font-semibold text-ink">{copy.categories[c.categoryId as Category] ?? c.categoryId}</span>
            <span className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(c.amountMinor)}</span>
            <span className="w-11 text-right text-[length:var(--label-s-size)] text-ink-secondary tabular-nums">{c.percent} %</span>
          </li>
        ))}
      </ul>
      {extra > 0 && !all ? (
        <div className="mt-2 flex flex-col gap-1.5">
          <p className="text-[length:var(--label-s-size)] text-ink-secondary">{copy.outings.detail.categoriesNote(CATEGORY_LIMIT, extra, restPercent)}</p>
          <Button variant="ghost" className="self-start" onClick={() => setAll(true)}>{copy.outings.detail.categoriesAll(categories.length)}</Button>
        </div>
      ) : null}
    </section>
  );
}

function Payers({ data, people }: { data: OutingDetailPage; people: Person[] }) {
  if (data.figures.kind !== "shared" || data.outing.totalMinor === 0n) return null;
  const f = data.figures;
  const [a, b] = people;
  if (!a || !b) return null;
  const paidSum = (f.paid[a.userId] ?? 0n) + (f.paid[b.userId] ?? 0n);
  const equal = f.share[a.userId] === f.share[b.userId];
  const diffA = f.difference[a.userId] ?? 0n;
  const [over, under] = diffA >= 0n ? [a, b] : [b, a];
  const amount = diffA >= 0n ? diffA : -diffA;
  return (
    <section aria-labelledby="plan-payers" className={`${card} flex flex-col gap-3`}>
      <h2 id="plan-payers" className={cardTitle}>{copy.outings.detail.payers}</h2>
      {paidSum > 0n ? (
        <span aria-hidden="true" className="relative flex h-2.5 w-full overflow-hidden rounded-full bg-sunken">
          <span className="h-full bg-person-1" style={{ width: `${pct(f.paid[a.userId] ?? 0n, paidSum)}%` }} />
          <span className="h-full flex-1 bg-[repeating-linear-gradient(135deg,var(--color-person-2)_0_4px,var(--color-person-2-stripe)_4px_7px)]" />
          <span className="absolute inset-y-[-3px] w-0.5 rounded-full bg-ink" style={{ left: `${pct(f.share[a.userId] ?? 0n, paidSum)}%` }} />
        </span>
      ) : null}
      <p className="text-[length:var(--label-s-size)] text-ink-secondary">{copy.outings.detail.shareNote[equal ? "equal" : "other"]}</p>
      <ul className="flex flex-col divide-y divide-border-subtle">
        {[a, b].map((p) => (
          <li key={p.userId} className="flex min-h-12 items-center gap-3 py-2">
            <Avatar person={p.order} initial={p.name.charAt(0).toLocaleUpperCase("es-CO")} size={32} />
            <span className="min-w-0 flex-1 truncate text-[length:var(--body-m-size)] font-semibold text-ink">{p.name}</span>
            <Figure label={copy.outings.payers.paid} value={cop(f.paid[p.userId] ?? 0n)} />
            <Figure label={copy.outings.payers.share} value={cop(f.share[p.userId] ?? 0n)} />
          </li>
        ))}
        {f.goalLines.map((g) => (
          <li key={g.goalId} data-goal-line="" className="flex min-h-12 items-center gap-3 py-2">
            <CategoryIcon kind="saving" size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[length:var(--body-m-size)] font-semibold text-ink">{copy.outings.payers.goalLine(g.goalName)}</span>
              <span className="text-[length:var(--label-s-size)] text-ink-secondary">
                {data.goalParts[g.goalId] ? copy.outings.detail.goalPartOf(cop(data.goalParts[g.goalId]!)) : copy.outings.detail.goalUnassigned}
              </span>
            </span>
            <span className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(g.amountMinor)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-0.5 rounded-[14px] bg-sunken px-3.5 py-3">
        <p className="text-[length:var(--label-s-size)] text-ink">{copy.outings.payers.difference}</p>
        <p className="text-[length:var(--body-m-size)] font-semibold text-ink">{amount === 0n ? copy.outings.detail.even : copy.outings.detail.differenceText(over.name, cop(amount), under.name)}</p>
      </div>
      <p className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/balance" className="inline-flex min-h-11 items-center gap-1 text-[length:var(--label-m-size)] font-semibold text-ink underline-offset-4 hover:underline">
          {copy.outings.payers.balance}<AppIcon name="arrow-right" size={15} />
        </Link>
        <span className="text-[length:var(--label-s-size)] text-ink-secondary">{copy.outings.detail.balanceNote}</span>
      </p>
    </section>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex w-[5.75rem] shrink-0 flex-col items-end">
      <span className="text-[length:var(--label-s-size)] text-ink-secondary">{label}</span>
      <span className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{value}</span>
    </span>
  );
}

/**
 * F130-7 (FR-034): la fila de un gasto del plan es la de Actividad: SharedRow para un compartido y ExpenseRow para un
 * privado, con su enlace al detalle del movimiento. La marca «Pagado con una meta» va por su `badge`.
 */
function PlanExpenseRow({ expense, people, className = "", context = "us" }: { expense: DetailExpense; people: Person[]; className?: string; context?: "me" | "us" }) {
  const router = useRouter();
  const app = useOptionalContextChoice();
  // F130-12: un compartido visto desde Yo se abre en Nosotros, que es donde vive su detalle, con la navegación contextual
  // de la app (como al terminar Mover a Pareja): primero la cookie y el contexto, luego la ruta.
  // F130-17 (limitación documentada): abrirla en otra pestaña (Ctrl/Cmd, Mayús o clic central) no pasa por aquí; esa pestaña
  // usa la cookie de contexto del dispositivo, que en Yo lleva a «No encontramos este movimiento». La ruta del movimiento no
  // admite el contexto en la URL (lo decide la cookie, F44-1) y no se cambia el contexto global por una pestaña nueva.
  const openInUs = expense.shared && context === "me" ? (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    writeContextCookie("us");
    app?.choose("us");
    router.push(`/actividad/${expense.id}?mes=${expense.date.slice(0, 7)}`);
  } : undefined;
  const href = `/actividad/${expense.id}?mes=${expense.date.slice(0, 7)}`;
  const dateLabel = dayLabel(expense.date, todayInBogota());
  const badge = expense.goal ? { label: copy.outings.payers.goalRow, node: <span data-goal-badge="" className="text-[length:var(--label-s-size)] font-semibold text-saving">{copy.outings.payers.goalRow}</span> } : null;
  const members = people.map((p) => ({ userId: p.userId, name: p.name, joinOrder: p.order, isMe: p.isMe }));
  return (
    <li className={className}>
      {expense.shared ? <SharedRow row={expense.shared} members={members} href={href} dateLabel={dateLabel} badge={badge} onNavigate={openInUs} />
        : <ActivityExpenseRow transaction={expense.transaction} href={href} dateLabel={dateLabel} badge={badge} />}
    </li>
  );
}

function Expenses({ data, people, onAdd, context }: { data: OutingDetailPage; people: Person[]; onAdd: (() => void) | null; context: "me" | "us" }) {
  const list = data.expenses.filter((e) => !e.ownPrivate);
  const [opened, setOpened] = useState(0);
  const visible = opened === 0 ? FIRST_ROWS_LG : opened;
  const left = list.length - visible;
  const leftSmall = list.length - FIRST_ROWS;
  return (
    <section aria-labelledby="plan-expenses" className={card}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="plan-expenses" className={cardTitle}>{copy.outings.detail.expenses(list.length)}</h2>
        {onAdd ? <Button variant="secondary" icon="plus" onClick={onAdd}>{copy.outings.actions.addExpenses}</Button> : null}
      </div>
      {list.length === 0 ? (
        <div className="flex flex-col gap-1 py-6 text-center">
          <p className="text-[length:var(--body-m-size)] font-semibold text-ink">{copy.outings.detail.emptyTitle}</p>
          <p className="mx-auto max-w-[34ch] text-[length:var(--label-m-size)] text-ink-secondary">{copy.outings.detail.emptyBody}</p>
        </div>
      ) : (
        <ul className="mt-1 flex flex-col divide-y divide-border-subtle">{list.slice(0, visible).map((e, index) => (
          <PlanExpenseRow key={e.id} expense={e} people={people} context={context} className={opened === 0 && index >= FIRST_ROWS ? "max-lg:hidden" : ""} />
        ))}</ul>
      )}
      {(opened === 0 ? leftSmall : left) > 0 ? (
        <Button variant="ghost" className={`mt-1 ${opened === 0 && left <= 0 ? "lg:hidden" : ""}`} onClick={() => setOpened(opened === 0 ? Math.min(list.length, PAGE) : visible + PAGE)}>
          {opened === 0 && list.length <= PAGE ? copy.outings.detail.seeAll(list.length) : copy.outings.detail.more(Math.min(PAGE, opened === 0 ? leftSmall : left), opened === 0 ? leftSmall : left)}
        </Button>
      ) : null}
    </section>
  );
}

export function OutingDetail({ data, couple, context, back = "/actividad/planes" }: { data: OutingDetailPage; couple: readonly CoupleMemberView[] | null; context: "me" | "us"; /** F137-1: adónde lleva «Volver» (format.ts, `planBackHref`). */ back?: string }) {
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const router = useRouter();
  const notify = useOptionalAnnotate()?.notify;
  const active = data.outing.status === "active";
  const added = (n: number) => { setAdding(false); notify?.({ tone: "success", message: copy.outings.add.done(n, data.outing.name) }); router.refresh(); };
  const persons = data.outing.scope === "couple" ? people(data, couple) : [];
  const partner = persons.find((p) => !p.isMe && p.name !== copy.outings.detail.unknownPerson)?.name ?? null;
  const actions = (layout: "stack" | "row") => <OutingStatusControls outing={data.outing} onEdit={() => setEditing(true)} layout={layout} />;
  return (
    <article aria-labelledby="plan-title" data-context={context} className="-mx-4 flex flex-col sm:-mx-6 lg:mx-0 lg:grid lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:pt-6">
      <div className="flex flex-col gap-5 lg:sticky lg:top-8">
        <PlanBackLink planId={data.outing.id} href={back} className="hidden min-h-11 items-center gap-1 self-start text-[length:var(--label-m-size)] font-semibold text-ink lg:inline-flex">
          <AppIcon name="caret-left" weight="bold" size={15} />{copy.outings.detail.back}
        </PlanBackLink>
        <Hero data={data} back={back} />
        <div className="relative -mt-7 flex flex-col gap-5 rounded-t-[28px] bg-canvas px-5 pt-6 lg:mt-0 lg:rounded-none lg:bg-transparent lg:px-0 lg:pt-0">
          <Total data={data} />
          <OwnPrivate data={data} partner={partner} />
          <div className="hidden flex-col gap-3 lg:flex">
            {active ? <Button size="lg" icon="plus" className="w-full" onClick={() => setAdding(true)}>{copy.outings.actions.addExpenses}</Button> : null}
            {actions("stack")}
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-4 bg-canvas px-5 pt-5 pb-10 lg:bg-transparent lg:px-0 lg:pt-0">
        <Budget totalMinor={data.outing.totalMinor} budgetMinor={data.outing.budgetMinor} />
        <Categories categories={data.figures.categories} />
        <Payers data={data} people={persons} />
        <Expenses data={data} people={persons} context={context} onAdd={active ? () => setAdding(true) : null} />
        <div className="lg:hidden">{actions("row")}</div>
      </div>
      {adding && active ? (
        <OutingExpensePicker plan={data.outing} context={context} people={persons} partner={partner} onClose={() => setAdding(false)} onDone={added} />
      ) : null}
      {editing && data.outing.status === "active" ? <OutingFormSheet mode={{ kind: "edit", outing: data.outing }} onClose={() => setEditing(false)} /> : null}
    </article>
  );
}
