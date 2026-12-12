// 009 PR B · T023: la carga del detalle con la geometría de 09·1 (CLS = 0).
import { CreditDetailSkeleton, CreditHeader } from "@/features/credits/credit-ui";
import { CREDITS_PATH } from "@/features/credits/paths";
import { copy } from "@/lib/copy/es";

export default function CreditDetailLoading() {
  return (
    <>
      <CreditHeader title={copy.credits.title} back={{ href: CREDITS_PATH, label: copy.credits.back.list }} />
      <CreditDetailSkeleton />
    </>
  );
}
