// 008 PR B · T047: la carga de /plan/distribucion con la geometría de la vista y sin cifras (CLS = 0; 08·12).
import { DistributionHeader, DistributionSkeleton } from "@/features/distribution/distribution-states";
import { copy } from "@/lib/copy/es";

export default function DistributionLoading() {
  return (
    <>
      <DistributionHeader title={copy.distribution.title} />
      <DistributionSkeleton />
    </>
  );
}
