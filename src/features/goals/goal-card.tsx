"use client";
// 004 PR C (T045) / FR-034–FR-037, FR-076, FR-103; US-4.3, US-4.6, US-4.9; GoalCard (COMPONENT_SPECIFICATIONS) con el
// fallback sin foto aprobado ([A]): fondo de ahorro, inicial gigante en serif al 30 % e ícono Duotone del tipo de meta,
// texto en tinta (Q6: sin fotos en P0-3). Anatomía: metadatos (COMPARTIDA/PERSONAL + fecha) · nombre en Brygada 1918 ·
// % · cinta · importe. Con el saldo ≥ objetivo, «Lo lograron» como sugerencia y el excedente neutro; el estado solo
// cambia con «Dar por lograda» (Q15). Lograda: `flag-checkered` y la cinta llena. El ritmo es una estimación marcada con
// el patrón punteado, nunca una promesa (Q9; glosario §9). La tarjeta es un enlace a la meta inmersiva con nombre
// accesible con cifras; tocarla recuerda su rectángulo para Goal Journey y el retorno del foco.
import Link, { useLinkStatus } from "next/link";
import * as m from "motion/react-m";
import { ViewTransition, type CSSProperties, type MouseEvent } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";
import { accessibleName, cop, longestWordEm, overlineOf, paceOf, reached, surplusOf, targetMonthLabel } from "./format";
import { GoalRibbon } from "./goal-ribbon";
import { isEmptyMember } from "./members";
import { rememberCardOrigin, useViewTransitionsSupported } from "./goal-journey";
import type { GoalMemberView, GoalType, GoalView, PlanningContext } from "./types";

export const goalTypeIcon: Record<GoalType, AppIconName> = {
  travel: "airplane-tilt", home: "house-line", wedding: "heart", vehicle: "car-profile", education: "graduation-cap", emergency: "lifebuoy", other: "flag-banner",
};

/**
 * Revisión del PR #68 (T052): la navegación a la meta inmersiva espera a la página (sin Skeleton intermedio, para que la
 * View Transition se forme). Mientras tanto, la tarjeta tocada responde: un indicador en su esquina y el anuncio
 * «Abriendo {meta}…». Sin espera fija: lo decide el estado del enlace (`useLinkStatus`). Con movimiento reducido no gira.
 */
function OpeningMark({ name }: { name: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span role="status" data-goal-opening="" className="absolute top-4 right-4 z-10 grid size-9 place-items-center rounded-full bg-raised text-ink shadow-raised">
      <AppIcon name="circle-notch" weight="bold" size={18} className="motion-safe:animate-[button-spin_0.8s_linear_infinite]" />
      <span className="sr-only">{copy.goals.card.opening(name)}</span>
    </span>
  );
}

export const overlineClass = "text-[length:var(--overline-size)] leading-[var(--overline-line)] font-semibold tracking-[var(--overline-tracking)] uppercase";

type Props = {
  goal: GoalView;
  members: readonly GoalMemberView[];
  today: string;
  context: PlanningContext;
  /** Capa que asoma en la pila: arriba, el nombre y el %. */
  peek?: boolean;
  /**
   * F24 (auditoría de Impeccable): la capa que asoma es del abanico de escritorio (Metas), donde se ve su franja derecha y
   * caben ícono, nombre y % debajo. En la pila vertical (Inicio, también desde lg) solo asoman 60 px arriba: el % va en esa
   * franja, como en móvil (COMPONENT_SPECIFICATIONS §GoalStack, «la segunda asoma 60 px con nombre y %»).
   */
  fanned?: boolean;
  /** La capa que asoma trae su tarjeta al frente en lugar de abrirla (GoalStack, «Gestos»). */
  onPeekClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
  tabIndex?: number;
};

/** Lo visible de una meta sin foto (Q6): lo comparten la tarjeta y la meta inmersiva. */
export function GoalFallback({ goal, size, peek = false, fanned = false }: { goal: GoalView; size: "card" | "immersive"; peek?: boolean; fanned?: boolean }) {
  return (
    <>
      <span data-goal-fallback="" aria-hidden="true" className={`pointer-events-none absolute font-serif leading-none font-medium text-[color:var(--goal-tint-initial)] select-none ${size === "card" ? "-right-3 -bottom-16 text-[248px]" : "-right-6 -bottom-24 text-[min(88vw,440px)] lg:-bottom-28 lg:text-[min(44vw,560px)]"}`}>
        {goal.name.trim().charAt(0).toLocaleUpperCase("es-CO")}
      </span>
      <AppIcon name={goalTypeIcon[goal.goalType]} weight="duotone" size={size === "card" ? 30 : 44} className={`absolute text-[color:var(--goal-tint-icon)] ${peek ? `hidden ${fanned ? "lg:block" : ""}` : ""} ${size === "card" ? "top-[20px] right-[20px]" : "top-[max(20px,env(safe-area-inset-top))] left-6 lg:top-10 lg:left-10"}`} />
    </>
  );
}

export function GoalCard({ goal, members, today, context, peek = false, fanned = false, onPeekClick, className = "", tabIndex }: Props) {
  const supported = useViewTransitionsSupported();
  const pace = paceOf(goal, today);
  const completed = goal.status === "completed";
  const suggest = goal.status === "active" && reached(goal);
  const surplus = surplusOf(goal);
  const ribbonMembers = completed && members.every(isEmptyMember) ? [{ userId: "lleno", name: "", joinOrder: 1 as const, availableMinor: goal.targetMinor }] : members;
  const [scope, when] = overlineOf(goal).split(" · ");
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (onPeekClick) { onPeekClick(event); if (event.defaultPrevented) return; }
    // Con un modificador (otra pestaña) no hay visita que recordar aquí.
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) rememberCardOrigin(goal.id);
  };
  return (
    <ViewTransition name={`goal-photo-${goal.id}`} share="goal-morph" default="none">
      <m.div layoutId={supported ? undefined : `goal-photo-${goal.id}`} className={`relative ${className}`}>
        <Link
          href={`/metas/${goal.id}`}
          data-goal-card={goal.id}
          data-goal-return={goal.id}
          // Sin arrastre nativo del enlace: el gesto de la pila (deslizar) no compite con arrastrar y soltar.
          draggable={false}
          onClick={open}
          // Revisión del PR #74 (F74-1): un toque en la que asoma la trae al frente sin navegar; E5 no lo toma por una navegación.
          data-stays-on-page={onPeekClick ? "" : undefined}
          tabIndex={tabIndex}
          data-goal-tint={goal.goalType}
          // Alto mínimo, no fijo (encargo del gestor en el PR E): con el texto al 200 % el contenido pide más de 228 px y, con un alto
          // fijo, el título (que `line-clamp` deja encoger) se recortaba y el pie se salía por debajo. A tamaño normal sigue midiendo 228.
          className={`group relative isolate flex min-h-[228px] flex-col justify-between overflow-hidden rounded-[26px] bg-[var(--goal-tint-bg)] p-[20px] text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-focus ${peek ? "shadow-[0_0_0_1px_var(--color-border-strong)]" : "shadow-float"} motion-safe:transition-transform motion-safe:duration-[var(--duration-quick)] active:scale-[.99]`}
        >
          {/* WCAG 2.5.3: el nombre del enlace es un texto propio con las cifras; lo visible repite lo mismo y no se lee dos veces. */}
          <span className="sr-only">{accessibleName(goal)}{completed ? `, ${copy.goals.status.completed.toLowerCase()}` : suggest ? `, ${copy.goals.reached[context]}` : ""}</span>
          <GoalFallback goal={goal} size="card" peek={peek} fanned={fanned} />
          <OpeningMark name={goal.name} />
          <span aria-hidden="true" className={`relative flex min-w-0 flex-col gap-1 ${peek ? `-mt-1.5 pr-16 ${fanned ? "lg:pl-14" : ""}` : "pr-[48px]"}`}>
            <span className={`${overlineClass} text-pending ${peek ? "hidden" : ""}`}>
              <span>{scope}</span>{" · "}<span>{when === copy.goals.noDate ? copy.goals.noDate : copy.goals.due(targetMonthLabel(goal.targetMonth!))}</span>
            </span>
            <ViewTransition name={`goal-title-${goal.id}`} share="goal-morph" default="none">
              {/* F13 y F79-2: el título crece con la letra ampliada (mínimo en rem) y, por debajo de md, donde la tarjeta ocupa la columna,
                  no pasa del ancho en que cabe entera su palabra más larga: 100vw menos el margen de la página (2,5rem), el relleno
                  (40 px) y la reserva del ícono (48 px), entre el ancho estimado de esa palabra en em. Nunca se parte ni se recorta, y la
                  tarjeta crece en alto. (1rem − 16px)·3 vale 0 a 16 px y 48 px al 200 %: con la letra ampliada el título recupera la
                  reserva del ícono, que queda arriba, junto a la sobrelínea. F79-4: nunca baja del tamaño de antes, clamp(26px, 8vw, 2rem): a 16 px el
                  tope nunca lo supera, así que mide lo mismo que en main; si con la letra ampliada la palabra no cabe, se queda ahí. Sin consulta de contenedor: la tarjeta se ajusta a su
                  contenido en Inicio y una contención de tamaño la estrecharía. */}
              <span data-goal-title="" className={`shrink-0 font-serif font-medium tracking-[-0.015em] ${peek ? "truncate text-[min(1.5rem,8vw)] leading-[1.15]" : "line-clamp-2 text-[clamp(1.625rem,8vw,2rem)] max-md:text-[max(clamp(26px,8vw,2rem),min(clamp(1.625rem,8vw,2rem),calc((100vw_-_2.5rem_-_88px_+_(1rem_-_16px)*3)/var(--title-em))))] max-md:-mr-[calc((1rem_-_16px)*3)] leading-[1.04] text-balance"}`} style={peek ? undefined : ({ "--title-em": longestWordEm(goal.name) } as CSSProperties)}>{goal.name}</span>
            </ViewTransition>
          </span>
          {peek ? <span aria-hidden="true" data-peek-percent="" className={`absolute top-3.5 right-4 rounded-full ${fanned ? "lg:top-16" : ""} bg-raised px-2.5 py-1 text-[0.8125rem] font-semibold tabular-nums shadow-raised`}>{copy.goals.percent(goal.progressPercent)}</span> : null}
          {/* F79-2: en la que asoma, este bloque es invisible y solo da alto; con la letra ampliada ese alto la hacía más larga que la del frente y
              asomaba por debajo de la pila (móvil). Por debajo de lg se quita: tapada por la del frente, la tarjeta mide su mínimo. */}
          {/* 005 · PR B (corrección 5): fuera del abanico (la pila de Inicio, también desde lg) se quita en cualquier ancho; con la raíz al
              200 % a 1440 la que asomaba medía más que la del frente y se veía por debajo. En el abanico sigue dando alto. */}
          <span aria-hidden="true" className={`relative flex flex-col gap-2.5 ${peek ? (fanned ? "invisible max-lg:hidden" : "hidden") : ""}`}>
            <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="flex items-center gap-2">
                <span className="text-[1.75rem] leading-none font-semibold tracking-[-0.02em] tabular-nums">{copy.goals.percent(goal.progressPercent)}</span>
                {completed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[0.6875rem] font-semibold tracking-[0.04em] text-canvas">
                    <AppIcon name="flag-checkered" weight="fill" size={13} />{copy.goals.status.completed}
                  </span>
                ) : suggest ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-raised px-2 py-0.5 text-[0.75rem] font-semibold text-ink shadow-raised">
                    <AppIcon name="check-circle" weight="fill" size={13} className="text-saving" />{copy.goals.reached[context]}
                  </span>
                ) : null}
              </span>
              <span className="text-[0.8125rem] font-medium text-pending tabular-nums">{copy.goals.ofTarget(cop(goal.balanceMinor), cop(goal.targetMinor))}</span>
            </span>
            <ViewTransition name={`goal-ribbon-${goal.id}`} share="goal-morph" default="none">
              <span className="block"><GoalRibbon members={ribbonMembers} targetMinor={goal.targetMinor} pacePercent={pace.kind === "line" ? pace.elapsedPercent : null} onTint /></span>
            </ViewTransition>
            {surplus > 0n ? <span data-goal-surplus="" className="text-[0.75rem] font-medium text-pending">{copy.goals.surplus(cop(surplus))}</span> : null}
            {pace.kind === "line" ? (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.75rem] leading-[1.35] text-pending">
                <span className="rounded-full border-[1.5px] border-dashed border-pending px-1.5 text-[0.6875rem] font-semibold text-pending">{copy.goals.pace.estimate}</span>
                <span>{pace.text}</span>
              </span>
            ) : pace.kind === "pastDue" ? <span className="text-[0.75rem] leading-[1.35] text-pending">{pace.text}</span> : null}
          </span>
        </Link>
      </m.div>
    </ViewTransition>
  );
}
