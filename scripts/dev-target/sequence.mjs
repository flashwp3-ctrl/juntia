// Decisión 18, 5 de diciembre de 2026: el candado de juntia-dev se tomaba por comando y dos sesiones se intercalaron
// entre el reset de una y el e2e de la otra; una corrida terminó sobre un esquema que no era el de su rama.
// `npm run session:dev` toma el candado UNA vez (runInSession, session.mjs) y corre aquí, en orden, toda la secuencia
// de una sesión. Entre pasos el candado sigue tomado; con Ctrl+C o SIGTERM no empieza ningún paso más y session.mjs lo
// suelta cuando ya no queda ningún proceso, como en los demás comandos.
//
// F150-1: hay tres clases de paso.
// - `blocking` (precondición): el reset y el inventario después del reinicio. Si falla, ningún control corre, porque
//   correría sobre un esquema que no es el del candidato.
// - `check` (control): verify, pgTAP, integración y e2e:dev. Son independientes entre sí: si uno falla, los demás
//   corren igual, el fallo se conserva y el código final es distinto de cero. Nada se repite para buscar verde.
// - `final`: el inventario de cierre. Corre siempre que no haya una cancelación en curso, también después de fallos.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { INTEGRATION_PROJECTS } from "./e2e-plan.mjs";

/** Orden de la secuencia. `run` tiene una función por clave, que devuelve el código de salida del paso. */
const ORDER = [
  ["verify", "check", "verify (lint, typecheck, unidad y componentes)"],
  ["reset", "blocking", "db:dev:reset (migraciones de la rama + supabase/seed.sql)"],
  ["inventoryStart", "blocking", "inventario de migraciones después del reinicio"],
  ["testDb", "check", "pgTAP (supabase/tests)"],
  ["integration", "check", "integración de servidor"],
  ["e2e", "check", "e2e:dev completo"],
  ["inventoryEnd", "final", "inventario de cierre, antes de soltar el candado"],
];

// P7 (procedimiento de pruebas de los fundadores, 5 de diciembre de 2026): la secuencia depende del alcance.
// - Sin argumentos: la secuencia completa de siempre (reset incluido). Sigue disponible, pero no es obligatoria: la
//   evidencia es el gate de CI, que corre cuando el gestor marca el PR listo (P2, P3).
// - `--scope=<archivo o área>[,…]`: verify y solo las pruebas dirigidas (E2E y axe del alcance, con `-g`/`--grep` si se
//   pasa, y la integración del alcance). Sin reinicio ni pgTAP, pero con el inventario estricto antes y al cierre: si la
//   base no tiene el esquema de la rama, se para y pide `--schema`.
// - `--schema`: además, el reinicio (solo si las versiones cargadas no son las de la rama, P4; `--schema=reset` lo
//   fuerza) y el pgTAP del alcance. Para las ramas con migraciones.
// Un área es un fragmento del nombre de archivo (por ejemplo `recurr` o `goals`) que se busca en tests/e2e, tests/a11y,
// tests/integration y supabase/tests; el plan resuelto se imprime antes de empezar.
const AREA = /^[a-z0-9][a-z0-9-]*$/i;
const SCOPE_DIRS = [["tests/e2e", /\.e2e\.ts$/], ["tests/a11y", /\.a11y\.ts$/], ["tests/integration", /\.test\.ts$/], ["supabase/tests", /\.test\.sql$/]];
const PATTERN = (value) => typeof value === "string" && value.length > 0 && !value.startsWith("-");

function rejectSession(arg, why) {
  throw new Error(`session:dev no acepta «${arg}»: ${why}. Uso: session:dev [--scope=<archivo o área>[,…]] [--schema|--schema=reset] [-g <patrón>|--grep=<patrón>]`);
}

/** Archivos de un elemento del alcance, como rutas relativas a la raíz con «/». */
function resolveScopeItem(item, root) {
  const path = item.replace(/\\/g, "/");
  if (path.includes("/")) {
    const dir = SCOPE_DIRS.find(([base, ext]) => path.startsWith(`${base}/`) && ext.test(path) && !path.slice(base.length + 1).includes("/"));
    if (!dir || path.split("/").includes("..")) rejectSession(item, "solo archivos de tests/e2e, tests/a11y, tests/integration o supabase/tests");
    if (!existsSync(join(root, path))) rejectSession(item, "no existe");
    return [path];
  }
  if (!AREA.test(path)) rejectSession(item, "un área es un fragmento de nombre de archivo, con letras, números y guiones");
  const found = SCOPE_DIRS.flatMap(([base, ext]) => (existsSync(join(root, base)) ? readdirSync(join(root, base)) : [])
    .filter((name) => ext.test(name) && name.toLowerCase().includes(path.toLowerCase())).sort().map((name) => `${base}/${name}`));
  if (!found.length) rejectSession(item, "no coincide con ningún archivo de prueba");
  return found;
}

/**
 * Plan de `session:dev` a partir de sus argumentos. Lanza, antes del guardia y del candado, con cualquier argumento
 * desconocido. `e2eArgs`: argumentos para planE2E (null = sin E2E); `integration`: filtros (vacío = todo en la
 * completa, ninguno en un alcance sin integración); `pgtap`: archivos de supabase/tests (null = todos);
 * `pgtapExplicit`: los pedidos por ruta, que nunca pueden quedarse sin correr con el paso en verde (F150-5).
 * @param {string[]} args
 */
export function planSession(args, root = process.cwd()) {
  if (args.length === 0) return { mode: "full", schema: "reset", scope: [], e2eArgs: [], integration: [], pgtap: null, pgtapExplicit: [] };
  const scope = [];
  const grep = [];
  let schema = false;
  for (let index = 0; index < args.length; index++) {
    const arg = String(args[index]);
    if (arg.startsWith("--scope=")) {
      const items = arg.slice("--scope=".length).split(",").map((item) => item.trim()).filter(Boolean);
      if (!items.length) throw new Error("session:dev: --scope necesita al menos un archivo o un área.");
      scope.push(...items);
    } else if (arg === "--schema") schema = "auto";
    else if (arg === "--schema=reset") schema = "reset";
    else if (arg === "-g" || arg === "--grep") {
      const value = args[++index];
      if (!PATTERN(value)) rejectSession(arg, "necesita un patrón que no empiece por «-»");
      grep.push(arg, String(value));
    } else if (arg.startsWith("--grep=")) {
      if (!PATTERN(arg.slice("--grep=".length))) rejectSession(arg, "necesita un patrón que no empiece por «-»");
      grep.push(arg);
    } else rejectSession(arg, "no es una opción de session:dev");
  }
  if (!scope.length) {
    if (schema) throw new Error("session:dev: --schema necesita --scope (la secuencia completa, sin argumentos, ya reinicia).");
    if (grep.length) throw new Error("session:dev: -g/--grep necesita --scope.");
  }
  // F150-5: un pgTAP pedido por ruta sin --schema terminaría en verde sin correr: se rechaza aquí.
  const explicit = scope.map((item) => item.replace(/\\/g, "/")).filter((item) => item.startsWith("supabase/tests/"));
  if (explicit.length && !schema) {
    throw new Error(`session:dev: ${explicit.join(", ")} necesita --schema (o --schema=reset): pgTAP solo corre con --schema.`);
  }
  const files = [...new Set(scope.flatMap((item) => resolveScopeItem(item, root)))];
  const e2eFiles = files.filter((file) => /\.(e2e|a11y)\.ts$/.test(file));
  return {
    mode: "scope",
    schema,
    scope,
    e2eArgs: e2eFiles.length || grep.length ? [...e2eFiles, ...grep] : null,
    integration: files.filter((file) => file.startsWith("tests/integration/")),
    pgtap: files.filter((file) => file.startsWith("supabase/tests/")).map((file) => file.slice("supabase/tests/".length)),
    pgtapExplicit: [...new Set(explicit.map((file) => file.slice("supabase/tests/".length)))],
  };
}

/**
 * P4: con `--schema`, ¿hace falta reiniciar? Solo si las versiones cargadas no son las de la rama; `--schema=reset` lo
 * fuerza. Las versiones iguales no garantizan el mismo contenido: si se editó una migración ya aplicada, hay que
 * forzarlo. F150-4: si la consulta falla, se detiene (`stop`) sin reiniciar: una consulta fallida no demuestra que el
 * esquema sea otro.
 * @param {"auto" | "reset"} schema
 * @param {string[]} files
 * @param {{ ok: boolean, versions: string[] }} loaded
 */
export function resetDecision(schema, files, loaded) {
  if (schema === "reset") return { reset: true, note: "reinicio forzado con --schema=reset" };
  if (!loaded.ok) return { reset: false, stop: true, note: "no se pudo leer el esquema cargado: session:dev se detiene sin reiniciar (una consulta fallida no demuestra que el esquema sea otro). Revisa la conexión, o fuerza el reinicio con --schema=reset" };
  const inventory = compareMigrations(files, loaded.versions);
  if (inventory.equal) {
    return { reset: false, note: `el esquema cargado ya coincide por versión con el de la rama (${inventory.count} migraciones): reset omitido (P4). Si editaste una migración ya aplicada, usa --schema=reset` };
  }
  return { reset: true, note: `el esquema cargado difiere de la rama (solo en la rama [${inventory.onlyBranch.join(", ")}], solo en la base [${inventory.onlyDatabase.join(", ")}]): se reinicia` };
}

const FULL = planSession([]);

/**
 * F150-4: pgTAP que admiten datos existentes (los que dejan la integración, las E2E y el uso a mano), es decir, que
 * pueden correr sin un reinicio en esta sesión. Empieza VACÍA: el runner ya documenta que 04 y 07 fallan con datos, y
 * no hay evidencia de ningún otro. Un archivo entra solo con una corrida que lo demuestre sobre una base usada.
 */
export const PGTAP_TOLERATES_EXISTING_DATA = new Set();

/**
 * F150-4: qué pgTAP corren en esta sesión. Con un reinicio, todos los pedidos. Sin él (--schema y las versiones ya
 * coincidían), solo los que admiten datos existentes; los demás se nombran como omitidos, nunca como ejecutados. Si
 * se omite uno pedido por ruta (`explicit`), el paso falla.
 * @param {string[]} files
 * @param {{ freshReset: boolean, explicit?: string[], tolerant?: Set<string> }} options
 */
export function pgtapStep(files, { freshReset, explicit = [], tolerant = PGTAP_TOLERATES_EXISTING_DATA }) {
  if (freshReset) return { run: files, omitted: [], failed: false };
  const reason = "necesita una base recién reiniciada y en esta sesión no hubo reinicio (el esquema ya coincidía): usa --schema=reset, o queda para CI";
  const omitted = files.filter((file) => !tolerant.has(file)).map((file) => ({ file, reason }));
  return { run: files.filter((file) => tolerant.has(file)), omitted, failed: omitted.some(({ file }) => explicit.includes(file)) };
}

/**
 * F150-5: el plan efectivo, paso por paso, con sus archivos y filtros (no solo las etiquetas), para imprimirlo antes
 * de empezar. `e2ePlan` es el plan de Playwright ya con los workers.
 */
export function describePlan(plan, e2ePlan) {
  const scope = plan.mode === "scope";
  const reset = !scope ? "siempre (secuencia completa)" : !plan.schema ? "no (sin --schema)" : plan.schema === "reset" ? "forzado (--schema=reset)" : "solo si las versiones cargadas no son las de la rama (P4); si no hay reinicio, solo corren los pgTAP que admiten datos existentes";
  const pgtap = !scope ? "todos los archivos de supabase/tests" : !plan.schema ? "no (sin --schema)" : plan.pgtap.join(", ") || "ninguno en el alcance";
  const integration = !scope ? `todo el proyecto (${INTEGRATION_PROJECTS.slice(0, -1).join(", ")} e ${INTEGRATION_PROJECTS.at(-1)})` : plan.integration.join(", ") || "ninguna en el alcance";
  const lines = [
    "  verify: lint, typecheck, unidad y componentes",
    `  reinicio: ${reset}`,
    "  inventario: estricto, contra el candidato capturado al tomar el candado, antes de las pruebas y al cierre",
    `  pgTAP: ${pgtap}`,
    `  integración: ${integration}`,
  ];
  if (!e2ePlan) lines.push("  E2E y axe: ninguno en el alcance");
  else for (const step of e2ePlan) {
    const index = step.args.indexOf("--reporter=list");
    const extra = index >= 0 ? step.args.slice(index + 1) : step.args;
    const hasFiles = extra.some((arg) => /\.(e2e|a11y|capture)\.ts$/.test(arg));
    lines.push(`  ${step.label}: ${hasFiles ? "" : `todo el proyecto ${step.project}; `}${extra.join(" ")}`);
  }
  return lines;
}

/** Motivo para omitir un paso en este plan, o undefined si corre. */
function skipReason(key, plan) {
  if (plan.mode === "full") return undefined;
  if (key === "reset" && !plan.schema) return "sin --schema no se reinicia (P4)";
  if (key === "testDb") return !plan.schema ? "sin --schema no corre pgTAP" : plan.pgtap.length ? undefined : "el alcance no tiene pruebas pgTAP";
  if (key === "integration" && !plan.integration.length) return "sin integración en el alcance";
  if (key === "e2e" && !plan.e2eArgs) return "sin E2E ni axe en el alcance";
  return undefined;
}

/** Nombre de un paso en este plan, el mismo en la tabla del resumen: con --scope no hay «después del reinicio». */
export function stepName(key, plan = FULL) {
  const name = ORDER.find(([candidate]) => candidate === key)?.[2];
  if (!name) throw new Error(`session:dev: paso desconocido ${key}`);
  return plan.mode === "scope" ? name.replace("e2e:dev completo", "e2e:dev dirigido").replace(" después del reinicio", " antes de las pruebas") : name;
}

/**
 * @param {Record<string, () => Promise<number | { skip: string }>>} run
 * @param {ReturnType<typeof planSession>} [plan]
 * @returns {{ key: string, kind: "blocking" | "check" | "final", name: string, run: () => Promise<number | { skip: string }>, skip?: string }[]}
 */
export function sessionSteps(run, plan = FULL) {
  return ORDER.map(([key, kind]) => {
    if (typeof run[key] !== "function") throw new Error(`session:dev: falta el paso ${key}`);
    const skip = skipReason(key, plan);
    return { key, kind, name: stepName(key, plan), run: run[key], ...(skip ? { skip } : {}) };
  });
}

/**
 * Corre los pasos en orden dentro de una sesión ya abierta (el candado ya tomado), con las reglas de F150-1. Un paso
 * que lanza cuenta como fallido, con su mensaje. Devuelve 1 si algo falló, se omitió por una precondición o se canceló.
 * `onNotRun` avisa, en su lugar de la secuencia, de cada paso que no corrió o que lanzó, para que la tabla del resumen
 * conserve el orden. Un paso que decide en marcha que no tiene nada que correr devuelve `{ skip: motivo }` y queda
 * como omitido, nunca como pasado (F150-4).
 * @param {{ cancelled: () => boolean }} session
 * @param {{ kind: string, name: string, run: () => Promise<number | { skip: string }>, skip?: string }[]} steps
 * @param {{ onNotRun?: (name: string, status: string) => void }} [options]
 */
export async function runSequence(session, steps, { onNotRun = () => {} } = {}) {
  const results = [];
  const notRun = (name, status) => { results.push({ name, status }); onNotRun(name, status); };
  let failed = false;
  let blockedBy = null;
  for (const { kind, name, run, skip } of steps) {
    if (session.cancelled()) { notRun(name, "no empezó: cancelado"); failed = true; continue; }
    if (skip) { notRun(name, `omitido: ${skip}`); continue; }
    if (blockedBy && kind !== "final") { notRun(name, `no empezó: falló la precondición «${blockedBy}»`); continue; }
    let status;
    try {
      const outcome = await run();
      status = typeof outcome === "object" && outcome !== null ? `omitido: ${outcome.skip}` : outcome === 0 ? "pasó" : "falló";
    } catch (error) {
      status = `falló: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (status === "pasó" || status === "falló") results.push({ name, status });
    else notRun(name, status);
    if (status !== "pasó" && !status.startsWith("omitido: ")) { failed = true; if (kind === "blocking") blockedBy = name; }
  }
  return { code: failed || session.cancelled() ? 1 : 0, results };
}

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/**
 * F150-2: el candidato con que corre la sesión, capturado al tomar el candado: HEAD, rama y las migraciones de la rama
 * con la huella SHA-256 de cada archivo (detecta un cambio local con la misma versión).
 * @param {string} root
 * @param {(...args: string[]) => string} git
 */
export function snapshotCandidate(root, git) {
  const dir = join(root, "supabase", "migrations");
  const migrations = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort()
    .map((file) => ({ file, sha256: sha256(readFileSync(join(dir, file))) }));
  return {
    head: git("rev-parse", "HEAD"),
    branch: git("branch", "--show-current") || "(sin rama)",
    migrations,
    fingerprint: sha256(migrations.map(({ file, sha256: hash }) => `${file}:${hash}`).join("\n")),
    takenAt: new Date().toISOString(),
  };
}

/** Lo que cambió en el candidato entre dos capturas; vacío si nada. */
export function candidateChanges(start, now) {
  const changes = [];
  if (start.head !== now.head) changes.push(`HEAD cambió de ${start.head} a ${now.head}`);
  if (start.branch !== now.branch) changes.push(`la rama cambió de ${start.branch} a ${now.branch}`);
  const before = new Map(start.migrations.map(({ file, sha256: hash }) => [file, hash]));
  const after = new Map(now.migrations.map(({ file, sha256: hash }) => [file, hash]));
  for (const [file, hash] of before) {
    if (!after.has(file)) changes.push(`desapareció ${file}`);
    else if (after.get(file) !== hash) changes.push(`cambió el contenido de ${file}`);
  }
  for (const file of after.keys()) if (!before.has(file)) changes.push(`apareció ${file}`);
  return changes;
}

/**
 * Compara por versión, de forma estricta, las migraciones del candidato (`<versión>_<nombre>.sql`) con las versiones
 * aplicadas en la base (`supabase_migrations.schema_migrations`): una base adelantada o atrasada no coincide.
 * @param {string[]} files
 * @param {string[]} applied
 */
export function compareMigrations(files, applied) {
  const branch = [...new Set(files.filter((name) => name.endsWith(".sql")).map((name) => name.split("_")[0]))].sort();
  const database = [...new Set(applied.map((version) => version.trim()).filter(Boolean))].sort();
  const onlyBranch = branch.filter((version) => !database.includes(version));
  const onlyDatabase = database.filter((version) => !branch.includes(version));
  return { equal: !onlyBranch.length && !onlyDatabase.length, count: database.length, first: database[0], last: database.at(-1), onlyBranch, onlyDatabase };
}

/** Variables de conexión que verify nunca recibe (F150-3): las de juntia-dev, las de la app y las de libpq. */
const CONNECTION = /^(JUNTIA_DEV_.*|NEXT_PUBLIC_SUPABASE_.*|API_URL|DB_URL|SECRET_KEY|PUBLISHABLE_KEY|JUNTIA_TEST_TARGET|SITE_URL|SUPABASE_.*|DATABASE_URL|PG[A-Z0-9_]+)$/i;

/** F150-3: el entorno de verify, sin ninguna variable de conexión heredada; conserva PATH, npm_execpath y el resto. */
export function verifyEnv(env) {
  return Object.fromEntries(Object.entries(env).filter(([name, value]) => value !== undefined && !CONNECTION.test(name)));
}
