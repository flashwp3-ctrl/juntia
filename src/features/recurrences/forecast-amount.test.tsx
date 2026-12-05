// 007 PR A2a · T052 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T052): «`ForecastAmount` con las tres formas de ADR-017 §2 e «Importe desconocido», nunca $0
// (P-5)». ADR-017 §2: «Fijo: el importe. Rango: los dos extremos con el rótulo de estimado, nunca su punto medio ni uno solo de
// los dos. Desconocido: el texto, nunca $0 ni un guion que se pueda leer como cero. Ingreso condicional: siempre con su
// condición y con el rótulo de condicional, también si su importe es conocido».
// Cumple: FR-022, FR-042; ADR-017 §2; P-5. Importes de contracts/dataset.md (D-1, D-4), ficticios.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";
import { ForecastAmount } from "./forecast-amount";

const minor = (pesos: number) => String(pesos * 100);

describe("ForecastAmount (ADR-017 §2)", () => {
  it("fijo: el importe, sin rótulo de estimado", () => {
    render(<ForecastAmount amount={{ kind: "fixed", minor: minor(1_800_000) }} />);
    expect(screen.getByText("$1.800.000")).toBeTruthy();
    expect(screen.queryByText(copy.recurrences.amount.estimated)).toBeNull();
  });

  it("rango: los dos extremos con el rótulo de estimado, nunca el punto medio", () => {
    const { container } = render(<ForecastAmount amount={{ kind: "range", min: minor(180_000), max: minor(240_000) }} />);
    expect(container.textContent).toContain(copy.recurrences.amount.range("$180.000", "$240.000"));
    expect(screen.getByText(copy.recurrences.amount.estimated)).toBeTruthy();
    expect(container.textContent).not.toContain("$210.000");
  });

  it("desconocido: «Importe desconocido», nunca $0 ni un guion (P-5)", () => {
    const { container } = render(<ForecastAmount amount={{ kind: "unknown" }} />);
    expect(screen.getByText(copy.recurrences.amount.unknown)).toBeTruthy();
    expect(container.textContent).not.toMatch(/\$\s*0(?![0-9.])/);
    expect(container.textContent).not.toMatch(/^[-–—]$/);
  });

  it("condicional: lleva el rótulo también con importe conocido", () => {
    render(<ForecastAmount amount={{ kind: "fixed", minor: minor(2_600_000) }} conditional />);
    expect(screen.getByText("$2.600.000")).toBeTruthy();
    expect(screen.getByText(copy.recurrences.amount.conditional)).toBeTruthy();
  });

  it("nunca dice «disponible», «te alcanza», «recibido» ni «seguro» (DEC-R17)", () => {
    const { container } = render(<>
      <ForecastAmount amount={{ kind: "fixed", minor: minor(2_600_000) }} />
      <ForecastAmount amount={{ kind: "range", min: minor(60_000), max: minor(90_000) }} />
      <ForecastAmount amount={{ kind: "unknown" }} conditional />
    </>);
    expect(container.textContent?.toLowerCase()).not.toMatch(/disponible|te alcanza|recibido|seguro/);
  });
});
