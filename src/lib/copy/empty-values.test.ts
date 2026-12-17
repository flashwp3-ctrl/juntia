// Plantillas de copy con un valor vacío — capa: componentes (función pura). PR #207 (fundadores, 15 dic 2026: «el boton dice
// registrar gasto de eso no se entiende»): con el monto o el nombre vacíos, el texto no deja una preposición colgando ni un
// separador suelto.
import { describe, expect, it } from "vitest";
import { copy } from "./es";

describe("plantillas con valores vacíos", () => {
  it.each([
    ["goalExpense.submit.own", copy.goalExpense.submit.own(""), "Registrar gasto"],
    ["goalExpense.submit.ask", copy.goalExpense.submit.ask(""), "Registrar y pedir aprobación"],
    ["goalExpense.ledger.exceedsAvailable", copy.goalExpense.ledger.exceedsAvailable("", "$10.000"), "Tu pareja tiene $10.000 disponibles."],
    ["shared.split.subtitle", copy.shared.split.subtitle("", "$0"), "$0"],
    ["shared.row.meta", copy.shared.row.meta("", "50/50"), "50/50"],
    ["shared.row.table", copy.shared.row.table("", "50/50"), "50/50"],
    ["plan.errors.alreadyExists", copy.plan.errors.alreadyExists(""), "Este presupuesto ya existe."],
    ["plan.errors.versionConflict", copy.plan.errors.versionConflict(""), "Este presupuesto cambió en otro lugar."],
    ["balance.settlement.errors.versionConflict", copy.balance.settlement.errors.versionConflict(""), "Esta liquidación cambió antes. Ya ves lo último."],
  ])("%s", (_, text, expected) => {
    expect(text).toBe(expected);
    expect(text).not.toMatch(/(^| )(de|a|Pagó)$|^ ·| · $|  /);
  });

  it("con valores, el texto de siempre", () => {
    expect(copy.goalExpense.submit.own("$45.000")).toBe("Registrar gasto de $45.000");
    expect(copy.goalExpense.submit.ask("Sara")).toBe("Registrar y pedir a Sara");
    expect(copy.shared.row.meta("Sara", "50/50")).toBe("Pagó Sara · 50/50");
    expect(copy.shared.split.subtitle("Mercado", "$0")).toBe("Mercado · $0");
  });
});
