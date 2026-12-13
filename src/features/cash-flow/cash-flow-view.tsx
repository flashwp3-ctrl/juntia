"use client";
// 011 PR B · T020 (FR-001 a FR-005; comps 11·1 y 11·2, P-1). La pantalla de Flujo: «‹ Plan», el título, las dos secciones
// («Entra y sale» y «Dónde está el dinero») y, en la primera, el selector de mes con el horizonte (el mes en curso y doce
// más; hacia atrás, sin tope). La sección vive en el cliente y se refleja en la URL (`?seccion=dinero`) sin volver a pedir
// nada; el mes es un enlace (`?mes=AAAA-MM`) que lee el servidor. Tras una escritura propia, `router.refresh()` trae el
// mes y los saldos de nuevo (ADR-020) y el aviso de éxito se queda (la key de la página es fija).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useId, useState, type ReactNode } from "react";
import { ContextSelector } from "@/components/shell/context-selector";
import { AppIcon } from "@/components/ui/app-icon";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Segmented } from "@/components/ui/segmented";
import { copy } from "@/lib/copy/es";
import { monthName, monthTitle, shortDate } from "@/lib/format";
import { BeyondHorizon, Mark } from "./flow-ui";
import type { FlowModel } from "./model";
import { MonthSection } from "./month-section";
import { MoneySection, ReviewBalancesLink, type MoneyActions } from "./money-section";
import { cashFlowHref, type FlowSection } from "./paths";
import { EssentialSheet, LinkGoalSheet, UnlinkGoalSheet, type LinkTarget, type UnlinkTarget } from "./sheets";

const c = copy.cashFlow;
const monthLong = (month: string) => `${monthName(month)} de ${month.slice(0, 4)}`;

const arrow = "grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)] bg-raised text-ink shadow-raised hover:bg-sunken";
const arrowOff = "grid size-11 shrink-0 cursor-not-allowed place-items-center rounded-[var(--radius-md)] bg-sunken text-ink";

/** El mes y sus flechas: anterior siempre; siguiente hasta el mes en curso + 12, con su motivo al llegar al tope. */
export function MonthNav({ model, section }: { model: FlowModel; section: FlowSection }) {
  const reasonId = useId();
  const { nav } = model;
  const tag = model.kind === "current" ? c.month.current(shortDate(model.today)) : model.kind === "past" ? c.month.past : c.month.future(nav.futureIndex ?? 0);
  return (
    <nav aria-label={c.month.nav} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 lg:justify-end">
        <Link href={cashFlowHref({ month: nav.previous, section })} aria-label={c.month.previous(monthLong(nav.previous))} className={arrow}><AppIcon name="caret-left" weight="bold" size={18} /></Link>
        <div className="flex min-w-0 flex-col items-center gap-1 text-center lg:min-w-[200px]">
          <h2 className="text-[0.9375rem] leading-[1.3] font-semibold text-ink">{monthTitle(model.month)}</h2>
          <Mark kind="registered" icon={false}>{tag}</Mark>
        </div>
        {nav.next ? (
          <Link href={cashFlowHref({ month: nav.next, section })} aria-label={c.month.next(monthLong(nav.next))} className={arrow}><AppIcon name="caret-right" weight="bold" size={18} /></Link>
        ) : (
          <button type="button" aria-disabled="true" aria-label={c.month.nextNone} aria-describedby={reasonId} className={arrowOff}><AppIcon name="caret-right" weight="bold" size={18} /></button>
        )}
      </div>
      {nav.next === null ? <p id={reasonId} className="text-center text-[0.8125rem] text-ink-secondary lg:text-right">{c.month.lastReason(monthLong(model.month))}</p> : null}
    </nav>
  );
}

/** El encabezado de Flujo: «‹ Plan», el selector de Yo y Nosotros (por debajo de 1280), el título y las secciones. */
export function CashFlowHeader({ section, onSection, context, aside }: { section: FlowSection; onSection?: (s: FlowSection) => void; context?: "me" | "us"; aside?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3 pt-2 lg:pt-0">
      <div className="flex min-h-11 flex-wrap items-center gap-2">
        <Link href="/plan" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] px-2 text-[length:var(--label-m-size)] font-medium text-ink-secondary hover:bg-sunken hover:text-ink">
          <AppIcon name="caret-left" weight="bold" size={16} />
          <span><span className="sr-only">{c.back.prefix}</span>{c.back.label}</span>
        </Link>
        <ContextSelector className="ml-auto shrink-0 xl:hidden" />
      </div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
        <div className="flex min-w-0 flex-col gap-3">
          <h1 className="font-serif text-[clamp(1.875rem,8.6vw,2.25rem)] leading-[1.08] font-medium tracking-[var(--display-xl-tracking)] text-ink lg:text-[clamp(2.4375rem,3.7vw,var(--display-xl-size))] lg:leading-[var(--display-xl-line)]">{c.title}</h1>
          <div className="w-full lg:w-[420px]">
            <Segmented role="tablist" label={c.sections.label} stretch value={section} onValueChange={(v) => onSection?.(v)}
              options={[{ value: "month", label: c.sections.month }, { value: "money", label: c.sections.money }]} />
          </div>
          {/* A 390, «Entra y sale» lleva el selector de mes debajo de las secciones, sin el subtítulo (11·1a). */}
          {context ? <p className={`text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary ${section === "month" ? "hidden lg:block" : ""}`}>{c.subtitle[section][context]}</p> : null}
        </div>
        {aside ? <div className="lg:shrink-0">{aside}</div> : null}
      </div>
    </header>
  );
}

/** La sección vive en el cliente y se refleja en la URL sin volver a pedir nada (también en error, sin pareja y fuera del horizonte: B3). */
function useSection(initial: FlowSection) {
  const [section, setSection] = useState<FlowSection>(initial);
  const change = useCallback((next: FlowSection) => {
    setSection(next);
    window.history.replaceState(window.history.state, "", cashFlowHref({ month: new URLSearchParams(window.location.search).get("mes"), section: next }));
  }, []);
  return [section, change] as const;
}

/** Error y Nosotros sin pareja: el mismo estado en las dos secciones, con las pestañas vivas. */
export function CashFlowFrame({ initialSection, children }: { initialSection: FlowSection; children: ReactNode }) {
  const [section, changeSection] = useSection(initialSection);
  return (
    <>
      <CashFlowHeader section={section} onSection={changeSection} />
      <div role="tabpanel" aria-label={section === "month" ? c.sections.month : c.sections.money}>{children}</div>
    </>
  );
}

export type Beyond = { last: string; lastLabel: string };

/** `beyond`: el mes pedido pasa del horizonte. «Entra y sale» lo dice; «Dónde está el dinero» no depende del mes (B3). */
export function CashFlowView({ model, initialSection, beyond = null }: { model: FlowModel; initialSection: FlowSection; beyond?: Beyond | null }) {
  const router = useRouter();
  const [section, changeSection] = useSection(initialSection);
  const [flash, setFlash] = useState<{ text: string; tone: "success" | "info" } | null>(null);
  const [linking, setLinking] = useState<LinkTarget | null>(null);
  // A1: el nombre y la versión salen del modelo vivo en cada render. F193-01: lo visto al abrir solo sostiene la hoja
  // mientras su escritura está en curso o sin resolver, aunque el modelo ya no traiga el vínculo.
  const [unlinking, setUnlinking] = useState<UnlinkTarget | null>(null);
  const [unlinkUnresolved, setUnlinkUnresolved] = useState(false);
  const [essentialOpen, setEssentialOpen] = useState(false);
  const panelId = useId();


  const saved = (message: string) => {
    setLinking(null);
    setUnlinking(null);
    setEssentialOpen(false);
    setFlash({ text: message, tone: "success" });
    router.refresh();
  };
  const refresh = () => router.refresh();
  const actions: MoneyActions = {
    onLink: (account) => { setFlash(null); setLinking(account); },
    onUnlink: (goal) => { setFlash(null); setUnlinking(goal); },
    onEssential: () => { setFlash(null); setEssentialOpen(true); },
  };
  const linked = unlinking === null ? null : model.liquidity.groups.flatMap((g) => g.accounts).flatMap((a) => a.goals).find((g) => g.id === unlinking.goalId) ?? null;
  const unlinkTarget = linked ? { goalId: linked.id, goalName: linked.name, linkVersion: linked.linkVersion } : unlinkUnresolved ? unlinking : null;
  const gone = unlinking !== null && linked === null && !unlinkUnresolved;
  // Si la meta ya no tiene cuenta (otro la desvinculó o la movió) y no hay una escritura sin resolver, el aviso y la hoja
  // se cierra. Se ajusta en el render, no en un efecto: en el siguiente, `gone` ya es falso.
  if (gone) {
    setUnlinking(null);
    setFlash({ text: c.linkSheet.gone, tone: "info" });
  }
  const accountName = (itemId: string) => model.liquidity.groups.flatMap((g) => g.accounts).find((a) => a.id === itemId)?.name ?? null;

  return (
    <>
      <CashFlowHeader section={section} onSection={changeSection} context={model.context}
        aside={section === "month" ? (beyond ? null : <MonthNav model={model} section={section} />) : model.liquidity.noAccounts ? null : <div className="hidden lg:block"><ReviewBalancesLink /></div>} />
      {/* V-M7: `html` lleva tabular-nums; aquí las cifras van proporcionales (fechas, nombres, la cobertura) y solo las
          columnas de importes alineados llevan tabular-nums. */}
      <div id={panelId} role="tabpanel" aria-label={section === "month" ? c.sections.month : c.sections.money} className="flex flex-col gap-5 pt-5 pb-8 proportional-nums lg:pt-7">
        {flash ? <InlineNotice tone={flash.tone} icon={flash.tone === "success" ? "check-circle" : "info"}>{flash.text}</InlineNotice> : null}
        {section === "month" ? (beyond ? <BeyondHorizon last={beyond.last} lastLabel={beyond.lastLabel} href={cashFlowHref({ month: beyond.last, section: "month" })} /> : <MonthSection model={model} />) : <MoneySection model={model} actions={actions} />}
      </div>
      <LinkGoalSheet open={linking !== null} onOpenChange={(o) => { if (!o) setLinking(null); }} account={linking} goals={model.linkable} accountName={accountName} onSaved={saved} onConflict={refresh} stamp={model} />
      <UnlinkGoalSheet open={unlinkTarget !== null} onOpenChange={(o) => { if (!o) setUnlinking(null); }} target={unlinkTarget} onUnresolved={setUnlinkUnresolved} onSaved={saved} onConflict={refresh} stamp={model} />
      <EssentialSheet open={essentialOpen} onOpenChange={setEssentialOpen} context={model.context} current={model.coverage.essential} currentId={model.essentialCurrentId}
        showAuthor={model.context === "us"} onSaved={saved} onConflict={refresh} stamp={model} />
    </>
  );
}

