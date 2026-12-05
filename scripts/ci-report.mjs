// ADR-011 §10, C4 (enmienda del 5 de diciembre de 2026): el informe ligero de cada job de pruebas. Sale de los resultados de
// Playwright y de Vitest, de la salida de pg_prove y del resumen de tiempos de scripts/ci.mjs, pero NUNCA copia el JUnit ni
// el JSON tal cual: es un archivo reducido con una LISTA CERRADA de campos (REPORT_FIELDS, TEST_FIELDS, COMMAND_FIELDS).
// Los mensajes de error, las pilas, la salida estándar, los adjuntos y cualquier valor de entorno no entran: pueden llevar
// claves o datos. El detalle de un fallo está en los artefactos de fallo (`test-results/`, 3 días) y en el log del job.
// Los JSON crudos quedan en RAW_DIR (`$RUNNER_TEMP/juntia-raw`), que NUNCA se sube; el informe va a REPORT_DIR
// (`$RUNNER_TEMP/informe`), que sube siempre con 7 días. tests/ci-report.test.ts y tests/ci-workflow.test.ts (C6) lo
// comprueban. El mismo informe es la fuente del agregador `gate-completo` (scripts/ci-gate.mjs, C1.7).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

/** @typedef {Record<string, string | undefined>} Env */

/** Carpeta de los resultados crudos de cada comando: nunca se publica (C4, punto 1; C6, punto 3). @param {Env} [env] */
export const rawDir = (env = process.env) => join(env.RUNNER_TEMP ?? tmpdir(), "juntia-raw");
/** Carpeta del informe reducido: la única que sube el artefacto `informe-<job>` (C6, lista cerrada de rutas). @param {Env} [env] */
export const reportDir = (env = process.env) => join(env.RUNNER_TEMP ?? tmpdir(), "informe");

/** La lista cerrada de campos (ADR-011 §10, C4, punto 1, y C1, punto 7 para `merge`). Nada fuera de ella entra al informe. */
export const REPORT_FIELDS = ["schema", "mode", "head", "base", "merge", "job", "jobSeconds", "commands", "tests"];
export const COMMAND_FIELDS = ["command", "status", "seconds"];
export const TEST_FIELDS = ["suite", "file", "name", "status", "attempt", "seconds"];
export const SCHEMA = "juntia-ci-informe/1";

/** Los comandos con resultados por prueba y su lector. La suite del informe es el nombre del comando. */
export const VITEST_COMMANDS = ["test:unit", "test:components", "test:integration"];
export const PLAYWRIGHT_COMMANDS = ["test:e2e:smoke", "test:a11y"];
export const TAP_COMMANDS = ["test:db"];
/**
 * El archivo crudo de un comando dentro de RAW_DIR (los dos puntos no van en un nombre de archivo de Windows).
 * @param {string} command
 * @param {Env} [env]
 */
export const rawFile = (command, env = process.env) => join(rawDir(env), `${command.replace(/:/g, "-")}.json`);

const seconds = (ms) => Math.round((Number(ms) || 0) / 10) / 100;
/** Ruta relativa al repositorio, con barras normales: nunca la ruta absoluta del runner. */
export function repoPath(file, root = process.cwd()) {
  const normalized = String(file ?? "").replace(/\\/g, "/");
  const base = String(root).replace(/\\/g, "/").replace(/\/$/, "");
  return normalized.startsWith(`${base}/`) ? normalized.slice(base.length + 1) : normalized.replace(/^\.\//, "");
}

/** Vitest `--reporter=json` (formato compatible con Jest): solo archivo, nombre, estado y duración de cada prueba. */
export function reduceVitest(raw, suite, root = process.cwd()) {
  const status = { passed: "passed", failed: "failed", skipped: "skipped", pending: "skipped", todo: "skipped", disabled: "skipped" };
  return (raw?.testResults ?? []).flatMap((file) => (file.assertionResults ?? []).map((test) => ({
    suite,
    file: repoPath(file.name, root),
    name: [...(test.ancestorTitles ?? []), test.title].filter(Boolean).join(" › "),
    status: status[test.status] ?? "failed",
    attempt: 1,
    seconds: seconds(test.duration),
  })));
}

/**
 * Playwright `--reporter=json`. `expected` → pasó, `unexpected` → falló, `flaky` → intermitente (pasó solo en el reintento,
 * C4, punto 2), `skipped` → omitida. El intento es el número de ejecuciones (1 sin reintento).
 */
export function reducePlaywright(raw, suite, root = process.cwd()) {
  const status = { expected: "passed", unexpected: "failed", flaky: "flaky", skipped: "skipped" };
  const testDirs = (raw?.config?.projects ?? []).map((project) => repoPath(project.testDir, root)).filter(Boolean);
  const out = [];
  const walk = (node, titles, file) => {
    const here = node.file ?? file;
    for (const spec of node.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const results = test.results ?? [];
        const path = repoPath(spec.file ?? here, root);
        // El JSON da el archivo relativo a testDir del proyecto: se antepone si no es ya una ruta del repositorio.
        const dir = testDirs.find((candidate) => !path.startsWith(`${candidate}/`) && existsSync(join(root, candidate, path)));
        out.push({
          suite,
          file: dir ? `${dir}/${path}` : path,
          name: [...titles, spec.title].filter(Boolean).join(" › "),
          status: status[test.status] ?? "failed",
          attempt: Math.max(1, results.length),
          seconds: seconds(results.reduce((sum, result) => sum + (Number(result.duration) || 0), 0)),
        });
      }
    }
    // Los `describe` anidados suman su título; el título del suite de archivo (su ruta) no entra en el nombre.
    for (const child of node.suites ?? []) walk(child, [...titles, child.title], here);
  };
  for (const top of raw?.suites ?? []) walk(top, [], top.file);
  return out;
}

/**
 * pg_prove (`supabase test db`): una línea por archivo, «<ruta>/supabase/tests/x.sql ...... ok» (run 47471212889), y el
 * resumen «Result: PASS». Solo se guardan el archivo y su estado; nunca la salida de las aserciones.
 */
export function reduceTap(output, suite = "test:db") {
  const tests = [];
  for (const line of String(output ?? "").split(/\r?\n/)) {
    const match = /(?:^|\s)(\S*supabase\/tests\/[^\s/]+\.sql)\s+\.+\s+(ok|skipped|Failed|Dubious|Parse errors)\b/.exec(line.replace(/\\/g, "/"));
    if (!match) continue;
    const file = match[1].slice(match[1].indexOf("supabase/tests/"));
    tests.push({ suite, file, name: file.slice("supabase/tests/".length), status: match[2] === "ok" ? "passed" : match[2] === "skipped" ? "skipped" : "failed", attempt: 1, seconds: 0 });
  }
  return tests;
}

/** El commit que se probó de verdad y sus padres. En un `pull_request`, Actions prueba el merge sintético: padres [base, HEAD]. */
export function testedCommit(git = (args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })) {
  try {
    const merge = git(["rev-parse", "HEAD"]).trim();
    // `cat-file` conserva los padres aunque el clon sea superficial (fetch-depth 1), donde `%P` sale vacío.
    const parents = git(["cat-file", "commit", "HEAD"]).split("\n").filter((line) => line.startsWith("parent ")).map((line) => line.slice(7).trim());
    return { merge, parents };
  } catch {
    return { merge: "", parents: [] };
  }
}

/**
 * HEAD y base QUE SE PROBARON (C1, punto 7): con dos padres, el merge sintético de Actions, base = primer padre y
 * HEAD = segundo; con uno o ninguno (lanzamiento a mano), HEAD = el commit y sin base. El agregador los compara con los
 * del evento.
 */
export function declared({ merge, parents }) {
  return parents.length === 2 ? { head: parents[1], base: parents[0], merge } : { head: merge, base: "", merge };
}

/** Elige solo los campos de la lista cerrada, en su orden. */
const pick = (object, fields) => Object.fromEntries(fields.map((field) => [field, object[field]]));

/**
 * El informe reducido de un job. `rows`: el JSONL de tiempos de scripts/ci.mjs. `readRaw(command)`: el JSON crudo de un
 * comando o `null`. `tap(command)`: la salida de pg_prove guardada por ci.mjs, o `""`.
 */
export function buildReport({ mode, job, jobSeconds, commit, rows, readRaw, readTap, root = process.cwd() }) {
  const commands = rows.filter((row) => row.command).map((row) => pick({ command: row.command, status: row.status === 0 ? "passed" : "failed", seconds: Math.round(Number(row.seconds) * 100) / 100 }, COMMAND_FIELDS));
  const tests = [];
  for (const { command } of commands) {
    if (VITEST_COMMANDS.includes(command)) tests.push(...reduceVitest(readRaw(command), command, root));
    else if (PLAYWRIGHT_COMMANDS.includes(command)) tests.push(...reducePlaywright(readRaw(command), command, root));
    else if (TAP_COMMANDS.includes(command)) tests.push(...reduceTap(readTap(command), command));
  }
  const { head, base, merge } = declared(commit);
  return pick({ schema: SCHEMA, mode, head, base, merge, job, jobSeconds: Math.round(jobSeconds * 100) / 100, commands, tests: tests.map((test) => pick(test, TEST_FIELDS)) }, REPORT_FIELDS);
}

/**
 * Lee el JSON crudo de un comando; un archivo ausente o roto es `null` (el agregador lo verá como cero pruebas).
 * @param {string} command
 * @param {Env} [env]
 */
export function readRawFile(command, env = process.env) {
  const path = rawFile(command, env);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

/** La salida de pg_prove que guardó ci.mjs (solo las líneas de archivo y de resultado, nunca las aserciones). */
/** @param {string} command @param {Env} [env] */
export const tapFile = (command, env = process.env) => join(rawDir(env), `${command.replace(/:/g, "-")}.tap.txt`);
/** @param {string} command @param {Env} [env] */
export function readTapFile(command, env = process.env) {
  const path = tapFile(command, env);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

/** Recuento por estado y la lista de intermitentes, para el resumen del job (C4, punto 2). */
export function counts(tests) {
  const by = { passed: 0, failed: 0, flaky: 0, skipped: 0 };
  for (const test of tests) by[test.status] = (by[test.status] ?? 0) + 1;
  return { ...by, total: tests.length, flakyTests: tests.filter((test) => test.status === "flaky") };
}

/**
 * Las líneas del resumen del job: modo, HEAD y base, recuentos e intermitentes por nombre. F152-4: pg_prove informa por
 * archivo, no por aserción, así que sus entradas se cuentan aparte, como archivos, y nunca se suman a las pruebas.
 */
export function summaryLines(report) {
  const c = counts(report.tests.filter((test) => !TAP_COMMANDS.includes(test.suite)));
  const tap = counts(report.tests.filter((test) => TAP_COMMANDS.includes(test.suite)));
  return [
    `**Modo:** \`${report.mode}\` · **HEAD probado:** \`${report.head || "—"}\` · **base:** \`${report.base || "—"}\` · **commit evaluado:** \`${report.merge || "—"}\``,
    "",
    `Pruebas: ${c.passed} pasaron, ${c.failed} fallaron, ${c.flaky} intermitentes, ${c.skipped} omitidas (${c.total} en total). Informe reducido: artefacto \`informe-${report.job}\` (7 días).`,
    ...(tap.total ? ["", `pgTAP (por archivo, no por aserción): ${tap.passed} archivos pasaron, ${tap.failed} fallaron, ${tap.skipped} omitidos (${tap.total} archivos).`] : []),
    ...(c.flaky ? ["", `**Intermitentes (pasaron solo en el reintento; cuarentena de docs/TESTING.md §8): ${c.flaky}**`, ...c.flakyTests.map((test) => `- \`${test.file}\` › ${test.name}`)] : []),
  ];
}
