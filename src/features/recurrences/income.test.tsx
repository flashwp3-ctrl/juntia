// 007 PR A2b · T068 (la parte de confirmar; el formulario es de A2a) — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T068): «[…] el toque único solo con certeza fija y el importe mostrado; en un estimado, un
// condicional o un desconocido, el borrador con el importe recibido obligatorio; nunca «recibido», «disponible» ni «seguro».»
// Corte de A2 (tasks.md): A2b, «confirmar un ingreso con `shown_amount_minor` (toque único y borrador)».
// Cumple: FR-020–FR-023; ADR-016 §7.2; ADR-017 §2; DEC-R17. Datos ficticios (contracts/dataset.md).
import { configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { TODAY, TX, candidate, minor, target } from "./occurrence-fixtures";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({
  confirmOccurrenceAction: vi.fn(async () => ({ status: "ok", value: { kind: "transaction", id: "22222222-2222-4222-8222-222222222222", version: 1 } })),
  linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(), linkSuggestionsAction: vi.fn(async () => ({ ok: true, value: [] })), linkSearchAction: vi.fn(),
}));
// A2c: las Server Actions del ciclo de vida (07·11) y de las metas de 07·8e no corren en el navegador de prueba.
vi.mock("./lifecycle-actions", () => ({ endPreviewAction: vi.fn(async () => ({ ok: false })), pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(), lifecycleWriteStatusAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn(async () => ({ ok: true, goals: [] })) }));
vi.mock("./occurrence-actions", () => actions);

const { ConfirmSheet } = await import("./confirm-sheet");
const c = copy.recurrences.occurrence.confirm;
const salary = (over: Parameters<typeof target>[0] = {}) => target({ kind: "income", name: "Salario", amount: { kind: "fixed", minor: minor(2_600_000) },
  certainty: "fixed", version: { name: "Salario", categoryId: "income", payerId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null }, ...over });
afterEach(() => vi.clearAllMocks());
const FORBIDDEN = /recibido|disponible|seguro/i;

describe("Confirmar un ingreso (07·8d, 07·8f)", () => {
  it("certeza fija: «Recibí $2.600.000» manda el importe mostrado (shown_amount_minor) y borrador nulo", async () => {
    render(<ConfirmSheet target={salary()} today={TODAY} members={null} onClose={vi.fn()} />);
    expect(await screen.findByText(c.incomeHelp)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: c.oneTap.income("$2.600.000") }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "income", draft: null, shownAmountMinor: minor(2_600_000), effectiveDate: TODAY }));
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
  });

  // F155-1: con una sugerencia descartada, la base rechazaría el toque único; el ingreso va por borrador, con el importe de la versión.
  it("F155-1: «No, es otro pago» en un ingreso fijo confirma por borrador con el importe de la versión, sin shown_amount_minor", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [candidate({ amountMinor: minor(2_600_000) })] } as never);
    render(<ConfirmSheet target={salary()} today={TODAY} members={null} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: c.notThis }));
    expect(screen.queryByRole("button", { name: c.oneTap.income("$2.600.000") })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "income", draft: { amount_minor: minor(2_600_000) }, shownAmountMinor: null }));
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
  });

  it("un condicional con importe conocido no tiene toque único: borrador con «¿Cuánto recibiste?» obligatorio", async () => {
    const rent = salary({ name: "Arriendo del local", certainty: "conditional", amount: { kind: "unknown" } });
    render(<ConfirmSheet target={rent} today={TODAY} members={null} onClose={vi.fn()} />);
    const amount = (await screen.findByLabelText(c.received)) as HTMLInputElement;
    expect(amount.value).toBe("");
    expect(screen.getByText(c.receivedRequired)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Recibí/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
    await userEvent.type(amount, "1200000");
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "income", draft: { amount_minor: minor(1_200_000) }, shownAmountMinor: null }));
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
  });

  it("condicional aunque el importe sea conocido: también por borrador (FR-021)", async () => {
    render(<ConfirmSheet target={salary({ certainty: "conditional" })} today={TODAY} members={null} onClose={vi.fn()} />);
    expect(await screen.findByLabelText(c.received)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Recibí/ })).toBeNull();
  });

  it("un estimado: borrador vacío con el rango como ayuda y el importe obligatorio", async () => {
    const bonus = salary({ certainty: "estimated", amount: { kind: "range", min: minor(400_000), max: minor(600_000) } });
    render(<ConfirmSheet target={bonus} today={TODAY} members={null} onClose={vi.fn()} />);
    expect(((await screen.findByLabelText(c.received)) as HTMLInputElement).value).toBe("");
    expect(screen.getByText(c.receivedRequiredEstimated)).toBeTruthy();
    expect(screen.getByText(c.rangeHelp(copy.recurrences.amount.range("$400.000", "$600.000")))).toBeTruthy();
  });

  it("si el importe de la versión cambió mientras se veía, el rechazo lo dice sin confirmar otra cifra (occurrenceChanged)", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "occurrenceChanged" } as never);
    render(<ConfirmSheet target={salary()} today={TODAY} members={null} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.income("$2.600.000") }));
    expect(await screen.findByText(c.changed.title)).toBeTruthy();
    expect(TX).toBeTruthy();
  });
});
