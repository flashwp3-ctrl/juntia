// 009 PR B · T027 (comps 09·3; no guarda nada). /plan/creditos/[id]/simular: lo que no se ve da «No encontramos este crédito».
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { CreditSimulatorView } from "@/features/credits/credit-simulator";
import { CreditRouteFrame, CreditNotFound, CreditsLoadError, CreditSimulatorSkeleton } from "@/features/credits/credit-ui";
import { loadCredit } from "@/features/credits/load";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.credits.simulator.title };

async function view(context: "me" | "us", id: string) {
  const result = await loadCredit(context, id, `/plan/creditos/${id}/simular`);
  if (result.status === "noCouple") return <CreditRouteFrame><UsUnavailable /></CreditRouteFrame>;
  if (result.status === "notFound") return <CreditRouteFrame><CreditNotFound /></CreditRouteFrame>;
  if (result.status === "error") return <CreditRouteFrame><CreditsLoadError /></CreditRouteFrame>;
  return <CreditSimulatorView detail={result.detail} members={result.members} />;
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await serverContext();
  const me = context === "me" ? await view("me", id) : null;
  const us = context === "us" ? await view("us", id) : undefined;
  return <ContextView server={context} pending={<CreditRouteFrame><CreditSimulatorSkeleton /></CreditRouteFrame>} me={me} us={us} usPending={<CreditRouteFrame><CreditSimulatorSkeleton /></CreditRouteFrame>} />;
}
