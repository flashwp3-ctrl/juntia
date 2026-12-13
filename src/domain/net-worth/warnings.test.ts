// 010 · T002 · Avisos al crear una otra deuda (P8b, P9 punto 3; FR-031, FR-036; Plan R10).
import { netWorthWarnings, normalizeName } from "./warnings";

const offPlan = { itemType: "off_plan" as const, status: "active" as const };

describe("netWorthWarnings", () => {
  it("P8b · con un inmueble sobre planos activo en el contexto, avisa de la constructora sin bloquear", () => {
    expect(netWorthWarnings({ draft: { name: "Saldo constructora", itemClass: "liability" }, credits: [], items: [offPlan] }))
      .toEqual(["offPlanBuilderBalance"]);
  });
  it("P8b punto 3 · sin el inmueble sobre planos, o con él archivado, no avisa", () => {
    expect(netWorthWarnings({ draft: { name: "Saldo constructora", itemClass: "liability" }, credits: [], items: [] })).toEqual([]);
    expect(netWorthWarnings({ draft: { name: "Saldo constructora", itemClass: "liability" }, credits: [], items: [{ ...offPlan, status: "archived" }] })).toEqual([]);
  });
  it("FR-031 · nombre igual al de un crédito activo, sin mayúsculas, tildes ni espacios sobrantes", () => {
    const credits = [{ name: "Crédito  carro ", status: "active" as const }];
    expect(netWorthWarnings({ draft: { name: "credito carro", itemClass: "liability" }, credits, items: [] })).toEqual(["possibleDoubleCount"]);
    expect(netWorthWarnings({ draft: { name: "Crédito moto", itemClass: "liability" }, credits, items: [] })).toEqual([]);
    expect(netWorthWarnings({ draft: { name: "Crédito carro", itemClass: "liability" }, credits: [{ name: "Crédito carro", status: "paid" }], items: [] })).toEqual([]);
  });
  it("P9 punto 3 · sin el crédito de la otra persona entre las entradas, ningún aviso", () => {
    expect(netWorthWarnings({ draft: { name: "Crédito carro", itemClass: "liability" }, credits: [], items: [] })).toEqual([]);
  });
  it("solo las otras deudas avisan; los dos avisos pueden ir juntos", () => {
    const credits = [{ name: "Vivienda", status: "active" as const }];
    expect(netWorthWarnings({ draft: { name: "Vivienda", itemClass: "asset" }, credits, items: [offPlan] })).toEqual([]);
    expect(netWorthWarnings({ draft: { name: "Vivienda", itemClass: "liability" }, credits, items: [offPlan] })).toEqual(["possibleDoubleCount", "offPlanBuilderBalance"]);
  });
  it("normalizeName", () => expect(normalizeName("  Crédito   CARRO ")).toBe("credito carro"));
});
