// 011 PR B · T020 (comps 11·1 y 11·2; FR-001 a FR-005, FR-070, FR-080). /plan/flujo: ruta hija de Plan (Plan sigue marcado).
// El contexto lo decide la cookie, como el resto de Plan; en Nosotros se comprueba la pareja antes de leer nada del grupo.
// El mes llega en `?mes=AAAA-MM` y la sección en `?seccion=dinero`. Un fallo de lectura es el estado de error, nunca un
// vacío ni un cero; un mes más allá del horizonte es su propio estado y no se pide al servidor.
import { CashFlowFrame, CashFlowHeader, CashFlowView } from "@/features/cash-flow/cash-flow-view";
import { CashFlowLoadError, CashFlowSkeleton } from "@/features/cash-flow/flow-ui";
import { loadCashFlow } from "@/features/cash-flow/load";
import { cashFlowHref, monthFromParam, sectionFromParam, type FlowSection } from "@/features/cash-flow/paths";
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { copy } from "@/lib/copy/es";
import { monthName } from "@/lib/format";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.cashFlow.title };

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function Frame({ section, children }: { section: FlowSection; children: React.ReactNode }) {
  return (
    <>
      <CashFlowHeader section={section} />
      {children}
    </>
  );
}

async function view(context: "me" | "us", month: string | null, section: FlowSection) {
  const volver = cashFlowHref({ month, section });
  const result = await loadCashFlow(context, month, volver);
  // B3: las pestañas funcionan también en estos estados; «Dónde está el dinero» no depende del mes.
  if (result.status === "noCouple") return <CashFlowFrame initialSection={section}><UsUnavailable /></CashFlowFrame>;
  if (result.status === "error") return <CashFlowFrame initialSection={section}><CashFlowLoadError incoherent={result.incoherent} /></CashFlowFrame>;
  if (result.status === "beyond") {
    const beyond = { last: result.last, lastLabel: `${monthName(result.last)} de ${result.last.slice(0, 4)}` };
    return <CashFlowView key={context} model={result.model} initialSection={section} beyond={beyond} />;
  }
  // La key fija conserva el aviso de éxito y la hoja abierta tras router.refresh() (como en la 009 y la 010).
  return <CashFlowView key={context} model={result.model} initialSection={section} />;
}

export default async function CashFlowPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams;
  const month = monthFromParam(one(params.mes));
  const section = sectionFromParam(one(params.seccion));
  const context = await serverContext();
  const me = context === "me" ? await view("me", month, section) : null;
  const us = context === "us" ? await view("us", month, section) : undefined;
  return (
    <ContextView server={context} pending={<Frame section={section}><CashFlowSkeleton /></Frame>} me={me} us={us}
      usPending={<Frame section={section}><CashFlowSkeleton /></Frame>} />
  );
}

