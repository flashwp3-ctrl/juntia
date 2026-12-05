// 007 PR A2a · T059 · /plan/recurrentes/[id]/editar (07·4) y `?vista=frecuencia` (07·5): el detalle y, encima, su hoja.
import { RecurrencesPage } from "@/features/recurrences/recurrences-page";
import { copy } from "@/lib/copy/es";

export const metadata = { title: copy.recurrences.title };

export default async function EditRecurrencePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <RecurrencesPage route={{ kind: "edit", id, view: query.vista === "frecuencia" ? "frequency" : "edit" }} />;
}
