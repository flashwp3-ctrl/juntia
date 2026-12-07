// 007 · Las partes de un gasto compartido confirmado con otro importe u otro reparto (defecto de la corrida T079 de A2c) — capa:
// unidad. Sin partes, la base reutiliza las de la versión, que no suman otro importe (JT110 `invalidSplit`). Datos ficticios.
import { describe, expect, it } from "vitest";
import { SARA, TOMAS, members, minor } from "./occurrence-fixtures";
import { occurrenceDraftParts, withEffectiveSplit } from "./occurrence-split";

const equal = { splitMode: "equal", splitPercents: null };
const percent = { splitMode: "percent", splitPercents: [60, 40] };
const byAmount = { splitMode: "amount", splitPercents: null };
const FIXED = minor(95_000);

describe("occurrenceDraftParts", () => {
  it("sin otro importe ni otro modo, valen las partes de la versión (null): el toque único y el borrador sin cambios", () => {
    expect(occurrenceDraftParts({}, equal, FIXED, members)).toBeNull();
    expect(occurrenceDraftParts({ payer_user_id: TOMAS }, percent, FIXED, members)).toBeNull();
  });

  it("50/50 con otro importe: mitades y, si sobra un peso, para quien entró primero (ADR-002 v1)", () => {
    expect(occurrenceDraftParts({ amount_minor: minor(105_000) }, equal, FIXED, members)).toEqual({ [SARA]: minor(52_500), [TOMAS]: minor(52_500) });
    expect(occurrenceDraftParts({ amount_minor: minor(105_001) }, equal, FIXED, members)).toEqual({ [SARA]: minor(52_501), [TOMAS]: minor(52_500) });
  });

  it("por porcentaje con otro importe: los porcentajes de la versión con mayor residuo; el primero es de join_order 1", () => {
    expect(occurrenceDraftParts({ amount_minor: minor(105_001) }, percent, FIXED, members)).toEqual({ [SARA]: minor(63_001), [TOMAS]: minor(42_000) });
    // El orden de la lista no importa: manda join_order.
    expect(occurrenceDraftParts({ amount_minor: minor(105_001) }, percent, FIXED, [...members].reverse())).toEqual({ [SARA]: minor(63_001), [TOMAS]: minor(42_000) });
  });

  it("otro modo con el mismo importe: el total es el importe fijo de la versión", () => {
    expect(occurrenceDraftParts({ split_mode: "percent", split_percents: [60, 40] }, equal, FIXED, members)).toEqual({ [SARA]: minor(57_000), [TOMAS]: minor(38_000) });
    expect(occurrenceDraftParts({ split_mode: "equal" }, percent, FIXED, members)).toEqual({ [SARA]: minor(47_500), [TOMAS]: minor(47_500) });
    expect(occurrenceDraftParts({ split_mode: "percent", split_percents: [0, 100] }, equal, FIXED, members)).toEqual({ [SARA]: "0", [TOMAS]: minor(95_000) });
  });

  it("regla de rango (sin importe fijo): el total es el del borrador", () => {
    expect(occurrenceDraftParts({ amount_minor: minor(97_300) }, equal, null, members)).toEqual({ [SARA]: minor(48_650), [TOMAS]: minor(48_650) });
  });

  it("reparto por importe: con otro importe la hoja pide 50/50 y se reparte a partes iguales; sin modo nuevo no hay cálculo", () => {
    expect(occurrenceDraftParts({ amount_minor: minor(100_000), split_mode: "equal" }, byAmount, FIXED, members)).toEqual({ [SARA]: minor(50_000), [TOMAS]: minor(50_000) });
    expect(occurrenceDraftParts({ amount_minor: minor(100_000) }, byAmount, FIXED, members)).toBeNull();
  });

  it("sin los dos integrantes o sin total, no inventa partes", () => {
    expect(occurrenceDraftParts({ amount_minor: minor(100_000) }, equal, FIXED, null)).toBeNull();
    expect(occurrenceDraftParts({ amount_minor: minor(100_000) }, equal, FIXED, members.slice(0, 1))).toBeNull();
    expect(occurrenceDraftParts({ split_mode: "equal" }, percent, null, members)).toBeNull();
  });
});

describe("withEffectiveSplit (F157-1)", () => {
  it("solo otro porcentaje con el mismo importe: las partes del porcentaje nuevo", () => {
    expect(withEffectiveSplit({ split_mode: "percent", split_percents: [70, 30] }, percent, FIXED, members))
      .toEqual({ split_mode: "percent", split_percents: [70, 30], parts: { [SARA]: minor(66_500), [TOMAS]: minor(28_500) } });
  });

  it("a 50/50 desde porcentaje o desde partes: quita los porcentajes (null) y reparte a partes iguales", () => {
    for (const v of [percent, byAmount]) {
      expect(withEffectiveSplit({ split_mode: "equal" }, v, FIXED, members)).toEqual({ split_mode: "equal", split_percents: null, parts: { [SARA]: minor(47_500), [TOMAS]: minor(47_500) } });
    }
  });

  it("desde partes por importe a porcentaje", () => {
    expect(withEffectiveSplit({ split_mode: "percent", split_percents: [60, 40] }, byAmount, FIXED, members))
      .toEqual({ split_mode: "percent", split_percents: [60, 40], parts: { [SARA]: minor(57_000), [TOMAS]: minor(38_000) } });
  });

  it("sin cambios de importe ni de modo, no añade nada y no muta el borrador", () => {
    const draft = { payer_user_id: TOMAS };
    expect(withEffectiveSplit(draft, percent, FIXED, members)).toEqual({ payer_user_id: TOMAS });
    expect(draft).toEqual({ payer_user_id: TOMAS });
  });
});
