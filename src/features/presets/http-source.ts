// 007 · PR C · la fuente de atajos que usa Anotar en la app: lee por GET (/api/atajos) al abrir la hoja. Las pruebas de
// componentes pasan su fuente por props. Si la lectura falla, la fila no aparece y Anotar sigue igual (US-12).
import type { CapturePreset } from "@/domain/presets";

export type PresetSource = { load: () => Promise<{ ok: true; presets: CapturePreset[] } | { ok: false }> };

export const httpPresetSource: PresetSource = {
  load: async () => {
    try {
      const response = await fetch("/api/atajos", { cache: "no-store", credentials: "same-origin" });
      return response.ok ? ((await response.json()) as { ok: true; presets: CapturePreset[] }) : { ok: false };
    } catch {
      return { ok: false };
    }
  },
};
