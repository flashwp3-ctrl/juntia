// 008 PR B · T047: la carga de la edición, sin cifras.
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { DistributionHeader } from "@/features/distribution/distribution-states";
import { copy } from "@/lib/copy/es";

export default function DistributionEditLoading() {
  return (
    <>
      <DistributionHeader title={copy.distribution.title} back={{ href: "/plan/distribucion", label: copy.distribution.title, prefix: copy.distribution.back.prefix }} />
      <SkeletonGroup label={copy.distribution.loading} className="flex flex-col gap-5 pt-4 pb-8 lg:max-w-[42rem] lg:pt-8">
        <Skeleton height="76px" radius="var(--radius-md)" />
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} height="128px" radius="var(--radius-lg)" />)}
      </SkeletonGroup>
    </>
  );
}
