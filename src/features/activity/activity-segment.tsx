"use client";
// 006 PR B · T052 · Segmentado «Movimientos · Planes» bajo el título de Actividad (Q3; comp 06·1; propuesta §15.9 que se
// aprueba viendo la pantalla). Movimientos es lo de hoy (/actividad) y Planes, /actividad/planes. Cambia de panel: tablist.
// PR #207: el clic mueve la perilla en el acto (useRouteTab) y la instancia de la página nueva la retoma (persistKey).
import { usePathname } from "next/navigation";
import { Segmented } from "@/components/ui/segmented";
import { useRouteTab } from "@/components/ui/use-route-tab";
import { copy } from "@/lib/copy/es";

type Tab = "movements" | "outings";

export function ActivitySegment() {
  const pathname = usePathname();
  const [value, change] = useRouteTab<Tab>(pathname.startsWith("/actividad/planes") ? "outings" : "movements", (next) => (next === "outings" ? "/actividad/planes" : "/actividad"));
  return (
    <div className="pt-4 lg:pt-5">
      <Segmented<Tab>
        role="tablist"
        label={copy.outings.segment.label}
        stretch
        options={[{ value: "movements", label: copy.outings.segment.movements }, { value: "outings", label: copy.outings.segment.outings }]}
        value={value}
        onValueChange={change}
        persistKey="actividad"
      />
    </div>
  );
}
