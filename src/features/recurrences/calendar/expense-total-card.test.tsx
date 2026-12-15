// 007 PR B2 · T086 — capa: componentes (Vitest, proyecto components). El total de gastos del mes (07·6, Q15 (b) en la variante
// b2; FR-045–FR-047; ADR-017 §4, reglas 1 a 6; P-2, P-3, P-5). Los fijos y los estimados por separado, con el rótulo y la nota
// literales de P-3 en Yo y en Nosotros; la ausencia sin cifra ([V] 3); las cifras de D-6 en los tres momentos de P6; ninguna
// palabra prohibida ([V] 7). Importes hipotéticos de contracts/dataset.md.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";
import { totalRaw } from "./calendar-fixtures";
import { expenseTotalView } from "./calendar-model";
import { ExpenseTotalCard } from "./expense-total-card";

const t = copy.recurrences.total;
const card = (context: "me" | "us", raw: Parameters<typeof totalRaw>[0]) =>
  render(<ExpenseTotalCard context={context} month="2026-11" total={expenseTotalView(totalRaw(raw))} />);
const text = () => (document.body.textContent ?? "").replace(/ /g, " ");

describe("07·6 · total b2 en Yo (P-3)", () => {
  it("el rótulo y la nota literales, los fijos y los estimados por separado (Sara: $2.158.900 en 3 fijos; 1 estimado)", () => {
    card("me", { fixed: [3, 2_158_900], range: [1, 60_000, 90_000] });
    expect(screen.getByText(t.label.me("noviembre"))).toBeTruthy();
    expect(screen.getByText(t.note.me)).toBeTruthy();
    // B2: una línea aparte dice qué filas cuentan; el rótulo y la nota siguen literales.
    expect(screen.getByText(t.scope.me)).toBeTruthy();
    expect(text()).toContain("$2.158.900 en 3 gastos fijos");
    expect(text()).toContain("1 estimado entre $60.000 y $90.000");
    // b2: nunca un único número que sume rangos ni un rango que mezcle los fijos (regla 2; P-2).
    expect(text()).not.toMatch(/\$2\.218\.900|\$2\.248\.900/);
  });
});

describe("07·6g–6i · total b2 en Nosotros, los tres momentos de P6 (D-6)", () => {
  it.each([
    ["antes", [2, 160_000], "$160.000 en 2 gastos fijos"],
    ["vinculado", [1, 95_000], "$95.000 en 1 gasto fijo"],
    ["deshecho", [2, 160_000], "$160.000 en 2 gastos fijos"],
  ] as const)("%s: %s", (_moment, fixed, line) => {
    card("us", { fixed: [...fixed], range: [1, 180_000, 240_000] });
    expect(screen.getByText(t.label.us("noviembre"))).toBeTruthy();
    expect(screen.getByText(t.note.us)).toBeTruthy();
    // B2: en Nosotros, el aporte a una meta compartida no entra en el total, y la tarjeta lo dice.
    expect(screen.getByText(t.scope.us)).toBeTruthy();
    expect(text()).toContain(line);
    expect(text()).toContain("1 estimado entre $180.000 y $240.000");
  });
});

describe("07·6j · casos de b2", () => {
  it("solo fijos: sin línea de estimados", () => {
    card("me", { fixed: [2, 170_000] });
    expect(text()).toContain("$170.000 en 2 gastos fijos");
    expect(text()).not.toMatch(/estimado/);
  });

  it("solo estimados: sin línea de fijos y nunca «$0» (regla 4)", () => {
    card("us", { range: [1, 180_000, 240_000] });
    expect(text()).toContain("1 estimado entre $180.000 y $240.000");
    expect(text()).not.toMatch(/gastos? fijos?/);
    expect(text()).not.toMatch(/\$\s?0(?![.\d])/);
  });

  it("la ausencia no es cero: sin cifra, con la frase neutra (regla 1; ADR-017 [V] 3)", () => {
    card("me", {});
    expect(screen.getByText(t.absence)).toBeTruthy();
    expect(text()).not.toMatch(/\$/);
    // El rótulo sigue diciendo qué se cuenta; la nota de la cifra no aparece sin cifra.
    expect(screen.getByText(t.label.me("noviembre"))).toBeTruthy();
    expect(screen.queryByText(t.note.me)).toBeNull();
  });

  it("un desconocido nunca suma cero: la cifra dice que es incompleta y cuántos faltan (regla 3)", () => {
    card("me", { fixed: [1, 120_000], unknown: 2 });
    expect(text()).toContain("$120.000 en 1 gasto fijo");
    expect(screen.getByText(t.unknown(2))).toBeTruthy();
  });

  it("ningún texto del total usa palabras prohibidas (ADR-017 [V] 7; DEC-R17, DEC-G04)", () => {
    card("me", { fixed: [3, 2_158_900], range: [1, 60_000, 90_000] });
    const visible = text().replace("No es lo pagado ni dinero disponible.", "");
    expect(visible).not.toMatch(/te alcanza|alcanza para|total gastado|disponible|pagad[ao]|ahorro|saldo/i);
  });
});
