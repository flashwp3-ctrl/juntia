// 006 PR B · T052 · /actividad/planes (06·1; Q3; FR-040, FR-041). El servidor pinta según la cookie de contexto: en Yo, todos
// los planes visibles; en Nosotros, solo los de la pareja (F44-1: nada personal) y solo con la pareja activa.
import { activeCouple } from "@/features/couple/shared-load";
import { loadOutings } from "@/features/outings/load";
import { OutingsScreen } from "@/features/outings/outings-screen";
import { serverContext } from "@/lib/server-context";

export default async function OutingsPage() {
  const context = await serverContext();
  const couple = context === "us" ? await activeCouple() : null;
  const loaded = context === "me" || couple ? await loadOutings("/actividad/planes") : null;
  const data = !loaded ? null : !loaded.ok ? loaded : { ok: true as const, value: context === "us" ? loaded.value.filter((p) => p.scope === "couple") : loaded.value };
  return <OutingsScreen server={context} data={data} couple={Boolean(couple)} />;
}
