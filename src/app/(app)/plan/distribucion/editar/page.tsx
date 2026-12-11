// 008 PR B · T048 (contracts/ui.md, «Edición»; D-13; 08·3). /plan/distribucion/editar: la edición como pantalla a 390 (a 1440
// se abre en línea desde la vista). `?contexto=me|us` dice qué distribución se edita y `?mes=AAAA-MM` el mes; un mes pasado no se
// edita y vuelve a la vista. Sin pareja activa, Nosotros no se edita.
import { redirect } from "next/navigation";
import { UsUnavailable } from "@/features/context/us-unavailable";
import { DistributionEditor } from "@/features/distribution/distribution-editor";
import { BeyondHorizon, DISTRIBUTION_PATH, DistributionHeader, DistributionLoadError } from "@/features/distribution/distribution-states";
import { currentMonth, loadDistribution } from "@/features/distribution/load";
import { lowerMonth, monthFromParam, monthKind, monthParam, type DistributionContext } from "@/features/distribution/model";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";

export const metadata = { title: copy.distribution.title };

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);
const c = copy.distribution;

export default async function DistributionEditPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const month = monthFromParam(one(query.mes));
  const raw = one(query.contexto);
  const context: DistributionContext = raw === "me" || raw === "us" ? raw : (await serverContext()) ?? "me";
  const back = { href: `${DISTRIBUTION_PATH}${month ? `?mes=${monthParam(month)}` : ""}`, label: c.title, prefix: c.back.prefix };
  const result = await loadDistribution(context, month);
  if (result.status === "ok" && result.data.screen.rule && monthKind(result.data.screen) === "past") redirect(back.href);
  const target = result.status === "ok" ? (result.data.screen.rule ? result.data.screen.month : result.data.screen.current_month) : (month ?? currentMonth());
  const title = result.status === "ok" && result.data.screen.rule && monthKind(result.data.screen) === "future"
    ? c.editor.adjustmentTitle(lowerMonth(target)) : c.editor.title(lowerMonth(target));
  return (
    <>
      <DistributionHeader title={title} back={back} />
      <div className="pt-4 pb-8 lg:max-w-[42rem] lg:pt-8">
        {result.status === "noCouple" ? <UsUnavailable />
          : result.status === "beyond" ? <BeyondHorizon lastMonth={result.lastMonth} context={context} />
            : result.status === "error" ? <DistributionLoadError month={target} />
              : <DistributionEditor key={`${result.data.screen.month}-${result.data.screen.version}`} data={result.data} variant="page" />}
      </div>
    </>
  );
}
