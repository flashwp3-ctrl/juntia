// 009 PR B · T027 (comps 09·3; no guarda nada): la carga con la geometría final (CLS = 0).
import { CreditHeader, CreditSimulatorSkeleton } from "@/features/credits/credit-ui";
import { CREDITS_PATH } from "@/features/credits/paths";
import { copy } from "@/lib/copy/es";

export default function Loading() {
  return (
    <>
      <CreditHeader title={copy.credits.simulator.title} back={{ href: CREDITS_PATH, label: copy.credits.back.list }} />
      <CreditSimulatorSkeleton />
    </>
  );
}
