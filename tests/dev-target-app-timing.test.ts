// T093 (PR de la solución) — capa: unidad (Vitest). La validación del rendimiento de la app con D-8
// (scripts/dev-target/app-timing-d8.mjs): el guardia rechaza cualquier destino que no sea juntia-dev, y cualquier puerto que no
// sea 3400 o 3500, ANTES de construir, arrancar o consultar nada; el botón de descartar es el del copy; la tabla exige todas las
// medidas; y la corrida borra el descarte antes de Inicio y de cada descarte, comprueba que se guardó y cierra el servidor siempre.
import { describe, expect, it, vi } from "vitest";
import { APP_TIMING_PORTS, APP_TIMING_SCREENS, appTiming, appTimingTarget, DETAIL_RULE, DISMISS_KEY, DISMISS_LABEL, summarize } from "../scripts/dev-target/app-timing-d8.mjs";
import { DEV_REF, PROD_REF } from "../scripts/dev-target/guard.mjs";
import { copy } from "@/lib/copy/es";

const env = (ref: string) => ({
  JUNTIA_DEV_SUPABASE_URL: `https://${ref}.supabase.co`, JUNTIA_DEV_PUBLISHABLE_KEY: "sb_publishable_x", JUNTIA_DEV_SECRET_KEY: "sb_secret_y",
  JUNTIA_DEV_DB_URL: `postgresql://postgres:pw@db.${ref}.supabase.co:5432/postgres`,
});
const SARA = "11111111-1111-4111-8111-111111111111";
const RULE = "44444444-4444-4444-8444-444444444444";

function fakeDeps({ dismissStored = "1", failVisit = false } = {}) {
  const calls: string[] = [];
  const deps = vi.fn(() => ({
    assertPortFree: async (port: number) => { calls.push(`puerto ${port}`); },
    build: async () => { calls.push("build"); },
    start: async () => { calls.push("start"); return { stop: async () => { calls.push("stop"); } }; },
    sql: (text: string) => {
      if (text.includes("from auth.users")) return `${SARA}\n`;
      if (text.includes("recurring_rule_versions")) return `${RULE}\n`;
      if (text.startsWith("delete from juntia_data.home_dismissals")) { calls.push("borra descarte"); return ""; }
      if (text.includes("count(*) from juntia_data.home_dismissals")) return `${dismissStored}\n`;
      throw new Error(`sql inesperado: ${text}`);
    },
    signIn: async () => { calls.push("entra"); return []; },
    openBrowser: async () => ({
      visit: async (path: string, context: string) => { if (failVisit) throw new Error("falla la visita"); calls.push(`visita ${path} ${context}`); return { ms: 100, documento_ms: 50 }; },
      dismiss: async (label: string) => { calls.push(`descarta ${label}`); return { ms: 200 }; },
      close: async () => { calls.push("cierra navegador"); },
    }),
  }));
  return { deps, calls };
}

describe("medición de la app con D-8 · guardia de destino", () => {
  it.each([["producción", PROD_REF], ["otro proyecto", "otroproyectoabcdefgh"]])("rechaza %s antes de llamar a nada", async (_name, ref) => {
    const { deps } = fakeDeps();
    await expect(appTiming({ fileEnv: env(ref), port: 3400, password: "x".repeat(12), deps })).rejects.toThrow(/Guardia de destino/);
    expect(deps).not.toHaveBeenCalled();
  });

  it("rechaza un proyecto enlazado que no es juntia-dev", async () => {
    const { deps } = fakeDeps();
    await expect(appTiming({ fileEnv: env(DEV_REF), linkedRefs: [{ where: "el worktree", ref: "otroproyectoabcdefgh" }], port: 3400, password: "x".repeat(12), deps })).rejects.toThrow(/Guardia de destino/);
    expect(deps).not.toHaveBeenCalled();
  });

  it.each([3000, 3100, 8080])("rechaza el puerto %s: solo 3400 o 3500", async (port) => {
    const { deps } = fakeDeps();
    await expect(appTiming({ fileEnv: env(DEV_REF), port, password: "x".repeat(12), deps })).rejects.toThrow(/Guardia de destino.*3400 o 3500/);
    expect(deps).not.toHaveBeenCalled();
  });

  it("rechaza producción en el entorno del proceso aunque .env.test sea juntia-dev", () => {
    expect(() => appTimingTarget({ fileEnv: env(DEV_REF), processEnv: { NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_REF}.supabase.co` }, port: 3400 })).toThrow(/Guardia de destino/);
  });

  it("acepta juntia-dev en 3400 y en 3500", () => {
    expect(APP_TIMING_PORTS).toEqual([3400, 3500]);
    for (const port of APP_TIMING_PORTS) expect(appTimingTarget({ fileEnv: env(DEV_REF), port }).ref).toBe(DEV_REF);
  });

  it("sin la contraseña de la siembra no llama a nada", async () => {
    const { deps } = fakeDeps();
    await expect(appTiming({ fileEnv: env(DEV_REF), port: 3400, deps })).rejects.toThrow(/JUNTIA_VOLUME_PASSWORD/);
    expect(deps).not.toHaveBeenCalled();
  });
});

describe("medición de la app con D-8 · pantallas y tabla", () => {
  it("el botón de descartar es el del copy y la regla del detalle es la D-3 diaria", () => {
    expect(DISMISS_LABEL).toBe(copy.recurrences.home.dismiss);
    expect(DETAIL_RULE).toBe("Volumen D-8 · D-3 diaria");
  });

  it("mide estas pantallas, en este orden, más el descarte", () => {
    expect(APP_TIMING_SCREENS.map((s) => [s.key, s.context, s.path({ rule: RULE })])).toEqual([
      ["inicio_yo", "me", "/"],
      ["por_confirmar_yo", "me", "/plan/recurrentes/por-confirmar"],
      ["por_confirmar_nosotros", "us", "/plan/recurrentes/por-confirmar"],
      ["detalle_yo", "me", `/plan/recurrentes/${RULE}`],
      ["calendario_yo", "me", "/plan/recurrentes?vista=calendario"],
    ]);
    expect(DISMISS_KEY).toBe("descarte_yo");
  });

  it("mediana, mínimo y máximo; una clave incompleta o con un valor inválido es un problema", () => {
    const ok = [300, 100, 200].map((ms) => ({ ms, documento_ms: ms / 2 }));
    expect(summarize({ a: ok }, { repeats: 3, keys: ["a"] })).toEqual({ rows: [{ pantalla: "a", n: 3, mediana_ms: 200, min_ms: 100, max_ms: 300, documento_mediana_ms: 100 }], problems: [] });
    expect(summarize({ a: ok.slice(0, 2) }, { repeats: 3, keys: ["a"] }).problems).toEqual(["a: 2 de 3 medidas válidas"]);
    expect(summarize({ a: [...ok.slice(0, 2), { ms: Number.NaN, documento_ms: null }] }, { repeats: 3, keys: ["a"] }).problems).toHaveLength(1);
    expect(summarize({}, { repeats: 3, keys: ["a"] }).problems).toEqual(["a: 0 de 3 medidas válidas"]);
  });
});

describe("medición de la app con D-8 · la corrida", () => {
  it("puerto, build y arranque antes de entrar; borra el descarte antes de Inicio y de cada descarte; calentamiento fuera de la tabla", async () => {
    const { deps, calls } = fakeDeps();
    const done = await appTiming({ fileEnv: env(DEV_REF), port: 3400, password: "x".repeat(12), repeats: 2, deps });
    expect(calls.slice(0, 4)).toEqual(["puerto 3400", "build", "start", "entra"]);
    const round = ["borra descarte", "visita / me", "visita /plan/recurrentes/por-confirmar me", "visita /plan/recurrentes/por-confirmar us", `visita /plan/recurrentes/${RULE} me`, "visita /plan/recurrentes?vista=calendario me", "borra descarte", "visita / me", `descarta ${DISMISS_LABEL}`];
    expect(calls.slice(4)).toEqual([...round, ...round, ...round, "cierra navegador", "stop"]);
    expect(done.problems).toEqual([]);
    expect(done.rows.map((r: { pantalla: string; n: number }) => [r.pantalla, r.n])).toEqual([...APP_TIMING_SCREENS.map((s) => [s.key, 2]), [DISMISS_KEY, 2]]);
  });

  it("si el descarte no se guarda, falla y cierra el servidor", async () => {
    const { deps, calls } = fakeDeps({ dismissStored: "0" });
    await expect(appTiming({ fileEnv: env(DEV_REF), port: 3400, password: "x".repeat(12), repeats: 1, deps })).rejects.toThrow(/el descarte no se guardó/);
    expect(calls.slice(-2)).toEqual(["cierra navegador", "stop"]);
  });

  it("si una pantalla falla, cierra el navegador y el servidor", async () => {
    const { deps, calls } = fakeDeps({ failVisit: true });
    await expect(appTiming({ fileEnv: env(DEV_REF), port: 3400, password: "x".repeat(12), repeats: 1, deps })).rejects.toThrow(/falla la visita/);
    expect(calls.slice(-2)).toEqual(["cierra navegador", "stop"]);
  });
});
