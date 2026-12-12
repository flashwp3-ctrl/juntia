// 009 PR B · T021 (FR-001, FR-070 a FR-073; plan R6). /plan/creditos: ruta hija de Plan (Plan sigue marcado). El contexto lo
// decide la cookie, como el resto de Plan; en Nosotros se comprueba la pareja antes de leer nada del grupo.
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { CreditsListSkeleton, CreditsLoadError } from "@/features/credits/credit-ui";
import { CreditsHeader, CreditsList } from "@/features/credits/credits-list";
import { loadCredits } from "@/features/credits/load";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.credits.title };

async function view(context: "me" | "us") {
  const result = await loadCredits(context, "/plan/creditos");
  if (result.status === "noCouple") return <UsUnavailable />;
  if (result.status === "error") return <CreditsLoadError />;
  return <CreditsList screen={result.screen} />;
}

export default async function CreditsPage() {
  const context = await serverContext();
  const me = context === "me" ? await view("me") : null;
  const us = context === "us" ? await view("us") : undefined;
  return (
    <>
      <CreditsHeader />
      <ContextView server={context} pending={<CreditsListSkeleton />} me={me} us={us} usPending={<CreditsListSkeleton />} />
    </>
  );
}
