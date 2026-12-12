// 009 PR B · T021: la carga de /plan/creditos con la geometría de la lista y sin cifras (CLS = 0).
import { CreditsListSkeleton } from "@/features/credits/credit-ui";
import { CreditsHeader } from "@/features/credits/credits-list";

export default function CreditsLoading() {
  return (
    <>
      <CreditsHeader />
      <CreditsListSkeleton />
    </>
  );
}
