// 007 PR A2b · T062 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T062): «Componentes de omitir y deshacer (07·10): omitir una pendiente y, por adelantado, una
// prevista; deshacer con los casos de §6.4 y `skipNotReversible`.» Cumple: FR-017; ADR-016 §6.4. 07·10 [P]: cuando deshacer no está
// disponible se muestra el motivo en lugar del botón; el aviso previo solo en una regla finalizada a mano o archivada.
import { configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { unskipBlock } from "./model";
import { target } from "./occurrence-fixtures";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({
  confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(async () => ({ state: "not_found" })), linkSuggestionsAction: vi.fn(), linkSearchAction: vi.fn(),
}));
vi.mock("./occurrence-actions", () => actions);

const { SkipSheet, UnskipControl } = await import("./skip-sheet");
const s = copy.recurrences.occurrence.skip;
const u = copy.recurrences.occurrence.unskip;
afterEach(() => vi.clearAllMocks());

describe("Omitir (07·10a, 07·10b)", () => {
  it("una por confirmar: «No se crea nada» y la omisión lleva la identidad completa", async () => {
    actions.skipOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { skipped: true } });
    const onClose = vi.fn();
    render(<SkipSheet target={target({ name: "Gimnasio" })} onClose={onClose} />);
    expect(screen.getByText(s.body)).toBeTruthy();
    expect(screen.queryByText(s.closedWarning.archived)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: s.action }));
    expect(actions.skipOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ ruleId: target().ruleId, position: 7, plannedDate: "2026-11-12", versionNo: 2 }));
    expect(onClose).toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
  });

  it("una prevista, por adelantado (D3): la misma acción explícita", async () => {
    actions.skipOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { skipped: true } });
    render(<SkipSheet target={target({ plannedDate: "2026-12-12", position: 8 })} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: s.action }));
    expect(actions.skipOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ position: 8, plannedDate: "2026-12-12" }));
  });

  it("en una regla archivada o finalizada a mano avisa antes que no se podrá deshacer; en una que terminó sola, no", () => {
    const { rerender } = render(<SkipSheet target={target({ ruleState: "archived" })} onClose={vi.fn()} />);
    expect(screen.getByText(s.closedWarning.archived)).toBeTruthy();
    rerender(<SkipSheet target={target({ ruleState: "ended_manual" })} onClose={vi.fn()} />);
    expect(screen.getByText(s.closedWarning.ended_manual)).toBeTruthy();
    rerender(<SkipSheet target={target({ ruleState: "ended_auto" })} onClose={vi.fn()} />);
    expect(screen.queryByText(/no se podrá deshacer/)).toBeNull();
  });

  it("un resultado desconocido: Comprobar estado consulta skip_occurrence", async () => {
    actions.skipOccurrenceAction.mockResolvedValue({ status: "unknown" });
    render(<SkipSheet target={target()} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: s.action }));
    expect(await screen.findByText(copy.writes.unknown)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: copy.writes.check }));
    expect(actions.occurrenceWriteStatusAction).toHaveBeenCalledWith(expect.objectContaining({ action: "skip_occurrence" }));
  });
});

describe("Deshacer una omisión (07·10c; ADR-016 §6.4)", () => {
  const rule = { state: "active" as const };
  it("la precedencia: 1) archivada o finalizada a mano; 2) fecha fijada dentro de una pausa; si no, se puede intentar", () => {
    const at = (plannedDate: string, state: "active" | "archived" | "ended_manual" | "ended_auto", pauses: { k: number; from: string; to: string | null }[] = []) =>
      unskipBlock({ plannedDate }, { rule: { state } as never, pauses });
    expect(at("2026-08-25", "archived")).toEqual({ kind: "archived" });
    expect(at("2026-08-25", "ended_manual")).toEqual({ kind: "ended_manual" });
    // Inicio < d < reanudación: dentro. El día del inicio y el de la reanudación no están dentro (§6.2).
    expect(at("2026-08-28", "active", [{ k: 1, from: "2026-08-20", to: "2026-09-05" }])).toEqual({ kind: "paused", from: "2026-08-20", to: "2026-09-05" });
    expect(at("2026-08-20", "active", [{ k: 0, from: "2026-08-20", to: "2026-09-05" }])).toBeNull();
    expect(at("2026-09-05", "active", [{ k: 0, from: "2026-08-20", to: "2026-09-05" }])).toBeNull();
    // Una pausa abierta, aunque la regla luego terminara sola: depende del historial de la instancia (D5).
    expect(at("2026-10-01", "ended_auto", [{ k: 2, from: "2026-09-10", to: null }])).toEqual({ kind: "paused", from: "2026-09-10", to: null });
    expect(at("2026-10-10", "ended_auto")).toBeNull();
    expect(rule.state).toBe("active");
  });

  it("sin bloqueo: «Deshacer» llama a unskip con la identidad y recarga", async () => {
    actions.unskipOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { unskipped: true } });
    render(<UnskipControl target={target()} block={null} />);
    await userEvent.click(screen.getByRole("button", { name: u.action }));
    expect(actions.unskipOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ position: 7, versionNo: 2 }));
    expect(router.refresh).toHaveBeenCalled();
  });

  it("con bloqueo: el motivo en lugar del botón, nunca un botón deshabilitado sin explicación", () => {
    const { rerender } = render(<UnskipControl target={target()} block={{ kind: "archived" }} />);
    expect(screen.getByText(u.archived)).toBeTruthy();
    expect(screen.queryByRole("button", { name: u.action })).toBeNull();
    rerender(<UnskipControl target={target()} block={{ kind: "paused", from: "2026-08-20", to: "2026-09-05" }} />);
    expect(screen.getByText(u.paused("20 ago", "5 sep"))).toBeTruthy();
    rerender(<UnskipControl target={target()} block={{ kind: "ended_manual" }} />);
    expect(screen.getByText(u.ended_manual)).toBeTruthy();
  });

  it("si el servidor dice skipNotReversible, se dice sin reintentar en bucle", async () => {
    actions.unskipOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "skipNotReversible" });
    render(<UnskipControl target={target()} block={null} />);
    await userEvent.click(screen.getByRole("button", { name: u.action }));
    expect(await screen.findByText(copy.recurrences.errors.skipNotReversible)).toBeTruthy();
    expect(screen.queryByRole("button", { name: u.action })).toBeNull();
  });
});
