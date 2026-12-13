// 010 PR B · T020: la carga de /plan/patrimonio con la geometría de 10·1 y sin cifras (CLS = 0).
import { NetWorthHeader, NetWorthSkeleton } from "@/features/net-worth/net-worth-ui";
import { copy } from "@/lib/copy/es";

export default function NetWorthLoading() {
  return (
    <>
      <NetWorthHeader title={copy.netWorth.title} />
      <NetWorthSkeleton />
    </>
  );
}
