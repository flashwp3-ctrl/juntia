// 007 PR A2b · T061 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T061): «Componentes de `LinkSheet`: hasta 3 sugerencias, búsqueda manual con cursor, sin vínculo
// automático, `linkNotAllowed` sin detalle.» Cumple: FR-014, FR-015; research R8. El filtro duro lo prueba A1 en la base; aquí, que la
// interfaz no vincula sola, pagina con el cursor del último resultado y no explica un rechazo.
import { configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { TX, candidate, minor, target } from "./occurrence-fixtures";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({
  confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(async () => ({ state: "not_found" })), linkSuggestionsAction: vi.fn(), linkSearchAction: vi.fn(),
}));
vi.mock("./occurrence-actions", () => actions);

const { LinkSheet } = await import("./link-sheet");
const l = copy.recurrences.occurrence.link;
const id = (n: number) => `4444444${n}-4444-4444-8444-444444444444`;
afterEach(() => vi.clearAllMocks());

describe("LinkSheet (07·9)", () => {
  it("como mucho tres sugerencias, sin vincular nada hasta que la persona elige (FR-015)", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [1, 2, 3, 4].map((n) => candidate({ transactionId: id(n), description: `Gimnasio ${n}` })) });
    render(<LinkSheet target={target({ name: "Gimnasio" })} onClose={vi.fn()} />);
    expect(await screen.findByText(l.suggestions("12 nov"))).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Vincular/ })).toHaveLength(3);
    expect(actions.linkOccurrenceAction).not.toHaveBeenCalled();
    expect(screen.getByText(l.scope.expense.me)).toBeTruthy();
  });

  it("vincular manda la identidad de la instancia y el movimiento elegido; no ofrece Deshacer", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [candidate()] });
    actions.linkOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { linked: true } });
    const onClose = vi.fn();
    render(<LinkSheet target={target()} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: /^Vincular/ }));
    expect(actions.linkOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ transactionId: TX, goalEntryId: null, position: 7, versionNo: 2, plannedDate: "2026-11-12" }));
    expect(onClose).toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: copy.annotate.undo })).toBeNull();
  });

  it("búsqueda manual sin límite de fechas, paginada con el cursor del último resultado (research R8)", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [] });
    const first = [candidate({ transactionId: id(1), date: "2026-11-03", amountMinor: minor(125_000) }), candidate({ transactionId: id(2), date: "2026-09-02" })];
    actions.linkSearchAction.mockResolvedValueOnce({ ok: true, value: { rows: first, more: true } })
      .mockResolvedValueOnce({ ok: true, value: { rows: [candidate({ transactionId: id(3), date: "2026-06-15", amountMinor: minor(90_000) })], more: false } });
    render(<LinkSheet target={target()} onClose={vi.fn()} />);
    expect(await screen.findByText(l.noSuggestions)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: l.search }));
    await userEvent.type(screen.getByLabelText(l.searchLabel), "gim");
    await userEvent.click(screen.getByRole("button", { name: l.searchAction }));
    expect(actions.linkSearchAction).toHaveBeenLastCalledWith(expect.objectContaining({ ruleId: target().ruleId, position: 7, query: "gim", after: null }));
    expect(await screen.findByText(l.noLimit)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: l.more }));
    expect(actions.linkSearchAction).toHaveBeenLastCalledWith(expect.objectContaining({ query: "gim", after: { date: "2026-09-02", id: id(2) } }));
    expect(await screen.findByText("$90.000")).toBeTruthy();
    expect(screen.queryByRole("button", { name: l.more })).toBeNull();
  });

  it("sin resultados: lo dice, sin inventar candidatos", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [] });
    actions.linkSearchAction.mockResolvedValueOnce({ ok: true, value: { rows: [], more: false } });
    render(<LinkSheet target={target()} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: l.search }));
    await userEvent.type(screen.getByLabelText(l.searchLabel), "yoga");
    await userEvent.click(screen.getByRole("button", { name: l.searchAction }));
    expect(await screen.findByText(l.noResults)).toBeTruthy();
  });

  it("linkNotAllowed es un error genérico: no dice por qué (07·9e; FR-015)", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [candidate()] });
    actions.linkOccurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "linkNotAllowed" });
    render(<LinkSheet target={target()} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: /^Vincular/ }));
    expect(await screen.findByText(copy.recurrences.errors.linkNotAllowed)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/privad[oa] de|de la otra persona|Tomás/);
  });

  it("un resultado desconocido al vincular: Reintentar y Comprobar estado (link_occurrence), nunca «No se guardó»", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [candidate()] });
    actions.linkOccurrenceAction.mockResolvedValue({ status: "unknown" });
    render(<LinkSheet target={target()} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: /^Vincular/ }));
    expect(await screen.findByText(copy.writes.unknown)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: copy.writes.check }));
    expect(actions.occurrenceWriteStatusAction).toHaveBeenCalledWith(expect.objectContaining({ action: "link_occurrence" }));
    expect(document.body.textContent).not.toMatch(/no se guard/i);
  });

  it("en Nosotros, el alcance dice que solo aparecen gastos de la pareja", async () => {
    actions.linkSuggestionsAction.mockResolvedValueOnce({ ok: true, value: [] });
    render(<LinkSheet target={target({ context: "us" })} onClose={vi.fn()} />);
    expect(await screen.findByText(l.scope.expense.us)).toBeTruthy();
  });
});
