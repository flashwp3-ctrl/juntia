// 010 PR B · T020, T021 (comps 10·1; FR-001, FR-003, FR-053, FR-080 a FR-082). /plan/patrimonio: ruta hija de Plan (Plan
// sigue marcado). El contexto lo decide la cookie, como el resto de Plan; en Nosotros se comprueba la pareja antes de leer
// nada del grupo. Un fallo de lectura es el estado de error, nunca un vacío ni un cero.
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { loadNetWorth } from "@/features/net-worth/load";
import { NetWorthHeader, NetWorthLoadError, NetWorthSkeleton } from "@/features/net-worth/net-worth-ui";
import { NET_WORTH_PATH } from "@/features/net-worth/paths";
import { NetWorthSummary } from "@/features/net-worth/summary";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.netWorth.title };

function Frame({ context, children }: { context: "me" | "us"; children: React.ReactNode }) {
  return (
    <>
      <NetWorthHeader title={copy.netWorth.title} meta={copy.netWorth.subtitle[context]} />
      {children}
    </>
  );
}

async function view(context: "me" | "us") {
  const result = await loadNetWorth(context, NET_WORTH_PATH);
  if (result.status === "noCouple") return <Frame context={context}><UsUnavailable /></Frame>;
  if (result.status === "error") return <Frame context={context}><NetWorthLoadError /></Frame>;
  // La key fija conserva el aviso de éxito y la hoja abierta tras router.refresh() (como en la 009).
  return <NetWorthSummary key={context} model={result.model} members={result.members} />;
}

export default async function NetWorthPage() {
  const context = await serverContext();
  const me = context === "me" ? await view("me") : null;
  const us = context === "us" ? await view("us") : undefined;
  return (
    <ContextView server={context} pending={<Frame context="me"><NetWorthSkeleton /></Frame>} me={me} us={us}
      usPending={<Frame context="us"><NetWorthSkeleton /></Frame>} />
  );
}
