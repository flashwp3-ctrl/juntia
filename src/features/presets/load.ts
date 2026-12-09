import "server-only";
// 007 · PR C (I3 de la revisión del PR #167): los atajos de quien anota, leídos con el layout de la app. Anotar no hace
// ninguna consulta al abrirse y la fila de Atajos está desde el primer pintado (US-12, SC-004). Cada escritura de atajos
// revalida el layout (`revalidatePath("/", "layout")`), así que en el dispositivo que escribe la lista se renueva sola.
// Lo que la otra persona (o el mismo usuario desde otro dispositivo) crea, edita o borra aparece al recargar o al navegar
// con una petición nueva al servidor: la hoja no escucha cambios en vivo. Si la lectura falla, la lista queda vacía y
// Anotar es el de siempre: un atajo nunca bloquea anotar.
import type { CapturePreset } from "@/domain/presets";
import { listPresets } from "@/lib/db/presets";
import { createClient } from "@/lib/supabase/server";

export async function loadPresetsForSheet(): Promise<CapturePreset[]> {
  try {
    return await listPresets(await createClient());
  } catch {
    return [];
  }
}
