// 007 · PR C · T104 (FR-070, FR-071; F142-10; ADR-019 §3 y §6). Escrita en rojo antes de T107.
// Un atajo rellena el borrador de Anotar y nunca guarda: rellenar es una función pura, sin escrituras. El borrador
// rellenado produce la misma entrada de guardado que el escrito a mano con los mismos valores, campo por campo.
import { fillFromPreset, PRESET_LIMIT, PRESET_NAME_MAX, presetsFor, saveEntry, type CapturePreset, type DraftValues } from "./index";

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const members = [{ userId: SARA, joinOrder: 1 }, { userId: TOMAS, joinOrder: 2 }];
const TODAY = "2026-12-09";

const lunch: CapturePreset = {
  id: "p-lunch", scope: "me", kind: "expense", name: "Almuerzo del trabajo", categoryId: "restaurants", amountMinor: null, split: null, note: null, version: 1,
};
const market: CapturePreset = {
  id: "p-market", scope: "couple", kind: "expense", name: "Mercado de la semana", categoryId: "market", amountMinor: "25000000",
  split: { payerUserId: TOMAS, splitMode: "percent", splitPercents: [60, 40], parts: null }, note: "Mercado", version: 3,
};
const rent: CapturePreset = {
  id: "p-rent", scope: "couple", kind: "expense", name: "Arriendo", categoryId: "home", amountMinor: "180000000",
  split: { payerUserId: SARA, splitMode: "amount", splitPercents: null, parts: { [SARA]: "100000000", [TOMAS]: "80000000" } }, note: null, version: 1,
};
const salary: CapturePreset = {
  id: "p-salary", scope: "me", kind: "income", name: "Salario", categoryId: "income", amountMinor: "400000000", split: null, note: null, version: 1,
};

describe("constantes del ADR-019", () => {
  it("P1: el tope es 10 por contexto; el nombre, hasta 40", () => {
    expect(PRESET_LIMIT).toBe(10);
    expect(PRESET_NAME_MAX).toBe(40);
  });
});

describe("presetsFor (P4: qué atajos enseña Anotar)", () => {
  const all = [lunch, market, salary, rent];
  it("en Yo, los privados propios y los de la pareja, en el orden recibido", () => {
    expect(presetsFor(all, "me").map((p) => p.id)).toEqual(["p-lunch", "p-market", "p-salary", "p-rent"]);
  });
  it("en Nosotros, solo los de la pareja", () => {
    expect(presetsFor(all, "us").map((p) => p.id)).toEqual(["p-market", "p-rent"]);
  });
  it("sin atajos, la lista está vacía (la fila no existe)", () => {
    expect(presetsFor([], "me")).toEqual([]);
    expect(presetsFor([lunch], "us")).toEqual([]);
  });
});

describe("fillFromPreset (FR-070: rellena el borrador, nunca guarda)", () => {
  it("un privado sin importe: tipo, categoría y contexto Yo; el importe queda vacío", () => {
    expect(fillFromPreset(lunch)).toEqual({ type: "expense", amountPesos: null, categoryId: "restaurants", description: "", context: "me", split: null });
  });
  it("uno de la pareja: el importe en pesos, la nota como descripción, el contexto Nosotros y su reparto", () => {
    expect(fillFromPreset(market)).toEqual({
      type: "expense", amountPesos: 250000, categoryId: "market", description: "Mercado", context: "us",
      split: { payerUserId: TOMAS, splitMode: "percent", splitPercents: [60, 40], parts: null },
    });
  });
  it("un ingreso es siempre privado (28.9)", () => {
    expect(fillFromPreset(salary)).toMatchObject({ type: "income", categoryId: "income", context: "me", split: null, amountPesos: 4000000 });
  });
  it("el borrador no lleva el atajo: ni su id, ni su nombre, ni su versión (§6: el movimiento no guarda de qué atajo salió)", () => {
    const filled = fillFromPreset(market);
    expect(Object.keys(filled).sort()).toEqual(["amountPesos", "categoryId", "context", "description", "split", "type"]);
    expect(JSON.stringify(filled)).not.toContain("p-market");
    expect(JSON.stringify(filled)).not.toContain("Mercado de la semana");
  });
  it("es puro: no cambia el atajo y devuelve un borrador nuevo cada vez", () => {
    const before = structuredClone(rent);
    const a = fillFromPreset(rent);
    const b = fillFromPreset(rent);
    expect(rent).toEqual(before);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
    expect(a.split).not.toBe(rent.split);
  });
});

describe("saveEntry (FR-071: la misma entrada de guardado que el borrador escrito a mano)", () => {
  const manual = (values: Partial<DraftValues>): DraftValues => ({
    type: "expense", amountPesos: null, categoryId: null, transactionDate: TODAY, description: "", context: "me", split: null, ...values,
  });
  const fromPreset = (preset: CapturePreset, patch: Partial<DraftValues> = {}): DraftValues => ({ ...fillFromPreset(preset), transactionDate: TODAY, ...patch });

  it("privado: rellenado y escribiendo el importe, igual que a mano", () => {
    const filled = saveEntry(fromPreset(lunch, { amountPesos: 32000 }), members);
    const typed = saveEntry(manual({ amountPesos: 32000, categoryId: "restaurants" }), members);
    expect(filled).toEqual(typed);
    expect(filled).toEqual({ context: "me", type: "expense", amountMinor: "3200000", categoryId: "restaurants", transactionDate: TODAY, description: null });
  });
  it("de la pareja por porcentaje: las partes las calcula ADR-002, igual que a mano", () => {
    const filled = saveEntry(fromPreset(market), members);
    const typed = saveEntry(manual({ amountPesos: 250000, categoryId: "market", description: "Mercado", context: "us",
      split: { payerUserId: TOMAS, splitMode: "percent", splitPercents: [60, 40], parts: null } }), members);
    expect(filled).toEqual(typed);
    expect(filled).toEqual({ context: "us", type: "expense", amountMinor: "25000000", categoryId: "market", transactionDate: TODAY, description: "Mercado",
      payerUserId: TOMAS, splitMode: "percent", splitPercents: [60, 40], parts: { [SARA]: "15000000", [TOMAS]: "10000000" } });
  });
  it("I1: con solo el pagador (copiado de un gasto por importe), guarda con ese pagador y el reparto inicial de Anotar, 50/50, como la hoja", () => {
    const payerOnly: CapturePreset = { ...market, id: "p-payer", split: { payerUserId: TOMAS, splitMode: null, splitPercents: null, parts: null } };
    expect(fillFromPreset(payerOnly).split).toEqual({ payerUserId: TOMAS, splitMode: null, splitPercents: null, parts: null });
    const filled = saveEntry(fromPreset(payerOnly), members);
    expect(filled).toEqual(saveEntry(manual({ amountPesos: 250000, categoryId: "market", description: "Mercado", context: "us",
      split: { payerUserId: TOMAS, splitMode: "equal", splitPercents: null, parts: null } }), members));
    expect(filled).toMatchObject({ payerUserId: TOMAS, splitMode: "equal", parts: { [SARA]: "12500000", [TOMAS]: "12500000" } });
  });
  it("I1: con solo el pagador y el reparto inicial efectivo de la hoja (70/30), ese reparto con ese pagador", () => {
    const payerOnly: CapturePreset = { ...market, id: "p-payer", split: { payerUserId: TOMAS, splitMode: null, splitPercents: null, parts: null } };
    expect(saveEntry(fromPreset(payerOnly), members, { splitMode: "percent", splitPercents: [70, 30], parts: null }))
      .toMatchObject({ payerUserId: TOMAS, splitMode: "percent", splitPercents: [70, 30], parts: { [SARA]: "17500000", [TOMAS]: "7500000" } });
  });
  it("F167-1: por importe con una parte en cero, las dos partes, también la de cero", () => {
    const fixed: CapturePreset = { ...market, id: "p-fixed", amountMinor: "8000000", split: { payerUserId: SARA, splitMode: "amount", splitPercents: null, parts: { [SARA]: "8000000", [TOMAS]: "0" } } };
    expect(saveEntry(fromPreset(fixed), members)).toMatchObject({ splitMode: "amount", parts: { [SARA]: "8000000", [TOMAS]: "0" } });
    expect(saveEntry(fromPreset(fixed, { amountPesos: 90000 }), members)).toBeNull();
  });
  it("de la pareja por importe: las partes de la plantilla", () => {
    expect(saveEntry(fromPreset(rent), members)).toEqual(saveEntry(manual({ amountPesos: 1800000, categoryId: "home", context: "us",
      split: { payerUserId: SARA, splitMode: "amount", splitPercents: null, parts: { [SARA]: "100000000", [TOMAS]: "80000000" } } }), members));
  });
  it("sin importe no hay entrada: el atajo nunca guarda por sí solo, falta lo que la persona escribe", () => {
    expect(saveEntry(fromPreset(lunch), members)).toBeNull();
  });
  it("un atajo no salta ninguna validación: un reparto por importe que no suma el importe escrito no da entrada", () => {
    expect(saveEntry(fromPreset(rent, { amountPesos: 1000000 }), members)).toBeNull();
    expect(saveEntry(manual({ amountPesos: 1000000, categoryId: "home", context: "us", split: rent.split }), members)).toBeNull();
  });
  it("cambiar el borrador después de rellenarlo cuenta como escribirlo a mano", () => {
    const filled = saveEntry(fromPreset(market, { amountPesos: 100000, description: "  Mercado grande  " }), members);
    const typed = saveEntry(manual({ amountPesos: 100000, categoryId: "market", description: "Mercado grande", context: "us", split: market.split }), members);
    expect(filled).toEqual(typed);
    expect(filled?.description).toBe("Mercado grande");
  });
});
