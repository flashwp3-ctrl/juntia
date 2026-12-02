// 006 PR B · T062–T066 — capa: componentes (Vitest + RTL). Cerrar (06·8c, sin «o la foto»), eliminar (06·8a/b, con el
// número que ve quien elimina) y el plan cerrado (06·9a: «Cerrado el {fecha}», sin Editar ni Eliminar, y «Reabrir para
// cambiar algo»). Cada escritura lleva la versión leída; un conflicto no cambia nada y lo dice.
import { configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/actividad/planes/o1" }));
const actions = vi.hoisted(() => ({
  closeOutingAction: vi.fn(), reopenOutingAction: vi.fn(), deleteOutingAction: vi.fn(), deletePreviewAction: vi.fn(),
  outingWriteStatusAction: vi.fn(async () => ({ state: "not_found" })),
}));
vi.mock("./actions", () => actions);
const { OutingStatusControls, closedOn } = await import("./outing-status");

const ID = "55555555-5555-4555-8555-555555555555";
const outing = (over: Partial<{ status: "active" | "closed"; updatedAt: string; version: number }> = {}) =>
  ({ id: ID, name: "Cartagena", version: 3, status: "active" as const, updatedAt: "2026-11-20T15:00:00Z", ...over });
const saved = (status: "active" | "closed", version: number) => ({ status: "ok", value: { id: ID, scope: "couple", name: "Cartagena", status, version } });
afterEach(() => vi.clearAllMocks());

describe("Cerrar y eliminar (06·8)", { timeout: 15000 }, () => {
  it("cerrar pide confirmación con el texto sin foto y manda la versión leída", async () => {
    const user = userEvent.setup();
    actions.closeOutingAction.mockResolvedValue(saved("closed", 4));
    render(<OutingStatusControls outing={outing()} onEdit={vi.fn()} layout="row" />);
    await user.click(screen.getByRole("button", { name: copy.outings.actions.close }));
    const dialog = await screen.findByRole("alertdialog", { name: copy.outings.detail.closeTitle("Cartagena") });
    expect(dialog.textContent).toContain(copy.outings.detail.closeBody);
    expect(dialog.textContent).not.toMatch(/foto/i);
    await user.click(screen.getByRole("button", { name: copy.outings.detail.closeConfirm }));
    expect(actions.closeOutingAction.mock.calls[0]![0]).toMatchObject({ outingId: ID, expectedVersion: 3 });
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalled());
  });

  it("eliminar dice cuántos gastos quedan en Actividad (los que ve quien elimina) y vuelve a la lista", async () => {
    const user = userEvent.setup();
    actions.deletePreviewAction.mockResolvedValue({ ok: true, count: 12 });
    actions.deleteOutingAction.mockResolvedValue({ status: "ok", value: { deleted: ID } });
    render(<OutingStatusControls outing={outing()} onEdit={vi.fn()} layout="row" />);
    await user.click(screen.getByRole("button", { name: copy.outings.detail.deletePlan }));
    const dialog = await screen.findByRole("alertdialog", { name: copy.outings.detail.deleteTitle("Cartagena") });
    expect(dialog.textContent).toContain(copy.outings.detail.deleteBody(12));
    expect(dialog.textContent).not.toMatch(/privad|foto/i);
    await user.click(screen.getByRole("button", { name: copy.outings.detail.deleteConfirm }));
    expect(actions.deleteOutingAction.mock.calls[0]![0]).toMatchObject({ outingId: ID, expectedVersion: 3 });
    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith("/actividad/planes"));
  });

  it("un conflicto de versión no cambia nada: lo dice y relee", async () => {
    const user = userEvent.setup();
    actions.closeOutingAction.mockResolvedValue({ status: "rejected", error: "versionConflict" });
    render(<OutingStatusControls outing={outing()} onEdit={vi.fn()} layout="row" />);
    await user.click(screen.getByRole("button", { name: copy.outings.actions.close }));
    await user.click(await screen.findByRole("button", { name: copy.outings.detail.closeConfirm }));
    expect(await screen.findByText(copy.outings.detail.changed)).toBeTruthy();
    expect(router.refresh).toHaveBeenCalled();
  });
});

describe("Plan cerrado (06·9)", { timeout: 15000 }, () => {
  it("dice desde cuándo, no ofrece Editar, Cerrar ni Eliminar, y reabre con la versión leída", async () => {
    const user = userEvent.setup();
    actions.reopenOutingAction.mockResolvedValue(saved("active", 5));
    render(<OutingStatusControls outing={outing({ status: "closed", updatedAt: "2024-08-30T20:00:00Z", version: 4 })} onEdit={vi.fn()} layout="row" />);
    expect(screen.getByText(copy.outings.detail.closedNote("30 ago 2024"))).toBeTruthy();
    expect(screen.queryByRole("button", { name: copy.outings.actions.edit })).toBeNull();
    expect(screen.queryByRole("button", { name: copy.outings.actions.close })).toBeNull();
    expect(screen.queryByRole("button", { name: copy.outings.detail.deletePlan })).toBeNull();
    await user.click(screen.getByRole("button", { name: copy.outings.detail.reopenCta }));
    expect(actions.reopenOutingAction.mock.calls[0]![0]).toMatchObject({ outingId: ID, expectedVersion: 4 });
    await vi.waitFor(() => expect(router.refresh).toHaveBeenCalled());
  });

  it("la fecha de cierre es el día de Bogotá, no el de UTC", () => {
    expect(closedOn("2024-08-31T03:00:00Z")).toBe("30 ago 2024");
  });
});
