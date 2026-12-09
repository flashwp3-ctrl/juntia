// 007 · PR C · T105 — capa: componentes (Vitest + RTL). La fila de Atajos en Anotar (07·14a, 07·14b; FR-070–FR-072;
// ADR-019 §3 y §6; P-11): elegir un atajo rellena el borrador y nunca guarda; guardar después usa la misma escritura y
// produce la misma carga que el borrador escrito a mano (FR-071). Sin atajos del contexto, o si la lectura falla, la fila
// no existe y el flujo E1–E5 no cambia (US-12). En Yo, los privados y los de la pareja; en Nosotros, solo los de la pareja
// (P4). Que no aparezcan en el calendario, los avisos ni el total lo prueban pgTAP (§7 de 16_capture_presets) y el
// dominio: la hoja es el único lector de la lista.
import { cleanup, configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CapturePreset } from "@/domain/presets";
import { copy } from "@/lib/copy/es";
import { AnnotateProvider, useAnnotate } from "./annotate-provider";
import type { ExpenseActions, SavedTransaction } from "./types";
import type { CoupleForSheet, SavedShared, SharedActions } from "./shared-types";

configure({ asyncUtilTimeout: 5000 });
vi.mock("@/features/account/account-context", () => ({ useAccount: () => ({ couple: "active" }) }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/" }));

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const couple: CoupleForSheet = { members: [{ userId: SARA, name: "Sara", joinOrder: 1, isMe: true }, { userId: TOMAS, name: "Tomás", joinOrder: 2, isMe: false }], last: null };
const preset = (over: Partial<CapturePreset> & { id: string; name: string }): CapturePreset =>
  ({ scope: "me", kind: "expense", categoryId: "restaurants", amountMinor: null, split: null, note: null, version: 1, ...over });
const ALMUERZO = preset({ id: "a0000000-0000-4000-8000-000000000001", name: "Almuerzo del trabajo", amountMinor: "2500000", note: "Corrientazo" });
const MERCADO = preset({ id: "a0000000-0000-4000-8000-000000000002", name: "Mercado de la semana", scope: "couple", categoryId: "market",
  split: { payerUserId: TOMAS, splitMode: "percent", splitPercents: [60, 40], parts: null } });
const SUELDO = preset({ id: "a0000000-0000-4000-8000-000000000003", name: "Sueldo", kind: "income", categoryId: "income" });

const savedPrivate = (): SavedTransaction => ({ id: "7d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", type: "expense", categoryId: "restaurants", transactionDate: "2026-12-01", description: "Corrientazo", amountMinor: "2500000", version: 1 });
const savedShared = (): SavedShared => ({
  id: "9d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", categoryId: "market", transactionDate: "2026-12-01", description: null, amountMinor: "10000000", payerUserId: TOMAS,
  splitMode: "percent", splitPercents: [60, 40], parts: { [SARA]: "6000000", [TOMAS]: "4000000" }, version: 1, createdBy: SARA, updatedBy: null, updatedAt: "2026-12-01T15:00:00.000Z", movedFromMe: false,
});

function Trigger() {
  const { openFrom } = useAnnotate();
  return <button type="button" onClick={(event) => openFrom(event.currentTarget)}>{copy.nav.annotate}</button>;
}

function setup({ presets = [ALMUERZO, MERCADO, SUELDO], context = "me" as "me" | "us", fails = false } = {}) {
  const user = userEvent.setup();
  const priv = {
    create: vi.fn<ExpenseActions["create"]>(async () => ({ ok: true, value: savedPrivate() })),
    update: vi.fn(), voidTransaction: vi.fn(),
  } as unknown as ExpenseActions;
  const sharedActions = {
    create: vi.fn<SharedActions["create"]>(async () => ({ status: "ok", value: savedShared() })),
    update: vi.fn(), voidShared: vi.fn(), check: vi.fn(async () => ({ state: "not_found" as const })),
  } as unknown as SharedActions;
  const load = vi.fn(async () => (fails ? { ok: false as const } : { ok: true as const, presets }));
  render(
    <AnnotateProvider actions={priv} sharedActions={sharedActions} couple={couple} context={context} today="2026-12-01" presetSource={{ load }}>
      <Trigger />
    </AnnotateProvider>,
  );
  return { user, priv, sharedActions, load };
}
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: copy.nav.annotate }));
  return screen.findByRole("dialog", { name: copy.annotate.title.expense });
};
const save = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: /^Guardar/ }));
const chip = (name: string) => screen.queryByRole("button", { name: copy.presets.row.use(name) });
const group = () => screen.queryByRole("group", { name: copy.presets.row.label });
/** La carga sin la clave de idempotencia, que nace con cada apertura. */
const payloadOf = (fn: unknown) => { const { idempotencyKey: _key, ...rest } = vi.mocked(fn as ExpenseActions["create"]).mock.calls[0]![0] as { idempotencyKey: string }; return rest; };

afterEach(() => vi.clearAllMocks());

describe("La fila de Atajos en Anotar (07·14)", { timeout: 15000 }, () => {
  it("sin atajos, no hay fila y el gasto se anota como siempre (E1–E5, US-12)", async () => {
    const { user, priv, load } = setup({ presets: [] });
    await open(user);
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    expect(group()).toBeNull();
    await user.type(screen.getByRole("textbox", { name: copy.annotate.amount }), "25000");
    await user.click(screen.getByRole("radio", { name: copy.categories.restaurants }));
    await save(user);
    expect(priv.create).toHaveBeenCalledTimes(1);
  });

  it("si la lectura falla, no hay fila", async () => {
    const { user, load } = setup({ fails: true });
    await open(user);
    await vi.waitFor(() => expect(load).toHaveBeenCalled());
    expect(group()).toBeNull();
  });

  it("P4: en Yo, los privados y los de la pareja; en Nosotros, solo los de la pareja", async () => {
    const first = setup({ context: "me" });
    await open(first.user);
    const row = await screen.findByRole("group", { name: copy.presets.row.label });
    expect(within(row).getAllByRole("button").map((b) => b.textContent)).toEqual(["Almuerzo del trabajo", "Mercado de la semana", "Sueldo"]);
    cleanup();
    const second = setup({ context: "us" });
    await open(second.user);
    const us = await screen.findByRole("group", { name: copy.presets.row.label });
    expect(within(us).getAllByRole("button").map((b) => b.textContent)).toEqual(["Mercado de la semana"]);
  });

  it("elegir un atajo rellena el borrador y no guarda: el aviso lo dice (07·14b)", async () => {
    const { user, priv, sharedActions } = setup();
    await open(user);
    await user.click((await vi.waitFor(() => chip("Almuerzo del trabajo")!)));
    expect(chip("Almuerzo del trabajo")!.getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByRole("textbox", { name: copy.annotate.amount }) as HTMLInputElement).value).toMatch(/25\.000/);
    expect(screen.getByRole("radio", { name: copy.categories.restaurants }).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("textbox", { name: copy.annotate.description }) as HTMLInputElement).value).toBe("Corrientazo");
    expect(screen.getByText(new RegExp(copy.presets.row.notSaved))).toBeTruthy();
    expect(priv.create).not.toHaveBeenCalled();
    expect(sharedActions.create).not.toHaveBeenCalled();
  });

  it("FR-071: guardar con el atajo da la misma carga que el mismo borrador escrito a mano", async () => {
    const withPreset = setup();
    await open(withPreset.user);
    await withPreset.user.click((await vi.waitFor(() => chip("Almuerzo del trabajo")!)));
    await save(withPreset.user);
    const fromPreset = payloadOf(withPreset.priv.create);
    cleanup();
    const byHand = setup({ presets: [] });
    await open(byHand.user);
    await byHand.user.type(screen.getByRole("textbox", { name: copy.annotate.amount }), "25000");
    await byHand.user.click(screen.getByRole("radio", { name: copy.categories.restaurants }));
    await byHand.user.type(screen.getByRole("textbox", { name: copy.annotate.description }), "Corrientazo");
    await save(byHand.user);
    expect(fromPreset).toEqual(payloadOf(byHand.priv.create));
  });

  it("uno de la pareja elegido en Yo pasa la hoja a Nosotros con su pagador y su reparto; sin importe, Guardar espera", async () => {
    const { user, sharedActions } = setup();
    await open(user);
    await user.click((await vi.waitFor(() => chip("Mercado de la semana")!)));
    expect(screen.getByRole("radio", { name: copy.context.us }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText(/Tomás paga · 60\/40/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Guardar/ }).getAttribute("aria-disabled")).toBe("true");
    await user.type(screen.getByRole("textbox", { name: copy.annotate.amount }), "100000");
    await save(user);
    expect(sharedActions.create).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sharedActions.create).mock.calls[0]![0]).toMatchObject({ categoryId: "market", payerUserId: TOMAS, splitMode: "percent", percents: { [SARA]: 60, [TOMAS]: 40 } });
  });

  it("un ingreso rellena el tipo Ingreso y su categoría", async () => {
    const { user } = setup();
    await open(user);
    await user.click((await vi.waitFor(() => chip("Sueldo")!)));
    expect(screen.getByRole("radio", { name: copy.annotate.income }).getAttribute("aria-checked")).toBe("true");
  });
});
