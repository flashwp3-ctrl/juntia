// 007 PR A2a · T052 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T052): «`OccurrenceRow` con fecha, nombre, importe, estado, condición y «7 de 24», con el
// contorno punteado de lo previsto distinguible sin color (P-8); `OccurrenceStateBadge` nunca dice «pagada»».
// FR-042: «solo cuando el compromiso tiene un total de ocurrencias, su posición «n de N» (por ejemplo, «7 de 24») […]
// «cuota» puede ir en el nombre de la recurrencia, nunca en este indicador. Si solo tiene fecha final, no se inventa N».
// Cumple: FR-022, FR-035, FR-042; ADR-017 §2; P-8; C-5. Datos de contracts/dataset.md (D-1, D-4), ficticios.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";
import { OccurrenceRow, OccurrenceStateBadge, type OccurrenceView } from "./occurrence-row";

const minor = (pesos: number) => String(pesos * 100);
const STATES = ["forecast", "pending", "confirmed", "skipped", "cancelled"] as const;
const base: OccurrenceView = {
  ruleId: "11111111-1111-4111-8111-111111111111", position: 7, plannedDate: "2026-11-10", state: "pending",
  name: "Cuota inicial del apartamento", total: 24, amount: { kind: "fixed", minor: minor(2_000_000) },
  kind: "expense", categoryId: "home", condition: null, versionNo: 1, certainty: null, reopened: false, archived: false, activityHref: null,
};

describe("OccurrenceStateBadge", () => {
  it("cada estado con su nombre aprobado (29.14) y nunca «pagada»", () => {
    const { container } = render(<>{STATES.map((state) => <OccurrenceStateBadge key={state} state={state} />)}</>);
    for (const state of STATES) expect(screen.getByText(copy.recurrences.occurrenceState[state])).toBeTruthy();
    expect(container.textContent?.toLowerCase()).not.toMatch(/pagad/);
  });

  it("lleva ícono y texto: el estado no depende del color", () => {
    const { container } = render(<OccurrenceStateBadge state="pending" />);
    expect(container.querySelector("[data-icon]")).toBeTruthy();
    expect(container.textContent).toBe(copy.recurrences.occurrenceState.pending);
  });
});

describe("OccurrenceRow", () => {
  it("fecha, nombre, importe, estado y «7 de 24» sin «cuota» en el indicador (C-5)", () => {
    render(<ul><OccurrenceRow occurrence={base} /></ul>);
    const row = screen.getByRole("listitem");
    expect(within(row).getByText("Cuota inicial del apartamento")).toBeTruthy();
    expect(within(row).getByText("$2.000.000")).toBeTruthy();
    expect(within(row).getByText(copy.recurrences.occurrenceState.pending)).toBeTruthy();
    expect(row.textContent).toContain("10 nov");
    expect(row.textContent).toContain(copy.recurrences.position(7, 24));
    expect(row.textContent).not.toMatch(/cuota 7/i);
  });

  it("sin N no inventa la posición (FR-042)", () => {
    render(<ul><OccurrenceRow occurrence={{ ...base, name: "Arriendo", total: null }} /></ul>);
    expect(screen.getByRole("listitem").textContent).not.toMatch(/\bde\s+\d+/);
  });

  it("la condición de un ingreso condicional se ve en la fila", () => {
    render(<ul><OccurrenceRow occurrence={{ ...base, kind: "income", name: "Arriendo del local", total: null,
      amount: { kind: "unknown" }, condition: "Si se arrienda el local", categoryId: null }} /></ul>);
    const row = screen.getByRole("listitem");
    expect(row.textContent).toContain("Si se arrienda el local");
    expect(within(row).getByText(copy.recurrences.amount.unknown)).toBeTruthy();
    expect(within(row).getByText(copy.recurrences.amount.conditional)).toBeTruthy();
  });

  it("lo previsto lleva el contorno punteado y su marca; lo confirmado no (P-8, distinguible sin color)", () => {
    render(<ul>
      <OccurrenceRow occurrence={{ ...base, position: 8, plannedDate: "2026-12-10", state: "forecast" }} />
      <OccurrenceRow occurrence={{ ...base, position: 6, plannedDate: "2026-10-10", state: "confirmed", activityHref: "/actividad/22222222-2222-4222-8222-222222222222" }} />
    </ul>);
    const [forecast, confirmed] = screen.getAllByRole("listitem");
    expect(forecast.getAttribute("data-forecast")).toBe("true");
    expect(forecast.querySelector("[data-forecast-mark]")?.className).toMatch(/border-dashed/);
    expect(confirmed.getAttribute("data-forecast")).toBe("false");
    expect(confirmed.querySelector("[data-forecast-mark]")).toBeNull();
    expect(within(confirmed).getByRole("link", { name: new RegExp(copy.recurrences.detail.seeActivity) }).getAttribute("href"))
      .toBe("/actividad/22222222-2222-4222-8222-222222222222");
  });

  it("M1: la ficha punteada lleva el glifo de la categoría; un ingreso y un gasto ya no se ven iguales (07·6a)", () => {
    render(<ul>
      <OccurrenceRow occurrence={{ ...base, state: "forecast" }} />
      <OccurrenceRow occurrence={{ ...base, state: "forecast", kind: "income", categoryId: null, name: "Clases particulares" }} />
      <OccurrenceRow occurrence={{ ...base, state: "pending", kind: "goal_contribution", categoryId: null, name: "Aporte" }} />
    </ul>);
    const glyphs = screen.getAllByRole("listitem").map((li) => li.querySelector("[data-forecast-mark]")?.getAttribute("data-glyph"));
    expect(glyphs).toEqual(["house-line", "arrow-down-left", "piggy-bank"]);
  });

  it("B10: «Ver en Actividad» dice de qué instancia es", () => {
    render(<ul><OccurrenceRow occurrence={{ ...base, state: "confirmed", activityHref: "/actividad/x" }} /></ul>);
    expect(screen.getByRole("link", { name: `${copy.recurrences.detail.seeActivity} · Cuota inicial del apartamento · 10 nov · 7 de 24` })).toBeTruthy();
  });

  it("una pendiente de una regla archivada lo dice en su propia fila", () => {
    render(<ul><OccurrenceRow occurrence={{ ...base, archived: true, total: null, name: "Mantenimiento de bicicleta" }} /></ul>);
    expect(screen.getByRole("listitem").textContent).toContain(copy.recurrences.detail.archivedRow);
  });

  it("la fila sola no trae acciones: las pone la lista del detalle (A2b), nunca la fila de otras pantallas", () => {
    render(<ul><OccurrenceRow occurrence={base} /></ul>);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
