// ADR-011 §10, C2, punto 7 (revisión del PR #151, F151-2): en un BORRADOR, los jobs de base de datos corren si el diff respecto
// de la base toca algo de lo que dependen sus capas (pgTAP, integración de servidor, tipos generados y ensayo de
// restauración). Desde C3 son tres jobs, `db-sql`, `db-integration` y `restore-drill`, y esta única decisión (`db`) vale para
// los tres: corren juntos o no corre ninguno. En el gate completo (C1) no hay selector: corren siempre. Reglas:
//   1. la lista mínima del ADR (RULES);
//   2. lo que importan `tests/integration/**` y el ensayo de restauración, que sale de una guardia de imports:
//      tests/db-select.test.ts recorre esos imports y falla, diciendo qué archivo falta, si alguno no hace correr `db`;
//   3. si el diff no se puede calcular, o el selector falla, `db` corre.
// La lista solo puede ampliarse sin decisión nueva, nunca recortarse.
// Uso en CI: `node scripts/db-select.mjs --base <sha>` escribe `run=true|false` en $GITHUB_OUTPUT y el motivo en
// $GITHUB_STEP_SUMMARY. Si el selector se cae antes de escribir, la salida queda vacía y los `db-*` corren (`!= 'false'` en ci.yml).
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** La lista del ADR (C2, punto 7) y lo que la guardia de imports añadió. */
export const RULES = [
  // Base de datos: migraciones, pgTAP, semillas y supabase/config.toml.
  /^supabase\//,
  // Integración de servidor y sus soportes (siembra, restauración corrupta, usuarios del ensayo).
  /^tests\/integration\//, /^tests\/support\//,
  // Adaptadores de base de datos.
  /^src\/lib\/db\//, /^src\/lib\/supabase\//,
  // Copia y restauración, y el chequeo de tipos generados.
  /^scripts\/backup[^/]*\.sh$/, /^scripts\/restore[^/]*$/, /^scripts\/order-restore-data\.mjs$/, /^scripts\/restore-diagnostics\.mjs$/,
  /^scripts\/pg-tools\.sh$/, /^scripts\/check-db-types\.mjs$/,
  // Lo que configura esas capas y el propio CI (incluidos el informe, el agregador y este selector).
  /^package(?:-lock)?\.json$/, /^vitest\.config\.mts$/, /^vitest\.setup\.ts$/, /^scripts\/ci(?:-[a-z]+)?\.mjs$/, /^scripts\/db-select\.mjs$/,
  /^\.github\/workflows\//,
  // Guardia de imports (tests/db-select.test.ts, 5 dic 2026): lo que importan la integración y el ensayo fuera de la lista
  // del ADR. Por prudencia, `src/domain/**` también: alimenta la capa de datos aunque hoy la integración no lo importe
  // directamente.
  /^scripts\/account-deletion\//, /^scripts\/app-port\.mjs$/, /^scripts\/dev-target\//,
  /^src\/app\/api\/export\/route\.ts$/, /^src\/features\/auth\/(?:confirm|recovery-session)\.ts$/,
  /^src\/features\/expenses\/goal-funding\/funded-context\.ts$/, /^src\/features\/outings\/(?:model|load|picker-load)\.ts$/,
  // tests/integration/recurrences-confirm-amount.test.ts confirma con el reparto que arma la app (F157-1).
  /^src\/features\/recurrences\/occurrence-split\.ts$/,
  // 011 PR B: tests/integration/cash-flow-actions.test.ts recorre la Server Action de Flujo y su lectura del resultado.
  /^src\/features\/cash-flow\/(?:actions|outcome)\.ts$/,
  /^src\/lib\/copy\/es\.ts$/,
  /^tests\/fixtures\//, /^src\/domain\//,
  // 008 PR A · T003 (M-8; FR-092): la Distribución mensual. Ya las cubre /^supabase\// de arriba; se nombran para que la
  // prueba fije un caso por patrón y un recorte futuro de la regla general no las deje fuera.
  /^supabase\/(?:migrations|tests)\/[^/]*_distribution[^/]*\.sql$/, /^supabase\/tests\/17[^/]*\.test\.sql$/,
  /^supabase\/restore\/distribution-[^/]*\.sql$/,
];

const normalize = (path) => String(path).trim().replace(/\\/g, "/").replace(/^\.\//, "");

/** ¿Este archivo hace correr `db`? */
export const touchesDb = (path) => RULES.some((rule) => rule.test(normalize(path)));

/** `changed === null`: el diff no se pudo calcular (regla 3). */
export function selectDb(changed) {
  if (changed === null) return { run: true, reasons: ["Corre: no se pudo calcular el diff respecto de la base (regla 3)."] };
  const hits = changed.map(normalize).filter(Boolean).filter(touchesDb);
  if (hits.length) return { run: true, reasons: [`Corre: el PR toca ${hits.length} archivos de los que dependen sus capas: ${hits.slice(0, 5).join(", ")}${hits.length > 5 ? ` y ${hits.length - 5} más` : ""}.`] };
  return { run: false, reasons: ["No corre en este borrador: el PR no toca nada de lo que dependen pgTAP, la integración, los tipos ni el ensayo de restauración. El gate completo (C1) lo corre siempre."] };
}

/** Archivos cambiados respecto de la base, o `null` si no hay base o git falla. */
export function changedFiles(base, git = (args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })) {
  if (!base) return null;
  try {
    return git(["diff", "--name-only", `${base}...HEAD`]).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  } catch {
    return null;
  }
}

function main(argv) {
  const index = argv.indexOf("--base");
  const base = index >= 0 ? argv[index + 1] ?? "" : "";
  let result;
  try {
    result = selectDb(changedFiles(base));
  } catch {
    result = { run: true, reasons: ["Corre: el selector falló (regla 3)."] };
  }
  const text = ["### Jobs `db-sql`, `db-integration` y `restore-drill` en el borrador (ADR-011 §10, C2, punto 7, y C3)", "", ...result.reasons.map((reason) => `- ${reason}`), ""].join("\n");
  process.stderr.write(`${text}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run=${result.run}\n`);
  process.stdout.write(`${result.run}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv.slice(2));
