// 007 PR A2a · T057 · /plan/recurrentes (07·1). Ruta hija de Plan: Plan sigue marcado en la barra y en la sidebar. Todavía sin
// el segmentado «Calendario · Recurrentes», que llega con B (F142-9). La pantalla la arma RecurrencesPage.
import { RecurrencesPage } from "@/features/recurrences/recurrences-page";
import { copy } from "@/lib/copy/es";

export const metadata = { title: copy.recurrences.title };

export default function RecurrencesListPage() {
  return <RecurrencesPage route={{ kind: "list" }} />;
}
