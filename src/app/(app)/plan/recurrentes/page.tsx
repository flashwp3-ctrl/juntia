// 007 PR A2a · T057 · /plan/recurrentes (07·1). Ruta hija de Plan: Plan sigue marcado en la barra y en la sidebar. El servidor
// pinta según la cookie de contexto (ContextView; F44-1): en Yo, lo propio y aparte lo de la pareja; en Nosotros, solo lo
// compartido y solo con la pareja activa (FR-085). Desde 1024, la lista a la izquierda (07·1c); el detalle de la derecha se
// abre al elegir una regla. Todavía sin el segmentado «Calendario · Recurrentes», que llega con B (F142-9).
import { PageHeader } from "@/components/shell/app-shell";
import { ContextView } from "@/features/context/context-view";
import { activeCouple } from "@/features/couple/shared-load";
import { forContext, loadRecurrences } from "@/features/recurrences/load";
import { RecurrencesList } from "@/features/recurrences/recurrences-list";
import { RecurrencesLayout, RecurrencesLoadError, RecurrencesNoCouple, RecurrencesSkeleton } from "@/features/recurrences/recurrences-states";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.recurrences.title };

export default async function RecurrencesPage() {
  const context = await serverContext();
  const couple = context === "us" ? await activeCouple() : null;
  const loaded = context === "me" || couple ? await loadRecurrences("/plan/recurrentes") : null;
  const view = (c: "me" | "us") => !loaded ? null : !loaded.ok ? <RecurrencesLoadError />
    : <RecurrencesLayout focus="list" list={<RecurrencesList context={c} rules={forContext(loaded.value, c)} />} detail={null} />;
  return (
    <>
      <PageHeader title={copy.recurrences.title} variant="back" backHref="/plan" />
      <ContextView server={context} pending={<RecurrencesSkeleton />}
        me={context === "me" ? view("me") : null}
        us={context === "us" ? (couple ? view("us") : <RecurrencesNoCouple />) : undefined} />
    </>
  );
}
