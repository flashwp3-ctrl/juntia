"use client";
// 007 PR A2a · T059: editar (07·4) y «Cambiar frecuencia» (07·5) como ruta (/plan/recurrentes/[id]/editar), sobre el detalle.
// Cerrar vuelve al detalle. F147-5: tras cambiar la frecuencia hay un solo destino, también al recuperar `completed`: la
// sucesora; sin sucesora («Finalizar sin regla nueva»), la anterior si se finalizó o la lista si se eliminó (sin historia).
import { useRouter } from "next/navigation";
import type { ChangedFrequency } from "./actions";
import { FrequencyChangeSheet } from "./frequency-change";
import type { ChangePreview, DetailData } from "./model";
import { RecurrenceEditSheet } from "./recurrence-edit";

export function afterFrequencyChange(ruleId: string, r: ChangedFrequency): string {
  if (r.newRuleId) return `/plan/recurrentes/${r.newRuleId}`;
  return r.disposition === "deleted" ? "/plan/recurrentes" : `/plan/recurrentes/${ruleId}`;
}

export function EditRecurrenceRoute({ data, view, preview, goalInactive }: { data: DetailData; view: "edit" | "frequency"; preview: ChangePreview | null; goalInactive: boolean }) {
  const router = useRouter();
  const back = () => router.push(`/plan/recurrentes/${data.rule.id}`);
  if (view === "frequency" && preview) {
    return <FrequencyChangeSheet data={data} preview={preview} goalInactive={goalInactive} onClose={back}
      onDone={(r) => router.replace(afterFrequencyChange(data.rule.id, r))} />;
  }
  return <RecurrenceEditSheet data={data} onClose={back} />;
}
