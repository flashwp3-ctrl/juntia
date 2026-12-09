// T093 · la validación del rendimiento de la aplicación con el volumen D-8, solo contra juntia-dev (decisión 18).
// Fundadores, 9 dic 2026: un script de Playwright en dev, fuera de la CI y fuera del tope de specs E2E (no es una prueba:
// mide). Construye la app con la URL y la clave publicable de juntia-dev (sin la clave secreta ni la conexión), la arranca
// en PORT (3400 o 3500, libre), entra como la Sara de D-8 y mide, `--repeats` veces tras una pasada de calentamiento:
//   - Inicio en Yo con el módulo «Por confirmar» visible (se borra antes su descarte en Yo);
//   - «Por confirmar» en Yo y en Nosotros;
//   - el detalle de la regla D-3 diaria;
//   - el calendario de Recurrentes;
//   - el descarte del módulo en Yo (del clic a la respuesta de la acción; luego comprueba la fila guardada).
// «Hasta el contenido» es del inicio de la navegación a que el elemento de la pantalla es visible; «documento» es el
// responseEnd de la navegación (el HTML completo, con el streaming). Laboratorio en dev, no p75 de usuarios reales.
//
//   $env:JUNTIA_VOLUME_PASSWORD = "…"   (la de la siembra; nunca se imprime)
//   node scripts/dev-target/app-timing-d8.mjs [--repeats=5]
//
// Requiere el volumen D-8 sembrado (seed-volume-d8.mjs). Toma el bloqueo de un solo agente de juntia-dev. El guardia va
// primero: con cualquier destino que no sea juntia-dev, o con un puerto que no sea 3400 o 3500, no construye ni arranca nada.
// La salida completa va al directorio temporal del sistema, fuera del repositorio.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DevTargetError } from "./guard.mjs";
import { volumeTarget } from "./seed-volume-d8.mjs";
import { NAME_PREFIX, VOLUME_EMAILS } from "./volume-d8.mjs";

/** Los dos puertos de Juntia (scripts/app-port.mjs); el 3000 y el 3100 son de otro proyecto. */
export const APP_TIMING_PORTS = [3400, 3500];
/** El nombre accesible del botón de descartar (copy.recurrences.home.dismiss; la prueba lo compara con el copy). */
export const DISMISS_LABEL = "Descartar el aviso de por confirmar";
/** La regla del detalle: la D-3 diaria de Sara, la de más instancias. */
export const DETAIL_RULE = `${NAME_PREFIX} · D-3 diaria`;

/**
 * Las pantallas, en el orden de cada pasada. `ready` es el elemento que dice que el contenido llegó (en las de Yo, dentro de
 * la vista de Yo de ContextView: `li[data-state]` del calendario existe también en Nosotros, M-1 de la revisión interna); `specific`, el
 * contenido propio del contexto que acredita cuál se midió (F164-1): «pending», los nombres de «Por confirmar» (en
 * Nosotros, solo reglas compartidas; en Yo, alguna propia de Sara); «meView», la vista de Yo de ContextView, visible.
 */
export const APP_TIMING_SCREENS = [
  { key: "inicio_yo", context: "me", path: () => "/", ready: '[data-context-view="me"] section[aria-labelledby="home-pending-me"]', specific: "meView", clearDismissal: true },
  { key: "por_confirmar_yo", context: "me", path: () => "/plan/recurrentes/por-confirmar", ready: '[data-testid="pending-name"]', specific: "pending" },
  { key: "por_confirmar_nosotros", context: "us", path: () => "/plan/recurrentes/por-confirmar", ready: '[data-testid="pending-name"]', specific: "pending" },
  { key: "detalle_yo", context: "me", path: ({ rule }) => `/plan/recurrentes/${rule}`, ready: '[data-context-view="me"] ul[aria-labelledby^="instancias-"] > li', specific: "meView" },
  { key: "calendario_yo", context: "me", path: () => "/plan/recurrentes?vista=calendario", ready: '[data-context-view="me"] li[data-state]', specific: "meView" },
];
export const DISMISS_KEY = "descarte_yo";

/** Las etiquetas del selector (copy.context; la prueba las compara con el copy) y la clave de localStorage de la app. */
export const CONTEXT_LABELS = { me: "Yo", us: "Nosotros" };
export const CONTEXT_STORAGE_KEY = "juntia:context";

/**
 * I-1 (revisión interna de #164): lo que la sonda de discrepancia tiene que ver, con la cookie en Nosotros y `localStorage`
 * en Yo. `localStorage` no cuenta: lo fija la propia sonda y la app solo lo escribe al elegir (`writeStoredContext`, desde
 * `choose`), así que siempre «discrepa». Cuentan las vías que decide la app al resolver Yo desde `localStorage`
 * (`context-selector.tsx`, `stored ?? visit?.value ?? "me"`): la cookie reescrita a `me` por ContextView, `<html
 * data-context>` en `me`, el selector en Yo y filas propias de Sara, sin ninguna compartida. Devuelve las vías que faltan:
 * vacía solo si están todas.
 * @param {{ cookie: string | null, html: string | null, selected: string[], names: string[] }} seen
 */
export function missingProbeEvidence(seen) {
  const missing = [];
  if (seen.cookie !== "me") missing.push(`la cookie no se reescribió a me (${seen.cookie ?? "—"})`);
  if (seen.html !== "me") missing.push(`<html data-context> no es me (${seen.html ?? "—"})`);
  if (!seen.selected.length || seen.selected.some((label) => label !== CONTEXT_LABELS.me)) missing.push(`el selector no está en Yo (${seen.selected.join(", ") || "—"})`);
  if (!seen.names.some((n) => n.includes("· Sara") || n.includes("D-3 diaria"))) missing.push("no hay filas propias de Sara");
  if (seen.names.some((n) => n.includes("compartida"))) missing.push("hay filas compartidas");
  return missing;
}

/**
 * F164-1: el contexto efectivo de una visita, ya hidratada. La app resuelve la preferencia desde localStorage
 * (`juntia:context`, Yo por defecto) y ContextView reescribe la cookie y refresca si no coincide con lo que pintó el
 * servidor; por eso no basta con la cookie. Devuelve la lista de discrepancias: vacía solo si la cookie, localStorage,
 * `<html data-context>`, el selector Yo/Nosotros (todos los visibles, hidratados) y el contenido propio del contexto dicen
 * lo mismo que `expected`.
 * @param {"me" | "us"} expected
 * @param {"pending" | "meView"} specific
 * @param {{ cookie: string | null, storage: string | null, html: string | null, selected: string[], names: string[], meView: boolean, url: string }} seen
 */
export function checkEffectiveContext(expected, specific, seen) {
  const problems = [];
  for (const [what, value] of [["cookie juntia_context", seen.cookie], [`localStorage ${CONTEXT_STORAGE_KEY}`, seen.storage], ["<html data-context>", seen.html]])
    if (value !== expected) problems.push(`${what} = ${value ?? "—"}, se esperaba ${expected}`);
  if (!seen.selected.length) problems.push("ningún selector Yo/Nosotros hidratado con una opción marcada");
  else if (seen.selected.some((label) => label !== CONTEXT_LABELS[expected])) problems.push(`selector marcado en ${seen.selected.join(", ")}, se esperaba ${CONTEXT_LABELS[expected]}`);
  if (specific === "pending") {
    if (!seen.names.length) problems.push("«Por confirmar» sin filas");
    else if (expected === "us" && !seen.names.every((n) => n.includes("compartida"))) problems.push("Nosotros enseña reglas que no son compartidas");
    else if (expected === "me" && !seen.names.some((n) => n.includes("· Sara") || n.includes("D-3 diaria"))) problems.push("Yo no enseña ninguna regla propia de Sara");
  } else if (!seen.meView) problems.push("la vista de Yo ([data-context-view=me]) no está visible");
  return problems.map((p) => `${p} (${seen.url})`);
}

/**
 * El guardia: el de D-8 (solo juntia-dev, también por la URL de la API) y un puerto de Juntia.
 * @param {{ fileEnv: Record<string, string | undefined>, processEnv?: Record<string, string | undefined>, linkedRefs?: { where: string, ref: string }[], port: number }} options
 */
export function appTimingTarget({ fileEnv, processEnv = {}, linkedRefs = [], port }) {
  const target = volumeTarget({ fileEnv, processEnv, linkedRefs });
  if (!APP_TIMING_PORTS.includes(port)) throw new DevTargetError(`la medición de la app solo usa los puertos ${APP_TIMING_PORTS.join(" o ")} (PORT=${port})`);
  return target;
}

const median = (values) => { const s = [...values].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** El percentil 75 por rango más cercano. Con 5 muestras de laboratorio no es un p75 de campo: el informe lo rotula así. */
const p75 = (values) => { const s = [...values].sort((a, b) => a - b); return s[Math.max(0, Math.ceil(0.75 * s.length) - 1)]; };
const finite = (list, field) => list.map((x) => x[field]).filter((x) => Number.isFinite(x));
const med = (list, field) => { const v = finite(list, field); return v.length ? Math.round(median(v) * 1000) / 1000 : null; };

/**
 * La tabla por pantalla (mediana, mínimo y máximo en ms) y los problemas: cada clave con `repeats` valores finitos y > 0.
 * @param {Record<string, { ms: number, ttfb_ms?: number | null, documento_ms?: number | null, lcp_ms?: number | null, cls?: number | null, inp_ms?: number | null }[]>} samples
 */
export function summarize(samples, { repeats, keys = [...APP_TIMING_SCREENS.map((s) => s.key), DISMISS_KEY] }) {
  const rows = [];
  const problems = [];
  for (const key of keys) {
    const list = samples[key] ?? [];
    const ms = list.map((s) => s.ms);
    if (list.length !== repeats || !ms.every((v) => Number.isFinite(v) && v > 0)) { problems.push(`${key}: ${list.length} de ${repeats} medidas válidas`); continue; }
    rows.push({ pantalla: key, n: ms.length, mediana_ms: Math.round(median(ms)), p75_lab_ms: Math.round(p75(ms)), min_ms: Math.round(Math.min(...ms)), max_ms: Math.round(Math.max(...ms)),
      ttfb_ms: med(list, "ttfb_ms"), documento_ms: med(list, "documento_ms"), lcp_ms: med(list, "lcp_ms"),
      // M-4: el CLS es la SUMA de todos los layout-shift sin interacción reciente de la carga, no la ventana de sesión.
      cls_suma: med(list, "cls"),
      // M-5: el INP de laboratorio, con cuántas medidas lo forman; en el descarte se exigen todas.
      inp_ms: med(list, "inp_ms"), inp_n: finite(list, "inp_ms").length });
    if (key === DISMISS_KEY && finite(list, "inp_ms").length !== repeats) problems.push(`${key}: INP en ${finite(list, "inp_ms").length} de ${repeats} medidas`);
  }
  return { rows, problems };
}

/**
 * La corrida. `deps(target)` da lo que toca el mundo; el guardia va antes y, si falla, no se llama.
 * @param {{ fileEnv: Record<string, string | undefined>, processEnv?: Record<string, string | undefined>, linkedRefs?: { where: string, ref: string }[], port: number,
 *   password?: string, repeats?: number, log?: (line: string) => void,
 *   deps: (target: ReturnType<typeof appTimingTarget>) => {
 *     assertPortFree: (port: number) => Promise<void>, build: () => Promise<void>, start: () => Promise<{ stop: () => Promise<void> }>,
 *     sql: (text: string) => string, signIn: (email: string, password: string) => Promise<unknown[]>,
 *     openBrowser: (cookies: unknown[]) => Promise<{ visit: (path: string, context: "me" | "us", ready: string) => Promise<{ ms: number, ttfb_ms: number | null,
 *       documento_ms: number | null, lcp_ms: number | null, cls: number | null, seen: Parameters<typeof checkEffectiveContext>[2] }>,
 *       probeMismatch: (path: string, cookie: "me" | "us", storage: "me" | "us", ready: string) => Promise<Parameters<typeof checkEffectiveContext>[2]>,
 *       dismiss: (label: string) => Promise<{ ms: number, inp_ms: number | null }>, close: () => Promise<void> }> } }} options
 */
export async function appTiming({ fileEnv, processEnv = {}, linkedRefs = [], port, password, repeats = 5, log = () => {}, deps }) {
  const target = appTimingTarget({ fileEnv, processEnv, linkedRefs, port });
  if (!Number.isInteger(repeats) || repeats < 1) throw new Error("--repeats tiene que ser un entero ≥ 1");
  if (!password) throw new Error("Falta JUNTIA_VOLUME_PASSWORD (la contraseña de la siembra de D-8)");
  const d = deps(target);
  await d.assertPortFree(port);
  const sara = d.sql(`select id from auth.users where email='${VOLUME_EMAILS.sara}'`).trim();
  if (!/^[0-9a-f-]{36}$/.test(sara)) throw new Error("No está la Sara de D-8: siembra antes (seed-volume-d8.mjs)");
  const rule = d.sql(`select r.id from juntia_data.recurring_rules r join juntia_data.recurring_rule_versions v on v.rule_id=r.id where r.owner_user_id='${sara}' and v.name='${DETAIL_RULE}' limit 1`).trim();
  if (!/^[0-9a-f-]{36}$/.test(rule)) throw new Error(`No está la regla «${DETAIL_RULE}» de D-8`);
  const clear = () => d.sql(`delete from juntia_data.home_dismissals where user_id='${sara}' and context='me'`);
  log("next build (juntia-dev, sin la clave secreta ni la conexión)");
  await d.build();
  const server = await d.start();
  let browser = null;
  try {
    const cookies = await d.signIn(VOLUME_EMAILS.sara, password);
    browser = await d.openBrowser(cookies);
    /** @type {Record<string, any[]>} */
    const samples = {};
    // F164-1: una visita que no terminó en el contexto pedido no se mide; la corrida se detiene y dice por qué.
    const visit = async (path, context, ready, specific, label) => {
      const { seen, ...result } = await browser.visit(path, context, ready);
      const problems = checkEffectiveContext(context, specific, seen);
      if (problems.length) throw new Error(`${label}: el contexto efectivo no es ${context}: ${problems.join("; ")}`);
      return { ...result, url: seen.url };
    };
    // F164-1, sonda de discrepancia: cookie en Nosotros y localStorage en Yo, sin sincronizar. La app tiene que terminar en
    // Yo por todas las vías que decide ella (I-1: missingProbeEvidence; localStorage no cuenta) y la verificación tiene que
    // rechazarlo; si falta alguna, la corrida se detiene antes de medir.
    const screen = APP_TIMING_SCREENS.find((s) => s.key === "por_confirmar_nosotros");
    const probeSeen = await browser.probeMismatch(screen.path({ rule }), "us", "me", screen.ready);
    const missing = missingProbeEvidence(probeSeen);
    if (missing.length) throw new Error(`la sonda de discrepancia (cookie us, localStorage me) no acredita la detección: ${missing.join("; ")}`);
    const probe = checkEffectiveContext("us", screen.specific, probeSeen);
    if (!probe.length) throw new Error("la sonda de discrepancia (cookie us, localStorage me): la verificación no rechazó la página");
    log(`sonda de discrepancia · cookie us, localStorage me: detectada (${probe.join("; ")})`);
    for (let round = 0; round <= repeats; round++) {
      const warmup = round === 0;
      for (const screen of APP_TIMING_SCREENS) {
        if (screen.clearDismissal) clear();
        const result = await visit(screen.path({ rule }), screen.context, screen.ready, screen.specific, screen.key);
        if (!warmup) (samples[screen.key] ??= []).push(result);
        log(`${warmup ? "calentamiento" : `pasada ${round}`} · ${screen.key} (${screen.context}, ${result.url}): ${result.ms} ms; TTFB ${result.ttfb_ms ?? "—"}, documento ${result.documento_ms ?? "—"}, LCP ${result.lcp_ms ?? "—"} ms; CLS ${result.cls ?? "—"}`);
      }
      clear();
      await visit("/", "me", APP_TIMING_SCREENS[0].ready, APP_TIMING_SCREENS[0].specific, "descarte");
      const dismissed = await browser.dismiss(DISMISS_LABEL);
      const stored = d.sql(`select count(*) from juntia_data.home_dismissals where user_id='${sara}' and context='me'`).trim();
      if (stored !== "1") throw new Error(`el descarte no se guardó (filas: ${stored})`);
      if (!warmup) (samples[DISMISS_KEY] ??= []).push({ ms: dismissed.ms, inp_ms: dismissed.inp_ms });
      log(`${warmup ? "calentamiento" : `pasada ${round}`} · ${DISMISS_KEY}: ${dismissed.ms} ms (INP de laboratorio ${dismissed.inp_ms ?? "—"} ms)`);
    }
    return { ...summarize(samples, { repeats }), samples, sonda: { cookie: "us", storage: "me", visto: probeSeen, detectado: probe } };
  } finally {
    if (browser) await browser.close();
    await server.stop();
  }
}

async function main(argv) {
  const repeats = Number(argv.find((a) => a.startsWith("--repeats="))?.slice(10) ?? 5);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const { devTargetEnv, loadEnvTest, linkedRefs } = await import("./env.mjs");
  const { runInSession } = await import("./session.mjs");
  const { appPort, assertPortFree } = await import("../app-port.mjs");
  const { cleanPgEnv } = await import("./guard.mjs");
  const { killTree, spawnOptionsForTree } = await import("./lock.mjs");
  const { fileEnv, commonDir } = loadEnvTest(root);
  const { psqlBin, branch } = devTargetEnv(root);
  const port = appPort(process.env);
  await runInSession({ lockDir: join(commonDir, "juntia-dev.lock"), branch, command: "app-timing-d8" }, async () => {
    const done = await appTiming({
      fileEnv, processEnv: process.env, linkedRefs: linkedRefs(root, commonDir), port, password: process.env.JUNTIA_VOLUME_PASSWORD, repeats, log: (line) => console.log(line),
      deps: (target) => {
        // Como e2e:dev (run.mjs): sin las variables de dev ni de libpq del proceso; la app solo ve la URL y la clave publicable.
        const base = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("JUNTIA_") && !name.startsWith("NEXT_PUBLIC_SUPABASE_") && !/^PG[A-Z0-9_]+$/i.test(name)));
        const origin = `http://localhost:${port}`;
        const appEnv = { ...base, PORT: String(port), NEXT_PUBLIC_SUPABASE_URL: target.apiUrl, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: target.publishableKey, SITE_URL: origin, SECRET_KEY: "", DB_URL: "" };
        const next = join(root, "node_modules", "next", "dist", "bin", "next");
        const pgEnv = { ...cleanPgEnv(process.env, target.dbUrl), PGAPPNAME: "juntia-app-timing-d8" };
        return {
          assertPortFree,
          sql: (text) => {
            const result = spawnSync(psqlBin, ["-X", "-v", "ON_ERROR_STOP=1", "-qAt", "-f", "-"], { input: text, env: pgEnv, encoding: "utf8", timeout: 60_000 });
            if (result.error) throw new Error(`psql no terminó en 60 s (${result.error.message})`);
            if (result.status !== 0) throw new Error(`psql falló: ${(result.stderr || "").split("\n").find((line) => /ERROR/.test(line)) ?? result.status}`);
            return result.stdout;
          },
          build: async () => {
            const result = spawnSync(process.execPath, [next, "build"], { cwd: root, env: appEnv, stdio: "inherit", timeout: 15 * 60_000 });
            if (result.error) throw new Error(`next build no terminó en 15 min (${result.error.message})`);
            if (result.status !== 0) throw new Error("next build falló");
          },
          start: async () => {
            const child = spawn(process.execPath, [next, "start", "--port", String(port)], { cwd: root, env: appEnv, stdio: ["ignore", "inherit", "inherit"], ...spawnOptionsForTree() });
            const deadline = Date.now() + 90_000;
            for (;;) {
              if (child.exitCode !== null) throw new Error(`next start terminó con ${child.exitCode}`);
              try { if ((await fetch(`${origin}/entrar`, { redirect: "manual" })).status < 500) break; } catch { /* aún no escucha */ }
              if (Date.now() > deadline) { await killTree(child, "SIGTERM"); throw new Error("next start no respondió en 90 s"); }
              await new Promise((r) => setTimeout(r, 500));
            }
            return { stop: () => killTree(child, "SIGTERM") };
          },
          signIn: async (email, password) => {
            const { createServerClient } = await import("@supabase/ssr");
            const jar = new Map();
            const client = createServerClient(target.apiUrl, target.publishableKey, { cookies: {
              getAll: () => [...jar].map(([name, value]) => ({ name, value })),
              setAll: (values) => values.forEach(({ name, value, options }) => { if (!value || options?.maxAge === 0) jar.delete(name); else jar.set(name, value); }),
            } });
            const { error } = await client.auth.signInWithPassword({ email, password });
            if (error) throw new Error(`No se pudo entrar como la Sara de D-8 (${error.status ?? "sin estado"})`);
            return [...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/", httpOnly: false, secure: false, sameSite: "Lax" }));
          },
          openBrowser: async (cookies) => {
            const { chromium } = await import("@playwright/test");
            const browser = await chromium.launch();
            const context = await browser.newContext({ baseURL: origin, viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
            await context.addCookies(cookies);
            // F164-1: antes de cada documento, localStorage toma el valor de la cookie juntia_context (la app resuelve la
            // preferencia desde localStorage); y un observador guarda LCP, CLS y la duración de las interacciones (INP).
            await context.addInitScript(({ key }) => {
              const m = document.cookie.match(/(?:^|;\s*)juntia_context=(me|us)(?:;|$)/);
              try { if (m) window.localStorage.setItem(key, m[1]); } catch { /* sin almacenamiento: la verificación lo dirá */ }
              const w = /** @type {any} */ (window);
              w.__t093 = { lcp: null, cls: 0, events: [] };
              try {
                new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__t093.lcp = e.renderTime || e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
                new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) w.__t093.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
                new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) w.__t093.events.push(e.duration); }).observe({ type: "event", buffered: true, durationThreshold: 16 });
              } catch { /* sin observadores: las métricas salen vacías */ }
            }, { key: "juntia:context" });
            const page = await context.newPage();
            const contextCookie = (value) => ({ name: "juntia_context", value, domain: "localhost", path: "/" });
            const setContext = (value) => context.addCookies([contextCookie(value)]);
            // Después de hidratar, y con tiempo para que ContextView refresque si tuviera que cambiar de contexto: así una
            // discrepancia sale en la verificación y no pasa como medida válida.
            const settle = async (p, path, ready) => {
              const want = new URL(path, origin);
              const landed = new URL(p.url());
              if (landed.pathname + landed.search !== want.pathname + want.search) throw new Error(`${path} terminó en ${landed.pathname}${landed.search}`);
              await p.locator("[data-context-selector][data-hydrated]").first().waitFor({ state: "attached", timeout: 60_000 });
              // M-3: si la red no queda en reposo en 30 s, no se verifica a medias: es un error.
              await p.waitForLoadState("networkidle", { timeout: 30_000 }).catch((error) => { throw new Error(`${path}: la red no quedó en reposo en 30 s (${error instanceof Error ? error.message.split("\n")[0] : String(error)})`); });
              await p.locator(ready).first().waitFor({ state: "visible", timeout: 60_000 });
            };
            const collect = (p) => p.evaluate(({ key }) => {
                  const n = /** @type {any} */ (performance.getEntriesByType("navigation")[0]);
                  const w = /** @type {any} */ (window);
                  const visible = (el) => !!el && el.getClientRects().length > 0;
                  let storage = null;
                  try { storage = window.localStorage.getItem(key); } catch { storage = null; }
                  return {
                    ttfb_ms: n ? Math.round(n.responseStart) : null, documento_ms: n ? Math.round(n.responseEnd) : null,
                    lcp_ms: w.__t093?.lcp == null ? null : Math.round(w.__t093.lcp), cls: w.__t093 ? Math.round(w.__t093.cls * 1000) / 1000 : null,
                    seen: {
                      cookie: document.cookie.match(/(?:^|;\s*)juntia_context=([^;]*)/)?.[1] ?? null, storage, html: document.documentElement.getAttribute("data-context"),
                      selected: [...document.querySelectorAll("[data-context-selector][data-hydrated] [role=radio][aria-checked=true]")].filter(visible).map((el) => (el.textContent ?? "").trim()),
                      names: [...document.querySelectorAll('[data-testid="pending-name"]')].map((el) => (el.textContent ?? "").trim()),
                      meView: visible(document.querySelector('[data-context-view="me"]')), url: location.href,
                    },
                  };
                }, { key: "juntia:context" });
            return {
              visit: async (path, ctx, ready) => {
                await setContext(ctx);
                const start = Date.now();
                await page.goto(path, { waitUntil: "commit", timeout: 180_000 });
                await page.locator(ready).first().waitFor({ state: "visible", timeout: 180_000 });
                const ms = Date.now() - start;
                await settle(page, path, ready);
                return { ms, ...(await collect(page)) };
              },
              // La sonda de F164-1: un contexto de navegador aparte, sin la sincronización, con la cookie en `cookieCtx` y
              // localStorage en `storageCtx` (el caso de la primera medición). Devuelve lo que la página terminó enseñando.
              probeMismatch: async (path, cookieCtx, storageCtx, ready) => {
                const probe = await browser.newContext({ baseURL: origin, viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
                try {
                  await probe.addCookies([...cookies, contextCookie(cookieCtx)]);
                  await probe.addInitScript(({ key, value }) => { try { window.localStorage.setItem(key, value); } catch { /* nada */ } }, { key: "juntia:context", value: storageCtx });
                  const p = await probe.newPage();
                  await p.goto(path, { waitUntil: "commit", timeout: 180_000 });
                  await p.locator(ready).first().waitFor({ state: "visible", timeout: 180_000 });
                  await settle(p, path, ready);
                  return (await collect(p)).seen;
                } finally {
                  await probe.close();
                }
              },
              dismiss: async (label) => {
                const response = page.waitForResponse((r) => r.request().method() === "POST" && r.request().headers()["next-action"] !== undefined
                  && new URL(r.url()).pathname === new URL(page.url()).pathname && r.status() < 400, { timeout: 180_000 });
                const start = Date.now();
                await page.getByRole("button", { name: label }).click();
                // Hasta la respuesta de la acción: Next la envía cuando la acción terminó (la fila ya está guardada, y
                // appTiming lo comprueba). No se espera a que cierre el flujo: en la primera corrida, `finished()` no
                // resolvió en 18 min (el flujo RSC de la respuesta queda abierto) y no tiene plazo propio.
                await response;
                const ms = Date.now() - start;
                const inp = await page.evaluate(() => { const e = /** @type {any} */ (window).__t093?.events ?? []; return e.length ? Math.round(Math.max(...e)) : null; });
                return { ms, inp_ms: inp };
              },
              close: () => browser.close(),
            };
          },
        };
      },
    });
    const dir = join(tmpdir(), "juntia-volumen-d8", `t093-app-${new Date().toISOString().replace(/[:.]/g, "-")}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "resumen.json"), JSON.stringify(done, null, 2));
    console.table(done.rows);
    console.log(`salida completa: ${dir}`);
    if (done.problems.length) { console.error(`problemas: ${done.problems.join("; ")}`); process.exitCode = 2; }
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
}
