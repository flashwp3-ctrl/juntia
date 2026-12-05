// ADR-011 §10, C1 (enmienda del 5 de diciembre de 2026): el agregador `gate-completo`. Corre en el último job del gate, con
// `if: always()`, solo en un PR que no es borrador, y termina en verde SOLO si:
//   - el run es `full` (C1, punto 5);
//   - cada job obligatorio terminó en `success` (`skipped` y `cancelled` cuentan como fallo; C1, punto 6);
//   - cada control obligatorio CORRIÓ DE VERDAD (C1, punto 7): su comando aparece en el informe reducido de su job (C4), con
//     estado «pasó», y, si es una suite, con al menos una prueba ejecutada, ninguna fallida y, donde la suite es por archivo,
//     todos los archivos que existen en el commit. Un `if` que salta un paso, un selector que en `full` elige menos o una
//     suite con cero pruebas dejan el gate en rojo aunque su job esté en verde;
//   - el HEAD, la base y el commit evaluado de cada informe coinciden con los del evento: el commit que Actions probó es el
//     merge sintético cuyo segundo padre es el HEAD del PR y cuyo primer padre es la base (C1, punto 7).
// El HEAD es el último del PR porque el check queda en ese commit y `cancel-in-progress` cancela el run de un HEAD anterior,
// que entonces termina `cancelled` y nunca acredita. tests/ci-gate.test.ts prueba cada caso.
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { counts } from "./ci-report.mjs";

/** Los jobs del gate (ADR-011 §10, C1, punto 2). */
export const GATE_JOBS = ["app", "db", "e2e", "a11y-session"];

/**
 * Los controles obligatorios de cada job en modo `full`. `tests`: es una suite y debe ejecutar al menos una prueba.
 * `files`: qué archivos del commit deben aparecer, todos, en el informe (`e2e`, `a11y`, `pgtap`).
 */
export const MANDATORY = {
  app: [
    { command: "lint" }, { command: "typecheck" },
    { command: "test:unit", tests: true }, { command: "test:components", tests: true },
    { command: "build" },
    { command: "test:a11y", tests: true },
    { command: "check:internal-surface" }, { command: "check:theme-script" },
  ],
  db: [
    { command: "test:db", tests: true, files: "pgtap" },
    { command: "test:integration", tests: true },
    { command: "db:types:check" },
    { command: "db:restore-drill" },
  ],
  e2e: [{ command: "test:e2e:smoke", tests: true, files: "e2e" }],
  "a11y-session": [{ command: "test:a11y", tests: true, files: "a11y" }],
};

const STATE = { success: "pasó", failure: "falló", cancelled: "cancelado", skipped: "omitido" };

/** Los archivos que cada suite por archivo debe cubrir, leídos del commit evaluado. */
export function expectedFiles(root = process.cwd()) {
  const walk = (dir, match) => {
    const absolute = join(root, dir);
    if (!existsSync(absolute)) return [];
    return readdirSync(absolute, { recursive: true }).map(String).map((file) => relative(root, join(absolute, file)).replace(/\\/g, "/")).filter((file) => match.test(file)).sort();
  };
  return { e2e: walk("tests/e2e", /\.e2e\.ts$/), a11y: walk("tests/a11y", /\.a11y\.ts$/), pgtap: walk("supabase/tests", /^supabase\/tests\/[^/]+\.sql$/) };
}

/**
 * La acreditación. `needs`: `toJSON(needs)` de Actions. `event`: modo, HEAD y base del evento y `GITHUB_SHA` (el merge
 * sintético). `reports`: el informe reducido de cada job. `files`: lo de `expectedFiles`.
 * @returns {{ ok: boolean, rows: { job: string, control: string, state: string, detail: string }[], problems: string[] }}
 */
export function accredit({ needs, event, reports, files }) {
  const rows = [];
  const problems = [];
  const fail = (job, control, state, detail) => { rows.push({ job, control, state, detail }); problems.push(`${job} · ${control}: ${state}${detail ? ` (${detail})` : ""}`); };
  if (event.mode !== "full") problems.push(`el run es \`${event.mode || "—"}\`, no \`full\`: un run parcial nunca acredita C1`);
  if (!event.head || !event.sha) problems.push("el evento no trae el HEAD del PR o el commit evaluado");
  for (const job of GATE_JOBS) {
    const result = needs?.[job]?.result;
    if (result !== "success") fail(job, "job", STATE[result] ?? "no corrió", "un job que no termina en success no acredita, aunque el run figure en verde");
    const report = reports[job];
    if (!report) { fail(job, "informe", "no está", "sin informe reducido no hay prueba de que los controles corrieran"); continue; }
    if (report.mode !== "full") fail(job, "modo", `\`${report.mode}\``, "el job no corrió en modo full");
    if (report.head !== event.head) fail(job, "HEAD", "no coincide", `probado ${report.head || "—"}, PR ${event.head}`);
    if (report.base !== event.base) fail(job, "base", "no coincide", `probada ${report.base || "—"}, evento ${event.base || "—"}`);
    if (report.merge !== event.sha) fail(job, "commit evaluado", "no coincide", `probado ${report.merge || "—"}, Actions ${event.sha}`);
    for (const control of MANDATORY[job]) {
      const command = report.commands.find((row) => row.command === control.command);
      if (!command) { fail(job, control.command, "no corrió", "el paso no llegó a ejecutar el comando"); continue; }
      if (command.status !== "passed") { fail(job, control.command, "falló", ""); continue; }
      if (!control.tests) { rows.push({ job, control: control.command, state: "pasó", detail: `${command.seconds} s` }); continue; }
      const tests = report.tests.filter((test) => test.suite === control.command);
      const c = counts(tests);
      const executed = c.passed + c.flaky;
      if (c.failed) { fail(job, control.command, "falló", `${c.failed} pruebas fallidas`); continue; }
      if (executed === 0) { fail(job, control.command, "0 pruebas", "una suite sin pruebas ejecutadas no acredita"); continue; }
      const wanted = control.files ? files[control.files] ?? [] : [];
      if (control.files && wanted.length === 0) { fail(job, control.command, "sin archivos esperados", `no se encontró ningún archivo de ${control.files} en el commit`); continue; }
      const missing = wanted.filter((file) => !tests.some((test) => test.file === file));
      if (missing.length) { fail(job, control.command, "corrió menos", `faltan ${missing.length}: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? "…" : ""}`); continue; }
      rows.push({ job, control: control.command, state: "pasó", detail: `${executed} pruebas${c.flaky ? `, ${c.flaky} intermitentes` : ""}${c.skipped ? `, ${c.skipped} omitidas` : ""}${control.files ? `, ${wanted.length} archivos` : ""}` });
    }
  }
  return { ok: problems.length === 0, rows, problems };
}

/** El resumen del run: modo, HEAD y base al principio, y la tabla de cada control obligatorio con su estado real. */
export function summary(event, result) {
  return [
    "## Gate completo (ADR-011 §10, C1)",
    "",
    `**Modo:** \`${event.mode || "—"}\` · **HEAD:** \`${event.head || "—"}\` · **base:** \`${event.base || "—"}\` · **commit evaluado (merge sintético):** \`${event.sha || "—"}\``,
    "",
    result.ok ? "**Acredita C1:** todos los controles obligatorios corrieron y pasaron sobre este HEAD." : "**NO acredita C1.**",
    "",
    "| Job | Control | Estado | Detalle |",
    "| --- | --- | --- | --- |",
    ...result.rows.map((row) => `| ${row.job} | ${row.control} | ${row.state} | ${row.detail} |`),
    ...(result.problems.length ? ["", "Motivos:", ...result.problems.map((problem) => `- ${problem}`)] : []),
    "",
  ].join("\n");
}

/** Lee los informes descargados (`informe-<job>/<job>.json`, o planos con `merge-multiple`). */
export function readReports(dir) {
  const reports = {};
  if (!existsSync(dir)) return reports;
  for (const file of readdirSync(dir, { recursive: true }).map(String).filter((name) => name.endsWith(".json"))) {
    try {
      const report = JSON.parse(readFileSync(join(dir, file), "utf8"));
      if (GATE_JOBS.includes(report.job)) reports[report.job] = report;
    } catch {
      // Un informe ilegible es como un informe ausente: no acredita.
    }
  }
  return reports;
}

function main(argv) {
  const index = argv.indexOf("--reports");
  const dir = index >= 0 ? argv[index + 1] ?? "" : "";
  let needs = {};
  try { needs = JSON.parse(process.env.NEEDS_JSON ?? "{}"); } catch { needs = {}; }
  const event = { mode: process.env.JUNTIA_CI_MODE ?? "", head: process.env.EVENT_HEAD ?? "", base: process.env.EVENT_BASE ?? "", sha: process.env.GITHUB_SHA ?? "" };
  const result = accredit({ needs, event, reports: readReports(dir), files: expectedFiles() });
  const text = summary(event, result);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  console.log(text);
  if (!result.ok) {
    console.log(`::error title=gate-completo::No acredita C1: ${result.problems.length} motivos (ver el resumen del job)`);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  if (process.argv[2] === "accredit") main(process.argv.slice(3));
  else { console.error("Usa: node scripts/ci-gate.mjs accredit --reports <carpeta>"); process.exitCode = 1; }
}
