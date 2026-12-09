import "server-only";
// 007 · PR C (I3 de la revisión del PR #167): los atajos de quien anota, leídos con el layout de la app. Anotar no hace
// ninguna consulta al abrirse y la fila de Atajos está desde el primer pintado (US-12, SC-004). Cada escritura de atajos
// revalida el layout (`revalidatePath("/", "layout")`), así que la lista se renueva sola. Si la lectura falla, la lista
// queda vacía y Anotar es el de siempre: un atajo nunca bloquea anotar.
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
