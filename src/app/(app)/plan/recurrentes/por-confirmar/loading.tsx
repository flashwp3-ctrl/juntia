// 007 PR B1 · T089: la carga de «Por confirmar» con la geometría de la lista, sin cifras (07·15).
import { PageHeader } from "@/components/shell/app-shell";
import { RecurrencesSkeleton } from "@/features/recurrences/recurrences-states";
import { copy } from "@/lib/copy/es";

export default function PendingLoading() {
  return (
    <>
      <PageHeader title={copy.recurrences.pending.title} variant="back" backHref="/plan/recurrentes" />
      <RecurrencesSkeleton />
    </>
  );
}
