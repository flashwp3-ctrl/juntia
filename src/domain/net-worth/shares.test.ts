// 010 · T002 · Reparto de la participación (P5, P5b; Plan R5): mayor residuo, desempate por orden de ingreso, sin tope, y
// la propiedad de que por debajo del tope da lo mismo que creditShares de la 009.
import { MAX_COP_PESOS } from "../money";
import { creditShares } from "../credits";
import { P5, P5B } from "../golden/net-worth";
import { netWorthShares } from "./shares";

const members = (ana: number, beto: number) => [{ userId: "beto", joinOrder: 2, percent: beto }, { userId: "ana", joinOrder: 1, percent: ana }];

describe("netWorthShares", () => {
  it.each(P5.rows)("P5 · $name al peso, en orden de ingreso", (r) => {
    expect(netWorthShares(r.value, members(r.ana, r.beto))).toEqual([{ userId: "ana", amount: r.anaPart }, { userId: "beto", amount: r.betoPart }]);
  });
  it.each(P5B)("P5b · $name, por encima del tope de un gasto, sin error y al peso", (r) => {
    const parts = netWorthShares(r.value, members(r.ana, r.beto));
    expect(parts).toEqual([{ userId: "ana", amount: r.anaPart }, { userId: "beto", amount: r.betoPart }]);
    expect(parts[0]!.amount + parts[1]!.amount).toBe(r.value);
    // Por eso no se reutiliza creditShares: con este valor lanza el error de splitAmount.
    expect(() => creditShares(r.value, members(r.ana, r.beto))).toThrow(RangeError);
  });
  it("el crédito de P5 da lo mismo con el reparto de patrimonio que con creditShares (60/40)", () => {
    const m = members(P5.credit.ana, P5.credit.beto);
    expect(netWorthShares(P5.credit.value, m)).toEqual([{ userId: "ana", amount: P5.credit.anaPart }, { userId: "beto", amount: P5.credit.betoPart }]);
    expect(creditShares(P5.credit.value, m)).toEqual(netWorthShares(P5.credit.value, m));
  });
  it("propiedad: las partes suman el valor y, por debajo del tope, son iguales a creditShares", () => {
    let seed = 20261220;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
    for (let k = 0; k < 400; k++) {
      const value = BigInt(next()) * BigInt(next() % 1000) % (MAX_COP_PESOS + 1n);
      const ana = next() % 101;
      const m = members(ana, 100 - ana);
      const parts = netWorthShares(value, m);
      expect(parts.reduce((s, p) => s + p.amount, 0n)).toBe(value);
      expect(parts).toEqual(creditShares(value, m));
    }
  });
  it("0 reparte ceros; un 100/0 da todo a uno", () => {
    expect(netWorthShares(0n, members(50, 50))).toEqual([{ userId: "ana", amount: 0n }, { userId: "beto", amount: 0n }]);
    expect(netWorthShares(7n, members(0, 100))).toEqual([{ userId: "ana", amount: 0n }, { userId: "beto", amount: 7n }]);
  });
  it("rechaza porcentajes que no suman 100, negativos o un importe negativo", () => {
    expect(() => netWorthShares(10n, members(50, 49))).toThrow(RangeError);
    expect(() => netWorthShares(-1n, members(50, 50))).toThrow(RangeError);
    expect(() => netWorthShares(10n, [])).toThrow(RangeError);
  });
});
