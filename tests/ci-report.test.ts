// @vitest-environment node
// ADR-011 §10, C4 y C6, punto 3 (revisión del PR #151, F151-4): el informe reducido de cada job del gate. Una ruta permitida
// no basta: el CONTENIDO del informe tiene que salir de su lista cerrada de campos, nunca de copiar el JUnit o el JSON de
// Playwright o de Vitest. Aquí se le dan resultados con mensajes de error, pilas, salida estándar, adjuntos y valores de
// entorno que parecen claves, y se comprueba que ninguno llega al informe.
import { describe, expect, it } from "vitest";
import { commandEnv, npmArgs, reporterArgs, reporting, tapLines } from "../scripts/ci.mjs";
import {
  COMMAND_FIELDS, REPORT_FIELDS, SCHEMA, TEST_FIELDS, buildReport, counts, declared, reducePlaywright, reduceTap, reduceVitest, repoPath,
  summaryLines, testedCommit,
} from "../scripts/ci-report.mjs";

const SECRET = "sb_secret_NO-DEBE-SALIR";
const ROOT = "/home/runner/work/juntia/juntia";

/** Vitest `--reporter=json`, con lo que nunca debe salir. */
const vitestRaw = {
  numTotalTests: 3,
  testResults: [{
    name: `${ROOT}/tests/integration/money.test.ts`,
    message: `Error: ${SECRET}`,
    assertionResults: [
      { ancestorTitles: ["dinero"], title: "suma", fullName: "dinero suma", status: "passed", duration: 1234, failureMessages: [] },
      { ancestorTitles: ["dinero"], title: "resta", fullName: "dinero resta", status: "failed", duration: 20, failureMessages: [`AssertionError: ${SECRET}\n    at money.test.ts:9`], meta: { env: SECRET } },
      { ancestorTitles: [], title: "pendiente", fullName: "pendiente", status: "pending", duration: 0, failureMessages: [] },
    ],
  }],
};

/** Playwright `--reporter=json` (forma real de 1.64: rutas desde la raíz del repositorio), con errores, stdout y adjuntos. */
const playwrightRaw = {
  config: { rootDir: ROOT, projects: [{ name: "e2e", testDir: `${ROOT}/tests/e2e` }] },
  suites: [{
    title: "tests/e2e/goals.e2e.ts", file: "tests/e2e/goals.e2e.ts",
    specs: [{ title: "crear meta", file: "tests/e2e/goals.e2e.ts", tests: [{ projectName: "e2e", status: "expected", results: [{ retry: 0, duration: 4000, status: "passed", stdout: [{ text: SECRET }], attachments: [{ name: "trace", path: "/tmp/trace.zip", body: SECRET }] }] }] }],
    suites: [{
      title: "aportes", file: "tests/e2e/goals.e2e.ts",
      specs: [
        { title: "aportar", file: "tests/e2e/goals.e2e.ts", tests: [{ projectName: "e2e", status: "flaky", results: [
          { retry: 0, duration: 3000, status: "failed", error: { message: SECRET, stack: SECRET }, errors: [{ message: SECRET }], stderr: [{ text: SECRET }] },
          { retry: 1, duration: 2500, status: "passed" },
        ] }] },
        { title: "falla", file: "tests/e2e/goals.e2e.ts", tests: [{ projectName: "e2e", status: "unexpected", results: [{ retry: 0, duration: 100, status: "failed", error: { message: SECRET } }, { retry: 1, duration: 100, status: "failed", error: { message: SECRET } }] }] },
        { title: "omitida", file: "tests/e2e/goals.e2e.ts", tests: [{ projectName: "e2e", status: "skipped", results: [] }] },
      ],
    }],
  }],
  errors: [{ message: SECRET }],
};

/** Salida real de pg_prove (run 47471212889), con una aserción que no debe guardarse. */
const tapRaw = [
  "Connecting to local database...",
  `${ROOT}/supabase/tests/00_smoke.test.sql .................... ok`,
  `${ROOT}/supabase/tests/01_privileges.test.sql ............... ok`,
  `not ok 3 - ${SECRET}`,
  "All tests successful.",
  "Files=2, Tests=40,  6 wallclock secs ( 0.18 usr  0.03 sys +  0.22 cusr  0.13 csys =  0.56 CPU)",
  "Result: PASS",
].join("\n");

const rows = [
  { command: "ci", seconds: 30.123, status: 0 },
  { command: "test:integration", seconds: 50, status: 1 },
  { command: "test:e2e:smoke", seconds: 70, status: 0 },
  { command: "test:db", seconds: 9, status: 0 },
];
const merge = "m".repeat(40);
const base = "b".repeat(40);
const head = "h".repeat(40);
const report = buildReport({
  mode: "full", job: "e2e", jobSeconds: 300.456, commit: { merge, parents: [base, head] }, rows, root: ROOT,
  readRaw: (command: string) => ({ "test:integration": vitestRaw, "test:e2e:smoke": playwrightRaw })[command] ?? null,
  readTap: (command: string) => (command === "test:db" ? tapLines(tapRaw) : ""),
});

describe("informe reducido: lista cerrada de campos (C4, punto 1; C6, punto 3)", () => {
  it("el informe, sus comandos y sus pruebas tienen exactamente los campos de la lista", () => {
    expect(Object.keys(report)).toEqual(REPORT_FIELDS);
    for (const command of report.commands) expect(Object.keys(command)).toEqual(COMMAND_FIELDS);
    for (const test of report.tests) expect(Object.keys(test)).toEqual(TEST_FIELDS);
    expect(report.schema).toBe(SCHEMA);
  });

  it("no lleva mensajes de error, pilas, salida estándar, adjuntos ni valores de entorno", () => {
    const text = JSON.stringify(report);
    expect(text).not.toContain(SECRET);
    for (const word of ["failureMessages", "stack", "stdout", "stderr", "attachments", "trace.zip", "message", "env", "errors"]) expect(text).not.toContain(word);
  });

  it("de pg_prove guarda solo las líneas de archivo y el resultado, nunca las aserciones", () => {
    expect(tapLines(tapRaw)).not.toContain(SECRET);
    expect(tapLines(tapRaw).split("\n")).toHaveLength(4);
  });
});

describe("reducción de cada formato", () => {
  it("Vitest: archivo relativo al repositorio, nombre con su describe, estado y duración", () => {
    expect(reduceVitest(vitestRaw, "test:integration", ROOT)).toEqual([
      { suite: "test:integration", file: "tests/integration/money.test.ts", name: "dinero › suma", status: "passed", attempt: 1, seconds: 1.23 },
      { suite: "test:integration", file: "tests/integration/money.test.ts", name: "dinero › resta", status: "failed", attempt: 1, seconds: 0.02 },
      { suite: "test:integration", file: "tests/integration/money.test.ts", name: "pendiente", status: "skipped", attempt: 1, seconds: 0 },
    ]);
  });

  it("Playwright: pasó, intermitente (pasó en el reintento), falló y omitida, con el intento y la duración total", () => {
    expect(reducePlaywright(playwrightRaw, "test:e2e:smoke", ROOT)).toEqual([
      { suite: "test:e2e:smoke", file: "tests/e2e/goals.e2e.ts", name: "crear meta", status: "passed", attempt: 1, seconds: 4 },
      { suite: "test:e2e:smoke", file: "tests/e2e/goals.e2e.ts", name: "aportes › aportar", status: "flaky", attempt: 2, seconds: 5.5 },
      { suite: "test:e2e:smoke", file: "tests/e2e/goals.e2e.ts", name: "aportes › falla", status: "failed", attempt: 2, seconds: 0.2 },
      { suite: "test:e2e:smoke", file: "tests/e2e/goals.e2e.ts", name: "aportes › omitida", status: "skipped", attempt: 1, seconds: 0 },
    ]);
  });

  it("Playwright con rutas relativas a testDir: se les antepone la carpeta del proyecto", () => {
    const raw = { config: { projects: [{ testDir: "tests/e2e" }] }, suites: [{ title: "goals.e2e.ts", file: "goals.e2e.ts", specs: [{ title: "x", tests: [{ status: "expected", results: [{ duration: 1 }] }] }] }] };
    expect(reducePlaywright(raw, "test:e2e:smoke", process.cwd())[0].file).toBe("tests/e2e/goals.e2e.ts");
  });

  it("pg_prove: un registro por archivo con su estado", () => {
    expect(reduceTap(tapLines(tapRaw))).toEqual([
      { suite: "test:db", file: "supabase/tests/00_smoke.test.sql", name: "00_smoke.test.sql", status: "passed", attempt: 1, seconds: 0 },
      { suite: "test:db", file: "supabase/tests/01_privileges.test.sql", name: "01_privileges.test.sql", status: "passed", attempt: 1, seconds: 0 },
    ]);
    expect(reduceTap("/x/supabase/tests/02_claims.test.sql ...... Failed 1/10 subtests")[0].status).toBe("failed");
  });

  it("sin JSON crudo (el comando no lo escribió), cero pruebas: el agregador lo verá", () => {
    expect(reduceVitest(null, "test:unit")).toEqual([]);
    expect(reducePlaywright(null, "test:a11y")).toEqual([]);
    expect(reduceTap("")).toEqual([]);
  });

  it("repoPath nunca deja la ruta absoluta del runner", () => {
    expect(repoPath(`${ROOT}/tests/a.ts`, ROOT)).toBe("tests/a.ts");
    expect(repoPath("C:\\r\\tests\\a.ts", "C:\\r")).toBe("tests/a.ts");
  });
});

describe("HEAD, base y commit evaluado (C1, punto 7)", () => {
  it("el informe declara los padres del merge sintético: base el primero, HEAD el segundo", () => {
    expect([report.mode, report.head, report.base, report.merge]).toEqual(["full", head, base, merge]);
    expect(declared({ merge: "c", parents: ["p"] })).toEqual({ head: "c", base: "", merge: "c" });
  });

  it("los padres salen de cat-file, que los conserva en un clon superficial; si git falla, vacío", () => {
    const git = (args: string[]) => (args[0] === "rev-parse" ? `${merge}\n` : `tree t\nparent ${base}\nparent ${head}\nauthor a\n\nmsg\n`);
    expect(testedCommit(git)).toEqual({ merge, parents: [base, head] });
    expect(testedCommit(() => { throw new Error("sin git"); })).toEqual({ merge: "", parents: [] });
  });
});

describe("intermitentes contadas aparte (C4, punto 2)", () => {
  it("el resumen del job las cuenta y las nombra", () => {
    const c = counts(report.tests);
    expect([c.passed, c.failed, c.flaky, c.skipped]).toEqual([4, 2, 1, 2]);
    const lines = summaryLines(report).join("\n");
    expect(lines).toMatch(/\*\*Modo:\*\* `full`/);
    expect(lines).toMatch(/1 intermitentes/);
    expect(lines).toMatch(/Intermitentes \(pasaron solo en el reintento.*\): 1/);
    expect(lines).toContain("`tests/e2e/goals.e2e.ts` › aportes › aportar");
  });

  it("pgTAP se cuenta aparte, en archivos, y nunca se suma a las pruebas (F152-4)", () => {
    const tap = report.tests.filter((test: { suite: string }) => test.suite === "test:db");
    const rest = counts(report.tests.filter((test: { suite: string }) => test.suite !== "test:db"));
    expect(tap.length).toBeGreaterThan(0);
    const lines = summaryLines(report).join("\n");
    expect(lines).toContain(`(${rest.total} en total)`);
    expect(lines).toContain(`pgTAP (por archivo, no por aserción): ${tap.length} archivos pasaron, 0 fallaron, 0 omitidos (${tap.length} archivos).`);
    expect(summaryLines({ ...report, tests: report.tests.filter((test: { suite: string }) => test.suite !== "test:db") }).join("\n")).not.toMatch(/pgTAP/);
  });
});

describe("reporteros solo en los jobs del gate (scripts/ci.mjs)", () => {
  const gate = { JUNTIA_CI_REPORT: "1", GITHUB_JOB: "e2e", RUNNER_TEMP: "/t" };
  it("solo con JUNTIA_CI_REPORT=1 y un job del gate", () => {
    expect(reporting(gate)).toBe(true);
    expect(reporting({ ...gate, GITHUB_JOB: "release" })).toBe(false);
    expect(reporting({ ...gate, GITHUB_JOB: "evidence" })).toBe(false);
    expect(reporting({ GITHUB_JOB: "e2e" })).toBe(false);
  });

  it("Vitest añade el JSON en la carpeta cruda; Playwright, line y json con la ruta por entorno; las specs siguen delante", () => {
    const unit = npmArgs("test:unit", gate);
    expect(unit.slice(0, 5)).toEqual(["run", "test:unit", "--", "--reporter=default", "--reporter=json"]);
    expect(unit[5].split("\\").join("/")).toBe("--outputFile.json=/t/juntia-raw/test-unit.json");
    expect(npmArgs("test:e2e:smoke", { ...gate, E2E_SPECS: "tests/e2e/goals.e2e.ts" })).toEqual(["run", "test:e2e:smoke", "--", "tests/e2e/goals.e2e.ts", "--reporter=line,json"]);
    expect(String(commandEnv("test:a11y", gate).PLAYWRIGHT_JSON_OUTPUT_FILE).split("\\").join("/")).toBe("/t/juntia-raw/test-a11y.json");
    expect(reporterArgs("lint", gate)).toEqual([]);
    expect(reporterArgs("test:db", gate)).toEqual([]);
    // Fuera del gate, los argumentos de siempre (tests/ci-command.test.ts).
    expect(npmArgs("test:e2e:smoke", {})).toEqual(["run", "test:e2e:smoke"]);
    expect(commandEnv("test:a11y", {})).toEqual({});
  });
});
