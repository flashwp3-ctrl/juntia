// 007 PR A2a · T059 · /plan/recurrentes/[id] (07·3). Una regla que no se ve da «No encontramos esta recurrencia», igual para lo
// ajeno y lo inexistente (ADR-016 §11.4).
import { RecurrencesPage } from "@/features/recurrences/recurrences-page";
import { copy } from "@/lib/copy/es";

export const metadata = { title: copy.recurrences.title };

export default async function RecurrenceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecurrencesPage route={{ kind: "detail", id }} />;
}
