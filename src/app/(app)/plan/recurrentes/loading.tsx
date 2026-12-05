// 007 PR A2a · T076: la carga de Recurrentes con la geometría de la lista, sin cifras (07·15).
import { PageHeader } from "@/components/shell/app-shell";
import { RecurrencesSkeleton } from "@/features/recurrences/recurrences-states";
import { copy } from "@/lib/copy/es";

export default function RecurrencesLoading() {
  return (
    <>
      <PageHeader title={copy.recurrences.title} variant="back" backHref="/plan" />
      <RecurrencesSkeleton />
    </>
  );
}
