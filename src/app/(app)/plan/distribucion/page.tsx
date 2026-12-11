// 008 PR B · T045, T047 (contracts/ui.md, «Ruta y navegación»; 08·2–08·12). /plan/distribucion: ruta hija de Plan (Plan sigue
// marcado en la barra y en la sidebar). `?mes=AAAA-MM` elige el mes; sin él, o inválido, el mes en curso. `?listo=` trae el
// aviso de lo que se acaba de guardar en la pantalla de edición. El contexto lo decide la cookie, como el resto de Plan: el
// servidor solo lee el contexto que pintó, y en Nosotros comprueba la pareja antes de leer nada del grupo.
import { ContextView } from "@/features/context/context-view";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { DistributionView } from "@/features/distribution/distribution-view";
import { BeyondHorizon, DistributionHeader, DistributionLoadError, DistributionSkeleton } from "@/features/distribution/distribution-states";
import { currentMonth, loadDistribution } from "@/features/distribution/load";
import { monthFromParam, type DistributionContext } from "@/features/distribution/model";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.distribution.title };

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);

async function view(context: DistributionContext, month: string | null, saved: string | undefined) {
  const result = await loadDistribution(context, month);
  if (result.status === "noCouple") return <UsUnavailable />;
  if (result.status === "beyond") return <div className="pt-4"><BeyondHorizon lastMonth={result.lastMonth} context={context} /></div>;
  if (result.status === "error") return <DistributionLoadError month={month ?? currentMonth()} />;
  const { screen } = result.data;
  // Sin la versión en la clave (pre-revisión del PR #176, punto 5): el refresco tras guardar en la vista no la vuelve a
  // montar, así que el aviso de éxito y el de «volvimos a leer» se ven. La vista no guarda estado derivado de los datos.
  return <DistributionView key={`${screen.context}-${screen.month}`} data={result.data} saved={saved} />;
}

export default async function DistributionPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const month = monthFromParam(one(query.mes));
  const saved = one(query.listo) ?? undefined;
  const context = await serverContext();
  const me = context === "me" ? await view("me", month, saved) : null;
  const us = context === "us" ? await view("us", month, saved) : undefined;
  return (
    <>
      <DistributionHeader title={copy.distribution.title} />
      <ContextView server={context} pending={<DistributionSkeleton />} me={me} us={us} usPending={<DistributionSkeleton />} />
    </>
  );
}
