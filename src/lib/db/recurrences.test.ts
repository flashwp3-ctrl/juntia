// F147-6 (revisión del PR #147): una lectura de una regla que da `null` sin error (no existe o RLS no la deja ver) es
// `recurrenceNotFound`, nunca un fallo de carga; los errores reintentables se reintentan y los demás se propagan tal cual.
import { describe, expect, it, vi } from "vitest";
import { DbError } from "./errors";
import { inactivePrivateLinks, readOrNotFound } from "./recurrences";

describe("readOrNotFound", () => {
  it("un null sin error es recurrenceNotFound, sin reintentos", async () => {
    const request = vi.fn(async () => ({ data: null, error: null }));
    await expect(readOrNotFound(request)).rejects.toMatchObject({ kind: "recurrenceNotFound" });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("devuelve el dato cuando lo hay", async () => {
    await expect(readOrNotFound(async () => ({ data: { id: "r" }, error: null }))).resolves.toEqual({ id: "r" });
  });

  it("un error con código se mapea como siempre (JT401 también es recurrenceNotFound; 401 de sesión no)", async () => {
    await expect(readOrNotFound(async () => ({ data: null, error: { code: "JT401", message: "x" } }))).rejects.toMatchObject({ kind: "recurrenceNotFound" });
    const error = await readOrNotFound(async () => ({ data: null, error: { status: 401 } })).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DbError);
    expect((error as DbError).kind).toBe("notAuthenticated");
  });
});

// F155-2 (ronda 1 de GPT sobre e73b0ae): la lectura de los vínculos privados inactivos ya no se corta en 20. Pide páginas por el
// cursor (created_at, link_id) hasta una página corta, con los filtros de la cadena (me, gasto, inactivo, vigente).
describe("inactivePrivateLinks", () => {
  type Row = { link_id: string; created_at: string; rule_id: string; position: number; planned_date: string };
  const rows: Row[] = [...Array(25).keys()].map((n) => ({ link_id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    created_at: `2026-11-${String(n + 1).padStart(2, "0")}T00:00:00+00:00`, rule_id: "r", position: n + 1, planned_date: "2026-11-08" }));
  function fakeClient() {
    const calls: { filters: string[]; or: string | null; limit: number }[] = [];
    const client = {
      auth: { getClaims: async () => ({ data: { claims: { sub: "u" } }, error: null }) },
      from(table: string) {
        expect(table).toBe("recurring_link_history");
        const call = { filters: [] as string[], or: null as string | null, limit: 0 };
        calls.push(call);
        const q = {
          select: () => q,
          eq: (k: string, v: unknown) => { call.filters.push(`${k}=${String(v)}`); return q; },
          is: (k: string, v: unknown) => { call.filters.push(`${k} is ${String(v)}`); return q; },
          not: (k: string, op: string, v: unknown) => { call.filters.push(`${k} not ${op} ${String(v)}`); return q; },
          or: (s: string) => { call.or = s; return q; },
          order: () => q,
          limit: (n: number) => {
            call.limit = n;
            const start = calls.length === 1 ? 0 : rows.findIndex((r) => call.or?.includes(r.link_id)) + 1;
            return Promise.resolve({ data: rows.slice(start, start + n), error: null });
          },
        };
        return q;
      },
    };
    return { client: client as never, calls };
  }

  it("con 25 vínculos y páginas de 20, devuelve los 25 (el último, fuera de la primera página)", async () => {
    const { client, calls } = fakeClient();
    const out = await inactivePrivateLinks(client, { pageSize: 20 });
    expect(out).toHaveLength(25);
    expect(out[24]!.position).toBe(25);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.filters).toEqual(["context=me", "movement_type=expense", "movement_active=false", "superseded_at is null", "transaction_id not is null"]);
    expect(calls[1]!.or).toBe(`created_at.gt."${rows[19]!.created_at}",and(created_at.eq."${rows[19]!.created_at}",link_id.gt.${rows[19]!.link_id})`);
  });
});
