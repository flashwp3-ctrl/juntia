// 007 PR A2a · T076: la carga de Recurrentes con la geometría de la lista, sin cifras (07·15).
// 007 PR B2 · T087: con el segmentado sin vista actual (la carga no conoce `?vista`), para que la fila no salte al llegar.
import { PageHeader } from "@/components/shell/app-shell";
import { RecurrencesSegmented } from "@/features/recurrences/recurrences-segmented";
import { RecurrencesSkeleton } from "@/features/recurrences/recurrences-states";
import { copy } from "@/lib/copy/es";

export default function RecurrencesLoading() {
  return (
    <>
      <PageHeader title={copy.recurrences.title} variant="back" backHref="/plan" />
      <RecurrencesSegmented current={null} />
      <RecurrencesSkeleton />
    </>
  );
}
