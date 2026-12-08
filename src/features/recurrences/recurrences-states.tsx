"use client";
// 007 PR A2a · T076. Los estados de 07·15 que tocan a las reglas: la carga con la geometría de la lista (filas de 60 con ficha
// de 40), el error de red distinto del vacío (con Reintentar, que vuelve a pedir la página), Nosotros sin pareja y la regla que
// no se encuentra, igual para lo ajeno que para lo inexistente (ADR-016 §11.4).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ExitState, UnavailableState } from "@/components/shell/provisional-state";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy/es";

const action = "relative inline-flex h-11 items-center gap-2 rounded-[var(--radius-md)] bg-raised px-4 text-[length:var(--label-m-size)] font-semibold text-ink shadow-raised";

export function RecurrencesSkeleton() {
  return (
    <SkeletonGroup label={copy.recurrences.load.loading} of="recurrentes" className="flex flex-col gap-1 pt-5">
      <Skeleton width="7rem" height="0.75rem" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex min-h-[60px] items-center gap-3 py-[10px]">
          <Skeleton width="40px" height="40px" radius="32%" />
          <div className="flex flex-1 flex-col gap-1.5"><Skeleton width="55%" height="0.875rem" /><Skeleton width="40%" height="0.75rem" /></div>
          <Skeleton width="5rem" height="0.875rem" />
        </div>
      ))}
    </SkeletonGroup>
  );
}

/** `headingLevel` 1 en el detalle y en editar, donde el encabezado de la página no lleva título (el `h1` es el nombre de la regla). */
export function RecurrencesLoadError({ headingLevel, text = copy.recurrences.load }: { headingLevel?: 1 | 2; /** 007 PR B1: «Por confirmar» dice lo suyo. */ text?: { title: string; body: string } } = {}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ExitState danger headingLevel={headingLevel} icon="wifi-slash" title={text.title} description={text.body}
      actions={<Button variant="secondary" icon="arrow-clockwise" loading={pending} loadingLabel={copy.primitives.loading} onClick={() => start(() => router.refresh())} stableWidth>
        {copy.recurrences.load.retry}
      </Button>} />
  );
}

export function RecurrencesNoCouple() {
  const n = copy.recurrences.empty.noCouple;
  return (
    <UnavailableState icon="users-three" title={n.title} description={n.body}
      actions={<Link href="/cuenta/pareja" className={action}><AppIcon name="users-three" weight="bold" size={17} />{n.action}</Link>} />
  );
}

export function RecurrenceNotFound() {
  return (
    <ExitState headingLevel={1} icon="magnifying-glass" title={copy.recurrences.notFound.title} description={copy.recurrences.notFound.body}
      actions={<Link href="/plan/recurrentes" className={action}><AppIcon name="caret-left" weight="bold" size={17} />{copy.recurrences.detail.back}</Link>} />
  );
}

/** Desde 1024: la lista a la izquierda y el detalle a la derecha (07·1c [P]). Debajo, una de las dos según la ruta. */
export function RecurrencesLayout({ list, detail, focus }: { list: React.ReactNode; detail: React.ReactNode; focus: "list" | "detail" }) {
  return (
    <div className="pt-4 pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:pt-6">
      <div className={`${focus === "detail" ? "hidden lg:block" : ""} lg:rounded-[var(--radius-xl)] lg:border lg:border-border lg:bg-raised lg:p-5`}>{list}</div>
      {detail ? <div className={`${focus === "list" ? "hidden lg:block" : ""} lg:sticky lg:top-6 lg:rounded-[var(--radius-xl)] lg:border lg:border-border lg:bg-raised lg:p-5`}>{detail}</div> : null}
    </div>
  );
}
