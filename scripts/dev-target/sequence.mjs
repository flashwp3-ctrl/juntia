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
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

/**
 * @param {Record<string, () => Promise<number>>} run
 * @returns {{ key: string, kind: "blocking" | "check" | "final", name: string, run: () => Promise<number> }[]}
 */
export function sessionSteps(run) {
  return ORDER.map(([key, kind, name]) => {
    if (typeof run[key] !== "function") throw new Error(`session:dev: falta el paso ${key}`);
    return { key, kind, name, run: run[key] };
  });
}

/**
 * Corre los pasos en orden dentro de una sesión ya abierta (el candado ya tomado), con las reglas de F150-1. Un paso
 * que lanza cuenta como fallido, con su mensaje. Devuelve 1 si algo falló, se omitió por una precondición o se canceló.
 * @param {{ cancelled: () => boolean }} session
 * @param {{ kind: string, name: string, run: () => Promise<number> }[]} steps
 */
export async function runSequence(session, steps) {
  const results = [];
  let failed = false;
  let blockedBy = null;
  for (const { kind, name, run } of steps) {
    if (session.cancelled()) { results.push({ name, status: "no empezó: cancelado" }); failed = true; continue; }
    if (blockedBy && kind !== "final") { results.push({ name, status: `no empezó: falló la precondición «${blockedBy}»` }); continue; }
    let status;
    try {
      status = (await run()) === 0 ? "pasó" : "falló";
    } catch (error) {
      status = `falló: ${error instanceof Error ? error.message : String(error)}`;
    }
    results.push({ name, status });
    if (status !== "pasó") { failed = true; if (kind === "blocking") blockedBy = name; }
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
