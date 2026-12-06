// 007 PR A2b · T070 (la parte de confirmar; el formulario es de A2a y la pausa, de A2c) — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T070): «Componentes del aporte programado (07·12): solo fijo; solo la dueña confirma […];
// `goalNotOpen`; nunca «fondos reservados». Ninguna pantalla de Metas cambia (P-12).» Corte de A2: A2b, «confirmar un aporte
// (solo la dueña)». La regla de un aporte es privada de su dueña (ADR-018 §1): nadie más la ve, así que nadie más la confirma.
// El Deshacer de 6 s es `void_goal_entry` con `undo` (research R9). Cumple: FR-030–FR-034; P-12; C-3.
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import type { GoalActions } from "@/features/goals/types";
import { copy } from "@/lib/copy/es";
import { ENTRY, TODAY, candidate, minor, target } from "./occurrence-fixtures";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({
  confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(), linkSuggestionsAction: vi.fn(async () => ({ ok: true, value: [] })), linkSearchAction: vi.fn(),
}));
// A2c: las Server Actions del ciclo de vida (07·11) y de las metas de 07·8e no corren en el navegador de prueba.
vi.mock("./lifecycle-actions", () => ({ endPreviewAction: vi.fn(async () => ({ ok: false })), pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(), lifecycleWriteStatusAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn(async () => ({ ok: true, goals: [] })) }));
vi.mock("./occurrence-actions", () => actions);

const { ConfirmSheet } = await import("./confirm-sheet");
const c = copy.recurrences.occurrence.confirm;
const laptop = target({ kind: "goal_contribution", name: "Aporte a Portátil nuevo", amount: { kind: "fixed", minor: minor(150_000) }, goalId: "99999999-9999-4999-8999-999999999999",
  version: { name: "Aporte a Portátil nuevo", categoryId: null, payerId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: "reserved" } });
afterEach(() => vi.clearAllMocks());

describe("Confirmar un aporte programado (07·12)", () => {
  it("toque único con el importe fijo; el Deshacer anula el aporte con void_goal_entry y `undo`", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "goal_entry", id: ENTRY } });
    const voidEntry = vi.fn<GoalActions["voidEntry"]>(async () => ({ status: "ok", value: { entryId: ENTRY } }));
    const goalActions: GoalActions = { create: vi.fn(), update: vi.fn(), complete: vi.fn(), archive: vi.fn(), contribute: vi.fn(), withdraw: vi.fn(), voidEntry, check: vi.fn() };
    render(
      <AnnotateProvider actions={{ create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() }} today={TODAY} context="me" goalActions={goalActions}>
        <ConfirmSheet target={laptop} today={TODAY} members={null} onClose={vi.fn()} />
      </AnnotateProvider>,
    );
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.goal_contribution("$150.000") }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "goal_contribution", draft: null }));
    await userEvent.click(within(await screen.findByRole("status")).getByRole("button", { name: copy.annotate.undo }));
    expect(voidEntry).toHaveBeenCalledWith(expect.objectContaining({ entryId: ENTRY, reason: "undo" }));
  });

  // F155-1: tras descartar una sugerencia, el aporte va por borrador (no nulo) con el modo de la versión.
  it("F155-1: «No, es otro pago» en un aporte confirma por borrador, sin volver al toque único", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [candidate({ transactionId: null, goalEntryId: ENTRY, amountMinor: minor(150_000) })] } as never);
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "goal_entry", id: ENTRY } });
    render(<ConfirmSheet target={laptop} today={TODAY} members={null} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: c.notThis }));
    expect(screen.queryByRole("button", { name: c.oneTap.goal_contribution("$150.000") })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "goal_contribution", draft: {} }));
  });

  it("el borrador solo cambia cómo se aporta (funding_mode) y la fecha; nunca el importe", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "goal_entry", id: ENTRY } });
    render(<ConfirmSheet target={laptop} today={TODAY} members={null} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: c.changeFirst }));
    expect(screen.queryByLabelText(c.amount)).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: copy.recurrences.detail.funding.transferred_declared }));
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft: { funding_mode: "transferred_declared" } }));
  });

  it("meta que ya no admite aportes: el rechazo lo dice y la instancia sigue por confirmar (goalNotOpen)", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "goalNotOpen" });
    render(<ConfirmSheet target={laptop} today={TODAY} members={null} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.goal_contribution("$150.000") }));
    expect(await screen.findByText(c.goalNotOpen)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/fondos reservados/i);
  });
});
