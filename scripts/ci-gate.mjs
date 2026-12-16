// ADR-011 §10, C1 (enmienda del 5 de diciembre de 2026): el agregador `gate-completo`. Corre en el último job del gate, con
// `if: always()`, solo en un PR que no es borrador, y termina en verde SOLO si:
//   - el run es `full` (C1, punto 5);
//   - cada job obligatorio terminó en `success` (`skipped` y `cancelled` cuentan como fallo; C1, punto 6);
//   - cada control obligatorio CORRIÓ DE VERDAD (C1, punto 7): su comando aparece en el informe reducido de su job (C4), con
//     estado «pasó», y, si es una suite, con al menos una prueba ejecutada, ninguna fallida y, en CADA archivo que la suite
//     debe cubrir en el commit, al menos una prueba ejecutada y ninguna fallida (F152-1). Todas las suites son por archivo:
//     e2e, a11y con sesión, pgTAP y los proyectos de Vitest (dominio, componentes, integración, integration-deletion
//     e integration-locks; F152-2), cuyo inventario sale de VITEST_PROJECTS, el espejo de vitest.config.mts. Un `if` que salta un paso, un selector que en `full` elige menos o una
//     suite con cero pruebas dejan el gate en rojo aunque su job esté en verde;
//   - el HEAD, la base y el commit evaluado de cada informe coinciden con los del evento: el commit que Actions probó es el
//     merge sintético cuyo segundo padre es el HEAD del PR y cuyo primer padre es la base (C1, punto 7).
// El HEAD es el último del PR porque el check queda en ese commit y `cancel-in-progress` cancela el run de un HEAD anterior,
// que entonces termina `cancelled` y nunca acredita. tests/ci-gate.test.ts prueba cada caso.
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { counts } from "./ci-report.mjs";

/**
 * Los jobs del gate (ADR-011 §10, C1, punto 2). C3 (5 dic 2026): el antiguo `db` va partido en tres jobs paralelos, cada uno
 * con su Supabase; sus controles son los mismos cuatro de antes, repartidos sin quitar ninguno.
 */
export const GATE_JOBS = ["app", "db-sql", "db-integration", "restore-drill", "e2e", "a11y-session"];

/** Los jobs de base de datos de C3: el aviso de 360 s de `db` y su tope de 10 min valen para cada uno (scripts/ci.mjs). */
export const DB_JOBS = ["db-sql", "db-integration", "restore-drill"];

/**
 * Los controles obligatorios de cada job en modo `full`. `tests`: es una suite y debe ejecutar al menos una prueba.
 * `files`: qué archivos del commit deben aparecer, todos, en el informe, cada uno con al menos una prueba ejecutada y
 * ninguna fallida (`expectedFiles`). `unit`: qué cuenta el informe; pg_prove informa por archivo, no por aserción (F152-4).
 */
export const MANDATORY = {
  app: [
    { command: "lint" }, { command: "typecheck" },
    { command: "test:unit", tests: true, files: "unit" }, { command: "test:components", tests: true, files: "components" },
    { command: "build" },
    { command: "test:a11y", tests: true },
    { command: "check:internal-surface" }, { command: "check:theme-script" },
  ],
  "db-sql": [
    { command: "test:db", tests: true, files: "pgtap", unit: "archivos" },
    { command: "db:types:check" },
  ],
  "db-integration": [{ command: "test:integration", tests: true, files: "integration" }],
  "restore-drill": [{ command: "db:restore-drill" }],
  e2e: [{ command: "test:e2e:smoke", tests: true, files: "e2e" }],
  "a11y-session": [{ command: "test:a11y", tests: true, files: "a11y" }],
};

const STATE = { success: "pasó", failure: "falló", cancelled: "cancelado", skipped: "omitido" };

/**
 * F152-2: el espejo de los proyectos de vitest.config.mts (nombre, include y exclude), para que el agregador sepa qué
 * archivos debe cubrir cada suite de Vitest sin instalar dependencias. tests/ci-gate.test.ts lo compara con la
 * configuración real: un proyecto o un glob que cambie allí y no aquí deja esa prueba en rojo.
 */
export const VITEST_PROJECTS = {
  domain: { include: ["src/domain/**/*.test.ts"], exclude: [] },
  components: { include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"], exclude: ["src/domain/**", "tests/integration/**"] },
  integration: { include: ["tests/integration/**/*.test.ts"], exclude: ["tests/integration/account-deletion.test.ts", "tests/integration/restore-planning.test.ts", "tests/integration/restore-outings.test.ts", "tests/integration/distribution-cycle.test.ts", "tests/integration/restore-distribution.test.ts", "tests/integration/restore-cash-flow.test.ts"] },
  "integration-deletion": { include: ["tests/integration/account-deletion.test.ts"], exclude: [] },
  // #153: los archivos de integración con bloqueos de tabla corren solos, después del resto (vitest.config.mts).
  "integration-locks": { include: ["tests/integration/restore-planning.test.ts", "tests/integration/restore-outings.test.ts", "tests/integration/distribution-cycle.test.ts", "tests/integration/restore-distribution.test.ts", "tests/integration/restore-cash-flow.test.ts"], exclude: [] },
};

/** Los proyectos de Vitest de cada comando (los `--project=` de package.json; tests/ci-gate.test.ts lo compara). */
export const VITEST_SUITES = { unit: ["domain"], components: ["components"], integration: ["integration", "integration-deletion", "integration-locks"] };

const escapeRe = (text) => text.replace(/[.+^$()|[\]\\]/g, "\\$&");

/** Un glob de Vitest (`**`, `*`, `?`, `{a,b}`) como expresión regular sobre rutas relativas con `/`. */
export function globRegExp(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i += 1) {
    if (glob.startsWith("**/", i)) { out += "(?:.*/)?"; i += 2; }
    else if (glob.startsWith("**", i)) { out += ".*"; i += 1; }
    else if (glob[i] === "*") out += "[^/]*";
    else if (glob[i] === "?") out += "[^/]";
    else if (glob[i] === "{") { const end = glob.indexOf("}", i); out += `(?:${glob.slice(i + 1, end).split(",").map(escapeRe).join("|")})`; i = end; }
    else out += escapeRe(glob[i]);
  }
  return new RegExp(`^${out}$`);
}

/** Los archivos de `list` que reúne un proyecto de Vitest (sin node_modules, como Vitest por omisión). */
export function vitestFiles(project, list) {
  const include = project.include.map(globRegExp);
  const exclude = [...project.exclude, "**/node_modules/**"].map(globRegExp);
  return list.filter((file) => include.some((re) => re.test(file)) && !exclude.some((re) => re.test(file)));
}

/**
 * Los archivos que cada suite por archivo debe cubrir, leídos del commit evaluado.
 * @returns {{ e2e: string[], a11y: string[], pgtap: string[], unit: string[], components: string[], integration: string[] }}
 */
export function expectedFiles(root = process.cwd()) {
  const walk = (dir, match) => {
    const absolute = join(root, dir);
    if (!existsSync(absolute)) return [];
    return readdirSync(absolute, { recursive: true }).map(String).map((file) => relative(root, join(absolute, file)).replace(/\\/g, "/"))
      .filter((file) => !file.split("/").includes("node_modules") && match.test(file)).sort();
  };
  const sources = [...walk("src", /\.tsx?$/), ...walk("tests", /\.tsx?$/)];
  const vitest = Object.fromEntries(Object.entries(VITEST_SUITES).map(([suite, projects]) => [suite, [...new Set(projects.flatMap((name) => vitestFiles(VITEST_PROJECTS[name], sources)))].sort()]));
  return { e2e: walk("tests/e2e", /\.e2e\.ts$/), a11y: walk("tests/a11y", /\.a11y\.ts$/), pgtap: walk("supabase/tests", /^supabase\/tests\/[^/]+\.sql$/), ...vitest };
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
    // F152-5: el paso de publicación de ESTE intento del job produjo el informe (su `artifact-id`, output del job). Sin él,
    // un informe con el mismo nombre de un intento anterior no cuenta, aunque exista; gate-completo solo descarga los ids
    // que los jobs declaran.
    if (!/^\d+$/.test(String(needs?.[job]?.outputs?.informe ?? ""))) {
      fail(job, "informe", "no se publicó en este intento", "el job no declara el artifact-id de su informe");
      continue;
    }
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
      // F152-4: pg_prove cuenta archivos, no aserciones.
      const unit = control.unit ?? "pruebas";
      const of = (n, what) => `${n} ${unit} ${what}${unit === "archivos" ? "os" : "as"}`;
      if (c.failed) { fail(job, control.command, "falló", of(c.failed, "fallid")); continue; }
      if (executed === 0) { fail(job, control.command, `0 ${unit}`, "una suite sin pruebas ejecutadas no acredita"); continue; }
      const wanted = control.files ? files[control.files] ?? [] : [];
      if (control.files && wanted.length === 0) { fail(job, control.command, "sin archivos esperados", `no se encontró ningún archivo de ${control.files} en el commit`); continue; }
      // F152-1: CADA archivo obligatorio, con al menos una prueba ejecutada (pasó o intermitente) y ninguna fallida. Una
      // omisión legítima dentro de un archivo sigue valiendo; un archivo omitido entero, no.
      const inFile = (file) => counts(tests.filter((test) => test.file === file));
      const list = (names) => `${names.length}: ${names.slice(0, 5).join(", ")}${names.length > 5 ? "…" : ""}`;
      const missing = wanted.filter((file) => inFile(file).total === 0);
      const unexecuted = wanted.filter((file) => inFile(file).total > 0 && inFile(file).passed + inFile(file).flaky === 0);
      if (missing.length || unexecuted.length) {
        fail(job, control.command, "corrió menos", [missing.length ? `faltan ${list(missing)}` : "", unexecuted.length ? `sin ninguna prueba ejecutada ${list(unexecuted)}` : ""].filter(Boolean).join("; "));
        continue;
      }
      rows.push({ job, control: control.command, state: "pasó", detail: `${executed} ${unit}${c.flaky ? `, ${c.flaky} intermitentes` : ""}${c.skipped ? `, ${of(c.skipped, "omitid")}` : ""}${control.files && unit === "pruebas" ? `, ${wanted.length} archivos` : ""}` });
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
