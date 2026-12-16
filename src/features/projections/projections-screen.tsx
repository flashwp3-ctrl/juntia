"use client";
// 012 PR B · T020 (FR-001 a FR-004; comps 12·1 a 12·3). La pantalla de Proyecciones: «‹ Plan», el título, «Base» y
// «Escenarios». La sección, el horizonte, el escenario abierto y los comparados viven en la URL y los lee el servidor.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ContextSelector } from "@/components/shell/context-selector";
import { AppIcon } from "@/components/ui/app-icon";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Segmented } from "@/components/ui/segmented";
import { useRouteTab } from "@/components/ui/use-route-tab";
import { copy } from "@/lib/copy/es";
import { BaseSection } from "./base-section";
import type { ProjectionScreen } from "./model";
import { projectionsHref, type ProjectionSection } from "./paths";
import { Comparison, ScenarioEditor, ScenarioList } from "./scenarios-section";
import { AssumptionsSheet, MarkSheet, type MarkTarget } from "./sheets";

const c = copy.projections;

export function ProjectionsHeader({ section, context }: { section: ProjectionSection; context?: "me" | "us" }) {
  // PR #207: la sección la lee el servidor; el clic mueve la perilla en el acto y la página nueva la retoma.
  const [tab, changeTab] = useRouteTab<ProjectionSection>(section, (v) => projectionsHref({ section: v }));
  return (
    <header className="flex flex-col gap-3 pt-2 lg:pt-0">
      <div className="flex min-h-11 flex-wrap items-center gap-2">
        <Link href="/plan" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] px-2 text-[length:var(--label-m-size)] font-medium text-ink-secondary hover:bg-sunken hover:text-ink">
          <AppIcon name="caret-left" weight="bold" size={16} />
          <span><span className="sr-only">{c.back.prefix}</span>{c.back.label}</span>
        </Link>
        <ContextSelector className="ml-auto shrink-0 xl:hidden" />
      </div>
      <h1 className="min-w-0 break-words hyphens-auto font-serif text-[clamp(1.875rem,8.6vw,2.25rem)] leading-[1.08] font-medium tracking-[var(--display-xl-tracking)] text-ink lg:text-[clamp(2.4375rem,3.7vw,var(--display-xl-size))] lg:leading-[var(--display-xl-line)]">{c.title}</h1>
      <div className="w-full lg:w-[420px]">
        <Segmented role="tablist" label={c.sections.label} stretch value={tab} onValueChange={changeTab} persistKey="proyecciones"
          options={[{ value: "base", label: c.sections.base }, { value: "scenarios", label: c.sections.scenarios }]} />
      </div>
      {context ? <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.subtitle[section][context]}</p> : null}
    </header>
  );
}

/** Error, sin pareja y escenario que ya no está: la misma cabecera. */
export function ProjectionsFrame({ section, children }: { section: ProjectionSection; children: ReactNode }) {
  return (
    <>
      <ProjectionsHeader section={section} />
      {children}
    </>
  );
}

export function ProjectionsView({ screen, editing }: { screen: ProjectionScreen; editing: string | null }) {
  const router = useRouter();
  const [flash, setFlash] = useState<string | null>(null);
  const [assumptions, setAssumptions] = useState(false);
  const [mark, setMark] = useState<MarkTarget | null>(null);
  const saved = (message: string) => {
    setAssumptions(false);
    setMark(null);
    setFlash(message);
    router.refresh();
  };
  return (
    <>
      <ProjectionsHeader section={screen.section} context={screen.context} />
      <div role="tabpanel" aria-label={screen.section === "base" ? c.sections.base : c.sections.scenarios} className="flex flex-col gap-5 pt-5 pb-8 proportional-nums lg:pt-7">
        {flash ? <InlineNotice tone="success" icon="check-circle">{flash}</InlineNotice> : null}
        {screen.section === "base" ? (
          <BaseSection screen={screen} onAssumptions={() => { setFlash(null); setAssumptions(true); }} onMark={(o) => { setFlash(null); setMark(o); }} />
        ) : editing !== null ? (
          <ScenarioEditor key={editing} screen={screen} onSaved={setFlash} onConflict={() => setFlash(null)} />
        ) : (
          <>
            <ScenarioList screen={screen} />
            {/* Sin escenarios elegidos, la lista ya dice que se comparan hasta dos con la base. */}
            {screen.compared.length > 0 ? <Comparison screen={screen} /> : null}
          </>
        )}
      </div>
      <AssumptionsSheet open={assumptions} onOpenChange={setAssumptions} screen={screen} onSaved={saved} onConflict={() => router.refresh()} stamp={screen} />
      <MarkSheet open={mark !== null} onOpenChange={(o) => { if (!o) setMark(null); }} screen={screen} target={mark} onSaved={saved} onConflict={() => router.refresh()} stamp={screen} />
    </>
  );
}
