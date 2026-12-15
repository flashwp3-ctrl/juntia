// 012 PR B · T020 (FR-001 a FR-004, FR-080). /plan/proyecciones: ruta hija de Plan. El contexto lo decide la cookie; en
// Nosotros se comprueba la pareja antes de leer nada del grupo. Un fallo de lectura es el estado de error, nunca un vacío
// ni un cero. Ninguna cifra proyectada sale de esta ruta (FR-004).
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { MAX_HORIZON_MONTHS } from "@/domain/projections";
import { loadProjections } from "@/features/projections/load";
import { compareFromParam, horizonFromParam, idFromParam, projectionsHref, sectionFromParam, type ProjectionSection } from "@/features/projections/paths";
import { ProjectionsFrame, ProjectionsView } from "@/features/projections/projections-screen";
import { ProjectionsLoadError, ProjectionsSkeleton, ScenarioNotFound } from "@/features/projections/ui";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.projections.title };

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

/** T025: lo que manda el simulador de Créditos (`?abono=crédito,pesos,fecha,modo,frecuencia`), o nada. */
function prefillOf(value: string | undefined) {
  const [creditId, amount, date, mode, frequency] = (value ?? "").split(",");
  if (!idFromParam(creditId) || !/^[1-9][0-9]{0,11}$/.test(amount ?? "") || !DATE.test(date ?? "") || (mode !== "term" && mode !== "payment") || (frequency !== "once" && frequency !== "monthly")) return null;
  return { creditId: creditId!, amount: amount!, date: date!, mode, frequency } as const;
}

type Request = Omit<Parameters<typeof loadProjections>[0], "context" | "volver"> & { editing: boolean; editorKey: string | null };

async function view(context: "me" | "us", { editorKey, ...request }: Request) {
  const volver = projectionsHref({ section: request.section });
  const result = await loadProjections({ ...request, context, volver });
  const frame = (children: React.ReactNode) => <ProjectionsFrame section={request.section}>{children}</ProjectionsFrame>;
  if (result.status === "noCouple") return frame(<UsUnavailable />);
  if (result.status === "error") return frame(<ProjectionsLoadError incoherent={result.incoherent} />);
  if (result.status === "notFound") return frame(<ScenarioNotFound />);
  // La key fija conserva el aviso de éxito y la hoja abierta tras router.refresh().
  return <ProjectionsView key={context} screen={result.screen} editing={editorKey} />;
}

export default async function ProjectionsPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams;
  const section: ProjectionSection = sectionFromParam(one(params.seccion));
  const scenarioId = idFromParam(one(params.escenario));
  const prefill = prefillOf(one(params.abono));
  const editorKey = scenarioId ?? (one(params.escenario) === "nuevo" ? "new" : null);
  const request: Request = {
    section,
    horizonMonths: horizonFromParam(one(params.meses), MAX_HORIZON_MONTHS),
    scenarioId,
    compareIds: compareFromParam(one(params.compara)),
    prefill,
    editing: editorKey !== null,
    editorKey,
  };
  const context = await serverContext();
  const pending = <ProjectionsFrame section={section}><ProjectionsSkeleton /></ProjectionsFrame>;
  const me = context === "me" ? await view("me", request) : null;
  const us = context === "us" ? await view("us", request) : undefined;
  return <ContextView server={context} pending={pending} me={me} us={us} usPending={pending} />;
}
