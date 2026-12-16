// T067 / FR-042, FR-049: carga de Actividad con el Skeleton de su geometría (mes, búsqueda, resumen y filas).
// F74-2 (revisión del PR #74): el Skeleton cuenta como lista en carga de su mes para E5 (ActivityLoadingScope).
// 006 · D6 (spec, «Session 2026-12-02»: «A: reorganizar la ruta»): la lista vive en el grupo `(movimientos)` para que este
// límite de carga cubra solo `/actividad`, como `metas/(lista)`. Así `/actividad/[id]`, `/actividad/planes` y
// `/actividad/planes/[id]` no pintan el esqueleto de Movimientos, que no es el suyo: la navegación espera al servidor y se
// pinta en un solo commit, que es lo que necesita la continuidad `plan-photo-{id}` desde Inicio (D4).
import { PageHeader } from "@/components/shell/app-shell";
import { ActivityLoadingScope } from "@/features/activity/activity-loading-scope";
import { ActivitySegment } from "@/features/activity/activity-segment";
import { ActivitySkeleton } from "@/features/home/home-skeleton";
import { copy } from "@/lib/copy/es";

export default function ActivityLoading() {
  return (
    <>
      <PageHeader title={copy.nav.activity} />
      {/* PR #207: las pestañas siguen a la vista mientras carga Movimientos, y su perilla retoma la de Planes. */}
      <ActivitySegment />
      <ActivitySkeleton />
      <ActivityLoadingScope />
    </>
  );
}
