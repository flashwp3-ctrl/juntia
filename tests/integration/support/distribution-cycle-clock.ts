// 008 · T034 · El reloj de la prueba del ciclo mensual (research R6, puntos 7 y 8; ADR-021 §3.7 y `[V]` 7; F173-4).
// Una sola conexión directa, una sola transacción que SIEMPRE se deshace: `end()` hace rollback y cierra, también si la
// prueba falla. Dentro de ella, cada día simulado D reemplaza juntia_private.distribution_today() por `return 'D'::date`;
// el DDL es transaccional, así que las demás sesiones siguen viendo la definición de la migración (una segunda conexión
// lo comprueba durante la prueba) y una conexión caída se deshace sola. Las escrituras de la distribución van por los
// núcleos `…_at` con p_today = D, con los claims de la persona y `set local role juntia_writer` (R6, punto 7); las
// lecturas y los hechos de dinero, por las funciones públicas de siempre con `set local role authenticated`. Este archivo
// no contiene la palabra que confirmaría la transacción: una prueba estática lo busca.
import { PsqlClient } from "./psql-client";

export type SqlValue = string | number | boolean | null | Record<string, unknown> | readonly unknown[];
export type CycleError = { code: string; message: string };

const UUID = /^[0-9a-f-]{36}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;
/** Un valor como literal SQL: texto entre comillas, objetos y listas como jsonb. */
export function literal(value: SqlValue): string {
  if (value === null) return "null";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "string") return quote(value);
  return `${quote(JSON.stringify(value))}::jsonb`;
}
const namedArgs = (args: Readonly<Record<string, SqlValue>>) => Object.entries(args).map(([k, v]) => `${k}=>${literal(v)}`).join(",");

export class CycleClock {
  private constructor(private readonly db: PsqlClient) {}

  /** Abre la conexión y la transacción. */
  static async open(): Promise<CycleClock> {
    const clock = new CycleClock(await new PsqlClient("Ciclo").open());
    await clock.must("begin; select 'ok';");
    return clock;
  }

  private async must(sql: string): Promise<string[]> {
    const result = await this.db.run(sql);
    if (result.error) throw new Error(`Ciclo: ${result.error.code} ${result.error.message}`);
    return result.rows;
  }

  /** Una sentencia como `role` con los claims de `person`, dentro de un savepoint: un error se deshace solo a él. */
  private async as(person: string, role: "authenticated" | "juntia_writer", sql: string): Promise<{ value: string } | { error: CycleError }> {
    if (!UUID.test(person)) throw new Error("Ciclo: persona inválida");
    const result = await this.db.run(`savepoint paso; reset role;
select set_config('request.jwt.claims','{"sub":"${person}","role":"authenticated"}',true);
set local role ${role};
${sql}`);
    await this.must(`${result.error ? "rollback to savepoint paso" : "release savepoint paso"}; reset role; select 'ok';`);
    if (result.error) return { error: result.error };
    return { value: result.rows[result.rows.length - 1] ?? "" };
  }

  /** El día simulado D de las lecturas, solo dentro de esta transacción (lo hace el dueño, postgres). */
  async setDay(day: string): Promise<void> {
    if (!DAY.test(day)) throw new Error("Ciclo: día inválido");
    await this.must(`reset role; create or replace function juntia_private.distribution_today() returns date
language sql stable security invoker set search_path='' return '${day}'::date; select 'ok';`);
  }

  /** Un núcleo `…_at` con p_today = D, como juntia_writer con los claims de la persona. Devuelve el jsonb o el error. */
  async core(person: string, name: "save_distribution_standing_at" | "save_distribution_adjustment_at" | "clear_distribution_adjustment_at",
    args: Readonly<Record<string, SqlValue>>) {
    const out = await this.as(person, "juntia_writer", `select juntia_private.${name}(${namedArgs(args)})::text;`);
    return "error" in out ? out : { value: JSON.parse(out.value) as Record<string, unknown> };
  }

  /** Una función pública como authenticated con los claims de la persona; un error se lanza con su código. */
  async rpc<T = Record<string, unknown>>(person: string, name: string, args: Readonly<Record<string, SqlValue>>): Promise<T> {
    if (!/^\w+$/.test(name)) throw new Error("Ciclo: función inválida");
    const out = await this.as(person, "authenticated", `select to_jsonb(public.${name}(${namedArgs(args)}))::text;`);
    if ("error" in out) throw new Error(`${name}: ${out.error.code} ${out.error.message}`);
    return JSON.parse(out.value) as T;
  }

  /** Una lectura como authenticated (una expresión que devuelve texto). */
  async read(person: string, expression: string): Promise<string> {
    const out = await this.as(person, "authenticated", `select (${expression})::text;`);
    if ("error" in out) throw new Error(`lectura: ${out.error.code} ${out.error.message}`);
    return out.value;
  }

  /** SQL como dueño, dentro de la misma transacción (preparación: metas, ids, versiones). Devuelve la última fila. */
  async owner(sql: string): Promise<string> {
    const rows = await this.must(`reset role; ${sql}`);
    return rows[rows.length - 1] ?? "";
  }

  /** Deshace todo y cierra. Siempre en un finally. */
  async end(): Promise<void> {
    try { await this.db.run("rollback;"); } finally { await this.db.close(); }
  }
}
