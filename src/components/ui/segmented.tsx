"use client";
// FR-015, FR-040; COMPONENT_SPECIFICATIONS.md §Tabs / Segmented; MOTION_SYSTEM.md §1 (perilla, spring snappy).
// Foco itinerante y flechas ←/→ a mano (research R1.4: sin librerías de radio ni de tabs).
import * as m from "motion/react-m";
import { animate, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { snappy } from "@/lib/motion/tokens";
import { onestSemiboldEm } from "@/lib/text-fit";

export type SegmentedOption<T extends string> = { value: T; label: string };

type SegmentedProps<T extends string> = {
  /** `radiogroup` para elegir un valor (Yo/Nosotros, reparto); `tablist` cuando cambia un panel. */
  role: "radiogroup" | "tablist";
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  /** Ocupa todo el ancho con segmentos iguales. */
  stretch?: boolean;
  /**
   * F79: con la letra ampliada, por debajo de sm, los segmentos pasan a otra fila cuando el grupo mide menos de 16rem. Solo para un
   * grupo que ocupa el ancho de su columna (en él va un contenedor de tamaño); por defecto, los de ancho completo.
   */
  wrap?: boolean;
  /** PR C de la 003: el reparto se deshabilita con un solo participante (FR-019a). */
  disabled?: boolean;
  /**
   * 005 · PR B (opción A): el ancho de los segmentos sale de lo que mide el texto en Onest, en em (escala con la letra). Así la
   * caja no cambia cuando la fuente pasa del respaldo a Onest: alineado a la derecha, el selector Yo/Nosotros se desplazaba 4 px
   * (10 en Firefox) a 390 en todas las rutas. Desde el PR #207 (fundadores, 15 dic 2026, literal: «esto deberia tener igual
   * tamaño no?»), todos los segmentos toman el ancho de la etiqueta más larga, como los segmentados de iOS y de Material:
   * ninguna opción parece más importante y la perilla no cambia de tamaño al deslizarse. Solo sin `stretch`.
   * Cuando no caben iguales (fundadores, 15 dic 2026, literal: «sí, de acuerdo con tu recomendación»), cada segmento cede
   * hasta su ancho natural, también en em, y el título de al lado no se trunca. El grupo llena su caja: quien lo usa la
   * dimensiona con `fixedWidthBox`.
   */
  fixedWidth?: boolean;
  /**
   * PR #207: pestañas que cambian de ruta (Actividad, Proyecciones). La página nueva monta otro Segmented, así que no hay nada
   * que deslizar en la misma instancia. Con la misma clave, la instancia nueva retoma la perilla donde la dejó la anterior
   * (si se desmontó hace menos de un segundo) y la desliza hasta el valor actual.
   */
  persistKey?: string;
};

/** Dónde quedó la perilla de cada `persistKey` al desmontarse, relativa al riel. */
const lastKnob = new Map<string, { left: number; top: number; width: number; at: number }>();
const RESUME_MS = 1000;

const knobClass = "absolute -z-10 rounded-[11px] bg-[var(--comp-segmented-knob-bg)] shadow-raised";

/** Ancho natural de un segmento: el texto en Onest 600, en em, más el relleno, nunca por debajo de 44 px (F17-2). */
// PR #207, variante 3 (fundadores, 16 dic 2026, «la combinación, saludo más chico y selector más angosto»): en un grupo
// `fixedWidth` el relleno horizontal sale de --seg-pad-x (12 px si nadie lo cambia). El selector de contexto lo baja a 8 px por
// debajo de 410 px; el Segmented del reparto no usa fixedWidth y conserva sus 12 px.
const SEG_PAD_X = "var(--seg-pad-x, 0.75rem)";
const naturalWidth = (label: string) => `max(44px, calc(${onestSemiboldEm(label)}em + 2 * ${SEG_PAD_X}))`;
/** Ancho igual de los segmentos: el del texto más largo (PR #207). */
const equalWidth = (labels: readonly string[]) => `calc(${Math.max(...labels.map(onestSemiboldEm))}em + 2 * ${SEG_PAD_X})`;

/**
 * PR #207 (fundadores, 15 dic 2026, literal: «sí, de acuerdo con tu recomendación»): la caja de un grupo `fixedWidth` dentro de
 * un encabezado en flex. Parte de la suma de los anchos naturales (eso decide si cabe en la fila: si no, pasa a la siguiente,
 * como F79) y crece hasta los segmentos iguales con el espacio que sobre. Sin medir nada: los anchos salen en em del texto en
 * Onest (005 · PR B), así que la caja no cambia cuando llega la fuente y escala con la letra ampliada. Lleva el tamaño de la
 * etiqueta para que sus em sean los de los segmentos. El 6px es el relleno del riel (p-[3px]). Si la fila mide menos que los
 * naturales, los segmentos pasan a otra fila dentro del riel, como F79.
 */
export function fixedWidthBox(labels: readonly string[]) {
  const natural = `calc(${labels.map(naturalWidth).join(" + ")} + 6px)`;
  // Nunca más ancho que su fila: a 320 con la letra al 200 % los naturales (245 px) no caben en 240 y los segmentos se apilan (F79).
  return { flex: `1 1 ${natural}`, minWidth: `min(100%, ${natural})`, maxWidth: `calc(${labels.length} * ${equalWidth(labels)} + 6px)`, fontSize: "var(--label-m-size)" };
}

type Box = { left: number; top: number; width: number };
/**
 * PR #207: de dónde parte la perilla al cambiar el valor, relativo al segmento nuevo (donde vive la perilla). Se calcula con la
 * diferencia entre las cajas de los dos segmentos, medidas a la vez, así que no depende de dónde esté el control en la página:
 * si el control se mueve (una hoja que crece, el teclado, un panel que se cierra) sin cambiar de valor, no hay nada que animar.
 * `current`: el desplazamiento que la perilla aún tenía respecto del segmento anterior, si se cambia a mitad de un deslizamiento.
 */
export function knobStart(from: Box, to: Box, current: { x: number; y: number; width: number | null } = { x: 0, y: 0, width: null }) {
  return { x: from.left + current.x - to.left, y: from.top + current.y - to.top, width: current.width ?? from.width };
}

export function Segmented<T extends string>({ role, label, options, value, onValueChange, stretch = false, wrap = stretch, disabled = false, fixedWidth = false, persistKey }: SegmentedProps<T>) {
  const reduced = useReducedMotion();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const itemRole = role === "radiogroup" ? "radio" : "tab";
  const fixed = fixedWidth && !stretch;
  const segmentWidth = fixed ? equalWidth(options.map((option) => option.label)) : undefined;

  // PR #207 (causa raíz del «salto raro», fundadores, 15 dic 2026): la perilla era un m.span con layoutId, y Motion animaba
  // cualquier cambio de su caja en pantalla, también cuando el control se movía porque cambió el alto de otra cosa. Ahora la
  // perilla vive en el segmento elegido (así se pinta sin JavaScript, en el servidor y antes de hidratar: research R5) y solo
  // se anima cuando cambia `value`: parte de la caja del segmento anterior, relativa al nuevo (knobStart), y se desliza hasta
  // él con el spring snappy (x, y para `wrap`, y el ancho). Al montar no se anima; con movimiento reducido, salta.
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const width = useMotionValue<number | string>("100%");
  const shown = useRef(value);
  const running = useRef<AnimationPlaybackControls[]>([]);
  const rail = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const from = shown.current;
    if (from === value) return;
    shown.current = value;
    const old = refs.current[options.findIndex((option) => option.value === from)];
    const next = refs.current[options.findIndex((option) => option.value === value)];
    const width0 = width.get();
    const current = { x: x.get(), y: y.get(), width: typeof width0 === "number" ? width0 : null };
    for (const animation of running.current) animation.stop();
    running.current = [];
    if (reduced || !old || !next) { x.set(0); y.set(0); width.set("100%"); return; }
    const target = next.getBoundingClientRect();
    const start = knobStart(old.getBoundingClientRect(), target, current);
    // PR 212 (Alejandro, 17 dic 2026, literal: «cambia a nosotros despues vuelve a yo y despues vuelve y cambia a nosotros»): el
    // punto de partida va con `jump`, no con `set`. `set` registra el salto (de 0 al desplazamiento, de "100%" al ancho) como
    // velocidad, y `animate` la hereda: la perilla arrancaba hacia atrás (más allá del segmento anterior y encogiéndose) antes
    // de ir al nuevo. `jump` deja la velocidad en 0 y el recorrido es monótono hacia el valor nuevo.
    x.jump(start.x); y.jump(start.y); width.jump(start.width);
    // M3 del pase de Impeccable sobre 5ccaded4 (WebKit, Base/Escenarios: la perilla se encogía de 176 a 59 px y volvía a crecer).
    // Con `persistKey`, la página nueva retoma la perilla donde la dejó esta instancia, medida al desmontar. Pero al navegar,
    // el árbol de la página vieja puede estar ya oculto (`display: none`) cuando se desmonta, y entonces la perilla mide 0 × 0:
    // la nueva arrancaba desde el borde del riel con ancho 0. Se guarda aquí el punto de partida, y al desmontar solo se
    // sustituye si la medida es real.
    const box = rail.current?.getBoundingClientRect();
    if (persistKey && box && box.width > 0) lastKnob.set(persistKey, { left: target.left + start.x - box.left, top: target.top + start.y - box.top, width: start.width, at: performance.now() });
    // Al terminar, el ancho vuelve a seguir al segmento (si cambia el tamaño del texto, la perilla lo acompaña).
    const settle = () => { if (shown.current === value) width.set("100%"); };
    running.current = [animate(x, 0, snappy), animate(y, 0, snappy), animate(width, target.width, { ...snappy, onComplete: settle })];
  }, [value, options, reduced, x, y, width, persistKey]);

  // persistKey: al montar, retoma la perilla de la instancia anterior; al desmontar (el DOM sigue puesto en la limpieza de un
  // efecto de layout), guarda dónde estaba.
  useLayoutEffect(() => {
    const node = rail.current;
    if (!persistKey || !node) return;
    const saved = lastKnob.get(persistKey);
    const next = refs.current[options.findIndex((option) => option.value === shown.current)];
    if (saved && !reduced && next && performance.now() - saved.at < RESUME_MS) {
      const box = node.getBoundingClientRect();
      const target = next.getBoundingClientRect();
      const start = knobStart({ left: box.left + saved.left, top: box.top + saved.top, width: saved.width }, target);
      if (Math.abs(start.x) > 0.5 || Math.abs(start.y) > 0.5 || Math.abs(start.width - target.width) > 0.5) {
        x.jump(start.x); y.jump(start.y); width.jump(start.width);
        const settle = () => width.set("100%");
        running.current = [animate(x, 0, snappy), animate(y, 0, snappy), animate(width, target.width, { ...snappy, onComplete: settle })];
      }
    }
    return () => {
      const knob = node.querySelector("[data-segmented-knob]");
      if (!knob) return;
      const box = node.getBoundingClientRect();
      const rect = knob.getBoundingClientRect();
      // Oculta (la página vieja ya con `display: none`): no es una posición; queda la guardada al cambiar de valor (M3).
      if (box.width < 1 || rect.width < 1) return;
      lastKnob.set(persistKey, { left: rect.left - box.left, top: rect.top - box.top, width: rect.width, at: performance.now() });
    };
    // Solo al montar y al desmontar: los cambios de valor los anima el efecto de arriba.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistKey]);

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = options.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onValueChange(options[next].value);
  };

  // F79 (revisión del PR #79): con la letra al 200 % los segmentos no cabían en una fila a 320 y se montaban. Con `wrap`, por debajo
  // de sm el grupo va en un contenedor «seg» (columna, para que siga estirándose igual) y, si mide menos de 16rem (nunca a 16 px: a 320
  // mide 17,5rem), los segmentos pasan a otra fila (RESPONSIVE: «los segmentados pasan a apilarse»). Los que se ajustan a su contenido
  // (el selector Yo/Nosotros) no lo llevan: una contención de tamaño los dejaría sin ancho.
  const group = (
    <div
      ref={rail}
      role={role}
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={`${stretch ? "flex" : fixed ? "flex w-full flex-wrap" : "inline-flex"} ${wrap ? "@max-[16rem]/seg:flex-wrap" : ""} rounded-[var(--radius-md)] bg-sunken p-[3px] shadow-[var(--comp-field-inset)] ${disabled ? "opacity-60" : ""}`}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          // Errata de contraste (fundadores, 3 nov 2026): etiqueta en tinta en todos los segmentos; la perilla marca la selección.
          // Área táctil (F17-2): 44 de ancho mínimo; el alto llega a 44 con el ::after sobre el padding del riel.
          <button
            key={option.value}
            ref={(node) => { refs.current[index] = node; }}
            type="button"
            role={itemRole}
            data-value={option.value}
            aria-checked={role === "radiogroup" ? selected : undefined}
            aria-selected={role === "tablist" ? selected : undefined}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => onValueChange(option.value)}
            onKeyDown={(event) => move(event, index)}
            // Cada uno parte de su ancho natural y crece hasta el igual con lo que sobre: iguales cuando caben. Pasar de fila se
            // decide con los naturales, no con el igual.
            style={segmentWidth ? { flex: `1 1 ${naturalWidth(option.label)}`, maxWidth: segmentWidth } : undefined}
            className={`relative isolate inline-flex min-h-[38px] min-w-[44px] items-center justify-center rounded-[11px] ${fixed ? "px-[var(--seg-pad-x,0.75rem)]" : "px-3"} text-[length:var(--label-m-size)] font-semibold whitespace-nowrap ${stretch ? "flex-1" : ""} text-ink after:absolute after:inset-x-0 after:-inset-y-[3px] after:content-['']`}
          >
            {selected ? (
              reduced ? (
                // Con movimiento reducido la perilla salta, sin ningún cuadro intermedio (T060, PR C).
                <span data-segmented-knob="" className={`${knobClass} inset-0`} />
              ) : (
                <m.span data-segmented-knob="" style={{ x, y, width }} className={`${knobClass} inset-y-0 left-0`} />
              )
            ) : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
  return wrap ? <div className="flex flex-col max-sm:@container/seg">{group}</div> : group;
}
