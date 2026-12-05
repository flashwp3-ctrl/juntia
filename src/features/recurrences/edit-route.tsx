"use client";
// 007 PR A2a · T059: editar (07·4) y «Cambiar frecuencia» (07·5) como ruta (/plan/recurrentes/[id]/editar), sobre el detalle.
// Cerrar vuelve al detalle; un cambio de frecuencia que crea la sucesora lleva a ella.
import { useRouter } from "next/navigation";
import { FrequencyChangeSheet } from "./frequency-change";
import type { ChangePreview, DetailData } from "./model";
import { RecurrenceEditSheet } from "./recurrence-edit";

export function EditRecurrenceRoute({ data, view, preview, goalInactive }: { data: DetailData; view: "edit" | "frequency"; preview: ChangePreview | null; goalInactive: boolean }) {
  const router = useRouter();
  const back = () => router.push(`/plan/recurrentes/${data.rule.id}`);
  if (view === "frequency" && preview) {
    return <FrequencyChangeSheet data={data} preview={preview} goalInactive={goalInactive} onClose={back}
      onDone={(r) => { if (r.newRuleId) router.push(`/plan/recurrentes/${r.newRuleId}`); }} />;
  }
  return <RecurrenceEditSheet data={data} onClose={back} />;
}
