// 008 · T016 · Destino, psql y bloqueo de la medición de [V] 8 (tasks.md, «Carga sobre juntia-dev»). Solo juntia-dev:
// el mismo guardia que scripts/dev-target/ (guard.mjs) va antes de abrir ninguna conexión. La única conexión es la de
// .env.test (JUNTIA_DEV_DB_URL), la de las medidas en caliente. Sin conexión directa ni medidas en frío: quedan diferidas
// por la decisión 34.25 del maestro. Nunca se imprime una URL completa ni una contraseña.
import { spawn, spawnSync } from "node:child_process";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { findPsql, linkedRefs, loadEnvTest } from "../../../scripts/dev-target/env.mjs";
import { assertNoClientPlans, checkDevTarget, cleanPgEnv, DEV_REF, DevTargetError } from "../../../scripts/dev-target/guard.mjs";
import { acquireDevLock } from "../../../scripts/dev-target/lock.mjs";

/** Microsegundos de la época en el reloj del cliente. */
export const nowUs = () => Math.round((performance.timeOrigin + performance.now()) * 1000);

/** El destino validado: solo juntia-dev, con el mismo guardia que los comandos *:dev. */
export function perfTarget({ fileEnv, processEnv = {}, linked = [] }) {
  const target = checkDevTarget({ fileEnv, processEnv, linkedRefs: linked });
  if (target.ref !== DEV_REF) throw new DevTargetError(`la medición de [V] 8 solo corre en ${DEV_REF}`);
  return target;
}

// F195-02: este arnés solo sabe correr contra juntia-dev y no tiene ruta efímera. Queda suspendido hasta que la tenga.
const SUSPENDED = true;

/** .env.test, guardia, psql y bloqueo de un solo agente, como los comandos *:dev. */
export function openTarget(root, { command }) {
  if (SUSPENDED) throw new DevTargetError("el arnés de rendimiento está suspendido hasta tener un entorno efímero compatible (decisión 45; docs/TESTING.md); el opt-in de juntia-dev no lo habilita");
  const { commonDir, fileEnv } = loadEnvTest(root);
  const target = perfTarget({ fileEnv, processEnv: process.env, linked: linkedRefs(root, commonDir) });
  const psqlDir = findPsql();
  const psql = psqlDir ? join(psqlDir, "psql.exe") : "psql";
  const branch = spawnSync("git", ["branch", "--show-current"], { cwd: root, encoding: "utf8" }).stdout.trim();
  const release = acquireDevLock(join(commonDir, "juntia-dev.lock"), { branch, command });
  return { target, psql, release };
}

/** Un script entero por psql (siembra): ON_ERROR_STOP, sin psqlrc. Devuelve stdout; lanza con el SQLSTATE si falla. */
export function runScript(psql, dbUrl, sql) {
  const res = spawnSync(psql, ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"], {
    input: sql, encoding: "utf8", env: cleanPgEnv(process.env, dbUrl), maxBuffer: 256 * 1024 * 1024,
  });
  if (res.status !== 0) {
    const match = (res.stderr ?? "").match(/ERROR:\s+([0-9A-Z]{5}): ([^\n]*)/);
    throw new Error(match ? `psql: ${match[1]} ${match[2]}` : `psql terminó con ${res.status}: ${(res.stderr ?? "").split("\n").slice(-3).join(" ")}`);
  }
  return res.stdout;
}

/** Una conexión persistente (la de las medidas en caliente), como tests/integration/support/psql-client.ts. */
export class Session {
  constructor(psql, dbUrl, name = "caliente") {
    this.name = name; this.out = ""; this.err = ""; this.seq = 0; this.waiters = new Set();
    this.proc = spawn(psql, ["-X", "-qAt", "-v", "VERBOSITY=verbose"], { env: cleanPgEnv(process.env, dbUrl) });
    this.proc.stdout.setEncoding("utf8"); this.proc.stderr.setEncoding("utf8");
    this.proc.stdout.on("data", (c) => { this.out += c.replace(/\r/g, ""); this.wake(); });
    this.proc.stderr.on("data", (c) => { this.err += c.replace(/\r/g, ""); this.wake(); });
  }
  wake() { for (const w of [...this.waiters]) w(); }
  /** Corre `sql` y devuelve { rows, notices, error }. Los avisos (auto_explain) llegan por stderr. */
  run(sql) {
    assertNoClientPlans(sql);
    const id = `${this.name}_${++this.seq}`;
    const start = `__s_${id}__`, end = `__e_${id}__`;
    this.proc.stdin.write(`\\echo ${start}\n\\warn ${start}\n${sql}\n\\echo ${end}\n\\warn ${end}\n`);
    return new Promise((resolve) => {
      const check = () => {
        const between = (text) => { const a = text.indexOf(`${start}\n`), b = text.indexOf(`${end}\n`); return a >= 0 && b > a ? text.slice(a + start.length + 1, b) : null; };
        const out = between(this.out), err = between(this.err);
        if (out === null || err === null) return;
        this.waiters.delete(check);
        this.out = this.out.slice(this.out.indexOf(`${end}\n`) + end.length + 1);
        this.err = this.err.slice(this.err.indexOf(`${end}\n`) + end.length + 1);
        const match = err.match(/ERROR:\s+([0-9A-Z]{5}): ([^\n]*)/);
        resolve({ rows: out.split("\n").filter(Boolean), notices: err, ...(match ? { error: { code: match[1], message: match[2].trim() } } : {}) });
      };
      this.waiters.add(check); check();
    });
  }
  async value(sql) {
    const r = await this.run(sql);
    if (r.error) throw Object.assign(new Error(`${this.name}: ${r.error.code} ${r.error.message}`), { code: r.error.code });
    return r.rows[r.rows.length - 1] ?? "";
  }
  async close() { if (this.proc.exitCode === null) { this.proc.stdin.end("\\q\n"); await new Promise((r) => this.proc.once("close", r)); } }
}
