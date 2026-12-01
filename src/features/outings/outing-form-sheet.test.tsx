// 006 PR B · T051 — capa: componentes (Vitest + RTL). Crear y editar un plan (06·2): solo el nombre es obligatorio, el
// presupuesto vacío viaja como «sin presupuesto» (null, nunca 0), la fecha de fin anterior a la de inicio se dice sin
// enviar nada, no hay campo de foto, y el conflicto de versión al editar no guarda, bloquea y se revisa con clave nueva.
import { configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { OutingSummary } from "./model";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/actividad/planes" }));
vi.mock("@/features/account/account-context", () => ({ useAccount: () => ({ couple: "active" }) }));
const actions = vi.hoisted(() => ({ createOutingAction: vi.fn(), updateOutingAction: vi.fn(), outingWriteStatusAction: vi.fn(async () => ({ state: "not_found" })) }));
vi.mock("./actions", () => actions);

const { OutingFormSheet } = await import("./outing-form-sheet");
const ID = "55555555-5555-4555-8555-555555555555";
const cartagena = (overrides: Partial<OutingSummary> = {}): OutingSummary => ({
  id: ID, scope: "couple", name: "Cartagena", startsOn: "2027-01-10", endsOn: "2027-01-14", budgetMinor: 300000000n, outingType: "trip",
  status: "active", version: 2, totalMinor: 0n, createdAt: "2026-11-20T15:00:00.000Z", ...overrides,
});
const nameField = () => screen.getByLabelText(copy.outings.form.name) as HTMLInputElement;
const submit = (label: string) => screen.getByRole("button", { name: label });
afterEach(() => vi.clearAllMocks());

describe("Crear plan (06·2)", { timeout: 15000 }, () => {
  it("solo con el nombre: sin presupuesto viaja null, el alcance es el del contexto, y no hay campo de foto", async () => {
    const user = userEvent.setup();
    actions.createOutingAction.mockResolvedValue({ status: "ok", value: { id: ID, scope: "couple", name: "Cartagena", status: "active", version: 1 } });
    const onClose = vi.fn();
    render(<OutingFormSheet mode={{ kind: "create", scope: "couple" }} onClose={onClose} />);
    expect(screen.queryByText(/foto|portada/i)).toBeNull();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect((screen.getByRole("radio", { name: copy.outings.form.scopeCouple }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText(copy.outings.form.budgetHelp)).toBeTruthy();
    await user.type(nameField(), "  Cartagena ");
    await user.click(submit(copy.outings.form.submitCreate));
    expect(actions.createOutingAction).toHaveBeenCalledTimes(1);
    const payload = actions.createOutingAction.mock.calls[0]![0];
    expect(payload).toMatchObject({ name: "Cartagena", scope: "couple", budgetPesos: null, startsOn: null, endsOn: null, outingType: null });
    expect(payload.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("sin nombre no envía; con fin antes del inicio lo dice y no envía", async () => {
    const user = userEvent.setup();
    render(<OutingFormSheet mode={{ kind: "create", scope: "me" }} onClose={vi.fn()} />);
    await user.click(submit(copy.outings.form.submitCreate));
    expect(screen.getByText(copy.outings.errors.invalidOutingName)).toBeTruthy();
    await user.type(nameField(), "Finca");
    const [starts, ends] = [...document.querySelectorAll<HTMLInputElement>('input[type="date"]')];
    await user.type(starts!, "2027-02-10");
    await user.type(ends!, "2027-02-08");
    expect(screen.getByRole("alert").textContent).toBe(copy.outings.errors.invalidOutingDates);
    await user.click(submit(copy.outings.form.submitCreate));
    expect(actions.createOutingAction).not.toHaveBeenCalled();
  });

  it("el tipo es opcional y se puede quitar; el presupuesto va en pesos enteros", async () => {
    const user = userEvent.setup();
    actions.createOutingAction.mockResolvedValue({ status: "ok", value: { id: ID, scope: "me", name: "Finca", status: "active", version: 1 } });
    render(<OutingFormSheet mode={{ kind: "create", scope: "me" }} onClose={vi.fn()} />);
    await user.type(nameField(), "Finca");
    const trip = screen.getByRole("checkbox", { name: copy.outings.types.trip });
    await user.click(trip);
    await user.click(screen.getByRole("checkbox", { name: copy.outings.types.outing }));
    expect((trip as HTMLInputElement).checked).toBe(false);
    await user.click(screen.getByRole("checkbox", { name: copy.outings.types.outing }));
    await user.type(screen.getByLabelText(copy.outings.form.budget), "450000");
    await user.click(submit(copy.outings.form.submitCreate));
    expect(actions.createOutingAction.mock.calls[0]![0]).toMatchObject({ outingType: null, budgetPesos: "450000", scope: "me" });
  });
});

describe("Editar plan (06·2) · conflicto de versión", { timeout: 15000 }, () => {
  it("con una versión vieja no guarda nada, bloquea, y «Revisar» adopta lo vigente con clave nueva", async () => {
    const user = userEvent.setup();
    actions.updateOutingAction
      .mockResolvedValueOnce({ status: "rejected", error: "versionConflict" })
      .mockResolvedValue({ status: "ok", value: { id: ID, scope: "couple", name: "Cartagena 2027", status: "active", version: 4 } });
    const { rerender } = render(<OutingFormSheet mode={{ kind: "edit", outing: cartagena() }} onClose={vi.fn()} />);
    expect(screen.queryByRole("radio")).toBeNull(); // el alcance no se cambia al editar
    expect((screen.getByLabelText(copy.outings.form.budget) as HTMLInputElement).value).toMatch(/3\.000\.000/);
    await user.clear(nameField());
    await user.type(nameField(), "Cartagena y Barú");
    await user.click(submit(copy.outings.form.submitEdit));
    const first = actions.updateOutingAction.mock.calls[0]![0];
    expect(first).toMatchObject({ outingId: ID, expectedVersion: 2, name: "Cartagena y Barú" });
    expect((await screen.findByRole("alert")).textContent).toContain(copy.outings.form.conflict);
    expect(router.refresh).toHaveBeenCalled();
    expect(nameField().disabled).toBe(true);
    expect(screen.queryByRole("button", { name: copy.outings.form.submitEdit })).toBeNull();
    rerender(<OutingFormSheet mode={{ kind: "edit", outing: cartagena({ version: 3, name: "Cartagena 2027" }) }} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: copy.outings.form.review }));
    expect(nameField().value).toBe("Cartagena 2027");
    expect(nameField().disabled).toBe(false);
    await user.click(submit(copy.outings.form.submitEdit));
    const second = actions.updateOutingAction.mock.calls[1]![0];
    expect(second).toMatchObject({ expectedVersion: 3, name: "Cartagena 2027" });
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey);
  });
});
