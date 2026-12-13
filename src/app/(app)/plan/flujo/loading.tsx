// 011 PR B · T020: la carga de /plan/flujo con la geometría de 11·1 y sin cifras (CLS = 0).
import { CashFlowHeader } from "@/features/cash-flow/cash-flow-view";
import { CashFlowSkeleton } from "@/features/cash-flow/flow-ui";

export default function CashFlowLoading() {
  return (
    <>
      <CashFlowHeader section="month" />
      <CashFlowSkeleton />
    </>
  );
}
