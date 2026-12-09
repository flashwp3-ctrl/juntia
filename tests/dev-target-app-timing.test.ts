// T093 (PR de la solución) — capa: unidad (Vitest). La validación del rendimiento de la app con D-8
// (scripts/dev-target/app-timing-d8.mjs): el guardia rechaza cualquier destino que no sea juntia-dev, y cualquier puerto que no
// sea 3400 o 3500, ANTES de construir, arrancar o consultar nada; el botón de descartar es el del copy; la tabla exige todas las
// medidas; y la corrida borra el descarte antes de Inicio y de cada descarte, comprueba que se guardó y cierra el servidor siempre.
import { describe, expect, it, vi } from "vitest";
import { APP_TIMING_PORTS, APP_TIMING_SCREENS, appTiming, appTimingTarget, checkEffectiveContext, CONTEXT_LABELS, DETAIL_RULE, DISMISS_KEY, DISMISS_LABEL, missingProbeEvidence, summarize } from "../scripts/dev-target/app-timing-d8.mjs";
import { DEV_REF, PROD_REF } from "../scripts/dev-target/guard.mjs";
import { copy } from "@/lib/copy/es";

const env = (ref: string) => ({
  JUNTIA_DEV_SUPABASE_URL: `https://${ref}.supabase.co`, JUNTIA_DEV_PUBLISHABLE_KEY: "sb_publishable_x", JUNTIA_DEV_SECRET_KEY: "sb_secret_y",
  JUNTIA_DEV_DB_URL: `postgresql://postgres:pw@db.${ref}.supabase.co:5432/postgres`,
});
const SARA = "11111111-1111-4111-8111-111111111111";
const RULE = "44444444-4444-4444-8444-444444444444";

type Ctx = "me" | "us";
/** Lo que ve una página que terminó en `ctx` (todas las fuentes de acuerdo), con lo que se quiera cambiar. */
const seenIn = (ctx: Ctx, over: Record<string, unknown> = {}) => ({
  cookie: ctx, storage: ctx, html: ctx, selected: [CONTEXT_LABELS[ctx]],
  names: ctx === "us" ? ["Volumen D-8 · compartida 01"] : ["Volumen D-8 · Sara 01", "Volumen D-8 · Sara 02"], meView: ctx === "me", url: "http://localhost:3400/x", ...over,
});

function fakeDeps({ dismissStored = "1", failVisit = false, seen = (ctx: Ctx) => seenIn(ctx), probe = () => seenIn("me") }: {
  dismissStored?: string; failVisit?: boolean; seen?: (ctx: Ctx) => ReturnType<typeof seenIn>; probe?: () => ReturnType<typeof seenIn>;
} = {}) {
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
      visit: async (path: string, context: string) => { if (failVisit) throw new Error("falla la visita"); calls.push(`visita ${path} ${context}`); return { ms: 100, ttfb_ms: 40, documento_ms: 50, lcp_ms: 90, cls: 0, seen: seen(context as Ctx) }; },
      probeMismatch: async (path: string, cookie: string, storage: string) => { calls.push(`sonda ${path} ${cookie}/${storage}`); return probe(); },
      dismiss: async (label: string) => { calls.push(`descarta ${label}`); return { ms: 200, inp_ms: 120 }; },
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
    expect(APP_TIMING_SCREENS.map((s) => s.specific)).toEqual(["meView", "pending", "pending", "meView", "meView"]);
    // M-1: en las pantallas de Yo, el «listo» se busca dentro de la vista de Yo (li[data-state] existe también en Nosotros).
    for (const s of APP_TIMING_SCREENS.filter((x) => x.specific === "meView")) expect(s.ready.startsWith('[data-context-view="me"] ')).toBe(true);
    expect(CONTEXT_LABELS).toEqual({ me: copy.context.me, us: copy.context.us });
  });

  it("mediana, mínimo y máximo; una clave incompleta o con un valor inválido es un problema", () => {
    const ok = [300, 100, 200, 400].map((ms) => ({ ms, ttfb_ms: ms / 4, documento_ms: ms / 2, lcp_ms: ms, cls: 0.01 }));
    expect(summarize({ a: ok }, { repeats: 4, keys: ["a"] })).toEqual({ rows: [{ pantalla: "a", n: 4, mediana_ms: 250, p75_lab_ms: 300, min_ms: 100, max_ms: 400,
      ttfb_ms: 62.5, documento_ms: 125, lcp_ms: 250, cls_suma: 0.01, inp_ms: null, inp_n: 0 }], problems: [] });
    expect(summarize({ a: ok.slice(0, 2) }, { repeats: 3, keys: ["a"] }).problems).toEqual(["a: 2 de 3 medidas válidas"]);
    expect(summarize({ d: [{ ms: 500, inp_ms: 80 }, { ms: 700, inp_ms: 120 }] }, { repeats: 2, keys: ["d"] }).rows[0]).toMatchObject({ mediana_ms: 600, p75_lab_ms: 700, inp_ms: 100, inp_n: 2, lcp_ms: null });
    // M-5: en el descarte, el INP se exige en todas las medidas; si falta alguno, es un problema y la fila dice cuántos hay.
    const short = summarize({ [DISMISS_KEY]: [{ ms: 500, inp_ms: 80 }, { ms: 700, inp_ms: null }] }, { repeats: 2, keys: [DISMISS_KEY] });
    expect(short.rows[0]).toMatchObject({ inp_n: 1 });
    expect(short.problems).toEqual([`${DISMISS_KEY}: INP en 1 de 2 medidas`]);
    expect(summarize({ a: [...ok.slice(0, 2), { ms: Number.NaN, documento_ms: null }] }, { repeats: 3, keys: ["a"] }).problems).toHaveLength(1);
    expect(summarize({}, { repeats: 3, keys: ["a"] }).problems).toEqual(["a: 0 de 3 medidas válidas"]);
  });
});

describe("medición de la app con D-8 · la corrida", () => {
  it("puerto, build y arranque antes de entrar; borra el descarte antes de Inicio y de cada descarte; calentamiento fuera de la tabla", async () => {
    const { deps, calls } = fakeDeps();
    const done = await appTiming({ fileEnv: env(DEV_REF), port: 3400, password: "x".repeat(12), repeats: 2, deps });
    expect(calls.slice(0, 5)).toEqual(["puerto 3400", "build", "start", "entra", "sonda /plan/recurrentes/por-confirmar us/me"]);
    const round = ["borra descarte", "visita / me", "visita /plan/recurrentes/por-confirmar me", "visita /plan/recurrentes/por-confirmar us", `visita /plan/recurrentes/${RULE} me`, "visita /plan/recurrentes?vista=calendario me", "borra descarte", "visita / me", `descarta ${DISMISS_LABEL}`];
    expect(calls.slice(5)).toEqual([...round, ...round, ...round, "cierra navegador", "stop"]);
    expect(done.sonda.detectado.length).toBeGreaterThan(0);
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

describe("medición de la app con D-8 · contexto efectivo (F164-1)", () => {
  it("de acuerdo en todo: ninguna discrepancia, en Yo y en Nosotros", () => {
    expect(checkEffectiveContext("me", "meView", seenIn("me"))).toEqual([]);
    expect(checkEffectiveContext("me", "pending", seenIn("me"))).toEqual([]);
    expect(checkEffectiveContext("us", "pending", seenIn("us"))).toEqual([]);
  });

  it("la cookie dice Nosotros y localStorage Yo: lo detecta (el caso de la primera medición)", () => {
    // La app resuelve desde localStorage: termina en Yo, reescribe la cookie y enseña lo de Yo.
    const problems = checkEffectiveContext("us", "pending", seenIn("me")).join("; ");
    expect(problems).toMatch(/cookie juntia_context = me/);
    expect(problems).toMatch(/localStorage juntia:context = me/);
    expect(problems).toMatch(/selector marcado en Yo/);
    expect(problems).toMatch(/Nosotros enseña reglas que no son compartidas/);
    // Aunque la cookie siguiera diciendo us, localStorage y el selector bastan para detectarlo.
    expect(checkEffectiveContext("us", "pending", seenIn("me", { cookie: "us" }))).not.toEqual([]);
  });

  it("cada fuente por separado basta: cookie, localStorage, <html>, selector, contenido y vista de Yo", () => {
    const cases: [Ctx, "pending" | "meView", Record<string, unknown>, RegExp][] = [
      ["us", "pending", { cookie: "me" }, /cookie/],
      ["us", "pending", { storage: null }, /localStorage juntia:context = —/],
      ["us", "pending", { html: "me" }, /<html data-context>/],
      ["us", "pending", { selected: [] }, /ningún selector/],
      ["us", "pending", { selected: ["Nosotros", "Yo"] }, /selector marcado en Nosotros, Yo/],
      ["us", "pending", { names: [] }, /sin filas/],
      ["us", "pending", { names: ["Volumen D-8 · compartida 01", "Volumen D-8 · Sara 01"] }, /no son compartidas/],
      ["me", "pending", { names: ["Volumen D-8 · compartida 01"] }, /ninguna regla propia de Sara/],
      ["me", "meView", { meView: false }, /vista de Yo/],
    ];
    for (const [ctx, specific, over, re] of cases) expect(checkEffectiveContext(ctx, specific, seenIn(ctx, over)).join("; "), JSON.stringify(over)).toMatch(re);
  });

  it("una pantalla que terminó en otro contexto detiene la corrida, sin medirla, y cierra todo", async () => {
    const { deps, calls } = fakeDeps({ seen: (ctx) => seenIn("me", ctx === "us" ? { cookie: "us" } : {}) });
    await expect(appTiming({ fileEnv: env(DEV_REF), port: 3400, password: "x".repeat(12), repeats: 1, deps })).rejects.toThrow(/por_confirmar_nosotros: el contexto efectivo no es us/);
    expect(calls.slice(-2)).toEqual(["cierra navegador", "stop"]);
  });

  it("la sonda exige las vías que decide la app; localStorage no cuenta (I-1)", () => {
    // Lo que vio la sonda de la corrida real (cookie us, localStorage me): la app terminó en Yo por todas las vías.
    expect(missingProbeEvidence(seenIn("me"))).toEqual([]);
    // localStorage lo fija la sonda: aunque «discrepe», no basta.
    expect(missingProbeEvidence(seenIn("me", { storage: "us" }))).toEqual([]);
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ cookie: "us" }, /la cookie no se reescribió a me \(us\)/],
      [{ html: "us" }, /<html data-context> no es me/],
      [{ selected: [] }, /el selector no está en Yo \(—\)/],
      [{ selected: ["Nosotros"] }, /el selector no está en Yo \(Nosotros\)/],
      [{ names: [] }, /no hay filas propias de Sara/],
      [{ names: ["Volumen D-8 · Sara 01", "Volumen D-8 · compartida 01"] }, /hay filas compartidas/],
    ];
    for (const [over, re] of cases) expect(missingProbeEvidence(seenIn("me", over)).join("; "), JSON.stringify(over)).toMatch(re);
    // Si la app no cambiara nada (se quedara en Nosotros), faltarían todas.
    expect(missingProbeEvidence(seenIn("us"))).toHaveLength(5);
  });

  it("si la app no reescribe la cookie en la sonda, no mide", async () => {
    const { deps, calls } = fakeDeps({ probe: () => seenIn("me", { cookie: "us" }) });
    await expect(appTiming({ fileEnv: env(DEV_REF), port: 3400, password: "x".repeat(12), repeats: 1, deps })).rejects.toThrow(/sonda de discrepancia .* no acredita la detección: la cookie no se reescribió a me/);
    expect(calls.some((c) => c.startsWith("visita"))).toBe(false);
    expect(calls.slice(-2)).toEqual(["cierra navegador", "stop"]);
  });
});
