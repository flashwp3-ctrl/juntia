// 010 PR B · T023, T025 a T028 (comps 10·3; FR-080, FR-081). /plan/patrimonio/[id]: el detalle de un elemento. Uno que no
// se ve, uno de Yo abierto en Nosotros o uno inexistente dan el mismo «No encontramos este elemento» (FR-080).
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { NetWorthItemView } from "@/features/net-worth/item-detail";
import { loadNetWorthItem } from "@/features/net-worth/load";
import { NetWorthItemFrame, NetWorthItemSkeleton, NetWorthLoadError, NetWorthNotFound } from "@/features/net-worth/net-worth-ui";
import { netWorthItemPath } from "@/features/net-worth/paths";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.netWorth.title };

async function view(context: "me" | "us", id: string) {
  const result = await loadNetWorthItem(context, id, netWorthItemPath(id));
  if (result.status === "noCouple") return <NetWorthItemFrame><UsUnavailable /></NetWorthItemFrame>;
  if (result.status === "notFound") return <NetWorthItemFrame><NetWorthNotFound /></NetWorthItemFrame>;
  if (result.status === "error") return <NetWorthItemFrame><NetWorthLoadError /></NetWorthItemFrame>;
  // La key es solo el id: tras guardar, router.refresh() trae otra versión sin remontar la vista (aviso y hoja abierta).
  return <NetWorthItemView key={id} model={result.model} members={result.members} />;
}

export default async function NetWorthItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await serverContext();
  const me = context === "me" ? await view("me", id) : null;
  const us = context === "us" ? await view("us", id) : undefined;
  return <ContextView server={context} pending={<NetWorthItemFrame><NetWorthItemSkeleton /></NetWorthItemFrame>} me={me} us={us} usPending={<NetWorthItemFrame><NetWorthItemSkeleton /></NetWorthItemFrame>} />;
}
