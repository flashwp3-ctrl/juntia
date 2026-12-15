// 007 · T022 · Estado derivado (ADR-016 §5, §6.1, §6.4, §8, §9; P8; SC-006; research R5, R11). «Hoy» inyectado.
import { D7 } from "../golden/recurrences-2026";
import { positions, type Calendar } from "./calendar";
import {
  ChainTooLongError, countByState, deriveOccurrenceState, effectiveMovement, enteredAt, ruleState, unskipAvailable,
  type ChainNode, type OccurrenceInput, type Pause,
} from "./state";

const none = { skipped: false, cancelled: false, link: null } as const;
const occ = (plannedDate: string, facts: Partial<OccurrenceInput["facts"]> = {}, extra: Partial<OccurrenceInput> = {}): OccurrenceInput =>
  ({ plannedDate, inCalendar: true, pauses: [], facts: { ...none, ...facts }, ...extra });

describe("§5 · precedencia: cancelada > omitida > confirmada > pendiente D1 > consumida > fuera > pendiente > prevista", () => {
  const pause: Pause[] = [{ started_on: "2027-02-01", ended_on: null }];
  it("cancelada gana a todo", () => {
    expect(deriveOccurrenceState(occ("2027-03-10", { cancelled: true, skipped: true, link: { effectiveActive: true } }, { pauses: pause }), "2027-03-01").state).toBe("cancelled");
  });
  it("omitida gana a confirmada y a la pausa", () => {
    expect(deriveOccurrenceState(occ("2027-03-10", { skipped: true, link: { effectiveActive: true } }, { pauses: pause }), "2027-03-01").state).toBe("skipped");
  });
  it("confirmada con el movimiento efectivo activo, aunque su fecha sea futura o caiga en una pausa", () => {
    expect(deriveOccurrenceState(occ("2027-03-10", { link: { effectiveActive: true } }, { pauses: pause }), "2027-01-01").state).toBe("confirmed");
  });
  it("D1: vínculo vigente con el efectivo anulado → pendiente (reabierta) aunque la fecha no haya llegado", () => {
    const s = deriveOccurrenceState(occ("2027-03-10", { link: { effectiveActive: false } }, { pauses: pause }), "2027-01-01");
    expect(s).toEqual({ state: "pending", reopened: true });
  });
  it("sin hechos y con su fecha en una pausa → consumida; fuera del calendario → no existe", () => {
    expect(deriveOccurrenceState(occ("2027-03-10", {}, { pauses: pause }), "2027-04-01").state).toBe("consumed");
    expect(deriveOccurrenceState(occ("2027-03-10", {}, { inCalendar: false }), "2027-04-01").state).toBe("outside");
  });
  it("sin hechos: pendiente si la fecha <= hoy, prevista si es futura", () => {
    expect(deriveOccurrenceState(occ("2027-03-10"), "2027-03-10")).toEqual({ state: "pending", reopened: false });
    expect(deriveOccurrenceState(occ("2027-03-10"), "2027-03-09")).toEqual({ state: "forecast", reopened: false });
  });
});

describe("§5 · los cuatro casos de F103-4", () => {
  const pause: Pause[] = [{ started_on: "2027-02-01", ended_on: "2027-03-01" }];
  it("omisión deshecha (fila sin hechos vigentes) con su fecha fijada en la pausa: consumida", () => {
    expect(deriveOccurrenceState(occ("2027-02-10", {}, { pauses: pause }), "2027-04-01").state).toBe("consumed");
  });
  it("omitida por adelantado dentro de la pausa: sigue omitida, no consumida", () => {
    expect(deriveOccurrenceState(occ("2027-02-10", { skipped: true }, { pauses: pause }), "2027-04-01").state).toBe("skipped");
  });
  it("confirmada por adelantado y anulada durante la pausa: pendiente por D1", () => {
    expect(deriveOccurrenceState(occ("2027-02-10", { link: { effectiveActive: false } }, { pauses: pause }), "2027-02-15")).toEqual({ state: "pending", reopened: true });
  });
  it("pendiente por D1 tras el fin de la regla: sigue pendiente y resoluble", () => {
    expect(deriveOccurrenceState(occ("2027-02-10", { link: { effectiveActive: false } }, { inCalendar: false }), "2027-05-01").state).toBe("pending");
  });
});

describe("§6.1 · estado de la recurrencia", () => {
  const base = { lifecycle: "open" as const, hasOpenPause: false, lastPositionDate: null, endDate: null };
  it("archivada > finalizada a mano > terminó sola > pausada > activa", () => {
    expect(ruleState({ ...base, lifecycle: "archived", hasOpenPause: true }, "2027-01-01")).toBe("archived");
    expect(ruleState({ ...base, lifecycle: "ended_manual" }, "2027-01-01")).toBe("ended_manual");
    expect(ruleState({ ...base, hasOpenPause: true, lastPositionDate: "2027-01-01" }, "2027-01-01")).toBe("ended_auto");
    expect(ruleState({ ...base, hasOpenPause: true }, "2027-01-01")).toBe("paused");
    expect(ruleState(base, "2027-01-01")).toBe("active");
  });
  it("fin por N: termina el día de la posición N; fin por fecha: el día siguiente a end_date (F103-2)", () => {
    expect(ruleState({ ...base, lastPositionDate: "2027-01-10" }, "2027-01-09")).toBe("active");
    expect(ruleState({ ...base, lastPositionDate: "2027-01-10" }, "2027-01-10")).toBe("ended_auto");
    expect(ruleState({ ...base, endDate: "2027-01-31" }, "2027-01-31")).toBe("active");
    expect(ruleState({ ...base, endDate: "2027-01-31" }, "2027-02-01")).toBe("ended_auto");
  });
  it("caso B: pausada el 9 de mayo y terminada sola el 10 aunque la pausa siga abierta (F101-15)", () => {
    const cal: Calendar = { unit: "month", interval: 1, origin: "2027-01-01", days: [{ from: 1, ref_day: 10 }], count: D7.caseB.count };
    const last = positions(cal, D7.caseB.count, "2099-12-31")[0]!.plannedDate;
    expect(ruleState({ ...base, hasOpenPause: true, lastPositionDate: last }, D7.caseB.pausedOn)).toBe("paused");
    expect(ruleState({ ...base, hasOpenPause: true, lastPositionDate: last }, D7.caseB.endedOn)).toBe("ended_auto");
  });
});

describe("§6.4 · deshacer una omisión", () => {
  const A = D7.caseA;
  const cal: Calendar = { unit: "month", interval: 1, origin: A.rule.origin, days: [{ from: 1, ref_day: A.rule.ref_day }] };
  const dateOf = (p: number) => positions(cal, p, "2099-12-31")[0]!.plannedDate;
  const pausesAt = (day: string): Pause[] => day < A.resumeOn ? [...A.pauses] : [A.pauses[0]!, { started_on: A.pauses[1]!.started_on, ended_on: A.resumeOn }];
  it.each(A.steps.map((s) => [s.step, s] as const))("caso A, paso %s", (_step, s) => {
    const ok = unskipAvailable({ lifecycle: "open", plannedDate: dateOf(s.position), pauses: pausesAt(s.undoOn) });
    if (s.expected === "notReversible") expect(ok).toBe(false);
    else {
      expect(ok).toBe(true);
      expect(deriveOccurrenceState(occ(dateOf(s.position), {}, { pauses: pausesAt(s.undoOn) }), s.undoOn).state).toBe(s.expected);
    }
  });
  it("caso A, paso e: tras reanudar el 1 de junio la posición 6 se genera y la 5 sigue omitida", () => {
    expect(deriveOccurrenceState(occ(dateOf(6), {}, { pauses: pausesAt("2027-06-01") }), "2027-06-01").state).toBe("forecast");
    expect(deriveOccurrenceState(occ(dateOf(5), { skipped: true }, { pauses: pausesAt("2027-06-01") }), "2027-06-01").state).toBe("skipped");
  });
  it("caso A, paso h: con la regla finalizada a mano, no disponible aunque por fecha sería pendiente (D4)", () => {
    expect(unskipAvailable({ lifecycle: "ended_manual", plannedDate: dateOf(4), pauses: pausesAt("2027-06-08") })).toBe(false);
  });
  it("caso B: con la terminación automática, deshacer a sí (pendiente) y d no", () => {
    const pauses: Pause[] = [...A.pauses];
    expect(unskipAvailable({ lifecycle: "open", plannedDate: dateOf(1), pauses })).toBe(true);
    expect(unskipAvailable({ lifecycle: "open", plannedDate: dateOf(5), pauses })).toBe(false);
  });
  it("caso C: la omitida conserva el 15 (P7 (a)) y, con la pausa del 5 al 20 de enero, no se deshace", () => {
    const C = D7.caseC;
    const c: Calendar = { unit: "month", interval: 1, origin: C.origin, days: [{ from: 1, ref_day: C.ref_day }, { from: 2, ref_day: C.editTo }] };
    const fixed = positions({ ...c, days: [{ from: 1, ref_day: C.ref_day }] }, C.skipPosition, "2099-12-31")[0]!.plannedDate;
    expect(fixed).toBe("2027-01-15");
    expect(positions(c, 3, "2099-12-31")[0]!.plannedDate).toBe("2027-02-25");
    expect(unskipAvailable({ lifecycle: "open", plannedDate: fixed, pauses: [C.pause] })).toBe(false);
  });
  it("caso D: deshacer la omisión de la última posición la deja pendiente y la regla sigue terminada sola", () => {
    const D = D7.caseD;
    const fixed = "2027-01-15";
    expect(unskipAvailable({ lifecycle: "open", plannedDate: fixed, pauses: [] })).toBe(true);
    expect(deriveOccurrenceState(occ(fixed), "2027-01-17").state).toBe("pending");
    expect(ruleState({ lifecycle: "open", hasOpenPause: false, lastPositionDate: fixed, endDate: null }, "2027-01-17")).toBe("ended_auto");
    expect(D.count).toBe(2);
  });
});

describe("§8 · movimiento efectivo y cadena (R5; P5; D-6)", () => {
  const nodes: Record<string, ChainNode> = {
    T1: { id: "T1", active: false, movedTo: "T2", restoredBy: null },
    T2: { id: "T2", active: false, movedTo: null, restoredBy: "T3" },
    T3: { id: "T3", active: true, movedTo: null, restoredBy: null },
  };
  const at = (id: string) => nodes[id]!;
  it("un gasto privado sigue la cadena T1 → T2 → T3", () => {
    expect(effectiveMovement({ kind: "private_expense", id: "T1" }, at)).toEqual({ id: "T3", active: true });
  });
  it("P6 (opción C): un vínculo compartido a T2 no tiene cadena y ve T2 anulado", () => {
    expect(effectiveMovement({ kind: "shared_expense", id: "T2" }, at)).toEqual({ id: "T2", active: false });
  });
  it("la anulación económica de T3 reabre la privada (D1)", () => {
    const voided = (id: string) => (id === "T3" ? { ...nodes.T3!, active: false } : at(id));
    expect(effectiveMovement({ kind: "private_expense", id: "T1" }, voided)).toEqual({ id: "T3", active: false });
  });
  it("una cadena de 65 pasos se rechaza, nunca se trunca (F141-2)", () => {
    const long = (id: string): ChainNode => {
      const n = Number(id.slice(1));
      return { id, active: n === 65, movedTo: n < 65 ? `L${n + 1}` : null, restoredBy: null };
    };
    expect(() => effectiveMovement({ kind: "private_expense", id: "L1" }, long)).toThrow(ChainTooLongError);
    const ok = (id: string): ChainNode => {
      const n = Number(id.slice(1));
      return { id, active: n === 64, movedTo: n < 64 ? `L${n + 1}` : null, restoredBy: null };
    };
    expect(effectiveMovement({ kind: "private_expense", id: "L1" }, ok)).toEqual({ id: "L64", active: true });
  });
});

describe("R11 · entrada a «Por confirmar» (caso E de D-7)", () => {
  const ruleCreatedAt = "2027-03-01T15:00:00Z";
  it("pendiente por fecha: el mayor entre el inicio del día previsto en Bogotá y la creación de la regla", () => {
    expect(enteredAt({ plannedDate: "2027-03-10", ruleCreatedAt }, "2027-03-12")).toBe("2027-03-10T05:00:00.000Z");
    expect(enteredAt({ plannedDate: "2027-02-10", ruleCreatedAt }, "2027-03-12")).toBe("2027-03-01T15:00:00.000Z");
  });
  it("pasos 2 a 6: la reapertura usa voided_at, la omisión deshecha la reemplaza y al llegar la fecha no cambia", () => {
    const voidedAt = "2027-03-02T14:00:00Z", unskippedAt = "2027-03-03T16:00:00Z";
    const before = enteredAt({ plannedDate: "2027-03-11", ruleCreatedAt, reopenedVoidedAt: voidedAt }, "2027-03-02");
    expect(before).toBe("2027-03-02T14:00:00.000Z");
    const afterUnskip = enteredAt({ plannedDate: "2027-03-11", ruleCreatedAt, reopenedVoidedAt: voidedAt, unskippedAt }, "2027-03-03");
    expect(afterUnskip).toBe("2027-03-03T16:00:00.000Z");
    const onDate = enteredAt({ plannedDate: "2027-03-11", ruleCreatedAt, reopenedVoidedAt: voidedAt, unskippedAt }, "2027-03-11");
    expect(onDate).toBe(afterUnskip);
  });
});

describe("M1b · countByState: el resumen del mes cuenta por estado visible, sin importes", () => {
  it("cuenta cada estado con rótulo e ignora los que no lo tienen (consumida, fuera, ni una clave del prototipo)", () => {
    expect(countByState(["pending", "pending", "forecast", "confirmed", "pending", "skipped", "consumed", "outside", "toString", "pending", "forecast", "forecast", "confirmed"]))
      .toEqual({ pending: 4, forecast: 3, confirmed: 2, skipped: 1, cancelled: 0 });
  });
  it("sin instancias, todo en cero", () => {
    expect(countByState([])).toEqual({ forecast: 0, pending: 0, confirmed: 0, skipped: 0, cancelled: 0 });
  });
});
