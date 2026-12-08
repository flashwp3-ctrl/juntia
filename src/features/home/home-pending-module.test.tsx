// 007 PR B1 · T088 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T088): «el módulo solo con recuentos y sin importes (P3 (a)), «Revisar» lleva a «Por confirmar» y
// desde Inicio no se confirma (C-1); el descarte devuelve la lista opaca de entradas y el módulo reaparece ante cualquier entrada
// nueva». Cumple: FR-050, FR-051; C-1, C-4; P-10; 07·7b, 07·7c, 07·7d, 07·7g. Datos ficticios (D-7): Sara y Tomás.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { HomePendingModule, type HomePending } from "./home-pending-module";

const h = copy.recurrences.home;
const entry = (rule: string, position: number, at = "2026-11-12T05:00:00.000000Z") => ({ rule_id: rule, position, entered_at: at });
const sara: HomePending = { own: 7, couple: 2, show: true, entries: [entry("r1", 1), entry("r1", 2), entry("r2", 4)] };
const dismiss = vi.fn();
const text = () => document.body.textContent ?? "";

beforeEach(() => dismiss.mockReset());

describe("07·7b–07·7d · el módulo «Por confirmar» de Inicio", () => {
  it("en Yo: tus recuentos y, aparte, los de la pareja; «Revisar» lleva a «Por confirmar»", () => {
    render(<HomePendingModule context="me" module={sara} dismiss={dismiss} />);
    const region = screen.getByRole("region", { name: h.label });
    expect(region.textContent).toContain(`${h.own.lead} 7 ${h.own.tail}`);
    expect(region.textContent).toContain(`${h.couple.lead} 2${h.couple.tail}`);
    expect(screen.getByRole("link", { name: h.review }).getAttribute("href")).toBe("/plan/recurrentes/por-confirmar");
  });

  it("sin importes ni un total (P3 (a)), y desde Inicio no se confirma (C-1)", () => {
    render(<HomePendingModule context="me" module={sara} dismiss={dismiss} />);
    expect(text()).not.toMatch(/\$|total|gastad/i);
    expect(screen.queryByRole("button", { name: /^(confirmar|vincular|omitir)/i })).toBeNull();
  });

  it("Tomás sin nada propio: lo dice sin un cero, y lo de la pareja sigue aparte (07·7, escenario A)", () => {
    render(<HomePendingModule context="me" module={{ own: 0, couple: 2, show: true, entries: [entry("r2", 4)] }} dismiss={dismiss} />);
    expect(screen.getByText(h.ownNone)).toBeTruthy();
    expect(text()).not.toMatch(/\b0\b/);
    expect(text()).toContain(`${h.couple.lead} 2${h.couple.tail}`);
  });

  it("en Nosotros: solo lo compartido, sin la línea propia (07·7c)", () => {
    render(<HomePendingModule context="us" module={{ couple: 2, show: true, entries: [entry("r2", 4)] }} dismiss={dismiss} />);
    expect(text()).toContain(`${h.us.lead} 2 ${h.us.tail}`);
    expect(text()).not.toContain(h.own.lead);
    expect(text()).not.toContain(h.ownNone);
  });

  it("sin nada que mostrar (show = false), no pinta nada", () => {
    const { container } = render(<HomePendingModule context="me" module={{ ...sara, show: false }} dismiss={dismiss} />);
    expect(container.textContent).toBe("");
  });

  it("descartar devuelve la lista opaca de entradas tal como llegó y oculta el módulo solo aquí (C-4)", async () => {
    dismiss.mockResolvedValueOnce({ ok: true });
    render(<HomePendingModule context="me" module={sara} dismiss={dismiss} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: h.dismiss })); });
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(dismiss.mock.calls[0]![0]).toBe("me");
    expect(dismiss.mock.calls[0]![1]).toEqual(sara.entries);
    expect(screen.queryByRole("region", { name: h.label })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(h.dismissed);
  });

  it("si el descarte falla, el módulo vuelve con un aviso, sin perder nada", async () => {
    dismiss.mockResolvedValueOnce({ ok: false });
    render(<HomePendingModule context="me" module={sara} dismiss={dismiss} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: h.dismiss })); });
    expect(screen.getByRole("region", { name: h.label })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(h.dismissError);
  });

  it("reaparece ante cualquier entrada nueva que el servidor vuelva a mostrar", async () => {
    dismiss.mockResolvedValueOnce({ ok: true });
    const { rerender } = render(<HomePendingModule context="me" module={sara} dismiss={dismiss} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: h.dismiss })); });
    expect(screen.queryByRole("region", { name: h.label })).toBeNull();
    // El mismo conjunto, ya descartado en el servidor: sigue oculto.
    rerender(<HomePendingModule context="me" module={{ ...sara, show: false }} dismiss={dismiss} />);
    expect(screen.queryByRole("region", { name: h.label })).toBeNull();
    // Una instancia nueva pasa a por confirmar (o una deshecha vuelve con otro entered_at): el servidor dice show = true.
    rerender(<HomePendingModule context="me" module={{ own: 8, couple: 2, show: true, entries: [...sara.entries, entry("r3", 1)] }} dismiss={dismiss} />);
    expect(screen.getByRole("region", { name: h.label }).textContent).toContain(`${h.own.lead} 8 ${h.own.tail}`);
  });
});
