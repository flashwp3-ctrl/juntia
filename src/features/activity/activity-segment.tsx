"use client";
// 006 PR B · T052 · Segmentado «Movimientos · Planes» bajo el título de Actividad (Q3; comp 06·1; propuesta §15.9 que se
// aprueba viendo la pantalla). Movimientos es lo de hoy (/actividad) y Planes, /actividad/planes. Cambia de panel: tablist.
import { usePathname, useRouter } from "next/navigation";
import { Segmented } from "@/components/ui/segmented";
import { copy } from "@/lib/copy/es";

type Tab = "movements" | "outings";

export function ActivitySegment() {
  const router = useRouter();
  const pathname = usePathname();
  const value: Tab = pathname.startsWith("/actividad/planes") ? "outings" : "movements";
  return (
    <div className="pt-4 lg:pt-5">
      <Segmented<Tab>
        role="tablist"
        label={copy.outings.segment.label}
        stretch
        options={[{ value: "movements", label: copy.outings.segment.movements }, { value: "outings", label: copy.outings.segment.outings }]}
        value={value}
        onValueChange={(next) => router.push(next === "outings" ? "/actividad/planes" : "/actividad")}
      />
    </div>
  );
}
