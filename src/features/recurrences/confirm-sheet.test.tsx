// 007 PR A2b · T060 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T060): «Componentes de `ConfirmSheet` y del Deshacer: la precedencia de 07·8 (rechazo si cambió;
// sugerencias antes de crear; toque único solo con importe fijo y, en ingresos, certeza fija; borrador con el importe vacío y el
// rango como ayuda, P-13); el `UndoToast` de 6 s solo en la sesión que confirmó, nunca tras vincular; los fallos honestos de
// research R9 («Ya no se puede deshacer» y recarga); un resultado desconocido nunca dice «No se guardó».»
// Cumple: FR-012, FR-013, SC-004 (la parte de la interfaz); C-3; P-13, P-14; research R9. Datos ficticios (contracts/dataset.md).
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import type { ExpenseActions } from "@/features/expenses/types";
import { copy } from "@/lib/copy/es";
import { TODAY, TX, candidate, minor, target } from "./occurrence-fixtures";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({
  confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(async () => ({ state: "not_found" })), linkSuggestionsAction: vi.fn(async (): Promise<unknown> => ({ ok: true, value: [] })),
  linkSearchAction: vi.fn(async (): Promise<unknown> => ({ ok: true, value: { rows: [], more: false } })),
}));
// A2c: las Server Actions del ciclo de vida (07·11) y de las metas de 07·8e no corren en el navegador de prueba.
vi.mock("./lifecycle-actions", () => ({ endPreviewAction: vi.fn(async () => ({ ok: false })), pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(), lifecycleWriteStatusAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn(async () => ({ ok: true, goals: [] })) }));
vi.mock("./occurrence-actions", () => actions);

const { ConfirmSheet } = await import("./confirm-sheet");
const c = copy.recurrences.occurrence.confirm;
const voidTransaction = vi.fn<ExpenseActions["voidTransaction"]>();

function withToasts(children: ReactNode) {
  return <AnnotateProvider actions={{ create: vi.fn(), update: vi.fn(), voidTransaction }} today={TODAY} context="me">{children}</AnnotateProvider>;
}
const onClose = vi.fn();
afterEach(() => vi.clearAllMocks());

describe("ConfirmSheet · precedencia de 07·8", () => {
  it("2) con un movimiento compatible, las sugerencias van antes de crear; nada se envía hasta elegir", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [candidate()] });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    expect(await screen.findByText(c.suggestionsTitle)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Vincular/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: c.oneTap.expense("$95.000") })).toBeNull();
    expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: c.notThis }));
    expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
  });

  // F155-1 (ronda 1 de GPT sobre e73b0ae): con una sugerencia viva, la base rechaza el toque único (JT404, SQL de A1). Descartarla
  // y volver al toque único era un bucle: «No, es otro pago» lleva al borrador con los datos de la versión, que no es nulo.
  it("F155-1: «No, es otro pago» confirma por borrador con los datos de la versión, sin volver al toque único", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [candidate()] });
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: c.notThis }));
    expect(screen.queryByRole("button", { name: c.oneTap.expense("$95.000") })).toBeNull();
    expect((screen.getByLabelText(c.amount) as HTMLInputElement).value).toBe("95.000");
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledTimes(1);
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft: {}, shownAmountMinor: null, effectiveDate: TODAY }));
    expect(onClose).toHaveBeenCalled();
  });

  it("vincular desde las sugerencias no crea nada y no ofrece Deshacer (C-3; research R9)", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [candidate()] });
    actions.linkOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { linked: true } });
    render(withToasts(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />));
    await userEvent.click(await screen.findByRole("button", { name: /Vincular/ }));
    expect(actions.linkOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ transactionId: TX, goalEntryId: null, ruleId: target().ruleId, position: 7,
      plannedDate: "2026-11-12", versionNo: 2 }));
    expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
    expect(await screen.findByText(copy.recurrences.occurrence.link.done)).toBeTruthy();
    expect(screen.queryByRole("button", { name: copy.annotate.undo })).toBeNull();
    expect(onClose).toHaveBeenCalled();
  });

  it("3) toque único con importe fijo: los datos de la versión, borrador nulo y la fecha de hoy; el aviso ofrece Deshacer 6 s", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    voidTransaction.mockResolvedValueOnce({ status: "ok", value: { id: TX, version: 2, reactivatedGoals: [] } } as never);
    render(withToasts(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />));
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "expense", ruleId: target().ruleId, position: 7, plannedDate: "2026-11-12",
      versionNo: 2, effectiveDate: TODAY, draft: null }));
    const toast = await screen.findByRole("status");
    expect(toast.textContent).toContain(c.done("Internet", "$95.000"));
    // El Deshacer es la anulación de MVP-1 con `undo` y la versión que devolvió la confirmación (research R9).
    await userEvent.click(within(toast).getByRole("button", { name: copy.annotate.undo }));
    expect(voidTransaction).toHaveBeenCalledWith(expect.objectContaining({ transactionId: TX, expectedVersion: 1, reason: "undo" }));
    expect(await screen.findByText(c.undone)).toBeTruthy();
    expect(router.refresh).toHaveBeenCalled();
  });

  it("«Cambiar algo antes» abre el borrador con el importe de la versión y la fecha efectiva aparte de la prevista", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: c.changeFirst }));
    const amount = screen.getByLabelText(c.amount) as HTMLInputElement;
    expect(amount.value).toBe("95.000");
    await userEvent.clear(amount);
    await userEvent.type(amount, "99000");
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft: { amount_minor: minor(99_000) }, effectiveDate: TODAY, plannedDate: "2026-11-12" }));
  });

  it("borrador de un estimado: el importe empieza vacío, con el rango como ayuda (P-13), y es obligatorio", async () => {
    const range = target({ name: "Servicios públicos", amount: { kind: "range", min: minor(180_000), max: minor(240_000) } });
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    render(<ConfirmSheet target={range} today={TODAY} members={null} onClose={onClose} />);
    const amount = (await screen.findByLabelText(c.amount)) as HTMLInputElement;
    expect(amount.value).toBe("");
    expect(screen.getByText(c.rangeHelp(copy.recurrences.amount.range("$180.000", "$240.000")))).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Confirmar gasto de/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
    expect(screen.getByText(c.amountRequired)).toBeTruthy();
    await userEvent.type(amount, "212000");
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft: { amount_minor: minor(212_000) } }));
  });

  it("un importe desconocido va por borrador, nunca $0 (P-5)", async () => {
    render(<ConfirmSheet target={target({ amount: { kind: "unknown" } })} today={TODAY} members={null} onClose={onClose} />);
    expect(((await screen.findByLabelText(c.amount)) as HTMLInputElement).value).toBe("");
    expect(document.body.textContent).not.toMatch(/\$\s?0(?![.\d])/);
  });

  it("1) si la instancia cambió, se rechaza sin crear nada y se ofrece revisar (occurrenceChanged)", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "occurrenceChanged" });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") }));
    expect(await screen.findByText(c.changed.title)).toBeTruthy();
    expect(screen.getByText(c.changed.body)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: c.changed.review }));
    expect(router.refresh).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("ya resuelta: lo dice sin atribuir a nadie y no crea nada", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "occurrenceAlreadyResolved" });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") }));
    expect(await screen.findByText(c.resolved)).toBeTruthy();
  });

  it("si el toque único se rechaza porque apareció un compatible, vuelve a las sugerencias (SC-004)", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "occurrenceNotEligible" });
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [] }).mockResolvedValueOnce({ ok: true, value: [candidate()] });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") }));
    expect(await screen.findByText(c.suggestionsTitle)).toBeTruthy();
  });

  // F155-1, la carrera: sin sugerencias al abrir, aparece una antes del toque; tras descartarla, el segundo intento va por borrador
  // (con otra clave) y confirma. Sin bucle: las sugerencias se leen dos veces y la confirmación se intenta dos.
  it("F155-1: aparece una sugerencia entre la lectura y el toque; tras descartarla, el borrador confirma sin bucle", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "occurrenceNotEligible" })
      .mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [] }).mockResolvedValueOnce({ ok: true, value: [candidate()] });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") }));
    await userEvent.click(await screen.findByRole("button", { name: c.notThis }));
    expect(screen.queryByRole("button", { name: c.oneTap.expense("$95.000") })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    const calls = actions.confirmOccurrenceAction.mock.calls as unknown as [{ draft: unknown; idempotencyKey: string }][];
    expect(calls).toHaveLength(2);
    expect(calls[0]![0].draft).toBeNull();
    expect(calls[1]![0].draft).toEqual({});
    expect(calls[1]![0].idempotencyKey).not.toBe(calls[0]![0].idempotencyKey);
    expect(actions.linkSuggestionsAction).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalled();
  });

  it("una prevista cuya fecha no llega: solo con fecha de hoy o anterior (07·8g; FR-012b)", async () => {
    render(<ConfirmSheet target={target({ plannedDate: "2026-12-20" })} today={TODAY} members={null} onClose={onClose} />);
    expect(await screen.findByText(c.early.expense)).toBeTruthy();
  });

  it("un resultado desconocido: Reintentar con la misma clave y Comprobar estado; nunca «No se guardó»", async () => {
    actions.confirmOccurrenceAction.mockResolvedValue({ status: "unknown" });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") }));
    expect(await screen.findByText(copy.writes.unknown)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/no se guard/i);
    await userEvent.click(screen.getByRole("button", { name: copy.writes.retry }));
    const [first, second] = actions.confirmOccurrenceAction.mock.calls.map((call) => (call as [{ idempotencyKey: string }])[0].idempotencyKey);
    expect(second).toBe(first);
    await userEvent.click(screen.getByRole("button", { name: copy.writes.check }));
    expect(actions.occurrenceWriteStatusAction).toHaveBeenCalledWith({ action: "confirm_expense_occurrence", idempotencyKey: first });
  });

  it("el Deshacer que el servidor ya no deja: «Ya no se puede deshacer» y la pantalla se recarga (research R9)", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    voidTransaction.mockResolvedValueOnce({ status: "rejected", error: "versionConflict" });
    render(withToasts(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />));
    await userEvent.click(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") }));
    await userEvent.click(within(await screen.findByRole("status")).getByRole("button", { name: copy.annotate.undo }));
    expect(await screen.findByText(c.undoUnavailable)).toBeTruthy();
    expect(router.refresh).toHaveBeenCalled();
  });

  it("si las sugerencias no se pueden leer, no se ofrece crear a ciegas: error de carga con Reintentar", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: false });
    render(<ConfirmSheet target={target()} today={TODAY} members={null} onClose={onClose} />);
    expect(await screen.findByText(c.suggestionsError)).toBeTruthy();
    expect(screen.getAllByRole("alert").some((alert) => alert.textContent?.includes(c.suggestionsError))).toBe(true);
    expect(screen.queryByRole("button", { name: c.oneTap.expense("$95.000") })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: c.retry }));
    expect(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") })).toBeTruthy();
  });
});
