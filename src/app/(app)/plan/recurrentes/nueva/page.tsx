// 007 PR A2a · T058 · /plan/recurrentes/nueva (07·2): la lista y, encima, la hoja de crear.
import { RecurrencesPage } from "@/features/recurrences/recurrences-page";
import { copy } from "@/lib/copy/es";

export const metadata = { title: copy.recurrences.form.createTitle };

export default function NewRecurrencePage() {
  return <RecurrencesPage route={{ kind: "new" }} />;
}
