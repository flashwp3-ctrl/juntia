// 006 PR B · lógica de pantalla de Planes, sin maqueta (FR-040, FR-041, FR-050, FR-051, FR-015; Q12, Q18; D1(b);
// contracts/ui.md). Las pruebas de componentes de T049–T066 se escriben con el comp; esto es lo que no depende de él.
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";
import { dropOnContextChange, groupOutings, homeSuggestion, outingRejection, pickerState, undoNotice, type OutingSummary } from "./model";

const plan = (over: Partial<OutingSummary>): OutingSummary => ({ id: "p", scope: "me", name: "Plan", startsOn: null, endsOn: null,
  budgetMinor: null, outingType: null, status: "active", version: 1, totalMinor: 0n, createdAt: "2026-11-01T12:00:00-05:00", ...over });

describe("Lista (FR-040, FR-041)", () => {
  const plans = [
    plan({ id: "a", scope: "me", name: "Ir al pueblo", createdAt: "2026-11-02T12:00:00-05:00" }),
    plan({ id: "b", scope: "couple", name: "Cartagena", totalMinor: 240_000_000n, createdAt: "2026-11-03T12:00:00-05:00" }),
    plan({ id: "c", scope: "couple", name: "Cartagena 2024", status: "closed", startsOn: "2024-12-05", endsOn: "2024-12-09" }),
    plan({ id: "d", scope: "me", name: "Pueblo 2025", status: "closed", startsOn: "2025-06-01" }),
  ];
  it("en Yo: activos personales y, aparte, los de la pareja; cerrados en Histórico, sin un total común", () => {
    const g = groupOutings(plans, "me");
    expect(g.active.mine.map((p) => p.id)).toEqual(["a"]);
    expect(g.active.ours.map((p) => p.id)).toEqual(["b"]);
    expect(g.history.map((p) => p.id)).toEqual(["d", "c"]);
    expect(Object.keys(g)).not.toContain("total");
  });
  it("en Nosotros: solo los de la pareja", () => {
    const g = groupOutings(plans, "us");
    expect(g.active.mine).toEqual([]);
    expect(g.active.ours.map((p) => p.id)).toEqual(["b"]);
    expect(g.history.map((p) => p.id)).toEqual(["c"]);
  });
  it("una tarjeta de la pareja lleva su total compartido, el mismo que ve la otra persona", () => {
    expect(groupOutings(plans, "me").active.ours[0].totalMinor).toBe(240_000_000n);
  });
});

describe("Selector de Anotar (FR-050; Q18; D1(b))", () => {
  const plans = [
    plan({ id: "priv", scope: "me", name: "Ir al pueblo", startsOn: "2026-12-01" }),
    plan({ id: "ours", scope: "couple", name: "Cartagena", startsOn: "2026-12-05", endsOn: "2026-12-09" }),
    plan({ id: "closed", scope: "couple", name: "Cerrado", status: "closed", startsOn: "2026-12-05" }),
  ];
  it("en Yo: solo los planes personales activos (06·5c); la sugerencia no queda seleccionada", () => {
    const s = pickerState(plans, "me", "2026-12-06");
    expect(s.options.map((p) => p.id)).toEqual(["priv"]);
    expect(s.suggestion?.id).toBe("priv");
    expect(s.selected).toBeNull();
  });
  it("en Nosotros, nunca un plan cerrado; la sugerencia es el plan de la pareja de hoy", () => {
    expect(pickerState(plans, "us", "2026-12-06").suggestion?.id).toBe("ours");
  });
  it("en Nosotros: solo los de la pareja", () => {
    expect(pickerState(plans, "us", "2026-12-06").options.map((p) => p.id)).toEqual(["ours"]);
  });
  it("«hoy» es la fecha de Bogotá que recibe; sin ningún plan elegible, sin sugerencia y con la fila mínima", () => {
    expect(pickerState(plans, "us", "2026-12-04").suggestion).toBeNull();
    expect(pickerState([], "me", "2026-12-06")).toEqual({ options: [], suggestion: null, selected: null, minimal: true });
  });
  it("cambiar de contexto descarta un plan que deja de ser compatible y lo dice (FR-051)", () => {
    expect(dropOnContextChange(plans[1], "me")).toEqual(plans[1]); // «Cartagena es de la pareja; este gasto ya no lleva plan»
    expect(dropOnContextChange(plans[0], "us")).toEqual(plans[0]);
    expect(dropOnContextChange(plans[1], "us")).toBeNull();
    expect(dropOnContextChange(null, "us")).toBeNull();
  });
});

describe("Tarjeta de Inicio (006-T068; FR-040a; D3)", () => {
  const priv = plan({ id: "priv", scope: "me", name: "Ir a la finca", startsOn: "2026-11-28", endsOn: "2026-12-03" });
  const ours = plan({ id: "ours", scope: "couple", name: "Cartagena", startsOn: "2026-12-01", endsOn: "2026-12-09" });
  it("en Yo también es elegible un plan de la pareja, con el mismo desempate que Anotar (gana el de inicio más reciente)", () => {
    expect(homeSuggestion([priv, ours], "me", "2026-12-02")?.id).toBe("ours");
    expect(pickerState([priv, ours], "me", "2026-12-02").suggestion?.id).toBe("priv");
  });
  it("en Nosotros, nunca un plan personal", () => {
    expect(homeSuggestion([priv], "us", "2026-12-02")).toBeNull();
    expect(homeSuggestion([priv, ours], "us", "2026-12-02")?.id).toBe("ours");
  });
  it("sin plan elegible (sin planes, sin fechas, hoy fuera, cerrado), nada", () => {
    expect(homeSuggestion([], "me", "2026-12-02")).toBeNull();
    expect(homeSuggestion([plan({ id: "x", scope: "me", name: "Sin fechas" })], "me", "2026-12-02")).toBeNull();
    expect(homeSuggestion([priv, ours], "me", "2026-12-10")).toBeNull();
    expect(homeSuggestion([{ ...ours, status: "closed" }], "us", "2026-12-02")).toBeNull();
  });
  it("D-10b (contracts/dataset.md): F1 personal y F2 de la pareja compiten; Inicio · Yo y Nosotros → F2; Anotar · Yo → F1; Anotar · Nosotros → F2", () => {
    const f1 = plan({ id: "F1", scope: "me", startsOn: "2026-12-04", endsOn: "2026-12-08", createdAt: "2026-11-01T12:00:00-05:00" });
    const f2 = plan({ id: "F2", scope: "couple", startsOn: "2026-12-05", endsOn: "2026-12-09", createdAt: "2026-11-02T12:00:00-05:00", totalMinor: 240_000_000n, budgetMinor: 300_000_000n });
    expect(homeSuggestion([f1, f2], "me", "2026-12-06")?.id).toBe("F2");
    expect(homeSuggestion([f1, f2], "us", "2026-12-06")?.id).toBe("F2");
    expect(pickerState([f1, f2], "me", "2026-12-06").suggestion?.id).toBe("F1");
    expect(pickerState([f1, f2], "us", "2026-12-06").suggestion?.id).toBe("F2");
    // F3 (personal de Tomás) no llega a la lectura de Sara (RLS de outings_list); lo prueba home-plan.a11y.ts con sesión.
  });
  it("devuelve el plan completo que recibe (con su total, calculado en el servidor)", () => {
    expect(homeSuggestion([priv], "me", "2026-12-02")).toBe(priv);
  });
});

describe("Mensajes (contracts/ui.md; FR-015; F125-18)", () => {
  it("los tres avisos del Deshacer, siempre verdaderos", () => {
    expect(undoNotice({ outing: { id: "x", name: "Ir al pueblo" }, outing_skipped: null })).toBe("Gasto restaurado en Yo, en Ir al pueblo");
    expect(undoNotice({ outing: null, outing_skipped: { id: "x", name: "Ir al pueblo" } })).toBe("Gasto restaurado en Yo, sin plan. Ir al pueblo está cerrado");
    expect(undoNotice({ outing: null, outing_skipped: null })).toBe("Gasto restaurado en Yo, sin plan");
    expect(undoNotice({})).toBe("Gasto restaurado en Yo, sin plan");
  });
  it("los rechazos dicen qué pasó con el plan, con el texto literal", () => {
    expect(outingRejection("outingClosed", { plan: "Cartagena" })).toBe("Cartagena está cerrado. Reábrelo para cambiarlo.");
    expect(outingRejection("outingClosed", { plan: "Cartagena", action: "remove" })).toBe("Cartagena está cerrado. Reábrelo para quitar este gasto.");
    expect(outingRejection("outingClosed", { plan: "Ir al pueblo", action: "move" })).toBe("Ir al pueblo está cerrado. Reábrelo para mover este gasto.");
    expect(outingRejection("outingClosed", { action: "delete" })).toBe("Reábrelo para eliminarlo.");
    expect(outingRejection("outingSelectionChanged")).toBe("Uno de los gastos cambió. Revisa la selección.");
    expect(outingRejection("outingNotFound")).toBe(copy.outings.errors.outingNotFound);
  });
  it("ningún texto de Planes dice «debe», «Total gastado», «te alcanza» ni «puedes gastar» (GLOSSARY §9; DEC-R17)", () => {
    const all = JSON.stringify(copy.outings, (_k, v) => (typeof v === "function" ? v("X", 3) : v));
    expect(all).not.toMatch(/\bdebe\b|Total gastado|te alcanza|puedes gastar/i);
  });
});
