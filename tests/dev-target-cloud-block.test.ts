// Decisión 45: nada automatizado corre contra juntia-dev por defecto. El bloqueo está en la única puerta a `.env.test`.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadEnvTest } from "../scripts/dev-target/env.mjs";
import { assertDevCloudAllowed, CLOUD_OPT_IN } from "../scripts/dev-target/guard.mjs";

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
