// Foco al llegar después de guardar — capa: componentes (Vitest + RTL).
import { cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { markFocusOnArrival, useFocusOnArrival } from "./focus-on-arrival";

afterEach(() => { cleanup(); window.sessionStorage.clear(); vi.useRealTimers(); });

function Destination() {
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusOnArrival(heading);
  return <h1 ref={heading} tabIndex={-1}>Distribución mensual</h1>;
}

describe("useFocusOnArrival", () => {
  it("con la marca de quien guardó, el encabezado recibe el foco y la marca se consume", () => {
    markFocusOnArrival();
    render(<Destination />);
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Distribución mensual" }));
    cleanup();
    render(<Destination />);
    expect(document.activeElement).toBe(document.body);
  });

  it("sin marca (entrada por URL o recarga) no mueve el foco", () => {
    render(<Destination />);
    expect(document.activeElement).toBe(document.body);
  });

  it("una marca vieja (más de 10 s) no mueve el foco", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T10:00:00Z"));
    markFocusOnArrival();
    vi.setSystemTime(new Date("2026-12-15T10:00:11Z"));
    render(<Destination />);
    expect(document.activeElement).toBe(document.body);
  });
});
