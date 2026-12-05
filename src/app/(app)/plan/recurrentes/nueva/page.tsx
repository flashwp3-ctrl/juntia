// 007 PR A2a · T058 · /plan/recurrentes/nueva (07·2): la lista y, encima, la hoja de crear. En Yo, «Solo yo» viene marcado y «La
// pareja» se elige solo con la pareja activa; en Nosotros, solo gasto de la pareja (07·2g). Las metas son solo las activas.
import { PageHeader } from "@/components/shell/app-shell";
import { ContextView } from "@/features/context/context-view";
import { activeCouple } from "@/features/couple/shared-load";
import { CreateRecurrenceRoute } from "@/features/recurrences/create-route";
import { forContext, loadActiveGoals, loadRecurrences } from "@/features/recurrences/load";
import { RecurrencesList } from "@/features/recurrences/recurrences-list";
import { RecurrencesLayout, RecurrencesLoadError, RecurrencesNoCouple, RecurrencesSkeleton } from "@/features/recurrences/recurrences-states";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.recurrences.form.createTitle };

export default async function NewRecurrencePage() {
  const context = await serverContext();
  const couple = context ? await activeCouple() : null;
  const ready = context === "me" || (context === "us" && couple);
  const [loaded, goals] = ready
    ? await Promise.all([loadRecurrences("/plan/recurrentes/nueva"), context === "me" ? loadActiveGoals("/plan/recurrentes/nueva") : null])
    : [null, null];
  const view = (c: "me" | "us") => !loaded ? null : !loaded.ok ? <RecurrencesLoadError /> : (
    <>
      <RecurrencesLayout focus="list" list={<RecurrencesList context={c} rules={forContext(loaded.value, c)} />} detail={null} />
      <CreateRecurrenceRoute context={c} members={couple} goals={goals?.ok ? goals.value : []} />
    </>
  );
  return (
    <>
      <PageHeader title={copy.recurrences.title} variant="back" backHref="/plan" />
      <ContextView server={context} pending={<RecurrencesSkeleton />}
        me={context === "me" ? view("me") : null}
        us={context === "us" ? (couple ? view("us") : <RecurrencesNoCouple />) : undefined} />
    </>
  );
}
