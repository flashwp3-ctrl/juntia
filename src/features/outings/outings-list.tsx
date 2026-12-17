"use client";
// 006 PR B · T052 · Lista de planes (06·1, 06·6; FR-040, FR-041; decisión 27.5). Activos arriba como tarjetas y el
// Histórico debajo en filas compactas; a 1440, las tarjetas en rejilla (el plan en curso ocupa dos columnas y la tarjeta
// punteada «Crear plan» cierra la rejilla) y el Histórico en una columna lateral de 360 px. En Yo, «Tuyos» y, aparte,
// «De la pareja», sin un total que sume las dos listas; en Nosotros, solo los de la pareja. Siempre con el fallback.
import Link from "next/link";
import { ExitState } from "@/components/shell/provisional-state";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy/es";
import { cop, dateRange, outingIcon, outingTint } from "./format";
import { pickSuggestedOuting } from "@/domain/outings/suggest";
import { todayInBogota } from "@/domain/transactions";
import { groupOutings, type OutingSummary, type ViewContext } from "./model";
import { OutingCard } from "./outing-card";

const title = "font-serif text-[length:var(--title-l-size)] leading-[var(--title-l-line)] font-medium text-ink";
const hint = "text-[length:var(--label-s-size)] text-ink-secondary";

function CreateButton({ onCreate }: { onCreate?: () => void }) {
  return (
    <button type="button" onClick={onCreate} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-sunken px-3.5 text-[length:var(--label-m-size)] font-semibold text-ink hover:bg-raised">
      <AppIcon name="plus" size={16} weight="bold" />{copy.outings.list.create}
    </button>
  );
}

function CreateTile({ onCreate }: { onCreate?: () => void }) {
  return (
    <button type="button" onClick={onCreate} className="hidden min-h-[214px] flex-col items-center justify-center gap-1.5 rounded-[var(--radius-xl)] border-[length:var(--border-strong)] border-dashed border-border-emphasis text-ink lg:flex">
      <AppIcon name="plus" size={22} />
      <span className="text-[length:var(--label-m-size)] font-semibold">{copy.outings.list.create}</span>
      <span className={hint}>{copy.outings.list.createHint}</span>
    </button>
  );
}

function Section({ id, heading, sub, action, children }: { id: string; heading: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col">
          <h2 id={id} className={title}>{heading}</h2>
          {sub ? <p className={hint}>{sub}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Cards({ plans, onCreate, featured }: { plans: readonly OutingSummary[]; onCreate?: () => void; featured: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
      {plans.map((plan, index) => <OutingCard key={plan.id} plan={plan} className={featured && index === 0 ? "lg:col-span-2" : ""} />)}
      <CreateTile onCreate={onCreate} />
    </div>
  );
}

function HistoryRow({ plan, context }: { plan: OutingSummary; context: ViewContext }) {
  const type = plan.outingType ?? "none";
  const dates = dateRange(plan.startsOn, plan.endsOn);
  const whose = context === "me" ? ` · ${copy.outings.list.rowScope[plan.scope === "me" ? "mine" : "ours"]}` : "";
  return (
    <li>
      <Link href={`/actividad/planes/${plan.id}`} className="flex min-h-14 items-center gap-3 py-2.5">
        <span aria-hidden="true" data-goal-tint={outingTint[type]} className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--goal-tint-bg)] text-[color:var(--goal-tint-icon)]">
          <AppIcon name={outingIcon[type]} weight="regular" size={18} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[length:var(--body-m-size)] font-semibold text-ink">{plan.name}</span>
          <span className="truncate font-mono text-[length:var(--label-s-size)] text-ink-secondary">{dates}{whose}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end">
          <span className={hint}>{copy.outings.list.spentLabel[plan.scope === "me" ? "private" : "shared"]}</span>
          <span className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(plan.totalMinor)}</span>
        </span>
      </Link>
    </li>
  );
}

export function OutingsList({ plans, context, onCreate }: { plans: readonly OutingSummary[]; context: ViewContext; onCreate?: () => void }) {
  const groups = groupOutings(plans, context);
  // 06·1 [P]: a 1440, la tarjeta ancha es la del plan en curso (el que sugeriría Anotar hoy, en Bogotá); si no hay, la más nueva.
  const current = pickSuggestedOuting(groups.active.ours.map((p) => ({ ...p, compatible: true })), todayInBogota());
  const ours = current ? [groups.active.ours.find((p) => p.id === current.id)!, ...groups.active.ours.filter((p) => p.id !== current.id)] : groups.active.ours;
  const nothing = groups.active.mine.length + groups.active.ours.length + groups.history.length === 0;
  if (nothing) {
    // Vacíos añadidos (pasada visual del 16 dic 2026; decisión de los fundadores, «Inclúyelos también»): el vacío común (ExitState;
    // handoff: ficha de 88 y texto útil) en lugar de un título y un texto sin ícono. El ícono es `bookmark-simple`, el que
    // la app ya usa para un plan (la etiqueta del plan en las filas, el selector de plan de Anotar y el de reclasificar);
    // el copy y la acción, «Crear plan», son los de siempre. La acción es la del sistema: el vacío lleva una acción primaria
    // (regla general de los vacíos, 16 dic 2026; Button `primary`, «una sola por vista»), no la píldora de la cabecera de
    // sección (comp 06·1), que se quedó aquí al pasar al vacío común (pedido de Alejandro, 16 dic 2026). Tamaño `md`, como
    // Flujo y Anotar en los demás vacíos; el tamaño de las acciones de los vacíos no lo fija el sistema (pendiente).
    return (
      <div data-outings-empty="">
        <ExitState icon="bookmark-simple" title={copy.outings.list.emptyTitle} description={copy.outings.list.empty} actions={<Button icon="plus" onClick={onCreate}>{copy.outings.list.create}</Button>} />
      </div>
    );
  }
  const create = <CreateButton onCreate={onCreate} />;
  return (
    <div className="grid grid-cols-1 gap-8 pt-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <div className="flex flex-col gap-8">
        {context === "me" ? (
          <>
            <Section id="planes-tuyos" heading={copy.outings.list.mine} sub={copy.outings.list.mineHint} action={create}>
              <Cards plans={groups.active.mine} onCreate={onCreate} featured={false} />
            </Section>
            {groups.active.ours.length > 0 ? (
              <Section id="planes-pareja" heading={copy.outings.list.ours} sub={copy.outings.list.oursHint}>
                <Cards plans={groups.active.ours} featured={false} />
              </Section>
            ) : null}
          </>
        ) : (
          <Section id="planes-activos" heading={copy.outings.list.active} action={create}>
            <Cards plans={ours} onCreate={onCreate} featured />
          </Section>
        )}
      </div>
      <Section id="planes-historico" heading={copy.outings.list.history} sub={copy.outings.list.historyHint}>
        {groups.history.length === 0
          ? <p className="text-[length:var(--body-m-size)] text-ink-secondary">{copy.outings.list.historyEmpty}</p>
          : <ul className="flex flex-col divide-y divide-border rounded-[var(--radius-xl)] bg-raised px-3.5 shadow-raised">{groups.history.map((plan) => <HistoryRow key={plan.id} plan={plan} context={context} />)}</ul>}
      </Section>
    </div>
  );
}
