// 007 PR B2 · T087 · El segmentado «Calendario · Recurrentes» de /plan/recurrentes (P-7; F142-9; 07·6). Son dos vistas de la
// misma ruta, cada una con su URL, así que es navegación con aria-current y no pestañas. En móvil ocupa todo el ancho bajo el
// título; desde 1024, a la derecha. La carga lo pinta igual, sin segmento actual, para que la vista no salte al llegar.
import Link from "next/link";
import { copy } from "@/lib/copy/es";

const s = copy.recurrences.segment;
// Como el primitivo Segmented (errata de contraste de los fundadores, 3 nov 2026): la etiqueta en tinta en los dos segmentos y la
// perilla (--comp-segmented-knob-bg con su sombra) marca el actual; text-ink-secondary sobre bg-sunken no llega a 4,5:1 en claro
// (gate de CI de #161). Mitades iguales (misma base de 8rem, que escala con la letra); con el texto al 200 % no caben dos bases
// en la fila y los segmentos pasan a otra fila en vez de salirse (flex-wrap; RESPONSIVE).
const base = "flex min-h-10 grow basis-32 items-center justify-center rounded-[var(--radius-md)] px-4 text-center text-[length:var(--label-m-size)] font-semibold text-ink";

export function RecurrencesSegmented({ current }: { current: "calendar" | "list" | null }) {
  const item = (key: "calendar" | "list", href: string, label: string) => (
    <Link href={href} aria-current={current === key ? "page" : undefined}
      className={`${base} ${current === key ? "bg-[var(--comp-segmented-knob-bg)] shadow-raised" : "hover:bg-raised/60"}`}>
      {label}
    </Link>
  );
  return (
    <nav aria-label={s.label} className="pt-4 lg:flex lg:justify-end lg:pt-5">
      <div className="flex flex-wrap gap-1 rounded-[var(--radius-lg)] bg-sunken p-1 lg:w-[320px]">
        {item("calendar", "/plan/recurrentes?vista=calendario", s.calendar)}
        {item("list", "/plan/recurrentes", s.list)}
      </div>
    </nav>
  );
}
