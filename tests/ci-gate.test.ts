// @vitest-environment node
// ADR-011 §10, C1, puntos 5 a 7 (revisión del PR #151, ronda 2): el agregador `gate-completo`. No basta con que los jobs
// terminen en success: tiene que acreditar que cada control obligatorio CORRIÓ DE VERDAD sobre el HEAD del PR. Cada caso de
// abajo es una forma de un gate «verde» que no debe acreditar: un job omitido o cancelado, un run parcial, un paso saltado,
// una suite con cero pruebas, un selector que en `full` eligió menos, o un HEAD, una base o un merge que no coinciden.
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DB_JOBS, GATE_JOBS, MANDATORY, VITEST_PROJECTS, VITEST_SUITES, accredit, expectedFiles, globRegExp, readReports, summary, vitestFiles } from "../scripts/ci-gate.mjs";
import { SCHEMA } from "../scripts/ci-report.mjs";

const head = "h".repeat(40);
const base = "b".repeat(40);
const sha = "m".repeat(40);
const event = { mode: "full", head, base, sha };
const files = expectedFiles();
type Test = { suite: string; file: string; name: string; status: string; attempt: number; seconds: number };
type Report = { schema: string; mode: string; head: string; base: string; merge: string; job: string; jobSeconds: number; commands: { command: string; status: string; seconds: number }[]; tests: Test[] };

/** Un informe bueno de cada job: todos sus controles pasaron, con pruebas y con todos los archivos de cada suite por archivo. */
function goodReport(job: string): Report {
  const commands = MANDATORY[job as keyof typeof MANDATORY].map(({ command }) => ({ command, status: "passed", seconds: 1 }));
  const tests: Test[] = [];
  for (const control of MANDATORY[job as keyof typeof MANDATORY]) {
    if (!("tests" in control)) continue;
    const list = "files" in control ? files[control.files as keyof typeof files] : [`tests/${control.command}.test.ts`];
    for (const file of list) tests.push({ suite: control.command, file, name: `prueba de ${file}`, status: "passed", attempt: 1, seconds: 1 });
  }
  return { schema: SCHEMA, mode: "full", head, base, merge: sha, job, jobSeconds: 100, commands, tests };
}
const goodReports = () => Object.fromEntries(GATE_JOBS.map((job) => [job, goodReport(job)]));
// F152-5: cada job del gate declara el artifact-id del informe que publicó en su intento vigente (output `informe`).
const allSuccess = () => Object.fromEntries(["inputs-guard", ...GATE_JOBS].map((job, index) => [job, { result: "success", outputs: job === "inputs-guard" ? {} : { informe: String(1000 + index) } }]));

describe("expectedFiles: lo que cada suite por archivo debe cubrir, leído del commit", () => {
  it("las specs E2E, los archivos a11y del nivel ligero y los archivos pgTAP del repositorio", () => {
    expect(files.e2e).toContain("tests/e2e/goals.e2e.ts");
    expect(files.e2e.every((file) => file.endsWith(".e2e.ts"))).toBe(true);
    expect(files.a11y).toContain("tests/a11y/routes.a11y.ts");
    expect(files.a11y.every((file) => file.endsWith(".a11y.ts"))).toBe(true);
    expect(files.pgtap.length).toBeGreaterThan(20);
    expect(files.pgtap.every((file) => /^supabase\/tests\/[^/]+\.sql$/.test(file))).toBe(true);
  });
});

describe("gate-completo acredita solo un gate completo que corrió de verdad (C1.7)", () => {
  it("todo en full, todos los jobs en success y todos los controles con pruebas: acredita", () => {
    const result = accredit({ needs: allSuccess(), event, reports: goodReports(), files });
    expect(result.problems).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.rows.filter((row) => row.state === "pasó")).toHaveLength(Object.values(MANDATORY).flat().length);
  });

  // ADR-011 §10, C3: partir `db` no quita ningún control. Los cuatro de antes siguen exigidos, cada uno en un solo job.
  it("C3: cada job del gate tiene sus controles, y los cuatro del antiguo db están repartidos en db-sql, db-integration y restore-drill", () => {
    expect(Object.keys(MANDATORY)).toEqual([...GATE_JOBS]);
    expect(GATE_JOBS).not.toContain("db");
    expect([...DB_JOBS]).toEqual(["db-sql", "db-integration", "restore-drill"]);
    const db = DB_JOBS.flatMap((job) => MANDATORY[job as keyof typeof MANDATORY].map(({ command }) => command));
    expect(db.sort()).toEqual(["db:restore-drill", "db:types:check", "test:db", "test:integration"]);
    expect(MANDATORY["db-sql"]).toEqual([{ command: "test:db", tests: true, files: "pgtap", unit: "archivos" }, { command: "db:types:check" }]);
    expect(MANDATORY["db-integration"]).toEqual([{ command: "test:integration", tests: true, files: "integration" }]);
    expect(MANDATORY["restore-drill"]).toEqual([{ command: "db:restore-drill" }]);
  });

  it("C3: un control de db en el informe de otro job no cuenta; el ensayo debe venir del informe de restore-drill", () => {
    const reports = goodReports();
    reports["restore-drill"].commands = [];
    reports["db-sql"].commands.push({ command: "db:restore-drill", status: "passed", seconds: 1 });
    const result = accredit({ needs: allSuccess(), event, reports, files });
    expect(result.ok).toBe(false);
    expect(result.problems).toContain("restore-drill · db:restore-drill: no corrió (el paso no llegó a ejecutar el comando)");
  });

  it("un job skipped, cancelled o failure no acredita", () => {
    // C3: cada uno de los tres jobs en que se parte `db` cuenta por sí solo.
    for (const job of ["db-sql", "db-integration", "restore-drill"]) for (const outcome of ["skipped", "cancelled", "failure"]) {
      const needs = { ...allSuccess(), [job]: { result: outcome, outputs: {} } };
      const result = accredit({ needs, event, reports: goodReports(), files });
      expect(result.ok, `${job} ${outcome}`).toBe(false);
      expect(result.problems.join("\n"), `${job} ${outcome}`).toMatch(new RegExp(`^${job} · job:`, "m"));
    }
    const missing = allSuccess() as Record<string, unknown>;
    delete missing.e2e;
    expect(accredit({ needs: missing, event, reports: goodReports(), files }).problems.join("\n")).toMatch(/e2e · job: no corrió/);
  });

  it("un run partial no acredita, aunque todo haya pasado", () => {
    expect(accredit({ needs: allSuccess(), event: { ...event, mode: "partial" }, reports: goodReports(), files }).ok).toBe(false);
    const reports = goodReports();
    reports.app.mode = "partial";
    expect(accredit({ needs: allSuccess(), event, reports, files }).problems.join("\n")).toMatch(/app · modo/);
  });

  it("un paso saltado dentro de un job verde (su comando no está en el informe) no acredita", () => {
    const reports = goodReports();
    reports["restore-drill"].commands = reports["restore-drill"].commands.filter((row) => row.command !== "db:restore-drill");
    expect(accredit({ needs: allSuccess(), event, reports, files }).problems).toEqual(["restore-drill · db:restore-drill: no corrió (el paso no llegó a ejecutar el comando)"]);
  });

  it("un comando que falló no acredita", () => {
    const reports = goodReports();
    reports.app.commands.find((row) => row.command === "typecheck")!.status = "failed";
    expect(accredit({ needs: allSuccess(), event, reports, files }).problems.join("\n")).toMatch(/app · typecheck: falló/);
  });

  it("una suite con cero pruebas, o solo con omitidas, no acredita", () => {
    const empty = goodReports();
    empty.app.tests = empty.app.tests.filter((test) => test.suite !== "test:components");
    expect(accredit({ needs: allSuccess(), event, reports: empty, files }).problems.join("\n")).toMatch(/app · test:components: 0 pruebas/);
    const skipped = goodReports();
    for (const test of skipped["db-integration"].tests.filter((item) => item.suite === "test:integration")) test.status = "skipped";
    expect(accredit({ needs: allSuccess(), event, reports: skipped, files }).problems.join("\n")).toMatch(/db-integration · test:integration: 0 pruebas/);
  });

  it("un selector que en full eligió menos (falta una spec, un archivo a11y o un archivo pgTAP) no acredita", () => {
    for (const [job, suite, file] of [["e2e", "test:e2e:smoke", "tests/e2e/goals.e2e.ts"], ["a11y-session", "test:a11y", "tests/a11y/plan.a11y.ts"], ["db-sql", "test:db", files.pgtap[0]]] as const) {
      const reports = goodReports();
      reports[job].tests = reports[job].tests.filter((test) => !(test.suite === suite && test.file === file));
      const result = accredit({ needs: allSuccess(), event, reports, files });
      expect(result.ok, job).toBe(false);
      expect(result.problems.join("\n"), job).toContain(`${job} · ${suite}: corrió menos (faltan 1: ${file})`);
    }
  });

  it("una prueba fallida no acredita; una intermitente sí, y queda contada", () => {
    const failed = goodReports();
    failed.e2e.tests[0].status = "failed";
    expect(accredit({ needs: allSuccess(), event, reports: failed, files }).problems.join("\n")).toMatch(/e2e · test:e2e:smoke: falló \(1 pruebas fallidas\)/);
    const flaky = goodReports();
    flaky.e2e.tests[0].status = "flaky";
    const result = accredit({ needs: allSuccess(), event, reports: flaky, files });
    expect(result.ok).toBe(true);
    expect(result.rows.find((row) => row.job === "e2e")?.detail).toMatch(/1 intermitentes/);
  });

  it("HEAD, base o commit evaluado que no coinciden con el evento no acreditan", () => {
    for (const [key, label] of [["head", "HEAD"], ["base", "base"], ["merge", "commit evaluado"]] as const) {
      const reports = goodReports();
      reports["a11y-session"][key] = "x".repeat(40);
      expect(accredit({ needs: allSuccess(), event, reports, files }).problems.join("\n"), key).toMatch(new RegExp(`a11y-session · ${label}: no coincide`));
    }
    // Un evento sin HEAD tampoco.
    expect(accredit({ needs: allSuccess(), event: { ...event, head: "" }, reports: goodReports(), files }).ok).toBe(false);
  });

  it("un informe que falta no acredita", () => {
    const reports = goodReports() as Record<string, Report>;
    delete reports.app;
    expect(accredit({ needs: allSuccess(), event, reports, files }).problems.join("\n")).toMatch(/app · informe: no está/);
  });

  // F152-5 (revisión del PR #152, ronda 2): «Re-run failed jobs» conserva el run_id y el informe del intento anterior. Si
  // el intento nuevo termina en success sin publicar el suyo, su output `informe` queda vacío: no acredita, aunque el
  // informe viejo, del mismo HEAD y merge y con todo en verde, siga disponible.
  it("un informe ausente en el intento nuevo no acredita, aunque exista el del intento anterior", () => {
    for (const informe of ["", undefined, "null"]) {
      const needs = { ...allSuccess(), "restore-drill": { result: "success", outputs: informe === undefined ? {} : { informe } } };
      const reports = goodReports(); // el informe del intento anterior, idéntico a uno bueno
      const result = accredit({ needs, event, reports, files });
      expect(result.ok, String(informe)).toBe(false);
      expect(result.problems, String(informe)).toEqual(["restore-drill · informe: no se publicó en este intento (el job no declara el artifact-id de su informe)"]);
    }
  });

  it("el resumen declara modo, HEAD, base y merge al principio y una fila por control", () => {
    const result = accredit({ needs: allSuccess(), event, reports: goodReports(), files });
    const text = summary(event, result);
    expect(text.split("\n")[2]).toBe(`**Modo:** \`full\` · **HEAD:** \`${head}\` · **base:** \`${base}\` · **commit evaluado (merge sintético):** \`${sha}\``);
    expect(text).toMatch(/\*\*Acredita C1:\*\*/);
    expect(text.match(/^\| (?:app|db-sql|db-integration|restore-drill|e2e|a11y-session) \|/gm)).toHaveLength(Object.values(MANDATORY).flat().length);
  });
});

// Revisión del PR #152, ronda 1 (GPT): F152-1, F152-2 y F152-4.
describe("cada archivo obligatorio ejecuta al menos una prueba (F152-1)", () => {
  const PER_FILE = [
    ["app", "test:unit", "unit"], ["app", "test:components", "components"], ["db-integration", "test:integration", "integration"],
    ["db-sql", "test:db", "pgtap"], ["e2e", "test:e2e:smoke", "e2e"], ["a11y-session", "test:a11y", "a11y"],
  ] as const;

  it("un archivo omitido entero no acredita, en cada suite por archivo, aunque el resto de la suite haya corrido", () => {
    for (const [job, suite, key] of PER_FILE) {
      const file = files[key][0];
      const reports = goodReports();
      // Dos entradas del archivo, ambas omitidas: aparece en el informe pero no ejecutó nada.
      reports[job].tests = reports[job].tests.map((test) => (test.suite === suite && test.file === file ? { ...test, status: "skipped" } : test));
      reports[job].tests.push({ suite, file, name: "otra omitida", status: "skipped", attempt: 1, seconds: 0 });
      const result = accredit({ needs: allSuccess(), event, reports, files });
      expect(result.ok, suite).toBe(false);
      expect(result.problems.join("\n"), suite).toContain(`${job} · ${suite}: corrió menos (sin ninguna prueba ejecutada 1: ${file})`);
    }
  });

  it("una omisión legítima dentro de un archivo que ejecutó otras pruebas sigue acreditando", () => {
    const reports = goodReports();
    const file = files.components[0];
    reports.app.tests.push({ suite: "test:components", file, name: "solo en Windows", status: "skipped", attempt: 1, seconds: 0 });
    const result = accredit({ needs: allSuccess(), event, reports, files });
    expect(result.problems).toEqual([]);
    expect(result.rows.find((row) => row.control === "test:components")?.detail).toMatch(/1 pruebas omitidas/);
  });
});

describe("inventario de Vitest por proyecto (F152-2)", () => {
  it("VITEST_PROJECTS es el espejo exacto de los proyectos de vitest.config.mts", async () => {
    // La ruta en una variable: tsc no admite importar `.mts` por su extensión sin allowImportingTsExtensions.
    const path = "../vitest.config.mts";
    const config = (await import(/* @vite-ignore */ path)).default as { test: { projects: { test: { name: string; include?: string[]; exclude?: string[] } }[] } };
    const real = Object.fromEntries(config.test.projects.map(({ test }) => [test.name, { include: test.include ?? [], exclude: test.exclude ?? [] }]));
    expect(real).toEqual(VITEST_PROJECTS);
  });

  it("VITEST_SUITES son los --project= de cada comando de package.json, sin dejar ningún proyecto fuera", () => {
    const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts as Record<string, string>;
    const projects = (command: string) => [...scripts[command].matchAll(/--project=([\w-]+)/g)].map((match) => match[1]);
    expect({ unit: projects("test:unit"), components: projects("test:components"), integration: projects("test:integration") }).toEqual(VITEST_SUITES);
    expect(Object.values(VITEST_SUITES).flat().sort()).toEqual(Object.keys(VITEST_PROJECTS).sort());
    // Cada suite de Vitest del gate exige su inventario.
    for (const [command, key] of [["test:unit", "unit"], ["test:components", "components"], ["test:integration", "integration"]]) {
      expect(Object.values(MANDATORY).flat().find((control) => control.command === command), command).toMatchObject({ files: key });
    }
  });

  it("el inventario sale de los globs: dominio, componentes e integración con integration-deletion, sin solaparse", () => {
    expect(files.unit).toContain("src/domain/account/account.test.ts");
    expect(files.unit.every((file) => file.startsWith("src/domain/"))).toBe(true);
    expect(files.components).toContain("tests/ci-gate.test.ts");
    expect(files.components.some((file) => file.startsWith("src/domain/") || file.startsWith("tests/integration/"))).toBe(false);
    expect(files.integration).toContain("tests/integration/account-deletion.test.ts");
    expect(files.integration.every((file) => file.startsWith("tests/integration/"))).toBe(true);
    expect(new Set([...files.unit, ...files.components, ...files.integration]).size).toBe(files.unit.length + files.components.length + files.integration.length);
    expect(vitestFiles(VITEST_PROJECTS.components, ["src/a/x.test.tsx", "src/a/node_modules/y.test.ts", "src/domain/z.test.ts", "tests/e2e/a.e2e.ts"])).toEqual(["src/a/x.test.tsx"]);
    expect(globRegExp("src/**/*.test.{ts,tsx}").test("src/x.test.tsx")).toBe(true);
    expect(globRegExp("src/**/*.test.{ts,tsx}").test("src/x.test.js")).toBe(false);
  });

  it("un archivo de cualquier proyecto que falte en el informe no acredita, incluido el de integration-deletion", () => {
    for (const [job, suite, file] of [["app", "test:unit", files.unit[0]], ["app", "test:components", files.components[0]], ["db-integration", "test:integration", "tests/integration/account-deletion.test.ts"]] as const) {
      const reports = goodReports();
      reports[job].tests = reports[job].tests.filter((test) => !(test.suite === suite && test.file === file));
      const result = accredit({ needs: allSuccess(), event, reports, files });
      expect(result.ok, suite).toBe(false);
      expect(result.problems.join("\n"), suite).toContain(`${job} · ${suite}: corrió menos (faltan 1: ${file})`);
    }
  });
});

describe("pgTAP cuenta archivos, no aserciones (F152-4)", () => {
  it("la fila de test:db habla de archivos, y la de una suite de Vitest, de pruebas", () => {
    const result = accredit({ needs: allSuccess(), event, reports: goodReports(), files });
    expect(result.rows.find((row) => row.control === "test:db")?.detail).toBe(`${files.pgtap.length} archivos`);
    expect(result.rows.find((row) => row.control === "test:integration")?.detail).toMatch(/^\d+ pruebas, \d+ archivos$/);
    const failed = goodReports();
    failed["db-sql"].tests.find((test) => test.suite === "test:db")!.status = "failed";
    expect(accredit({ needs: allSuccess(), event, reports: failed, files }).problems.join("\n")).toMatch(/db-sql · test:db: falló \(1 archivos fallidos\)/);
  });
});

describe("línea de órdenes del agregador", () => {
  const run = (dir: string, env: Record<string, string>) => spawnSync(process.execPath, ["scripts/ci-gate.mjs", "accredit", "--reports", dir], {
    encoding: "utf8", env: { ...process.env, GITHUB_STEP_SUMMARY: "", NEEDS_JSON: JSON.stringify(allSuccess()), JUNTIA_CI_MODE: "full", EVENT_HEAD: head, EVENT_BASE: base, GITHUB_SHA: sha, ...env },
  });
  const write = (reports: Record<string, Report>) => {
    const dir = mkdtempSync(join(tmpdir(), "juntia-informes-"));
    // Como los deja download-artifact sin merge-multiple: una carpeta por artefacto.
    for (const [job, report] of Object.entries(reports)) { mkdirSync(join(dir, `informe-${job}`)); writeFileSync(join(dir, `informe-${job}`, `${job}.json`), JSON.stringify(report)); }
    return dir;
  };

  it("con los informes buenos de todos los jobs sale con 0; con uno ausente o un job cancelado, con 1 y ::error", () => {
    const dir = write(goodReports());
    expect(readReports(dir)).toHaveProperty("a11y-session");
    expect(run(dir, {}).status).toBe(0);
    const cancelled = run(dir, { NEEDS_JSON: JSON.stringify({ ...allSuccess(), e2e: { result: "cancelled" } }) });
    expect(cancelled.status).toBe(1);
    expect(cancelled.stdout).toMatch(/::error title=gate-completo::No acredita C1/);
    const partial = goodReports() as Record<string, Report>;
    delete partial["db-sql"];
    expect(run(write(partial), {}).status).toBe(1);
    expect(run(join(tmpdir(), "no-existe-juntia"), {}).status).toBe(1);
  });
});
