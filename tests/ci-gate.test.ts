// @vitest-environment node
// ADR-011 §10, C1, puntos 5 a 7 (revisión del PR #151, ronda 2): el agregador `gate-completo`. No basta con que los jobs
// terminen en success: tiene que acreditar que cada control obligatorio CORRIÓ DE VERDAD sobre el HEAD del PR. Cada caso de
// abajo es una forma de un gate «verde» que no debe acreditar: un job omitido o cancelado, un run parcial, un paso saltado,
// una suite con cero pruebas, un selector que en `full` eligió menos, o un HEAD, una base o un merge que no coinciden.
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GATE_JOBS, MANDATORY, accredit, expectedFiles, readReports, summary } from "../scripts/ci-gate.mjs";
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
const allSuccess = () => Object.fromEntries(["inputs-guard", ...GATE_JOBS].map((job) => [job, { result: "success", outputs: {} }]));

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

  it("un job skipped, cancelled o failure no acredita", () => {
    for (const outcome of ["skipped", "cancelled", "failure"]) {
      const needs = { ...allSuccess(), db: { result: outcome, outputs: {} } };
      const result = accredit({ needs, event, reports: goodReports(), files });
      expect(result.ok, outcome).toBe(false);
      expect(result.problems.join("\n"), outcome).toMatch(/^db · job:/m);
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
    reports.db.commands = reports.db.commands.filter((row) => row.command !== "db:restore-drill");
    expect(accredit({ needs: allSuccess(), event, reports, files }).problems).toEqual(["db · db:restore-drill: no corrió (el paso no llegó a ejecutar el comando)"]);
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
    for (const test of skipped.db.tests.filter((item) => item.suite === "test:integration")) test.status = "skipped";
    expect(accredit({ needs: allSuccess(), event, reports: skipped, files }).problems.join("\n")).toMatch(/db · test:integration: 0 pruebas/);
  });

  it("un selector que en full eligió menos (falta una spec, un archivo a11y o un archivo pgTAP) no acredita", () => {
    for (const [job, suite, file] of [["e2e", "test:e2e:smoke", "tests/e2e/goals.e2e.ts"], ["a11y-session", "test:a11y", "tests/a11y/plan.a11y.ts"], ["db", "test:db", files.pgtap[0]]] as const) {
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

  it("el resumen declara modo, HEAD, base y merge al principio y una fila por control", () => {
    const result = accredit({ needs: allSuccess(), event, reports: goodReports(), files });
    const text = summary(event, result);
    expect(text.split("\n")[2]).toBe(`**Modo:** \`full\` · **HEAD:** \`${head}\` · **base:** \`${base}\` · **commit evaluado (merge sintético):** \`${sha}\``);
    expect(text).toMatch(/\*\*Acredita C1:\*\*/);
    expect(text.match(/^\| (?:app|db|e2e|a11y-session) \|/gm)).toHaveLength(Object.values(MANDATORY).flat().length);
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

  it("con los cuatro informes buenos sale con 0; con uno ausente o un job cancelado, con 1 y ::error", () => {
    const dir = write(goodReports());
    expect(readReports(dir)).toHaveProperty("a11y-session");
    expect(run(dir, {}).status).toBe(0);
    const cancelled = run(dir, { NEEDS_JSON: JSON.stringify({ ...allSuccess(), e2e: { result: "cancelled" } }) });
    expect(cancelled.status).toBe(1);
    expect(cancelled.stdout).toMatch(/::error title=gate-completo::No acredita C1/);
    const partial = goodReports() as Record<string, Report>;
    delete partial.db;
    expect(run(write(partial), {}).status).toBe(1);
    expect(run(join(tmpdir(), "no-existe-juntia"), {}).status).toBe(1);
  });
});
