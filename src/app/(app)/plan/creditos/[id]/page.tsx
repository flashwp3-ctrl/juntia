// 009 PR B · T023 (comps 09·1; FR-041, FR-050 a FR-056, FR-071; K-1 a K-4). /plan/creditos/[id]: el detalle. Un crédito que
// no se ve, uno de Yo abierto en Nosotros o uno inexistente dan el mismo «No encontramos este crédito». `?abono=&fecha=`
// llega desde el simulador y abre la hoja del abono con esos datos (K-4); nunca preselecciona el modo.
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { CreditDetailView } from "@/features/credits/credit-detail";
import { CreditDetailSkeleton, CreditRouteFrame, CreditNotFound, CreditsLoadError } from "@/features/credits/credit-ui";
import { loadCredit, loadLinkOptions } from "@/features/credits/load";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.credits.title };

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);

function prefillOf(query: Query) {
  const amount = one(query.abono), date = one(query.fecha);
  const a = amount && /^[0-9]{1,13}$/.test(amount) ? BigInt(amount) : null;
  const d = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  return a === null && d === null ? null : { amount: a, date: d };
}

async function view(context: "me" | "us", id: string, query: Query) {
  const result = await loadCredit(context, id, `/plan/creditos/${id}`);
  if (result.status === "noCouple") return <CreditRouteFrame><UsUnavailable /></CreditRouteFrame>;
  if (result.status === "notFound") return <CreditRouteFrame><CreditNotFound /></CreditRouteFrame>;
  if (result.status === "error") return <CreditRouteFrame><CreditsLoadError /></CreditRouteFrame>;
  const options = await loadLinkOptions(result.detail.credit.context, result.detail.credit.recurringRuleId);
  // La key es solo el id (como DistributionView en la 008): tras guardar, router.refresh() trae otra versión y la vista no
  // se remonta, así que el aviso de conflicto (FR-074), el mensaje de éxito y la hoja abierta con su borrador se conservan.
  return <CreditDetailView key={id} detail={result.detail} members={result.members} linkOptions={options} prefill={prefillOf(query)} />;
}

export default async function CreditDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const context = await serverContext();
  const me = context === "me" ? await view("me", id, query) : null;
  const us = context === "us" ? await view("us", id, query) : undefined;
  return <ContextView server={context} pending={<CreditRouteFrame><CreditDetailSkeleton /></CreditRouteFrame>} me={me} us={us} usPending={<CreditRouteFrame><CreditDetailSkeleton /></CreditRouteFrame>} />;
}
