// 012 PR B · T020: la carga de /plan/proyecciones con la geometría de 12·1 y sin cifras (CLS = 0).
import { ProjectionsHeader } from "@/features/projections/projections-screen";
import { ProjectionsSkeleton } from "@/features/projections/ui";

export default function ProjectionsLoading() {
  return (
    <>
      <ProjectionsHeader section="base" />
      <ProjectionsSkeleton />
    </>
  );
}
