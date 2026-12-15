// Verificación por agentes de 007 a 012 (15 dic 2026). Capa: componentes. Un `aria-label` propio en un botón con texto
// llegaba a `undefined`: `aria-label={label}` iba después de `{...rest}`. Con dos abonos, el lector oía dos «Anular» iguales.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";

describe("Button · nombre accesible", () => {
  it("conserva el aria-label propio de un botón con texto", () => {
    render(<Button size="sm" variant="ghost" aria-label="Anular el abono del 10 dic 2026">Anular</Button>);
    expect(screen.getByRole("button", { name: "Anular el abono del 10 dic 2026" })).toBeTruthy();
  });

  it("sin aria-label, el nombre es el texto visible", () => {
    render(<Button>Guardar</Button>);
    expect(screen.getByRole("button", { name: "Guardar" })).toBeTruthy();
  });

  it("el botón de solo ícono toma su nombre de `label`", () => {
    render(<Button icon="pencil-simple" label="Editar" />);
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
  });
});
