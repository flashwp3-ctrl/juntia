// 007 PR B2 · T087 · El segmentado «Calendario · Recurrentes» de /plan/recurrentes (P-7; F142-9; 07·6). Son dos vistas de la
// misma ruta, cada una con su URL, así que es navegación con aria-current y no pestañas. En móvil ocupa todo el ancho bajo el
// título; desde 1024, a la derecha. La carga lo pinta igual, sin segmento actual, para que la vista no salte al llegar.
import Link from "next/link";
import { copy } from "@/lib/copy/es";

const s = copy.recurrences.segment;
const base = "flex min-h-10 flex-1 items-center justify-center rounded-[var(--radius-md)] px-4 text-[length:var(--label-m-size)] font-semibold";

export function RecurrencesSegmented({ current }: { current: "calendar" | "list" | null }) {
  const item = (key: "calendar" | "list", href: string, label: string) => (
    <Link href={href} aria-current={current === key ? "page" : undefined}
      className={`${base} ${current === key ? "bg-raised text-ink shadow-raised" : "text-ink-secondary hover:text-ink"}`}>
      {label}
    </Link>
  );
  return (
    <nav aria-label={s.label} className="pt-4 lg:flex lg:justify-end lg:pt-5">
      <div className="flex gap-1 rounded-[var(--radius-lg)] bg-sunken p-1 lg:w-[320px]">
        {item("calendar", "/plan/recurrentes?vista=calendario", s.calendar)}
        {item("list", "/plan/recurrentes", s.list)}
      </div>
    </nav>
  );
}
