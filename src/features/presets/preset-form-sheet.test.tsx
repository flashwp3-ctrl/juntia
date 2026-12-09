// 007 · PR C · revisión del PR #167 sobre 006c1c6, importante 1 — capa: componentes (Vitest + RTL). Editar un atajo de la
// pareja con solo el pagador (I1; ADR-019 §5, «Copiar pagador, no el reparto») no lo convierte en 50/50: la hoja enseña el
// pagador y «Elegir reparto», y guardar manda el pagador con el reparto vacío.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CapturePreset } from "@/domain/presets";
import type { SheetMember } from "@/features/expenses/shared-types";
import { copy } from "@/lib/copy/es";
import { PresetFormSheet } from "./preset-form-sheet";

const actions = vi.hoisted(() => ({
  createPresetAction: vi.fn(), createPresetFromTransactionAction: vi.fn(), deletePresetAction: vi.fn(),
  updatePresetAction: vi.fn(async () => ({ status: "ok" as const, value: {} })),
}));
vi.mock("./actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/cuenta/atajos", useSearchParams: () => new URLSearchParams() }));

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const members: SheetMember[] = [{ userId: SARA, name: "Sara", joinOrder: 1, isMe: true }, { userId: TOMAS, name: "Tomás", joinOrder: 2, isMe: false }];
const CENA: CapturePreset = { id: "a0000000-0000-4000-8000-000000000005", scope: "couple", kind: "expense", name: "Cena", categoryId: "restaurants", amountMinor: null,
  split: { payerUserId: TOMAS, splitMode: null, splitPercents: null, parts: null }, note: null, version: 3 };
const t = copy.presets.form;

afterEach(() => vi.clearAllMocks());

describe("Editar un atajo con solo el pagador (I1)", () => {
  it("renombrarlo conserva el pagador y el reparto vacío; el editor no enseña un 50/50 elegido", async () => {
    const user = userEvent.setup();
    render(<PresetFormSheet mode={{ kind: "edit", preset: CENA }} members={members} onClose={vi.fn()} onDone={vi.fn()} />);
    expect(screen.getByRole("group", { name: t.payer })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Tomás paga" })).toHaveProperty("checked", true);
    expect(screen.getByRole("button", { name: t.chooseSplit })).toBeTruthy();
    expect(screen.queryByText("50/50")).toBeNull();
    const name = screen.getByRole("textbox", { name: t.name });
    await user.clear(name);
    await user.type(name, "Cena del viernes");
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(actions.updatePresetAction).toHaveBeenCalledTimes(1);
    expect(actions.updatePresetAction.mock.calls[0]).toMatchObject([{ presetId: CENA.id, expectedVersion: 3, name: "Cena del viernes",
      split: { payerUserId: TOMAS, splitMode: null, splitPercents: null, partsPesos: null } }]);
  });

  it("cambiar el pagador lo guarda, todavía sin reparto", async () => {
    const user = userEvent.setup();
    render(<PresetFormSheet mode={{ kind: "edit", preset: CENA }} members={members} onClose={vi.fn()} onDone={vi.fn()} />);
    await user.click(screen.getByRole("radio", { name: "Tú pagas" }));
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(actions.updatePresetAction.mock.calls[0]).toMatchObject([{ split: { payerUserId: SARA, splitMode: null } }]);
  });

  it("«Elegir reparto» abre el editor con ese pagador, y guardar ya lleva el reparto elegido", async () => {
    const user = userEvent.setup();
    render(<PresetFormSheet mode={{ kind: "edit", preset: CENA }} members={members} onClose={vi.fn()} onDone={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: t.chooseSplit }));
    expect(screen.queryByRole("group", { name: t.payer })).toBeNull();
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(actions.updatePresetAction.mock.calls[0]).toMatchObject([{ split: { payerUserId: TOMAS, splitMode: "equal" } }]);
  });
});

// F167-1 (GPT sobre ce41f01): renombrar un atajo no altera su reparto. Uno por importe conserva sus dos partes, también
// la que es cero (no pasa a 100/0 por porcentaje), y un 100/0 por porcentaje sigue siendo 100/0.
describe("Renombrar un atajo conserva su reparto (F167-1)", () => {
  const rename = async (preset: CapturePreset) => {
    const user = userEvent.setup();
    render(<PresetFormSheet mode={{ kind: "edit", preset }} members={members} onClose={vi.fn()} onDone={vi.fn()} />);
    const name = screen.getByRole("textbox", { name: t.name });
    await user.clear(name);
    await user.type(name, "Otro nombre");
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(actions.updatePresetAction).toHaveBeenCalledTimes(1);
    return (actions.updatePresetAction.mock.calls[0] as unknown as [{ split: unknown }])[0].split;
  };
  const base = { ...CENA, scope: "couple" as const, categoryId: "home" as const };

  it("por importe con una parte en cero, con importe: las dos partes, en importe", async () => {
    const split = await rename({ ...base, amountMinor: "100000000", split: { payerUserId: SARA, splitMode: "amount", splitPercents: null, parts: { [SARA]: "100000000", [TOMAS]: "0" } } });
    expect(split).toEqual({ payerUserId: SARA, splitMode: "amount", splitPercents: null, partsPesos: { [SARA]: "1000000", [TOMAS]: "0" } });
  });
  it("por importe con una parte en cero, sin importe (plantilla): igual", async () => {
    const split = await rename({ ...base, split: { payerUserId: TOMAS, splitMode: "amount", splitPercents: null, parts: { [SARA]: "0", [TOMAS]: "50000000" } } });
    expect(split).toEqual({ payerUserId: TOMAS, splitMode: "amount", splitPercents: null, partsPesos: { [SARA]: "0", [TOMAS]: "500000" } });
  });
  it("100/0 por porcentaje sigue siendo 100/0", async () => {
    const split = await rename({ ...base, split: { payerUserId: SARA, splitMode: "percent", splitPercents: [100, 0], parts: null } });
    expect(split).toEqual({ payerUserId: SARA, splitMode: "percent", splitPercents: [100, 0], partsPesos: null });
  });
  it("60/40 no cambia", async () => {
    expect(await rename({ ...base, split: { payerUserId: TOMAS, splitMode: "percent", splitPercents: [60, 40], parts: null } }))
      .toEqual({ payerUserId: TOMAS, splitMode: "percent", splitPercents: [60, 40], partsPesos: null });
  });
});
