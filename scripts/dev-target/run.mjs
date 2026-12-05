// Maestro §15.10, decisión 18; ADR-011 §9.9; docs/TESTING.md §2. Iterar las capas de base de datos contra
// `juntia-dev` en vez de gastar minutos de CI:
//   npm run db:dev:reset          reinicia juntia-dev con las migraciones de la rama y la semilla de pruebas
//   npm run test:db:dev           reinicia juntia-dev y corre pgTAP (supabase/tests), como el job db
//   npm run test:integration:dev  integración de servidor contra juntia-dev
//   npm run e2e:dev               build + E2E + axe con sesión, sin los flujos que leen correos
//   npm run rehearsal:dev         007 · T043: el ensayo real de medianoche (tests/rehearsals/resume-midnight.ts), que lanza
//                                 el gestor a mano antes de las 00:00 de Bogotá; con JUNTIA_REHEARSAL_DRY=1, en seco
//   npm run e2e:dev -- <args>     build + solo lo que digan los argumentos (un archivo, --grep, --only-changed), que se
//                                 reenvían a Playwright; ver e2e-plan.mjs. El completo ya no es obligatorio (P2)
//   npm run session:dev           la secuencia completa de una sesión con el candado tomado UNA vez (sequence.mjs):
//                                 verify, reset, inventario de migraciones, pgTAP, integración, e2e:dev y el inventario final
//   npm run session:dev -- --scope=<archivo o área>[,…] [--schema|--schema=reset] [-g <patrón>]
//                                 P7: verify y solo las pruebas del alcance, con el mismo candado e inventario; --schema
//                                 añade el reinicio (si hace falta, P4) y el pgTAP del alcance
// Contra juntia-dev, Playwright corre con como máximo 2 workers (P5; devWorkers en e2e-plan.mjs).
// Cada comando pasa el guardia de destino (guard.mjs), toma el bloqueo de un solo agente (lock.mjs) y termina con un
// resumen que dice qué corrió, qué se saltó y por qué. Lo que se salta solo corre en CI. Nada de esto es evidencia:
// el gate sigue siendo `verify` más los jobs de CI sobre el mismo commit (ADR-011 §9.8).
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { findPsql, linkedRefs as linkedRefsOf, loadEnvTest as loadEnvTestAt } from "./env.mjs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, relative } from "node:path";
import { performance } from "node:perf_hooks";
import { appOrigin, appPort, assertPortFree } from "../app-port.mjs";
import { measurementPlan } from './playwright-measurement.mjs';
import { devWorkers, planE2E, planIntegration, withWorkers } from "./e2e-plan.mjs";
import { checkDevTarget, cleanPgEnv, dbUrlWithoutPassword, DEV_REF } from "./guard.mjs";
import { candidateChanges, compareMigrations, describePlan, pgtapStep, planSession, resetDecision, runSequence, sessionSteps, snapshotCandidate, stepName, verifyEnv } from "./sequence.mjs";
import { runInSession } from "./session.mjs";
import { readTap } from "./tap.mjs";

/** Versión de la CLI fijada en el CI (`.github/workflows/ci.yml`) y en el quickstart de la 002. */
const SUPABASE_CLI = "supabase@2.121.0";
const ROOT = process.cwd();
const command = process.argv[2];

/** Lo que nunca corre contra dev, con su motivo. Se imprime siempre en el resumen del comando. */
const CI_ONLY = {
  reset: [
    ["Semilla de producción", "no existe: producción no se siembra. Se aplica solo supabase/seed.sql, que es de pruebas (esquema tests y correos @seed.test)"],
  ],
  "test:db": [
    ["db:types:check", "usa `supabase gen types --local`, que necesita Docker (decisión 17); solo en el job db"],
    ["Descripción del bootstrap de Auth e inventario de EXECUTE", "artefactos del job db; solo en CI"],
    ["Ensayo de restauración y los nueve controles negativos", "ADR-011 §9.6; solo en el runner efímero del job db"],
  ],
  "test:integration": [
    ["Pruebas que envían o leen correos", "dev no tiene Mailpit y su correo integrado admite 2 envíos por hora; solo en el job db (lista abajo)"],
    ["40P01 real (money.test.ts)", "la carrera de interbloqueo no se reproduce de forma fiable con la latencia de dev; solo en el job db"],
  ],
  rehearsal: [
    ["Ensayo de medianoche en la CI", "depende de la hora real (research R18): solo a mano, en dev; su salida va al PR A1 (T046)"],
  ],
  e2e: [
    ["E2E etiquetadas @mail", "registro, recuperación y Mailpit; solo en el job e2e (lista abajo)"],
    ["Proyecto evidence completo (capturas, anchos, tema, INP)", "evidencia bajo demanda en CI; nunca de dev (ADR-011 §9.8). Un arnés de tests/evidence/ pedido por archivo corre aquí solo como iteración (005)"],
  ],
};
// session:dev corre lo mismo que reset, test:db, test:integration y e2e; se salta lo mismo.
CI_ONLY.session = [...CI_ONLY.reset, ...CI_ONLY["test:db"], ...CI_ONLY["test:integration"], ...CI_ONLY.e2e];
const ALWAYS = [["Evidencia de [V] y de puntos de control", "solo cuenta la salida del CI sobre el commit (ADR-011 §9.8); esto es iteración"]];

const rows = [];
const skipped = [];
let secrets = [];

const redact = (text) => secrets.reduce((out, secret) => (secret ? out.split(secret).join("‹oculto›") : out), text);
const git = (...args) => spawnSync("git", args, { cwd: ROOT, encoding: "utf8" }).stdout?.trim() ?? "";

function childEnv(target, psqlDir, extra = {}) {
  // F48-1: ninguna PG* heredada llega a un hijo; psql y la CLI reciben las suyas de cleanPgEnv.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("JUNTIA_DEV_") && !name.startsWith("NEXT_PUBLIC_SUPABASE_") && !/^PG[A-Z0-9_]+$/i.test(name)));
  const pathKey = Object.keys(env).find((name) => name.toUpperCase() === "PATH") ?? "PATH";
  if (psqlDir) env[pathKey] = `${psqlDir}${delimiter}${env[pathKey] ?? ""}`;
  return { ...env, JUNTIA_TEST_TARGET: "dev", API_URL: target.apiUrl, PUBLISHABLE_KEY: target.publishableKey, SECRET_KEY: target.secretKey, DB_URL: target.dbUrl, ...extra };
}

/** Sesión con el bloqueo (session.mjs): arranca los pasos, cancela con SIGINT o SIGTERM y suelta el bloqueo (F48-2). */
let session = null;

/** Ejecuta un paso, con la salida filtrada por líneas para que ningún secreto llegue a la terminal. */
function step(label, file, args, env, { input, capture = false } = {}) {
  const start = performance.now();
  return new Promise((done) => {
    const options = { cwd: ROOT, env, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"] };
    // Con una cancelación en curso no empieza ningún paso nuevo.
    const child = session ? session.spawn(file, args, options) : spawn(file, args, options);
    if (!child) { rows.push({ paso: label, resultado: "no empezó: cancelado", duración: "—" }); done({ code: 1, output: "", seconds: "0.00" }); return; }
    let captured = "";
    const pipe = (stream, out) => {
      let pending = "";
      stream.setEncoding("utf8");
      stream.on("data", (chunk) => {
        const lines = (pending + chunk).split("\n");
        pending = lines.pop();
        for (const line of lines) { if (capture) captured += line + "\n"; else out.write(redact(line) + "\n"); }
      });
      stream.on("end", () => { if (pending) { if (capture) captured += pending; else out.write(redact(pending)); } });
    };
    pipe(child.stdout, process.stdout);
    pipe(child.stderr, process.stderr);
    if (input !== undefined) child.stdin.end(input);
    child.on("error", (error) => { rows.push({ paso: label, resultado: `falló: ${error.message}`, duración: "—" }); done({ code: 1, output: "" }); });
    child.on("close", (code) => {
      const seconds = ((performance.now() - start) / 1000).toFixed(2);
      if (!capture) rows.push({ paso: label, resultado: code === 0 ? "pasó" : "falló", duración: `${seconds} s` });
      done({ code: code ?? 1, output: captured, seconds });
    });
  });
}

const node = (script, args, env, options) => (label) => step(label, process.execPath, [join(ROOT, script), ...args], env, options);
const npx = () => join(dirname(process.env.npm_execpath ?? join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js")), "npx-cli.js");

/**
 * F48-3: el lanzador de la CLI fijada (`node_modules/supabase/dist/supabase.js` de la caché de npx), para ejecutarlo
 * con node y sin npm de por medio. Si no está en caché, se descarga con `npx --yes supabase@2.121.0 --version`, sin
 * ningún secreto en la línea de órdenes.
 */
function supabaseCli() {
  const version = SUPABASE_CLI.split("@")[1];
  const find = () => {
    const cache = spawnSync(process.execPath, [join(dirname(npx()), "npm-cli.js"), "config", "get", "cache"], { encoding: "utf8" }).stdout?.trim();
    const base = join(cache ?? "", "_npx");
    if (!cache || !existsSync(base)) return null;
    for (const entry of readdirSync(base)) {
      const pkg = join(base, entry, "node_modules", "supabase");
      try { if (JSON.parse(readFileSync(join(pkg, "package.json"), "utf8")).version === version) return join(pkg, "dist", "supabase.js"); } catch { /* no es este */ }
    }
    return null;
  };
  let launcher = find();
  if (!launcher) { spawnSync(process.execPath, [npx(), "--yes", SUPABASE_CLI, "--version"], { stdio: "ignore" }); launcher = find(); }
  if (!launcher) throw new Error(`No se encuentra ${SUPABASE_CLI} en la caché de npx`);
  return launcher;
}

let psqlBin = "psql";
/** psql contra DB_URL con las variables de libpq, como tests/integration/support/sql.ts, y TLS obligatorio. */
function psql(env, args, options) {
  const pgEnv = { ...cleanPgEnv(env, env.DB_URL), PGAPPNAME: "juntia-dev-tests" };
  return (label) => step(label, psqlBin, ["-X", "-v", "ON_ERROR_STOP=1", "-qAt", ...args], pgEnv, options);
}

async function reset(target, env) {
  // F48-3: la URL va sin contraseña; la contraseña viaja en PGPASSWORD dentro del entorno limpio de libpq, y el
  // lanzador corre con node directamente, sin npx, para que npm no registre la línea de órdenes.
  const run = await step(`${SUPABASE_CLI} db reset (migraciones de la rama + supabase/seed.sql; contraseña solo en PGPASSWORD)`, process.execPath,
    [supabaseCli(), "db", "reset", "--db-url", dbUrlWithoutPassword(target.dbUrl), "--yes"], cleanPgEnv(env, target.dbUrl));
  if (run.code !== 0) return 1;
  // Comprobación de lectura: las migraciones de la rama y el esquema de pruebas existen en juntia-dev.
  const check = await psql(env, ["-c", "select (select count(*) from supabase_migrations.schema_migrations)||' migraciones; esquema tests: '||(to_regnamespace('tests') is not null)"], { capture: true })("comprobación");
  const local = readdirSync(join(ROOT, "supabase", "migrations")).filter((name) => name.endsWith(".sql")).length;
  const ok = check.code === 0 && check.output.trim() === `${local} migraciones; esquema tests: true`;
  rows.push({ paso: "comprobación después del reinicio", resultado: ok ? `pasó (${check.output.trim()})` : `falló (${check.output.trim() || "sin salida"}; se esperaban ${local} migraciones)`, duración: `${check.seconds} s` });
  return ok ? 0 : 1;
}

/** pgTAP: todos los archivos de supabase/tests o, con session:dev --scope, solo los del alcance (`only`). */
async function testDb(env, only = null) {
  const files = only ?? readdirSync(join(ROOT, "supabase", "tests")).filter((name) => name.endsWith(".sql")).sort();
  // Como `supabase test db`: pgTAP en el esquema extensions solo mientras corren las pruebas.
  const before = await psql(env, ["-c", "select count(*) from pg_extension where extname='pgtap'"], { capture: true })("pgtap");
  const created = before.output.trim() === "0";
  if (created && (await psql(env, ["-c", "create extension pgtap with schema extensions"])("crear la extensión pgtap")).code !== 0) return 1;
  let failed = 0;
  for (const file of files) {
    const run = await psql(env, ["-f", join("supabase", "tests", file)], { capture: true })(file);
    const tap = readTap(run.output, run.code);
    if (!tap.ok) { failed++; process.stdout.write(redact(run.output)); }
    rows.push({ paso: `pgTAP ${file}`, resultado: tap.ok ? `pasó (${tap.total})` : `falló: ${redact(tap.problems.join(" · ")).slice(0, 300)}`, duración: `${run.seconds} s` });
  }
  if (created) await psql(env, ["-c", "drop extension if exists pgtap"])("quitar la extensión pgtap");
  return failed ? 1 : 0;
}

async function testIntegration(env, filters = []) {
  const dir = mkdtempSync(join(tmpdir(), "juntia-dev-"));
  const report = join(dir, "vitest.json");
  try {
    // Timeouts de 60 s: cada prueba cruza la red hasta East US (ADR-011 §9.5); en CI se usan los de Vitest.
    const run = await node("node_modules/vitest/vitest.mjs", ["run", "--project", "integration", "--project", "integration-deletion", "--testTimeout=60000", "--hookTimeout=60000", "--reporter=default", "--reporter=json", `--outputFile.json=${report}`, ...filters], env)("vitest --project integration --project integration-deletion");
    if (existsSync(report)) {
      const results = JSON.parse(readFileSync(report, "utf8")).testResults ?? [];
      for (const file of results) for (const test of file.assertionResults ?? []) {
        if (["skipped", "pending", "todo"].includes(test.status)) skipped.push(`${relative(ROOT, file.name).split("\\").join("/")} › ${test.fullName}`);
      }
    }
    return run.code;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** session:dev: verify, sin ninguna variable de conexión heredada (F150-3). Corre dentro del candado porque usa el
 * equipo y el puerto de la app que también usa e2e:dev. */
async function verify() {
  return (await node("scripts/verify.mjs", [], verifyEnv(process.env))("verify")).code;
}

/** session:dev (F150-2): el candidato capturado al tomar el candado y los inventarios de la base, para el resumen. */
let candidate = null;
const inventories = [];
/** Las versiones aplicadas en juntia-dev, comparadas de forma estricta con las del candidato capturado al inicio. */
/** Las versiones aplicadas en juntia-dev (solo lectura). */
async function loadedVersions(env, label) {
  const query = await psql(env, ["-c", "select version from supabase_migrations.schema_migrations order by version"], { capture: true })(label);
  return { ok: query.code === 0, versions: query.code === 0 ? query.output.split("\n") : [], seconds: query.seconds };
}

/** P4: con --schema, el reinicio solo si las versiones cargadas no son las del candidato; avisa cuando ya coinciden. */
/** F150-4: si en esta sesión hubo un reinicio que terminó bien (las precondiciones de pgTAP). */
let freshReset = false;

async function sessionReset(target, env) {
  const code = await reset(target, env);
  freshReset = code === 0;
  return code;
}

async function schemaReset(target, env, schema) {
  const decision = resetDecision(schema, candidate.migrations.map(({ file }) => file), await loadedVersions(env, "esquema cargado antes del reinicio"));
  console.log(`session:dev · ${decision.note}`);
  rows.push({ paso: "¿reiniciar? (P4)", resultado: decision.note, duración: "—" });
  // F150-4: una consulta fallida detiene la sesión (precondición fallida); no se reinicia a ciegas.
  if (decision.stop) return 1;
  return decision.reset ? sessionReset(target, env) : 0;
}

/** F150-4: el pgTAP de la sesión. Sin reinicio, solo los que admiten datos existentes; los demás se nombran omitidos. */
async function sessionPgtap(env) {
  const files = sessionPlan.pgtap ?? readdirSync(join(ROOT, "supabase", "tests")).filter((name) => name.endsWith(".sql")).sort();
  const step = pgtapStep(files, { freshReset, explicit: sessionPlan.pgtapExplicit });
  for (const { file, reason } of step.omitted) rows.push({ paso: `pgTAP ${file}`, resultado: `omitido: ${reason}`, duración: "—" });
  if (step.failed) console.error(`session:dev · un pgTAP pedido por ruta no corrió (${sessionPlan.pgtapExplicit.join(", ")}): el paso falla. Usa --schema=reset.`);
  if (!step.run.length) return step.failed ? 1 : { skip: `ningún pgTAP del alcance corrió: ${step.omitted.length} necesitan una base recién reiniciada (--schema=reset)` };
  const code = await testDb(env, step.run);
  return code || (step.failed ? 1 : 0);
}

async function migrationInventory(env, label) {
  const query = await loadedVersions(env, label);
  const inventory = { label, ...compareMigrations(candidate.migrations.map(({ file }) => file), query.versions) };
  inventories.push(inventory);
  const ok = query.ok && inventory.equal;
  const detail = !query.ok ? "la consulta falló"
    : inventory.equal ? `${inventory.count} migraciones, de ${inventory.first} a ${inventory.last}, las mismas versiones que el candidato`
    : `no coincide con el candidato: solo en el candidato [${inventory.onlyBranch.join(", ")}], solo en la base [${inventory.onlyDatabase.join(", ")}]${sessionPlan?.mode === "scope" && !sessionPlan.schema ? "; para cargar el esquema de la rama, usa --schema" : ""}`;
  rows.push({ paso: label, resultado: `${ok ? "pasó" : "falló"} (${detail})`, duración: `${query.seconds} s` });
  return ok ? 0 : 1;
}

/** El cierre: el inventario otra vez contra el mismo candidato, y el HEAD, la rama y las huellas SQL sin cambios. */
async function closingInventory(env) {
  const inventory = await migrationInventory(env, stepName("inventoryEnd", sessionPlan));
  const changes = candidateChanges(candidate, snapshotCandidate(ROOT, git));
  rows.push({ paso: "candidato al cierre (HEAD, rama y huellas SQL)", resultado: changes.length ? `falló (${changes.join("; ")})` : "pasó (sin cambios desde que se tomó el candado)", duración: "—" });
  return inventory || (changes.length ? 1 : 0);
}

/** 007 · T043: el ensayo de medianoche, con su configuración propia (fuera de los proyectos de vitest.config.ts). */
async function rehearsal(env) {
  return (await node("node_modules/vitest/vitest.mjs", ["run", "--config", "tests/rehearsals/vitest.config.ts", "--reporter=verbose"], env)("ensayo de medianoche (tests/rehearsals/resume-midnight.ts)")).code;
}

async function e2e(target, env, plan) {
  // Puerto de la app: PORT, 3400 por defecto (scripts/app-port.mjs). e2e:dev no reutiliza un servidor abierto (podría
  // ser otro proyecto u otra rama): si el puerto está ocupado, se niega con el PID y no cierra nada.
  await assertPortFree(appPort(env));
  // La app se construye con la URL y la clave publicable de dev, sin la clave secreta ni la conexión.
  const appEnv = { ...env, NEXT_PUBLIC_SUPABASE_URL: target.apiUrl, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: target.publishableKey, SITE_URL: appOrigin(env) };
  const buildEnv = { ...appEnv, SECRET_KEY: "", DB_URL: "" };
  if ((await node("node_modules/next/dist/bin/next", ["build"], buildEnv)("next build (juntia-dev)")).code !== 0) return 1;
  const playwright = "node_modules/@playwright/test/cli.js";
  const listed = await node(playwright, ["test", "--project", "e2e", "--grep", "@mail", "--list"], appEnv, { capture: true })("lista @mail");
  for (const line of listed.output.split("\n")) if (/@mail|›/.test(line) && /\.e2e\.ts/.test(line)) skipped.push(line.trim());
  let code = 0;
  for (const step of plan) {
    const result = await node(playwright, step.args, step.a11yJob ? { ...appEnv, A11Y_JOB: step.a11yJob } : appEnv)(step.label);
    code ||= result.code;
  }
  return code;
}

/** P7: el plan de session:dev, resuelto antes del guardia y del candado. */
let sessionPlan = null;

async function runSession(opened, target, env, plan) {
  // F150-2: con el candado ya tomado, antes de cualquier paso.
  candidate = snapshotCandidate(ROOT, git);
  console.log(`session:dev · candidato: rama ${candidate.branch}, HEAD ${candidate.head}, ${candidate.migrations.length} migraciones (huella ${candidate.fingerprint.slice(0, 16)}…), capturado al tomar el candado (${candidate.takenAt})`);
  const { code } = await runSequence(opened, sessionSteps({
    verify,
    reset: () => (sessionPlan.mode === "full" ? sessionReset(target, env) : schemaReset(target, env, sessionPlan.schema)),
    inventoryStart: () => migrationInventory(env, stepName("inventoryStart", sessionPlan)),
    testDb: () => sessionPgtap(env),
    integration: () => testIntegration(env, sessionPlan.integration),
    e2e: () => e2e(target, env, plan),
    inventoryEnd: () => closingInventory(env),
  }, sessionPlan), {
    // Cada paso que no corre (o que lanza) entra en la tabla en su lugar, entre las filas de los que sí corren.
    onNotRun: (name, status) => { rows.push({ paso: name, resultado: redact(status), duración: "—" }); },
  });
  return code;
}

function summary(exitCode, started) {
  const label = { reset: "db:dev:reset", "test:db": "test:db:dev", "test:integration": "test:integration:dev", rehearsal: "rehearsal:dev", e2e: "e2e:dev", session: "session:dev" }[command];
  console.log(`\n${label} · destino ${DEV_REF} (juntia-dev) · no es evidencia: el gate es el CI (ADR-011 §9.8)`);
  rows.push({ paso: `${label} (total)`, resultado: exitCode ? "falló" : "pasó", duración: `${((performance.now() - started) / 1000).toFixed(2)} s` });
  console.table(rows);
  console.log("No corre contra dev (solo en CI):");
  for (const [what, why] of [...(CI_ONLY[command] ?? []), ...ALWAYS]) console.log(`  - ${what}: ${why}`);
  if (candidate) {
    // F150-2: el candidato con que corrió la sesión, capturado al tomar el candado, y los inventarios de la base.
    // La igualdad de versiones no demuestra por sí sola que nadie tocó el esquema: solo que las versiones aplicadas
    // eran las del candidato al inicio y al cierre, con el candado tomado todo el tiempo.
    console.log(`Candidato de esta sesión: rama ${candidate.branch}, HEAD ${candidate.head}, ${candidate.migrations.length} migraciones de la rama (huella SHA-256 ${candidate.fingerprint}), capturado al tomar el candado (${candidate.takenAt}).`);
    for (const inventory of inventories) console.log(`  - ${inventory.label}: ${inventory.count} migraciones${inventory.count ? `, de ${inventory.first} a ${inventory.last}` : ""}; ${inventory.equal ? "las mismas versiones que el candidato" : "NO coinciden con el candidato"}`);
  }
  if (skipped.length) {
    console.log("Saltadas en este comando, de forma declarada (corren en CI):");
    for (const name of skipped) console.log(`  - ${name}`);
  }
}

async function main() {
  if (!CI_ONLY[command]) throw new Error("Uso: node scripts/dev-target/run.mjs reset|test:db|test:integration|rehearsal|e2e|session [-- argumentos de Playwright]");
  // P7: el plan de session:dev se valida aquí, antes del guardia y del candado, igual que los argumentos de e2e:dev.
  if (command === "session") sessionPlan = planSession(process.argv.slice(3), ROOT);
  const started = performance.now();
  // Los argumentos se validan antes del guardia y del bloqueo: uno que cambiaría el destino o la configuración no llega a nada.
  const e2eArgs = command === "e2e" ? process.argv.slice(3) : command === "session" ? sessionPlan.e2eArgs : null;
  // P5: como máximo 2 workers contra juntia-dev, en la línea de Playwright (playwright.config.ts y la CI no cambian).
  const plan = e2eArgs ? withWorkers(measurementPlan(planE2E(e2eArgs, ROOT), process.env.JUNTIA_PLAYWRIGHT_MEASURE), devWorkers(process.env)) : null;
  if (sessionPlan) {
    console.log(sessionPlan.mode === "full"
      ? "session:dev · secuencia completa (no es obligatoria, P2: la evidencia es el gate de CI; para iterar, --scope)."
      : `session:dev · alcance ${sessionPlan.scope.join(", ")}${sessionPlan.schema ? ` · --schema${sessionPlan.schema === "reset" ? "=reset" : ""}` : ""} · E2E/axe: ${plan ? plan.map((step) => step.label).join(" · ") : "ninguno"} · integración: ${sessionPlan.integration.join(", ") || "ninguna"} · pgTAP: ${sessionPlan.schema ? sessionPlan.pgtap.join(", ") || "ninguno" : "no (sin --schema)"}`);
    // F150-5: los archivos y filtros efectivos de cada paso, no solo las etiquetas.
    console.log(`session:dev · plan efectivo:\n${describePlan(sessionPlan, plan).join("\n")}`);
  }
  const filters = command === "test:integration" ? planIntegration(process.argv.slice(3)) : [];
  if (command === "e2e" && process.argv.length > 3) console.log(`e2e:dev dirigido: ${plan.map((step) => step.label).join(" · ")}. El completo ya no es obligatorio (P2).`);
  const { path, commonDir, fileEnv } = loadEnvTestAt(ROOT);
  // F48-5: el enlace de la CLI se lee en el worktree y en el checkout principal; cualquiera que no sea dev para el comando.
  const linkedRefs = linkedRefsOf(ROOT, commonDir);
  const target = checkDevTarget({ fileEnv, processEnv: process.env, linkedRefs });
  const db = new URL(target.dbUrl);
  secrets = [target.secretKey, target.dbUrl, db.password, decodeURIComponent(db.password), encodeURIComponent(decodeURIComponent(db.password))].filter((value) => value && value.length >= 6);
  console.log(`Guardia de destino: ${DEV_REF} (juntia-dev) · .env.test: ${path}`);
  const psqlDir = findPsql();
  if (psqlDir) psqlBin = join(psqlDir, "psql.exe");
  const env = childEnv(target, psqlDir);
  let exitCode = 1;
  try {
    // F48-2: runInSession toma el bloqueo, corre los pasos y, en su finally, espera a session.close(), el único punto
    // que lo suelta, cuando ya no queda ningún proceso de los pasos.
    exitCode = await runInSession({
      lockDir: join(commonDir, "juntia-dev.lock"), branch: git("branch", "--show-current") || git("rev-parse", "--short", "HEAD"), command,
      onCancel: (signal) => console.error(`\n${signal}: se cancela ${command}; se terminan los procesos de los pasos y después se suelta el bloqueo.`),
    }, async (opened) => {
      session = opened;
      return command === "reset" ? await reset(target, env)
      // Como el job db: pgTAP corre sobre una base recién reiniciada. Las pruebas suponen tablas vacías (04 y 07 fallan
      // con los usuarios y movimientos que dejan la integración y las E2E en dev).
      : command === "test:db" ? (await reset(target, env)) || await testDb(env)
      : command === "test:integration" ? await testIntegration(env, filters)
      : command === "rehearsal" ? await rehearsal(env)
      : command === "e2e" ? await e2e(target, env, plan)
      // session:dev (decisión 18, 5 de diciembre de 2026): el candado sigue tomado entre todos los pasos.
      : await runSession(opened, target, env, plan);
    });
  } finally {
    summary(exitCode, started);
  }
  process.exitCode = exitCode;
}

main().catch((error) => {
  console.error(redact(error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
});
