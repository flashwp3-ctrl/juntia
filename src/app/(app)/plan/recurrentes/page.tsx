// 007 PR A2a · T057 · /plan/recurrentes (07·1). Ruta hija de Plan: Plan sigue marcado en la barra y en la sidebar. La pantalla la
// arma RecurrencesPage. 007 PR B2 · T087: con `?vista=calendario`, el calendario (07·6; FR-041); `&mes=AAAA-MM` elige el primero de
// sus dos meses y uno inválido vuelve al mes actual. Las dos vistas llevan el segmentado «Calendario · Recurrentes» (F142-9).
import { today } from "@/features/activity/load";
import { firstMonth } from "@/features/recurrences/calendar/calendar-model";
import { RecurrencesPage } from "@/features/recurrences/recurrences-page";
import { copy } from "@/lib/copy/es";

export const metadata = { title: copy.recurrences.title };

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);

export default async function RecurrencesListPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  if (one(query.vista) === "calendario") return <RecurrencesPage route={{ kind: "calendar", month: firstMonth(one(query.mes), today()) }} />;
  return <RecurrencesPage route={{ kind: "list" }} />;
}
