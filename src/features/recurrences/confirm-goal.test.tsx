// 007 PR A2c · 07·8e — capa: componentes (Vitest + RTL).
// Criterio (spec, US2.10; design-comps, 07·8 «Gasto con meta»; decisión de un fundador del 6 de diciembre de 2026: «Pagar con una
// meta» en el borrador de confirmar va en A2c): «Given una instancia de gasto y una meta con reserva previa real, When Ana confirma
// abriendo Anotar, Then puede usar el mecanismo existente de Gasto con meta, con sus condiciones (28.10, ADR-010).» El gasto sigue
// siendo uno solo; los fondos del otro integrante solo con su aprobación (COMPONENT_SPECIFICATIONS «Pagar con una meta» [V]).
// Un gasto con meta va siempre por borrador (contracts/db-api.md): nunca por el toque único. Datos ficticios (contracts/dataset.md).
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FundingGoal } from "@/features/expenses/goal-funding/types";
import { copy } from "@/lib/copy/es";
import { SARA, TODAY, TOMAS, TX, members, minor, sharedTarget, target } from "./occurrence-fixtures";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({
  confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(async () => ({ state: "not_found" })), linkSuggestionsAction: vi.fn(async (): Promise<unknown> => ({ ok: true, value: [] })),
  linkSearchAction: vi.fn(),
}));
vi.mock("./occurrence-actions", () => actions);
const funding = vi.hoisted(() => ({ loadFundingGoalsAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => funding);
const offerOccurrenceUndo = vi.hoisted(() => vi.fn());
vi.mock("@/features/expenses/annotate-provider", () => ({ useOptionalAnnotate: () => ({ notify: vi.fn(), offerOccurrenceUndo }) }));

const { ConfirmSheet } = await import("./confirm-sheet");
const c = copy.recurrences.occurrence.confirm;
const g = copy.goalExpense;
const GOAL = "55555555-5555-4555-8555-555555555555";
const goal = (over: Partial<FundingGoal> = {}): FundingGoal => ({
  id: GOAL, name: "Viaje a Cartagena", goalType: "travel", status: "active", version: 1, balanceMinor: minor(900_000), targetMinor: minor(3_000_000),
  progressPercent: 30, members: [{ userId: SARA, availableMinor: minor(900_000) }], ...over,
});
const servicios = (over = {}) => target({ name: "Servicios públicos", amount: { kind: "range", min: minor(180_000), max: minor(240_000) }, ...over });
const onClose = vi.fn();
afterEach(() => vi.clearAllMocks());

async function openDraft(t = servicios(), m: typeof members | null = null) {
  render(<ConfirmSheet target={t} today={TODAY} members={m} onClose={onClose} />);
  return screen.findByRole("button", { name: c.payWithGoal });
}

describe("07·8e · «Pagar con una meta» en el borrador de confirmar (US2.10)", () => {
  it("solo en el borrador de un gasto: nunca en un ingreso ni en un aporte", async () => {
    const { unmount } = render(<ConfirmSheet target={servicios()} today={TODAY} members={null} onClose={onClose} />);
    expect(await screen.findByRole("button", { name: c.payWithGoal })).toBeTruthy();
    unmount();
    render(<ConfirmSheet target={target({ kind: "income", certainty: "estimated", amount: { kind: "range", min: minor(1_000_000), max: minor(1_200_000) } })} today={TODAY} members={null} onClose={onClose} />);
    expect(await screen.findByLabelText(c.received)).toBeTruthy();
    expect(screen.queryByRole("button", { name: c.payWithGoal })).toBeNull();
  });

  it("sin importe no abre la meta: el uso no puede superar el gasto", async () => {
    await userEvent.click(await openDraft());
    expect(await screen.findByText(c.goalNeedsAmount)).toBeTruthy();
    expect(funding.loadFundingGoalsAction).not.toHaveBeenCalled();
  });

  it("en Yo: las metas personales, el uso propio y el borrador con meta, fondos propios y nada pedido", async () => {
    funding.loadFundingGoalsAction.mockResolvedValueOnce({ ok: true, goals: [goal()] });
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    const pay = await openDraft();
    await userEvent.type(screen.getByLabelText(c.amount), "200000");
    await userEvent.click(pay);
    expect(funding.loadFundingGoalsAction).toHaveBeenCalledWith({ context: "me" });
    await userEvent.click(await screen.findByRole("radio", { name: g.picker.option("Viaje a Cartagena", "$900.000") }));
    expect((screen.getByLabelText(g.ledger.usage) as HTMLInputElement).value).toBe("200.000");
    await userEvent.click(screen.getByRole("button", { name: c.goalBack }));
    expect(screen.getByText(c.goalLine("Viaje a Cartagena", "$200.000"))).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
      draft: { amount_minor: minor(200_000), goal_id: GOAL, own_minor: minor(200_000), requested_minor: "0" },
    }));
  });

  it("en Nosotros: los fondos parten de tu parte del reparto (F20) y lo del otro integrante se pide, no se toma", async () => {
    funding.loadFundingGoalsAction.mockResolvedValueOnce({ ok: true, goals: [goal({ members: [{ userId: SARA, availableMinor: minor(500_000) }, { userId: TOMAS, availableMinor: minor(500_000) }] })] });
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    const pay = await openDraft(sharedTarget({ name: "Servicios públicos", amount: { kind: "range", min: minor(180_000), max: minor(240_000) } }), members);
    await userEvent.type(screen.getByLabelText(c.amount), "200000");
    await userEvent.click(pay);
    expect(funding.loadFundingGoalsAction).toHaveBeenCalledWith({ context: "us" });
    await userEvent.click(await screen.findByRole("radio", { name: /Viaje a Cartagena/ }));
    expect(screen.getByText(g.ledger.needsApproval)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: c.goalBack }));
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
      draft: expect.objectContaining({ goal_id: GOAL, own_minor: minor(100_000), requested_minor: minor(100_000) }),
    }));
    expect(offerOccurrenceUndo).toHaveBeenCalledWith(expect.objectContaining({ message: c.goalDoneAsk("Servicios públicos", "Tomás") }));
  });

  it("«Sin meta» la quita: el borrador vuelve a ser un gasto con dinero del mes", async () => {
    funding.loadFundingGoalsAction.mockResolvedValueOnce({ ok: true, goals: [goal()] });
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    const pay = await openDraft();
    await userEvent.type(screen.getByLabelText(c.amount), "200000");
    await userEvent.click(pay);
    await userEvent.click(await screen.findByRole("radio", { name: /Viaje a Cartagena/ }));
    await userEvent.click(screen.getByRole("button", { name: c.goalBack }));
    await userEvent.click(screen.getByRole("button", { name: c.goalRemove }));
    expect(screen.queryByText(c.goalLine("Viaje a Cartagena", "$200.000"))).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft: { amount_minor: minor(200_000) } }));
  });

  it("si los fondos no cuadran, Guardar no envía nada y lo dice el pie de FundingLedger", async () => {
    funding.loadFundingGoalsAction.mockResolvedValueOnce({ ok: true, goals: [goal({ members: [{ userId: SARA, availableMinor: minor(50_000) }] })] });
    const pay = await openDraft();
    await userEvent.type(screen.getByLabelText(c.amount), "200000");
    await userEvent.click(pay);
    await userEvent.click(await screen.findByRole("radio", { name: /Viaje a Cartagena/ }));
    const mine = screen.getByLabelText(g.ledger.mine);
    await userEvent.clear(mine);
    await userEvent.type(mine, "100000");
    expect(screen.getByText(g.ledger.exceedsAvailableMine("$50.000"))).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: c.goalBack }));
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
    expect(screen.getByText(c.goalChoose)).toBeTruthy();
  });

  // T079 · 3a (corrección del gestor, 6 dic 2026): lo que la pantalla dejó pasar lo vuelve a validar la base bajo su bloqueo. Si
  // otro movimiento gastó los fondos entre la carga y Guardar, la base rechaza con insufficientMemberFunds (JT204), que
  // write-result traduce a `insufficientFunds`: la hoja lo dice, sigue abierta y no ofrece Deshacer porque nada se escribió.
  it("si la base rechaza por fondos insuficientes, la hoja lo dice, sigue abierta y no ofrece Deshacer", async () => {
    funding.loadFundingGoalsAction.mockResolvedValueOnce({ ok: true, goals: [goal()] });
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "insufficientFunds" });
    const pay = await openDraft();
    await userEvent.type(screen.getByLabelText(c.amount), "200000");
    await userEvent.click(pay);
    await userEvent.click(await screen.findByRole("radio", { name: /Viaje a Cartagena/ }));
    await userEvent.click(screen.getByRole("button", { name: c.goalBack }));
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
      draft: { amount_minor: minor(200_000), goal_id: GOAL, own_minor: minor(200_000), requested_minor: "0" },
    }));
    expect(await screen.findByText(g.errors.allocation)).toBeTruthy();
    expect(screen.getByText(c.goalLine("Viaje a Cartagena", "$200.000"))).toBeTruthy();
    expect(offerOccurrenceUndo).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("un error al cargar las metas no escribe nada y ofrece reintentar", async () => {
    funding.loadFundingGoalsAction.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true, goals: [goal()] });
    const pay = await openDraft();
    await userEvent.type(screen.getByLabelText(c.amount), "200000");
    await userEvent.click(pay);
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(g.picker.failed)).toBeTruthy();
    await userEvent.click(within(alert).getByRole("button", { name: g.picker.retry }));
    expect(await screen.findByRole("radio", { name: /Viaje a Cartagena/ })).toBeTruthy();
    expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
  });
});
