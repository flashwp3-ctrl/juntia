// 007 PR B1 · T089 · /plan/recurrentes/por-confirmar (07·7a, 07·7e). Ruta hija de Plan, como la lista: Plan sigue marcado en la
// barra y en la sidebar, sin recuento en la pestaña (C-7). El servidor pinta según la cookie de contexto (ContextView; F44-1): en
// Yo, lo tuyo y la línea de la pareja; en Nosotros, solo lo compartido y solo con la pareja activa (FR-085). La pareja también se
// lee en Yo: la hoja de confirmar de A2b la necesita para lo compartido. Un fallo de lectura es el error con Reintentar (07·15).
import { PageHeader } from "@/components/shell/app-shell";
import { ContextView } from "@/features/context/context-view";
import { today } from "@/features/activity/load";
import { activeCouple } from "@/features/couple/shared-load";
import { loadMorePendingAction } from "@/features/recurrences/pending-actions";
import { PendingList } from "@/features/recurrences/pending-list";
import { loadPendingScreen } from "@/features/recurrences/pending-load";
import { RecurrencesLoadError, RecurrencesNoCouple, RecurrencesSkeleton } from "@/features/recurrences/recurrences-states";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.recurrences.pending.title };

async function view(context: "me" | "us", members: Awaited<ReturnType<typeof activeCouple>>) {
  const loaded = await loadPendingScreen(context);
  if (!loaded.ok) return <RecurrencesLoadError text={copy.recurrences.pending.load} />;
  return <PendingList context={context} initial={loaded.value.page} counts={loaded.value.counts} today={today()} members={members} loadMore={loadMorePendingAction} />;
}

export default async function PendingPage() {
  const context = await serverContext();
  const members = context ? await activeCouple() : null;
  const me = context === "me" ? await view("me", members) : null;
  const us = context === "us" ? (members ? await view("us", members) : <RecurrencesNoCouple />) : undefined;
  return (
    <>
      <PageHeader title={copy.recurrences.pending.title} variant="back" backHref="/plan/recurrentes" />
      <ContextView server={context} pending={<RecurrencesSkeleton />} me={me} us={us} />
    </>
  );
}
