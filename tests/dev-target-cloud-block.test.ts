// Decisión 45: nada automatizado corre contra juntia-dev por defecto. El bloqueo está en la única puerta a `.env.test`.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadEnvTest } from "../scripts/dev-target/env.mjs";
import { assertDevCloudAllowed, CLOUD_OPT_IN } from "../scripts/dev-target/guard.mjs";
import { Session } from "./perf/distribution/target.mjs";

const BLOCKED = /juntia-dev está bloqueado/;
const allowed = { [CLOUD_OPT_IN]: "1" };

describe("bloqueo de juntia-dev", () => {
  it("por defecto, rechaza", () => {
    expect(() => assertDevCloudAllowed()).toThrow(BLOCKED);
    expect(() => assertDevCloudAllowed({ env: {}, interactive: true })).toThrow(BLOCKED);
  });
  it("la variable sola no basta sin terminal interactiva, ni dentro de CI", () => {
    expect(() => assertDevCloudAllowed({ env: allowed, interactive: false })).toThrow(BLOCKED);
    expect(() => assertDevCloudAllowed({ env: { ...allowed, CI: "true" }, interactive: true })).toThrow(BLOCKED);
  });
  it("una persona en una terminal, con la variable, sí", () => {
    expect(() => assertDevCloudAllowed({ env: allowed, interactive: true })).not.toThrow();
  });
  it("loadEnvTest rechaza antes de buscar .env.test", () => {
    expect(() => loadEnvTest(process.cwd(), { env: {}, interactive: true })).toThrow(BLOCKED);
  });
  it("el runner sale con error sin haber llamado a la nube", () => {
    const run = spawnSync(process.execPath, ["scripts/dev-target/run.mjs", "test:integration"], { encoding: "utf8", env: { ...process.env, [CLOUD_OPT_IN]: "1" }, timeout: 30_000 });
    expect(run.status).not.toBe(0);
    expect(run.stdout + run.stderr).toMatch(BLOCKED);
  });
  it("ningún otro script lee .env.test por su cuenta", () => {
    const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.(mjs|js|ts|sh)$/.test(e.name) && !e.name.endsWith(".test.ts") ? [join(dir, e.name)] : []));
    const readers = [...sources("scripts"), ...sources(join("tests", "perf"))].filter((file) => /parseEnv\(|readFileSync\([^)]*env\.test/.test(readFileSync(file, "utf8")));
    expect(readers).toEqual([join("scripts", "dev-target", "env.mjs")]);
  });
});

// F195-01 y F195-02: el opt-in no alcanza para los planes de auto_explain hacia el cliente ni para el arnés de tests/perf.
// Ninguno de estos casos abre una conexión.
describe("lo que sigue bloqueado con el opt-in", () => {
  const cli = (...args: string[]) => {
    const run = spawnSync(process.execPath, args, { encoding: "utf8", env: { ...process.env, [CLOUD_OPT_IN]: "1" }, timeout: 30_000 });
    return { status: run.status, output: run.stdout + run.stderr };
  };

  it.each([["--structure"], ["--run"], ["--pilot"], ["--fingerprint"]])("el arnés F-1 (%s) está suspendido antes de leer credenciales", (mode) => {
    const out = mkdtempSync(join(tmpdir(), "juntia-f1-"));
    try {
      const run = cli("tests/perf/distribution/measure.mjs", mode, `--out=${out}`);
      expect(run.status).not.toBe(0);
      expect(run.output).toMatch(/arnés de rendimiento está suspendido/);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  it("la siembra DS-9 del mismo arnés también", () => {
    const run = cli("tests/perf/distribution/seed-ds9.mjs");
    expect(run.status).not.toBe(0);
    expect(run.output).toMatch(/arnés de rendimiento está suspendido/);
  });

  it("la conexión del arnés rechaza auto_explain hacia el cliente antes de enviar nada", () => {
    const sent: string[] = [];
    const fake = { name: "falsa", seq: 0, waiters: new Set(), proc: { stdin: { write: (text: string) => sent.push(text) } } };
    expect(() => Session.prototype.run.call(fake, "set local auto_explain.log_level='notice';")).toThrow(/planes de auto_explain/);
    expect(sent).toEqual([]);
  });

  it("el diagnóstico --explain de D-8 también", () => {
    const run = cli("scripts/dev-target/seed-volume-d8.mjs", "--explain");
    expect(run.status).not.toBe(0);
    expect(run.output).toMatch(/planes de auto_explain/);
  });
});
