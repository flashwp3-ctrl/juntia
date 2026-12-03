// 006-T068 · F137-1 (revisión del #137): «Volver la devuelve a su sitio» (comp 12). El origen viaja en `?desde=` y se valida
// contra una lista cerrada: solo `inicio` vuelve a Inicio; cualquier otro valor (o ninguno) vuelve a la lista de Planes. Nunca
// una URL libre, así que no hay redirección abierta.
import { describe, expect, it } from "vitest";
import { planBackHref, planHref } from "./format";

describe("Origen del detalle de un plan (F137-1)", () => {
  it("la tarjeta de Inicio enlaza con su origen; la lista, sin él", () => {
    expect(planHref("p1", "inicio")).toBe("/actividad/planes/p1?desde=inicio");
    expect(planHref("p1")).toBe("/actividad/planes/p1");
  });
  it("«Volver» lleva a Inicio solo con `desde=inicio`; por defecto, a la lista", () => {
    expect(planBackHref("inicio")).toBe("/");
    expect(planBackHref(undefined)).toBe("/actividad/planes");
    expect(planBackHref(["inicio"])).toBe("/actividad/planes");
  });
  it("nunca una URL libre: cualquier otro valor vuelve a la lista", () => {
    for (const value of ["https://ejemplo.com", "//ejemplo.com", "/cuenta", "/", "Inicio", "inicio/", ""]) expect(planBackHref(value)).toBe("/actividad/planes");
  });
});
