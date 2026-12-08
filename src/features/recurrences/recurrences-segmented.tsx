"use client";
// 007 PR B2 · T087 · El segmentado «Calendario · Recurrentes» de /plan/recurrentes (P-7; F142-9; 07·6). Son dos vistas de la
// misma ruta, cada una con su URL, así que es navegación con aria-current y no pestañas. En móvil ocupa todo el ancho bajo el
// título; desde 1024, a la derecha. La carga lo pinta igual, sin segmento actual, para que la vista no salte al llegar.
//
// Gate de #161 (T092, CLS con el esqueleto): pasar de una vista a la otra solo cambia `?vista` en la misma página, así que el
// límite de carga de /plan/recurrentes (loading.tsx) ya está a la vista y React, en la transición, conserva la vista anterior en
// vez de volver a mostrarlo: hasta que respondía el servidor no se veía ningún cambio. RecurrencesViews muestra el esqueleto de la
// vista pedida mientras la navegación está pendiente; sin JavaScript, o con una tecla modificadora, el enlace navega como siempre.
// F161-2 (revisión de #161): «pendiente» es la transición del router (isPending), no el último pedido guardado. Cuando la navegación
// termina, se cancela o no cambia de vista, el esqueleto se va; al volver a la vista de origen (atrás del navegador) no reaparece.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Children, createContext, useContext, useState, useTransition, type MouseEvent, type ReactNode } from "react";
import { copy } from "@/lib/copy/es";
import { CalendarSkeleton } from "./calendar/calendar-skeleton";
import { RecurrencesSkeleton } from "./recurrences-states";

type View = "calendar" | "list";
const s = copy.recurrences.segment;
const HREF: Record<View, string> = { calendar: "/plan/recurrentes?vista=calendario", list: "/plan/recurrentes" };
// Como el primitivo Segmented (errata de contraste de los fundadores, 3 nov 2026): la etiqueta en tinta en los dos segmentos y la
// perilla (--comp-segmented-knob-bg con su sombra) marca el actual; text-ink-secondary sobre bg-sunken no llega a 4,5:1 en claro
// (gate de CI de #161). Mitades iguales (misma base de 8rem, que escala con la letra); con el texto al 200 % no caben dos bases
// en la fila y los segmentos pasan a otra fila en vez de salirse (flex-wrap; RESPONSIVE).
const base = "flex min-h-10 grow basis-32 items-center justify-center rounded-[var(--radius-md)] px-4 text-center text-[length:var(--label-m-size)] font-semibold text-ink";

const ViewSwitch = createContext<((view: View) => void) | null>(null);

export function RecurrencesSegmented({ current }: { current: View | null }) {
  const go = useContext(ViewSwitch);
  const item = (key: View, label: string) => {
    const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
      if (!go || key === current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      go(key);
    };
    return (
      <Link href={HREF[key]} aria-current={current === key ? "page" : undefined} onClick={onClick}
        className={`${base} ${current === key ? "bg-[var(--comp-segmented-knob-bg)] shadow-raised" : "hover:bg-raised/60"}`}>
        {label}
      </Link>
    );
  };
  return (
    <nav aria-label={s.label} className="pt-4 lg:flex lg:justify-end lg:pt-5">
      <div className="flex flex-wrap gap-1 rounded-[var(--radius-lg)] bg-sunken p-1 lg:w-[320px]">
        {item("calendar", s.calendar)}
        {item("list", s.list)}
      </div>
    </nav>
  );
}

/**
 * Envuelve la pantalla de una vista: su primer hijo es el encabezado con el segmentado y el resto, el contenido. Mientras la
 * navegación a la otra vista está pendiente, el contenido es el esqueleto de esa vista; el encabezado no cambia.
 */
export function RecurrencesViews({ current, children }: { current: View; children: ReactNode }) {
  const router = useRouter();
  // Desde qué vista se pidió cuál. Solo cuenta mientras su transición sigue pendiente (F161-2): un pedido ya terminado, cancelado o
  // que no cambió de vista no vuelve a pintar su esqueleto.
  const [pending, setPending] = useState<{ from: View; to: View } | null>(null);
  const [navigating, start] = useTransition();
  const go = (view: View) => {
    setPending({ from: current, to: view });
    start(() => router.push(HREF[view]));
  };
  const [head, ...content] = Children.toArray(children);
  const target = navigating && pending && pending.from === current ? pending.to : null;
  const waiting = target !== null;
  return (
    <ViewSwitch.Provider value={go}>
      {head}
      {waiting ? (target === "calendar" ? <CalendarSkeleton /> : <RecurrencesSkeleton />) : content}
    </ViewSwitch.Provider>
  );
}
