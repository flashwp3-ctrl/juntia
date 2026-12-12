// 009 PR B · T022 (FR-010, FR-043). /plan/creditos/nuevo: el alta en el contexto que pinta la pantalla. En Nosotros, sin
// pareja activa, el estado de Nosotros no disponible.
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { loadCouple } from "@/features/couple/load";
import { NewCreditForm } from "@/features/credits/credit-form";
import { CreditHeader, CreditsListSkeleton } from "@/features/credits/credit-ui";
import { CREDITS_PATH } from "@/features/credits/paths";
import { todayInBogota } from "@/domain/transactions";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.credits.form.createTitle };

async function view(context: "me" | "us") {
  if (context === "us") {
    const couple = await loadCouple().catch(() => null);
    if (couple?.status !== "active") return <UsUnavailable />;
  }
  return (
    <div className="max-w-[40rem] pt-5 pb-8 lg:pt-7">
      <div className="rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-subtle)]">
        <NewCreditForm context={context} today={todayInBogota()} />
      </div>
    </div>
  );
}

export default async function NewCreditPage() {
  const context = await serverContext();
  const me = context === "me" ? await view("me") : null;
  const us = context === "us" ? await view("us") : undefined;
  return (
    <>
      <CreditHeader title={copy.credits.form.createTitle} back={{ href: CREDITS_PATH, label: copy.credits.back.list }} />
      <ContextView server={context} pending={<CreditsListSkeleton />} me={me} us={us} usPending={<CreditsListSkeleton />} />
    </>
  );
}
