// 010 PR B · T023: la carga del detalle con la geometría de 10·3 (CLS = 0).
import { NetWorthItemFrame, NetWorthItemSkeleton } from "@/features/net-worth/net-worth-ui";

export default function NetWorthItemLoading() {
  return <NetWorthItemFrame><NetWorthItemSkeleton /></NetWorthItemFrame>;
}
