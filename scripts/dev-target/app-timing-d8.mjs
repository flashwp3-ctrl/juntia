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

/** Las pantallas, en el orden de cada pasada. `ready` es el elemento que dice que el contenido llegó. */
export const APP_TIMING_SCREENS = [
  { key: "inicio_yo", context: "me", path: () => "/", ready: 'section[aria-labelledby="home-pending-me"]', clearDismissal: true },
  { key: "por_confirmar_yo", context: "me", path: () => "/plan/recurrentes/por-confirmar", ready: '[data-testid="pending-name"]' },
  { key: "por_confirmar_nosotros", context: "us", path: () => "/plan/recurrentes/por-confirmar", ready: '[data-testid="pending-name"]' },
  { key: "detalle_yo", context: "me", path: ({ rule }) => `/plan/recurrentes/${rule}`, ready: 'ul[aria-labelledby^="instancias-"] > li' },
  { key: "calendario_yo", context: "me", path: () => "/plan/recurrentes?vista=calendario", ready: "li[data-state]" },
];
export const DISMISS_KEY = "descarte_yo";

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

/**
 * La tabla por pantalla (mediana, mínimo y máximo en ms) y los problemas: cada clave con `repeats` valores finitos y > 0.
 * @param {Record<string, { ms: number, documento_ms?: number | null }[]>} samples
 */
export function summarize(samples, { repeats, keys = [...APP_TIMING_SCREENS.map((s) => s.key), DISMISS_KEY] }) {
  const rows = [];
  const problems = [];
  for (const key of keys) {
    const list = samples[key] ?? [];
    const ms = list.map((s) => s.ms);
    if (list.length !== repeats || !ms.every((v) => Number.isFinite(v) && v > 0)) { problems.push(`${key}: ${list.length} de ${repeats} medidas válidas`); continue; }
    const docs = list.map((s) => s.documento_ms).filter((v) => Number.isFinite(v));
    rows.push({ pantalla: key, n: ms.length, mediana_ms: Math.round(median(ms)), min_ms: Math.round(Math.min(...ms)), max_ms: Math.round(Math.max(...ms)), documento_mediana_ms: docs.length ? Math.round(median(docs)) : null });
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
 *     openBrowser: (cookies: unknown[]) => Promise<{ visit: (path: string, context: "me" | "us", ready: string) => Promise<{ ms: number, documento_ms: number | null }>,
 *       dismiss: (label: string) => Promise<{ ms: number }>, close: () => Promise<void> }> } }} options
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
    /** @type {Record<string, { ms: number, documento_ms?: number | null }[]>} */
    const samples = {};
    for (let round = 0; round <= repeats; round++) {
      const warmup = round === 0;
      for (const screen of APP_TIMING_SCREENS) {
        if (screen.clearDismissal) clear();
        const result = await browser.visit(screen.path({ rule }), screen.context, screen.ready);
        if (!warmup) (samples[screen.key] ??= []).push(result);
        log(`${warmup ? "calentamiento" : `pasada ${round}`} · ${screen.key}: ${result.ms} ms (documento ${result.documento_ms ?? "—"} ms)`);
      }
      clear();
      await browser.visit("/", "me", APP_TIMING_SCREENS[0].ready);
      const dismissed = await browser.dismiss(DISMISS_LABEL);
      const stored = d.sql(`select count(*) from juntia_data.home_dismissals where user_id='${sara}' and context='me'`).trim();
      if (stored !== "1") throw new Error(`el descarte no se guardó (filas: ${stored})`);
      if (!warmup) (samples[DISMISS_KEY] ??= []).push({ ms: dismissed.ms, documento_ms: null });
      log(`${warmup ? "calentamiento" : `pasada ${round}`} · ${DISMISS_KEY}: ${dismissed.ms} ms`);
    }
    return { ...summarize(samples, { repeats }), samples };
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
            const page = await context.newPage();
            const setContext = (value) => context.addCookies([{ name: "juntia_context", value, domain: "localhost", path: "/" }]);
            return {
              visit: async (path, ctx, ready) => {
                await setContext(ctx);
                const start = Date.now();
                await page.goto(path, { waitUntil: "commit", timeout: 180_000 });
                await page.locator(ready).first().waitFor({ state: "visible", timeout: 180_000 });
                const ms = Date.now() - start;
                const landed = new URL(page.url());
                if (landed.pathname !== new URL(path, origin).pathname) throw new Error(`${path} terminó en ${landed.pathname}`);
                const documento = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return n ? Math.round(n.responseEnd) : null; });
                return { ms, documento_ms: documento };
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
                return { ms: Date.now() - start };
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
