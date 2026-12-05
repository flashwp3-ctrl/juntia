// 007 · T022 · Versiones por posición, corte de edición, compatibilidad, sugerencias, total y vistas previas
// (ADR-016 §3.4, §4, §7.4, §7.6; ADR-017 §4, [V] 4; research R10, R19). Todo con «hoy» inyectado.
import { D3, D6 } from "../golden/recurrences-2026";
import { pendingPreview, type Calendar } from "./calendar";
import { cutPosition, editCut, versionForPosition } from "./versions";
import { isLinkCompatible } from "./compat";
import { rankSuggestions, suggestionWindow } from "./suggestions";
import { expenseTotal } from "./total";
import { frequencyChangePreview } from "./preview";

describe("§4 · versión de cada posición", () => {
  const versions = [
    { version_no: 1, effective_from_position: 1, day_from_position: 1 },
    { version_no: 2, effective_from_position: 3, day_from_position: 4 },
    { version_no: 3, effective_from_position: 5, day_from_position: 4 },
  ];
  it("datos: la última con effective_from <= p; día: la última con day_from <= p", () => {
    expect(versionForPosition(versions, 2)).toEqual({ data: 1, day: 1 });
    expect(versionForPosition(versions, 3)).toEqual({ data: 2, day: 1 });
    expect(versionForPosition(versions, 4)).toEqual({ data: 2, day: 3 });
    expect(versionForPosition(versions, 9)).toEqual({ data: 3, day: 3 });
  });
});

describe("§3.4 · corte de una edición hecha el día E", () => {
  const monthly = (ref: number): Calendar => ({ unit: "month", interval: 1, origin: "2026-01-01", days: [{ from: 1, ref_day: ref }] });
  it("F103-1: del 10 al 20 el 20 de enero → c = 1, todo desde 2", () => {
    expect(editCut(monthly(10), new Map(), "2026-01-20", { ref_day: 20 })).toEqual({ c: 1, effectiveFrom: 2, dayFrom: 2 });
  });
  it("F103-2: del 31 al 15 el 5 de febrero → febrero pasa al 15 (> E)", () => {
    expect(editCut(monthly(31), new Map(), "2026-02-05", { ref_day: 15 })).toEqual({ c: 1, effectiveFrom: 2, dayFrom: 2 });
  });
  it("F103-14: del último día al 15 el 25 de febrero → regla del periodo en curso, día desde c + 2", () => {
    expect(editCut(monthly(31), new Map(), "2026-02-25", { ref_day: 15 })).toEqual({ c: 1, effectiveFrom: 2, dayFrom: 3 });
  });
  it("una edición solo de datos hereda el day_from de la anterior", () => {
    const cal: Calendar = { unit: "month", interval: 1, origin: "2026-01-01", days: [{ from: 1, ref_day: 31 }, { from: 3, ref_day: 15 }] };
    expect(editCut(cal, new Map(), "2026-02-26", null)).toEqual({ c: 1, effectiveFrom: 2, dayFrom: 3 });
  });
  it("una posición con fecha fijada <= E entra en el corte aunque su fecha calculada sea posterior", () => {
    expect(editCut(monthly(20), new Map([[2, "2026-02-10"]]), "2026-02-15", { ref_day: 25 }).c).toBe(2);
  });
  // F143-5: el corte respeta N, la fecha final y las fechas fijadas, como el de SQL (recurring_occurrences_between).
  const daily = (extra: Partial<Calendar> = {}): Calendar => ({ unit: "day", interval: 1, origin: "2026-12-01", days: [{ from: 1 }], ...extra });
  it("F143-5: una diaria de hace seis días con N = 2 tiene c = 2, no 7", () => {
    expect(cutPosition(daily({ count: 2 }), new Map(), "2026-12-07")).toBe(2);
  });
  it("F143-5: con la fecha final ya pasada, c es la última posición <= la fecha final", () => {
    expect(cutPosition(daily({ end_date: "2026-12-04" }), new Map(), "2026-12-07")).toBe(4);
  });
  it("F143-5: con N agotado y posiciones con hechos, c no pasa de N y las fijadas <= E cuentan", () => {
    expect(cutPosition(daily({ count: 3 }), new Map([[2, "2026-12-02"], [3, "2026-12-03"]]), "2026-12-07")).toBe(3);
  });
  it("F143-5: una fijada después de E no entra en el corte aunque su fecha calculada sea anterior", () => {
    expect(cutPosition({ unit: "month", interval: 1, origin: "2026-11-01", days: [{ from: 1, ref_day: 5 }] }, new Map([[2, "2026-12-20"]]), "2026-12-10")).toBe(1);
  });
  it("F143-5: el arranque de «Cambiar frecuencia» usa el corte con N (c = N agotado, no más allá)", () => {
    const p = frequencyChangePreview({ calendar: daily({ count: 2 }), startDate: "2026-12-01", fixed: new Map(), facts: new Map(), today: "2026-12-07",
      next: { unit: "week", interval: 1, day: { weekday: 1 } } });
    expect(p.c).toBe(2);
    expect(p.nPrime).toBe(0);
  });
});

describe("§7.4 · compatibilidad de un vínculo (SC-007; P10)", () => {
  const sara = "S", tomas = "T", group = "G", goal = "M";
  it("tipo, contexto, meta y aportante", () => {
    const priv = { kind: "expense" as const, ownerId: sara, groupId: null, goalId: null };
    const shared = { kind: "expense" as const, ownerId: null, groupId: group, goalId: null };
    const contrib = { kind: "goal_contribution" as const, ownerId: sara, groupId: null, goalId: goal };
    expect(isLinkCompatible(priv, { type: "expense", ownerId: sara, groupId: null })).toBe(true);
    expect(isLinkCompatible(priv, { type: "expense", ownerId: tomas, groupId: null })).toBe(false);
    expect(isLinkCompatible(priv, { type: "expense", ownerId: null, groupId: group })).toBe(false);
    expect(isLinkCompatible(priv, { type: "income", ownerId: sara, groupId: null })).toBe(false);
    expect(isLinkCompatible(shared, { type: "expense", ownerId: null, groupId: group })).toBe(true);
    expect(isLinkCompatible(shared, { type: "expense", ownerId: sara, groupId: null })).toBe(false);
    expect(isLinkCompatible(shared, { type: "expense", ownerId: null, groupId: "otro" })).toBe(false);
    expect(isLinkCompatible(contrib, { type: "contribution", goalId: goal, memberId: sara })).toBe(true);
    expect(isLinkCompatible(contrib, { type: "contribution", goalId: goal, memberId: tomas })).toBe(false);
    expect(isLinkCompatible(contrib, { type: "contribution", goalId: "otra", memberId: sara })).toBe(false);
    expect(isLinkCompatible(contrib, { type: "expense", ownerId: sara, groupId: null })).toBe(false);
  });
});

describe("§7.6 · sugerencias: ventana, filtro y orden determinista", () => {
  it("w = la mitad del intervalo en días, entre 3 y 15 (15 en una sola fecha)", () => {
    expect(suggestionWindow("day", 1)).toBe(3);
    expect(suggestionWindow("week", 1)).toBe(3);
    expect(suggestionWindow("week", 2)).toBe(7);
    expect(suggestionWindow("semimonth", 1)).toBe(7);
    expect(suggestionWindow("month", 1)).toBe(15);
    expect(suggestionWindow("month", 12)).toBe(15);
    expect(suggestionWindow("once", 1)).toBe(15);
  });
  const instance = { plannedDate: "2026-11-12", unit: "month" as const, interval: 1, amount: { kind: "fixed" as const, amount: D6.expense.amount }, categoryId: "services" };
  const c = (id: string, date: string, amount: bigint, categoryId: string, createdAt: string) => ({ id, date, amountMinor: amount, categoryId, createdAt });
  it("importe igual, misma categoría, distancia, created_at más reciente e id; como mucho 3 y nunca después de hoy", () => {
    const cands = [
      c("a", "2026-11-12", 70_000n, "services", "2026-11-12T10:00:00Z"),
      c("b", "2026-11-20", 65_000n, "other", "2026-11-20T10:00:00Z"),
      c("c", "2026-11-10", 65_000n, "services", "2026-11-10T10:00:00Z"),
      c("d", "2026-11-14", 65_000n, "services", "2026-11-14T10:00:00Z"),
      c("e", "2026-11-14", 65_000n, "services", "2026-11-14T11:00:00Z"),
      c("f", "2026-11-28", 65_000n, "services", "2026-11-28T10:00:00Z"),
      c("g", "2026-10-20", 65_000n, "services", "2026-10-20T10:00:00Z"),
    ];
    expect(rankSuggestions(instance, cands, "2026-11-25")).toEqual(["e", "d", "c"]);
    expect(rankSuggestions(instance, cands, "2026-11-12")).toEqual(["c", "a"]);
  });
  it("un rango ordena por pertenencia; un importe desconocido no ordena", () => {
    const range = { ...instance, amount: { kind: "range" as const, min: 180_000n, max: 240_000n } };
    const cands = [c("x", "2026-11-12", 100_000n, "services", "2026-11-12T10:00:00Z"), c("y", "2026-11-13", 200_000n, "services", "2026-11-13T10:00:00Z")];
    expect(rankSuggestions(range, cands, "2026-11-30")).toEqual(["y", "x"]);
    expect(rankSuggestions({ ...instance, amount: { kind: "unknown" as const } }, cands, "2026-11-30")).toEqual(["x", "y"]);
  });
});

describe("ADR-017 §4 · total de gastos por confirmar del mes ([V] 4)", () => {
  const i = (state: string, plannedDate: string, amount: { kind: "fixed"; amount: bigint } | { kind: "range"; min: bigint; max: bigint } | { kind: "unknown" }, kind = "expense") =>
    ({ kind, state, plannedDate, amount }) as const;
  it("el ejemplo del ADR: confirmada fuera, pendiente y prevista dentro → $300.000", () => {
    const t = expenseTotal([
      i("confirmed", "2026-11-05", { kind: "fixed", amount: 800_000n }),
      i("pending", "2026-11-12", { kind: "fixed", amount: 100_000n }),
      i("forecast", "2026-11-20", { kind: "fixed", amount: 200_000n }),
    ], "2026-11");
    expect(t).toEqual({ included_count: 2, fixed_count: 2, fixed_minor: 300_000n, range_count: 0, range_min_minor: 0n, range_max_minor: 0n, unknown_count: 0 });
  });
  it("D-6: antes $160.000 + estimado; vinculado el celular, $95.000", () => {
    const before = expenseTotal([
      i("pending", "2026-11-12", { kind: "fixed", amount: 95_000n }), i("pending", "2026-11-08", { kind: "fixed", amount: 65_000n }),
      i("forecast", "2026-11-16", { kind: "range", min: 180_000n, max: 240_000n }),
    ], "2026-11");
    expect([before.fixed_minor, before.range_min_minor, before.range_max_minor]).toEqual([D6.totals.before.fixed, D6.totals.before.rangeMin, D6.totals.before.rangeMax]);
    const linked = expenseTotal([
      i("pending", "2026-11-12", { kind: "fixed", amount: 95_000n }), i("confirmed", "2026-11-08", { kind: "fixed", amount: 65_000n }),
      i("forecast", "2026-11-16", { kind: "range", min: 180_000n, max: 240_000n }),
    ], "2026-11");
    expect(linked.fixed_minor).toBe(D6.totals.linked.fixed);
  });
  it("excluye omitidas, canceladas, consumidas, fuera del calendario, otros meses, ingresos y aportes; ausencia = included_count 0", () => {
    const t = expenseTotal([
      i("skipped", "2026-11-01", { kind: "fixed", amount: 1n }), i("cancelled", "2026-11-01", { kind: "fixed", amount: 1n }),
      i("consumed", "2026-11-01", { kind: "fixed", amount: 1n }), i("outside", "2026-11-01", { kind: "fixed", amount: 1n }),
      i("pending", "2026-10-31", { kind: "fixed", amount: 1n }), i("pending", "2026-11-01", { kind: "fixed", amount: 1n }, "income"),
      i("pending", "2026-11-01", { kind: "fixed", amount: 1n }, "goal_contribution"),
    ], "2026-11");
    expect(t.included_count).toBe(0);
  });
  it("un desconocido cuenta en unknown_count y nunca suma cero", () => {
    expect(expenseTotal([i("pending", "2026-11-01", { kind: "unknown" })], "2026-11")).toMatchObject({ included_count: 1, unknown_count: 1, fixed_minor: 0n });
  });
  it("suma cerca de los límites sin perder precisión", () => {
    const max = 99_999_999_900n;
    const t = expenseTotal([0, 1, 2].map(() => i("pending", "2026-11-01", { kind: "fixed", amount: max })), "2026-11");
    expect(t.fixed_minor).toBe(max * 3n);
  });
});

describe("C-8 y R19 · vistas previas", () => {
  it("C-8: D-3 avisa 4 con sus fechas; con más de seis, el número, la primera y la última", () => {
    const cal: Calendar = { unit: "month", interval: 1, origin: "2026-08-01", days: [{ from: 1, ref_day: 12 }] };
    expect(pendingPreview(cal, D3.today)).toEqual({ count: 4, dates: [...D3.expectedDates], first: "2026-08-12", last: "2026-11-12" });
    const daily: Calendar = { unit: "day", interval: 1, origin: "2026-11-01", days: [{ from: 1 }] };
    expect(pendingPreview(daily, "2026-11-10")).toEqual({ count: 10, dates: null, first: "2026-11-01", last: "2026-11-10" });
  });
  const monthlyN: Calendar = { unit: "month", interval: 1, origin: "2026-01-01", days: [{ from: 1, ref_day: 10 }], count: 12 };
  it("R19 · c = 0: la nueva arranca por omisión en la fecha inicial de la anterior", () => {
    const p = frequencyChangePreview({ calendar: { ...monthlyN, origin: "2027-01-01" }, startDate: "2027-01-10", fixed: new Map(), facts: new Map(), today: "2026-12-03",
      next: { unit: "week", interval: 1, day: { weekday: 1 } } });
    expect(p).toMatchObject({ c: 0, nPrime: 12, start: "2027-01-10" });
  });
  it("de mensual a semanal: N′ = N − c − posiciones > c con hechos distintos de la cancelación; la nueva empieza tras el periodo de c", () => {
    const p = frequencyChangePreview({ calendar: monthlyN, startDate: "2026-01-10", fixed: new Map(), facts: new Map([[5, "skipped"], [6, "confirmed"], [7, "cancelled"]]),
      today: "2026-03-15", next: { unit: "week", interval: 1, day: { weekday: 1 } } });
    expect(p).toMatchObject({ c: 3, nPrime: 7, start: "2026-04-06" });
  });
  it("de anual (marzo) a mensual en junio con marzo llegado: la mensual empieza en marzo del año siguiente", () => {
    const yearly: Calendar = { unit: "month", interval: 12, origin: "2026-03-01", days: [{ from: 1, ref_day: 10 }] };
    const p = frequencyChangePreview({ calendar: yearly, startDate: "2026-03-10", fixed: new Map(), facts: new Map(), today: "2026-06-15",
      next: { unit: "month", interval: 1, day: { ref_day: 10 } } });
    expect(p).toMatchObject({ c: 1, nPrime: null, start: "2027-03-10" });
  });
  // F143-11 (B): hacia una sola fecha, cuando el periodo siguiente a c ya empezó (el 1 de marzo, con E el 5 y el día 10),
  // el arranque avanza al primer día > E: el periodo de `once` es su fecha. Con N = 2, 3 y 4, N′ = 0, 1 y 2.
  for (const [count, nPrime] of [[2, 0], [3, 1], [4, 2]] as const) {
    it(`F143-11: de mensual con N = ${count} a una sola fecha, con el periodo siguiente ya empezado: N′ = ${nPrime} y el arranque es el día después de E`, () => {
      const p = frequencyChangePreview({ calendar: { ...monthlyN, count }, startDate: "2026-01-10", fixed: new Map(), facts: new Map(), today: "2026-03-05",
        next: { unit: "once", interval: 1, day: {} } });
      expect(p).toEqual({ c: 2, nPrime, start: "2026-03-06" });
    });
  }
  it("F143-11: hacia una sola fecha, cuando el periodo siguiente aún no empieza, arranca en su comienzo", () => {
    const p = frequencyChangePreview({ calendar: { ...monthlyN, count: 3 }, startDate: "2026-01-10", fixed: new Map(), facts: new Map(), today: "2026-02-15",
      next: { unit: "once", interval: 1, day: {} } });
    expect(p).toEqual({ c: 2, nPrime: 1, start: "2026-03-01" });
  });
  it("N′ <= 0 se informa para pedir la ampliación explícita", () => {
    const p = frequencyChangePreview({ calendar: { ...monthlyN, count: 3 }, startDate: "2026-01-10", fixed: new Map(), facts: new Map(), today: "2026-03-15",
      next: { unit: "week", interval: 1, day: { weekday: 1 } } });
    expect(p.nPrime).toBe(0);
  });
});
