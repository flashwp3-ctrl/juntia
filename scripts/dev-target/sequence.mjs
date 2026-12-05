// Decisión 18, 5 de diciembre de 2026: el candado de juntia-dev se tomaba por comando y dos sesiones se intercalaron
// entre el reset de una y el e2e de la otra; una corrida terminó sobre un esquema que no era el de su rama.
// `npm run session:dev` toma el candado UNA vez (runInSession, session.mjs) y corre aquí, en orden, toda la secuencia
// de una sesión. Entre pasos el candado sigue tomado; con Ctrl+C o SIGTERM no empieza ningún paso más y session.mjs lo
// suelta cuando ya no queda ningún proceso, como en los demás comandos.

/** Orden de la secuencia. `run` tiene una función por clave, que devuelve el código de salida del paso. */
const ORDER = [
  ["verify", "verify (lint, typecheck, unidad y componentes)"],
  ["reset", "db:dev:reset (migraciones de la rama + supabase/seed.sql)"],
  ["inventoryStart", "inventario de migraciones después del reinicio"],
  ["testDb", "pgTAP (supabase/tests)"],
  ["integration", "integración de servidor"],
  ["e2e", "e2e:dev completo"],
  ["inventoryEnd", "inventario de migraciones al final, antes de soltar el candado"],
];

/**
 * @param {Record<string, () => Promise<number>>} run
 * @returns {{ key: string, name: string, run: () => Promise<number> }[]}
 */
export function sessionSteps(run) {
  return ORDER.map(([key, name]) => {
    if (typeof run[key] !== "function") throw new Error(`session:dev: falta el paso ${key}`);
    return { key, name, run: run[key] };
  });
}

/**
 * Corre los pasos en orden dentro de una sesión ya abierta (el candado ya tomado). Se detiene en el primer fallo, y
 * con una cancelación en curso no empieza ningún paso más. Los errores se propagan: runInSession cierra la sesión.
 * @param {{ cancelled: () => boolean }} session
 * @param {{ name: string, run: () => Promise<number> }[]} steps
 */
export async function runSequence(session, steps) {
  const results = [];
  let code = 0;
  for (const { name, run } of steps) {
    if (session.cancelled()) { results.push({ name, status: "no empezó: cancelado" }); code ||= 1; continue; }
    if (code) { results.push({ name, status: "no empezó: falló un paso anterior" }); continue; }
    const stepCode = await run();
    results.push({ name, status: stepCode === 0 ? "pasó" : "falló" });
    code = stepCode === 0 && session.cancelled() ? 1 : stepCode;
  }
  return { code, results };
}

/**
 * Compara por versión las migraciones de la rama (`supabase/migrations/*.sql`, `<versión>_<nombre>.sql`) con las
 * versiones aplicadas en la base (`supabase_migrations.schema_migrations`).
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
