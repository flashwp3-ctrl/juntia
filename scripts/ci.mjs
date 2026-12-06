// Medición de comandos y jobs: ADR-011 §4. Los presupuestos de comando generan avisos. El del job `e2e` (< 660 s desde la
// decisión de los fundadores del 10 nov 2026, antes < 480 s; maestro §15.10, decisiones 19.5 y 21.4) bloquea desde el PR D
// de la 003 (decisión 20.17, Q17; tasks.md T070), salvo en el barrido de accesibilidad a mano (A11Y_LEVEL=sweep), que solo
// tiene el tope duro del job: 12 min desde el 10 nov 2026, antes 10 (docs/TESTING.md §9). Decisión de los fundadores del
// 17 nov 2026: ese job se parte en dos jobs paralelos con Supabase, `e2e` y `a11y-session` (axe con sesión), y cada uno
// conserva el mismo presupuesto, que bloquea igual (`jobBudget`).
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { DB_JOBS, GATE_JOBS } from "./ci-gate.mjs";
import {
  PLAYWRIGHT_COMMANDS, TAP_COMMANDS, VITEST_COMMANDS, buildReport, rawDir, rawFile, readRawFile, readTapFile, reportDir, summaryLines, tapFile,
  testedCommit,
} from "./ci-report.mjs";

const timingFile = join(process.env.RUNNER_TEMP ?? tmpdir(), `juntia-ci-${process.env.GITHUB_JOB ?? "local"}.jsonl`);
const [mode, ...commands] = process.argv.slice(2);
const budgets = { "test:unit": 15, verify: 90, "test:db": 60, "test:e2e:smoke": 180 };

/** Los jobs con Supabase en el runner que tienen el presupuesto de 660 s (decisión de los fundadores del 17 nov 2026). */
export const SUPABASE_JOBS = ["e2e", "a11y-session"];

/**
 * El presupuesto de un job y si bloquea. Maestro §15.10, decisión 19.5 y decisión de los fundadores del 10 nov 2026 (gate del
 * PR #67, run 42849936048): < 660 s (antes 480 s) en los jobs con Supabase; los demás, el < 6 min del gate (ADR-011 §4), que
 * solo avisa. El barrido de accesibilidad a mano (A11Y_LEVEL=sweep) nunca bloquea por presupuesto: solo tiene el tope del job.
 * 005 (contracts/ci.md, «Presupuesto»): el job `release` (laboratorio a mano, no es del gate) avisa a 600 s por tramo y
 * nunca bloquea; su tope duro es el `timeout-minutes` del job. Un tramo que pase de 600 s se parte en dos (F85-7).
 * ADR-011 §10, C3 (decisión de los fundadores del 5 dic 2026): los jobs `db-*` en que se parte `db` conservan su aviso de
 * 360 s, que no bloquea; no pasan a 660 s. Cambiarlo exige una decisión nueva y documentada (§4, cláusula anticliquet).
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ seconds: number, blocking: boolean }}
 */
export function jobBudget(env = process.env) {
  if (env.GITHUB_JOB === "release") return { seconds: 600, blocking: false };
  if (DB_JOBS.includes(env.GITHUB_JOB ?? "")) return { seconds: 360, blocking: false };
  const supabase = SUPABASE_JOBS.includes(env.GITHUB_JOB ?? "");
  return { seconds: supabase ? 660 : 360, blocking: supabase && env.A11Y_LEVEL !== "sweep" };
}

/**
 * Los argumentos de npm para un comando. 004 PR B (T035, F64-5): en el job e2e, las specs que eligió scripts/e2e-select.mjs
 * (`E2E_SPECS`) van detrás de `--`; sin la variable, todas. Los scripts de package.json fijan el proyecto con `--project=e2e`
 * (con `=`): con `--project e2e`, Playwright tomaba los archivos que siguen como más nombres de proyecto (gate del PR #67, run
 * 42847381388). Decisión de los fundadores del 11 nov 2026: igual con `test:a11y` y los archivos a11y del nivel ligero que
 * eligió scripts/a11y-select.mjs (`A11Y_FILES`), hoy en el job `a11y-session`; `test:a11y` también fija `--project=a11y` con `=`. tests/ci-command.test.ts
 * ejecuta este mismo comando con `--list`.
 * @param {string} command
 * @param {Record<string, string | undefined>} [env]
 * @returns {string[]}
 */
export function npmArgs(command, env = process.env) {
  const selected = { "test:e2e:smoke": env.E2E_SPECS, "test:a11y": env.A11Y_FILES }[command];
  const specs = (selected ?? "").split(/\s+/).filter(Boolean);
  if (command === "ci") return ["ci"];
  if (command === "chromium") return ["exec", "--", "playwright", "install", "--with-deps", "--only-shell", "chromium"];
  const report = reporterArgs(command, env);
  return ["run", command, ...(specs.length || report.length ? ["--", ...specs, ...report] : [])];
}

/**
 * ADR-011 §10, C4: solo los jobs del gate, en CI (`JUNTIA_CI_REPORT=1` en ci.yml), escriben resultados y su informe.
 * @param {Record<string, string | undefined>} [env]
 */
export const reporting = (env = process.env) => env.JUNTIA_CI_REPORT === "1" && GATE_JOBS.includes(env.GITHUB_JOB ?? "");

/**
 * C4: los reporteros que dejan el JSON crudo de cada suite en `$RUNNER_TEMP/juntia-raw` (nunca se publica), además de la
 * salida de siempre. Playwright toma la ruta de `PLAYWRIGHT_JSON_OUTPUT_FILE` (`commandEnv`). Fuera del gate, nada.
 * @param {string} command
 * @param {Record<string, string | undefined>} [env]
 */
export function reporterArgs(command, env = process.env) {
  if (!reporting(env)) return [];
  if (VITEST_COMMANDS.includes(command)) return ["--reporter=default", "--reporter=json", `--outputFile.json=${rawFile(command, env)}`];
  if (PLAYWRIGHT_COMMANDS.includes(command)) return ["--reporter=line,json"];
  return [];
}

/**
 * El entorno de un comando: el de siempre y, para Playwright con informe, la ruta de su JSON crudo.
 * @param {string} command
 * @param {Record<string, string | undefined>} [env]
 */
export function commandEnv(command, env = process.env) {
  return reporting(env) && PLAYWRIGHT_COMMANDS.includes(command) ? { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: rawFile(command, env) } : env;
}

/** pg_prove: de su salida, solo las líneas de archivo y el resultado; nunca las aserciones (C4, punto 1). */
export function tapLines(output) {
  const keep = /supabase\/tests\/\S+\.sql\s+\.+\s|^\s*(?:Files=\d+|Result: )/;
  return String(output ?? "").split(/\r?\n/).filter((line) => keep.test(line.split("\\").join("/"))).join("\n");
}

// Importado por una prueba, el módulo no ejecuta nada.
const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? "").href;
if (!isMain) {
  // Sin efectos.
} else if (mode === "run") {
  if (reporting()) mkdirSync(rawDir(), { recursive: true });
  for (const command of commands) {
    const start = Date.now();
    const args = npmArgs(command);
    const result = spawnSync("npm", args, { encoding: "utf8", shell: process.platform === "win32", env: commandEnv(command) });
    process.stdout.write(result.stdout ?? "");
    process.stderr.write(result.stderr ?? "");
    const seconds = (Date.now() - start) / 1000;
    if (reporting() && TAP_COMMANDS.includes(command)) writeFileSync(tapFile(command), tapLines(result.stdout));
    const emptyDomain = command === "test:unit" && /No test files found/.test((result.stdout ?? "") + (result.stderr ?? ""));
    appendFileSync(timingFile, JSON.stringify({ command, seconds, status: result.status ?? 1, emptyDomain }) + "\n");
    if (budgets[command] && seconds >= budgets[command]) console.log(`::warning::${command}: ${seconds.toFixed(2)} s; presupuesto < ${budgets[command]} s`);
    if (result.error || result.status !== 0) { console.error(result.error?.message ?? `Falló ${command}`); process.exitCode = result.status || 1; break; }
  }
} else if (mode === "summary") {
  const rows = existsSync(timingFile) ? readFileSync(timingFile, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
  const lines = ["| Control | Estado | Duración | Presupuesto |", "| --- | --- | --- | --- |"];
  for (const row of rows) lines.push(`| ${row.command} | ${row.status !== 0 ? "falló" : row.emptyDomain ? "0 pruebas — la 001 no tiene dominio financiero" : "pasó"} | ${row.seconds.toFixed(2)} s | ${budgets[row.command] ? `< ${budgets[row.command]} s` : "—"} |`);
  const duration = (Date.now() - Number(process.env.JOB_STARTED_MS)) / 1000;
  const { seconds: budget, blocking } = jobBudget();
  lines.push(`| Job ${process.env.GITHUB_JOB} (incluye instalación) | ${process.env.JOB_STATUS} | ${duration.toFixed(2)} s | < ${budget} s |`);
  if (duration >= budget && blocking) {
    console.log(`::error::Job ${process.env.GITHUB_JOB}: SUPERA EL PRESUPUESTO; ${duration.toFixed(2)} s / < ${budget} s (bloquea desde el cierre de P0-2)`);
    process.exitCode = 1;
  } else if (duration >= budget) console.log(`::warning::Job ${process.env.GITHUB_JOB}: SUPERA EL PRESUPUESTO (aviso); ${duration.toFixed(2)} s / < ${budget} s`);
  if (reporting()) {
    // C4: el informe reducido del job, con su lista cerrada de campos. El agregador gate-completo lo lee (C1, punto 7).
    const mode = process.env.JUNTIA_CI_MODE || "partial";
    const report = buildReport({ mode, job: process.env.GITHUB_JOB, jobSeconds: duration, commit: testedCommit(), rows, readRaw: readRawFile, readTap: readTapFile });
    mkdirSync(reportDir(), { recursive: true });
    writeFileSync(join(reportDir(), `${process.env.GITHUB_JOB}.json`), `${JSON.stringify(report, null, 1)}\n`);
    lines.unshift(...summaryLines(report), "");
  }
  if (process.env.GITHUB_JOB === "app") lines.push("", "| Control | Estado |", "| --- | --- |", "| 3 · Supabase local, migraciones y SQL/RLS | jobs `db-sql`, `db-integration` y `restore-drill` |", "| 4 · E2E de humo | job `e2e` |", "| 5 · axe de los estados con sesión o Auth | job `a11y-session` |");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
  console.log(lines.join("\n"));
} else {
  console.error("Usa run o summary.");
  process.exitCode = 1;
}
