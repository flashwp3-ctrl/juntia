// 006 PR B · T055 · /actividad/planes/[id] (06·3; FR-020–FR-034). El servidor pinta según la cookie de contexto (F44-1): en
// Nosotros solo existe un plan de la pareja y no se pasa nada privado; en Yo, los propios y los de la pareja, con los
// privados propios aparte (Q6). Inexistente, de otra persona o de otro contexto: «No encontramos este plan».
import Link from "next/link";
import { exitLinkClass } from "@/components/shell/exit-link";
import { ExitState } from "@/components/shell/provisional-state";
import { StableLabel } from "@/components/ui/stable-label";
import { ContextView } from "@/features/context/context-view";
import { LoadError } from "@/features/context/load-error";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { activeCouple } from "@/features/couple/shared-load";
import { loadOutingDetailPage } from "@/features/outings/load";
import { planBackHref } from "@/features/outings/format";
import { OutingDetail } from "@/features/outings/outing-detail";
import { OutingsSkeleton } from "@/features/outings/outings-screen";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export default async function OutingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ desde?: string | string[] }> }) {
  const [{ id }, { desde }, context] = await Promise.all([params, searchParams, serverContext()]);
  // F137-1: «Volver» a su sitio, con el origen validado contra una lista cerrada (format.ts).
  const back = planBackHref(desde);
  const couple = context ? await activeCouple() : null;
  const readable = context === "me" || (context === "us" && couple);
  const loaded = readable ? await loadOutingDetailPage(id, context!, `/actividad/planes/${id}`) : null;
  const view = !loaded ? null : !loaded.ok ? <LoadError /> : loaded.value ? (
    <OutingDetail data={loaded.value} couple={couple} context={context!} back={back} />
  ) : (
    <ExitState icon="map-pin" headingLevel={1} title={copy.outings.detail.notFoundTitle} description={copy.outings.detail.notFoundBody}
      actions={<Link href={back} className={exitLinkClass}><StableLabel text={copy.outings.detail.back} /></Link>} />
  );
  return <ContextView server={context} pending={<OutingsSkeleton />} me={context === "me" ? view : null} us={context !== "us" ? undefined : !couple ? <UsUnavailable /> : view} />;
}
