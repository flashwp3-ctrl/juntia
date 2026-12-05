// 007 · Un cliente psql con identidad de petición, para las pruebas que necesitan una transacción abierta mientras otra
// sesión escribe (C2, concurrencia de Recurrentes). Cada cliente es una conexión propia, sin ON_ERROR_STOP, que devuelve
// el SQLSTATE de cada error (VERBOSITY=verbose). `as()` fija los claims del JWT de prueba y el rol authenticated, como
// hace PostgREST dentro de cada petición; «hoy» es el día de Bogotá (R18).
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { cleanPgEnv } from "../../../scripts/dev-target/guard.mjs";
import { assertTestTarget } from "../../support/dev-target";
import { runnerEnv } from "./env";

export type Outcome = { rows: string[]; error?: { code: string; message: string } };

function psqlEnv(): NodeJS.ProcessEnv {
  runnerEnv();
  const raw = process.env.DB_URL ?? "";
  assertTestTarget(raw, "El cliente psql de las pruebas");
  return cleanPgEnv(process.env, raw) as NodeJS.ProcessEnv;
}

export class PsqlClient {
  private out = "";
  private err = "";
  private seq = 0;
  private readonly waiters = new Set<() => void>();
  readonly proc: ChildProcessWithoutNullStreams;
  pid = 0;
  constructor(readonly name: string) {
    this.proc = spawn("psql", ["-X", "-qAt", "-v", "VERBOSITY=verbose"], { env: psqlEnv() });
    this.proc.stdout.setEncoding("utf8");
    this.proc.stderr.setEncoding("utf8");
    this.proc.stdout.on("data", (chunk: string) => { this.out += chunk.replace(/\r/g, ""); this.wake(); });
    this.proc.stderr.on("data", (chunk: string) => { this.err += chunk.replace(/\r/g, ""); this.wake(); });
  }
  private wake() { for (const waiter of [...this.waiters]) waiter(); }
  /** Abre la conexión y guarda su PID, para buscarla en pg_locks y pg_stat_activity. */
  async open() { this.pid = Number(await this.value("select pg_backend_pid();")); return this; }
  run(sql: string): Promise<Outcome> {
    const id = `${this.name}_${++this.seq}`;
    const start = `__psql_start_${id}__`, end = `__psql_end_${id}__`;
    this.proc.stdin.write(`\\echo ${start}\n\\warn ${start}\n${sql}\n\\echo ${end}\n\\warn ${end}\n`);
    return new Promise((resolve) => {
      const check = () => {
        const between = (text: string) => {
          const a = text.indexOf(`${start}\n`), b = text.indexOf(`${end}\n`);
          return a >= 0 && b > a ? text.slice(a + start.length + 1, b) : null;
        };
        const out = between(this.out), err = between(this.err);
        if (out === null || err === null) return;
        this.waiters.delete(check);
        const match = err.match(/ERROR:\s+([0-9A-Z]{5}): ([^\n]*)/);
        resolve({ rows: out.split("\n").filter(Boolean), ...(match ? { error: { code: match[1], message: match[2].trim() } } : {}) });
      };
      this.waiters.add(check);
      check();
    });
  }
  /** La última fila de la salida; un error se lanza con su SQLSTATE. */
  async value(sql: string) {
    const result = await this.run(sql);
    if (result.error) throw new Error(`${this.name}: ${result.error.code} ${result.error.message}`);
    return result.rows[result.rows.length - 1] ?? "";
  }
  async json(sql: string) { return JSON.parse(await this.value(sql)); }
  /** Identidad de la petición, como PostgREST: claims del JWT de prueba y un rol (authenticated por omisión). */
  async as(id: string, deadlockTimeout = "1s", role = "authenticated") {
    await this.value(`reset role; set deadlock_timeout='${deadlockTimeout}'; set timezone to 'America/Bogota';
select set_config('request.jwt.claims','{"sub":"${id}","role":"authenticated"}',false); set role ${role}; select 'ok';`);
  }
  async close() {
    if (this.proc.exitCode === null) { this.proc.stdin.end("rollback;\n\\q\n"); await new Promise((r) => this.proc.once("close", r)); }
  }
}
