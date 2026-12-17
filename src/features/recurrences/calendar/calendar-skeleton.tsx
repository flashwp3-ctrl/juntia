"use client";
// 007 PR B2 · T087/T092 · La carga del calendario con su geometría (07·15): la barra de meses, la tarjeta del total, los días con
// filas de 60 y, desde 1024, el panel de la derecha, para que la vista no salte al llegar (CLS = 0). Sin cifras.
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy/es";

export function CalendarSkeleton() {
  return (
    <SkeletonGroup label={copy.recurrences.calendar.loading} of="recurrentes-calendario"
      className="flex flex-col gap-5 pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:pt-6">
      <div className="flex flex-col gap-6 rounded-[var(--radius-xl)] lg:bg-raised lg:p-6 lg:shadow-raised">
        <div className="flex items-center justify-between gap-3">
          <Skeleton width="40px" height="40px" radius="13px" />
          <Skeleton width="11rem" height="0.875rem" />
          <Skeleton width="40px" height="40px" radius="13px" />
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton width="9rem" height="1.125rem" />
          <Skeleton height="5.5rem" radius="var(--radius-lg)" />
          <Skeleton width="5rem" height="0.6875rem" className="mt-2" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex min-h-[60px] items-center gap-3 py-[10px]">
              <Skeleton width="40px" height="40px" radius="32%" />
              <div className="flex flex-1 flex-col gap-1.5"><Skeleton width="55%" height="0.875rem" /><Skeleton width="40%" height="0.75rem" /></div>
              <Skeleton width="5rem" height="0.875rem" />
            </div>
          ))}
        </div>
      </div>
      <div className="hidden flex-col gap-3 rounded-[var(--radius-xl)] bg-raised p-5 shadow-raised lg:flex">
        <Skeleton width="8rem" height="0.6875rem" />
        <Skeleton width="60%" height="1.125rem" />
        <Skeleton width="45%" height="0.75rem" />
        <Skeleton width="7rem" height="1.25rem" />
        <Skeleton height="2.25rem" radius="var(--radius-md)" />
      </div>
    </SkeletonGroup>
  );
}
