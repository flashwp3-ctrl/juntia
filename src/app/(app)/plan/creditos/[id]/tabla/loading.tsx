// 009 PR B · T026 (comps 09·2): la carga con la geometría final (CLS = 0).
import { CreditHeader, CreditTableSkeleton } from "@/features/credits/credit-ui";
import { CREDITS_PATH } from "@/features/credits/paths";
import { copy } from "@/lib/copy/es";

export default function Loading() {
  return (
    <>
      <CreditHeader title={copy.credits.table.title} back={{ href: CREDITS_PATH, label: copy.credits.back.list }} />
      <CreditTableSkeleton />
    </>
  );
}
