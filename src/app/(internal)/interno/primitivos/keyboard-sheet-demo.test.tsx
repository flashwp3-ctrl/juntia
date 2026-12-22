// La hoja de prueba del teclado en /interno/primitivos (PR 217) — capa: componentes. Abre una BottomSheet real con los
// campos de prueba, muestra la medida guardada del teclado y la borra. No llama al servidor: no hay acciones que simular.
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";
import { KeyboardSheetDemo } from "./keyboard-sheet-demo";

const t = copy.internal.keyboard;
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); localStorage.clear(); });

describe("KeyboardSheetDemo", () => {
  it("sin medida lo dice; con medida la muestra por pantalla y tipo de teclado, y «Borrar» la quita", async () => {
    const { unmount } = render(<KeyboardSheetDemo />);
    expect(screen.getByText(t.none)).toBeTruthy();
    unmount();
    localStorage.setItem("juntia:teclado", JSON.stringify({ "390x844|text": 336, "390x844|num": 291 }));
    render(<KeyboardSheetDemo />);
    expect(screen.getByText("390x844 · texto: 336 px")).toBeTruthy();
    expect(screen.getByText("390x844 · numérico: 291 px")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: t.forget }));
    expect(screen.getByText(t.none)).toBeTruthy();
    expect(localStorage.getItem("juntia:teclado")).toBeNull();
  });

  it("abre una hoja con monto, texto, contexto y fecha; el botón del pie solo la cierra", async () => {
    render(<KeyboardSheetDemo />);
    await userEvent.click(screen.getByRole("button", { name: t.open }));
    const dialog = await screen.findByRole("dialog", { name: t.sheetTitle });
    expect(dialog).toBeTruthy();
    expect(screen.getByLabelText(copy.primitives.amount)).toBeTruthy();
    expect(screen.getByLabelText(t.description)).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: copy.context.label })).toBeTruthy();
    expect(screen.getByLabelText(t.note)).toBeTruthy();
    expect(screen.getByLabelText(t.date).getAttribute("type")).toBe("date");
    await userEvent.type(screen.getByLabelText(t.description), "Prueba");
    await userEvent.click(screen.getByRole("button", { name: t.done }));
    await act(async () => {});
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("prueba en el iPhone (22 dic 2026): elige cómo sube la hoja con el teclado, «B · adelantada» (la de la app) por omisión", async () => {
    render(<KeyboardSheetDemo />);
    const group = screen.getByRole("radiogroup", { name: t.timing });
    const lead = screen.getByRole("radio", { name: t.timingLead });
    const even = screen.getByRole("radio", { name: t.timingEven });
    expect(group.contains(lead) && group.contains(even)).toBe(true);
    expect(lead.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(even);
    expect(even.getAttribute("aria-checked")).toBe("true");
  });
});
