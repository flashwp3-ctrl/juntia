// T066 / FR-042; US-5.5: carga de Inicio con el Skeleton de la geometría final (CLS = 0, maestro §15.7).
// 006 · D6 ampliada (spec, «Session 2026-12-02»: «Sí, ampliar D6»): Inicio vive en el grupo `(inicio)` para que este límite
// cubra solo `/`, como `metas/(lista)`. Antes envolvía todo `(app)`: al salir de Inicio hacia una ruta sin esqueleto propio
// (un detalle, Cuenta) pintaba el de Inicio, y la franja `plan-photo-{id}` y la meta de la pila no tenían con qué emparejarse.
import { HomeHeader } from "@/features/home/home-header";
import { HomeSkeleton } from "@/features/home/home-skeleton";

export default function HomeLoading() {
  return (
    <>
      <HomeHeader />
      <HomeSkeleton />
    </>
  );
}
