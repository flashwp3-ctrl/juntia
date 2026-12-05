// F147-6 (revisión del PR #147): una lectura de una regla que da `null` sin error (no existe o RLS no la deja ver) es
// `recurrenceNotFound`, nunca un fallo de carga; los errores reintentables se reintentan y los demás se propagan tal cual.
import { describe, expect, it, vi } from "vitest";
import { DbError } from "./errors";
import { readOrNotFound } from "./recurrences";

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
