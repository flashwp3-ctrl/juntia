// 008 · T016 · Destino, psql y bloqueo de la medición de [V] 8 (tasks.md, «Carga sobre juntia-dev»). Solo juntia-dev:
// el mismo guardia que scripts/dev-target/ (guard.mjs) va antes de abrir ninguna conexión. La conexión de las medidas en
// caliente es la de .env.test (JUNTIA_DEV_DB_URL); las medidas en frío van SOLO por la conexión directa
// (JUNTIA_DEV_DB_DIRECT_URL, db.<ref>.supabase.co:5432), que añade un fundador; si falta, se detiene. Nunca se imprime una
// URL completa ni una contraseña.
import { spawn, spawnSync } from "node:child_process";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { findPsql, linkedRefs, loadEnvTest } from "../../../scripts/dev-target/env.mjs";
import { checkDevTarget, cleanPgEnv, DEV_REF, DEV_VARS, DevTargetError } from "../../../scripts/dev-target/guard.mjs";
import { acquireDevLock } from "../../../scripts/dev-target/lock.mjs";

export const DIRECT_VAR = "JUNTIA_DEV_DB_DIRECT_URL";

/** Microsegundos de la época en el reloj del cliente. */
export const nowUs = () => Math.round((performance.timeOrigin + performance.now()) * 1000);

/**
 * El destino validado. Con `direct`, también la conexión directa, validada por el mismo guardia (usuario postgres, host
 * db.<DEV_REF>.supabase.co, puerto 5432, sin parámetros) y exigida explícitamente como directa.
 */
export function perfTarget({ fileEnv, processEnv = {}, linked = [], direct = false }) {
  const target = checkDevTarget({ fileEnv, processEnv, linkedRefs: linked });
  if (target.ref !== DEV_REF) throw new DevTargetError(`la medición de [V] 8 solo corre en ${DEV_REF}`);
  let directUrl = null;
  if (direct) {
    const raw = fileEnv[DIRECT_VAR]?.trim();
    if (!raw) throw new DevTargetError(`falta ${DIRECT_VAR} en .env.test (la conexión directa de juntia-dev, puerto 5432); la añade un fundador`);
    try {
      directUrl = checkDevTarget({ fileEnv: { ...fileEnv, [DEV_VARS.dbUrl]: raw }, processEnv, linkedRefs: linked }).dbUrl;
    } catch (error) {
      if (error instanceof DevTargetError) error.message = error.message.replaceAll(DEV_VARS.dbUrl, DIRECT_VAR);
      throw error;
    }
    if (new URL(directUrl).hostname !== `db.${DEV_REF}.supabase.co`) throw new DevTargetError(`${DIRECT_VAR} no es la conexión directa de ${DEV_REF}`);
  }
  return { ...target, directUrl };
}

/** .env.test, guardia, psql y bloqueo de un solo agente, como los comandos *:dev. */
export function openTarget(root, { direct = false, command }) {
  const { commonDir, fileEnv } = loadEnvTest(root);
  const target = perfTarget({ fileEnv, processEnv: process.env, linked: linkedRefs(root, commonDir), direct });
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

/** Una conexión persistente (la de las medidas en caliente y del desfase), como tests/integration/support/psql-client.ts. */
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

/**
 * Una medida en frío: una conexión directa NUEVA que no ejecuta nada antes de `measured` y que, después y en la misma
 * conexión, registra pg_backend_pid(), backend_start y statement_timestamp(). `openedAtClientUs` se toma justo antes de
 * abrir el proceso, así que es anterior a la apertura real (cota conservadora para la condición (c)).
 */
export function coldRun(psql, directUrl, measured, register) {
  return new Promise((resolve) => {
    const openedAtClientUs = nowUs();
    const proc = spawn(psql, ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"], { env: cleanPgEnv(process.env, directUrl) });
    let out = "", err = "";
    proc.stdout.setEncoding("utf8"); proc.stderr.setEncoding("utf8");
    proc.stdout.on("data", (c) => { out += c.replace(/\r/g, ""); });
    proc.stderr.on("data", (c) => { err += c.replace(/\r/g, ""); });
    proc.on("close", (status) => {
      const match = err.match(/ERROR:\s+([0-9A-Z]{5}): ([^\n]*)/);
      resolve({ status, openedAtClientUs, closedAtClientUs: nowUs(), rows: out.split("\n").filter(Boolean),
        ...(status !== 0 || match ? { error: { code: match?.[1] ?? "08000", message: match?.[2] ?? `psql terminó con ${status}` } } : {}) });
    });
    proc.stdin.end(`${measured}\n${register}\n`);
  });
}
