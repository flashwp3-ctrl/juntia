// 007 PR A2a · T055 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T055): «Componentes de crear (07·2): frecuencias de FR-009; fecha final XOR N; con fecha inicial
// pasada, el aviso exacto de C-8 (D-3 da 4, con hasta seis fechas; con más, el número y la primera y la última); si el servidor
// devuelve otro número, la pantalla de éxito enseña el del servidor». Y, del corte de A2 (5 dic 2026), las partes de formulario
// de T066–T071: Nosotros (pagador, reparto, responsable, «sin pareja»), el ingreso (clase, certeza, condición de 140 y el
// importe desconocido solo en un condicional) y el aporte (solo fijo, metas activas, `goalNotOpen`).
// Cumple: FR-001, FR-009; C-8; research R10; ADR-017 §1; ADR-018 §1. Datos de contracts/dataset.md (D-1–D-5), ficticios.
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/nueva" }));
const actions = vi.hoisted(() => ({ createRecurrenceAction: vi.fn(), recurrenceWriteStatusAction: vi.fn(async () => ({ state: "not_found" })) }));
vi.mock("./actions", () => actions);
// ADR-020: estas pruebas fijan la fecha por props; la del dispositivo (openedToday) se prueba en recurrences-opened-today.test.tsx.
vi.mock("@/domain/transactions", async (original) => ({ ...(await original<object>()), openedToday: (rendered: string) => rendered }));

const { RecurrenceFormSheet } = await import("./recurrence-form");
const f = copy.recurrences.form;
const SARA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOMAS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const members = [{ userId: SARA, name: "Sara", isMe: true, joinOrder: 1 }, { userId: TOMAS, name: "Tomás", isMe: false, joinOrder: 2 }];
const goals = [{ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", name: "Fondo de emergencia", shared: true }];
const TODAY = "2026-11-14";
afterEach(() => vi.clearAllMocks());

type Props = Partial<Parameters<typeof RecurrenceFormSheet>[0]>;
const open = (props: Props = {}) => render(<RecurrenceFormSheet context="me" members={members} goals={goals} today={TODAY} onClose={vi.fn()} {...props} />);
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const radio = (name: string) => screen.getByRole("radio", { name }) as HTMLInputElement;

async function fillExpense(user: ReturnType<typeof userEvent.setup>, name = "Arriendo", pesos = "1800000") {
  await user.type(field(f.name), name);
  await user.type(screen.getByRole("textbox", { name: f.amount }), pesos);
}

describe("Crear (07·2) · frecuencia y fin", { timeout: 20000 }, () => {
  it("ofrece las frecuencias de FR-009", () => {
    open();
    const select = screen.getByRole("combobox", { name: f.frequency });
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(Object.values(f.frequencies));
  });

  it("fecha final XOR N: elegir uno quita el otro, y viaja solo uno", async () => {
    const user = userEvent.setup();
    actions.createRecurrenceAction.mockResolvedValue({ status: "ok", value: { ruleId: "r", version: 1, pastPendingCount: 0 } });
    open();
    await fillExpense(user);
    await user.click(radio(f.endDate));
    expect(screen.getByLabelText(f.endDateLabel)).toBeTruthy();
    expect(screen.queryByLabelText(f.countLabel)).toBeNull();
    await user.click(radio(f.endCount));
    expect(screen.queryByLabelText(f.endDateLabel)).toBeNull();
    await user.type(field(f.countLabel), "24");
    await user.click(screen.getByRole("button", { name: f.submit }));
    const payload = actions.createRecurrenceAction.mock.calls[0]![0];
    expect(payload).toMatchObject({ kind: "expense", context: "me", unit: "month", interval: 1, day: { ref_day: 14 }, occurrenceCount: 24, endDate: null,
      amount: { kind: "fixed", pesos: "1800000" }, categoryId: "services", shared: null });
    expect(payload.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("C-8 con D-3: mensual del día 12 desde el 12 de agosto, hoy 14 de noviembre → 4, con sus fechas", async () => {
    const user = userEvent.setup();
    open();
    const day = field(f.dayOfMonth);
    await user.clear(day);
    await user.type(day, "12");
    const start = field(f.start);
    await user.clear(start);
    await user.type(start, "2026-08-12");
    expect(screen.getByText(f.past(4, "12 ago, 12 sep, 12 oct, 12 nov"))).toBeTruthy();
  });

  it("C-8 con más de seis: el número, la primera y la última", async () => {
    const user = userEvent.setup();
    open();
    await user.selectOptions(screen.getByRole("combobox", { name: f.frequency }), f.frequencies.week);
    const start = field(f.start);
    await user.clear(start);
    await user.type(start, "2026-09-01");
    // Martes 1 de septiembre de 2026 … el día de la semana por defecto es el de hoy (sábado): del 5 sep al 14 nov, 11 sábados.
    expect(screen.getByText(f.pastMany(11, "5 sep", "14 nov"))).toBeTruthy();
  });

  it("si el servidor devuelve otro número, la pantalla de éxito dice el del servidor", async () => {
    const user = userEvent.setup();
    actions.createRecurrenceAction.mockResolvedValue({ status: "ok", value: { ruleId: "r", version: 1, pastPendingCount: 5 } });
    open();
    await fillExpense(user, "Internet", "95000");
    const day = field(f.dayOfMonth);
    await user.clear(day);
    await user.type(day, "12");
    const start = field(f.start);
    await user.clear(start);
    await user.type(start, "2026-08-12");
    await user.click(screen.getByRole("button", { name: f.submit }));
    expect(await screen.findByText(f.createdPast("Internet", 5))).toBeTruthy();
    expect(screen.queryByText(f.createdPast("Internet", 4))).toBeNull();
  });

  it("PR 211: ya creada, la × cierra sin preguntar por descartar (la recurrente sí se guardó)", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    actions.createRecurrenceAction.mockResolvedValue({ status: "ok", value: { ruleId: "r", version: 1, pastPendingCount: 0 } });
    open({ onClose });
    await fillExpense(user, "Internet", "95000");
    await user.click(screen.getByRole("button", { name: f.submit }));
    expect(await screen.findByText(f.created("Internet"))).toBeTruthy();
    // La × del encabezado (el «Cerrar» del resultado es otro botón con el mismo nombre).
    await user.click(screen.getAllByRole("button", { name: copy.primitives.close })[0]);
    expect(screen.queryByRole("alertdialog", { name: copy.annotate.discard.edit })).toBeNull();
    expect(onClose).toHaveBeenCalled();
  });

  it("sin nombre ni importe no envía y lo dice en cada campo", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: f.submit }));
    expect(screen.getByText(f.errors.name)).toBeTruthy();
    expect(screen.getByText(f.errors.amount)).toBeTruthy();
    expect(actions.createRecurrenceAction).not.toHaveBeenCalled();
  });
});

describe("Crear (07·2c) · ingreso", { timeout: 20000 }, () => {
  it("clase y certeza; el importe desconocido solo con certeza condicional, y la condición hasta 140", async () => {
    const user = userEvent.setup();
    actions.createRecurrenceAction.mockResolvedValue({ status: "ok", value: { ruleId: "r", version: 1, pastPendingCount: 0 } });
    open();
    await user.click(radio(copy.recurrences.kind.income));
    expect(radio(copy.recurrences.incomeType.usual).checked).toBe(true);
    expect(screen.queryByRole("radio", { name: f.incomeAmount.unknown })).toBeNull();
    await user.click(radio(copy.recurrences.certainty.conditional));
    await user.click(radio(f.incomeAmount.unknown));
    expect(screen.getByText(f.unknownNotice)).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: f.amount })).toBeNull();
    const condition = field(f.condition);
    expect(condition.maxLength).toBe(140);
    await user.type(field(f.name), "Arriendo del local");
    await user.type(condition, "Si se arrienda el local");
    await user.click(screen.getByRole("button", { name: f.submit }));
    expect(actions.createRecurrenceAction.mock.calls[0]![0]).toMatchObject({ kind: "income", incomeType: "usual", certainty: "conditional",
      condition: "Si se arrienda el local", amount: { kind: "unknown" }, categoryId: null });
  });

  it("estimado pide un rango con el mínimo menor que el máximo", async () => {
    const user = userEvent.setup();
    open();
    await user.click(radio(copy.recurrences.kind.income));
    await user.click(radio(copy.recurrences.certainty.estimated));
    await user.type(field(f.name), "Clases particulares");
    await user.type(screen.getByRole("textbox", { name: f.min }), "240000");
    await user.type(screen.getByRole("textbox", { name: f.max }), "180000");
    await user.click(screen.getByRole("button", { name: f.submit }));
    expect(screen.getByText(f.errors.rangeOrder)).toBeTruthy();
    expect(actions.createRecurrenceAction).not.toHaveBeenCalled();
  });
});

describe("Crear (07·2d) · aporte a una meta", { timeout: 20000 }, () => {
  it("solo fijo, solo metas activas, y `goalNotOpen` dicho en la hoja", async () => {
    const user = userEvent.setup();
    actions.createRecurrenceAction.mockResolvedValue({ status: "rejected", error: "goalNotOpen" });
    open();
    await user.click(radio(copy.recurrences.kind.goal_contribution));
    expect(screen.queryByRole("radio", { name: f.estimated })).toBeNull();
    expect(screen.getByText(f.contributionFixed)).toBeTruthy();
    const goal = screen.getByRole("combobox", { name: f.goal });
    expect(within(goal).getAllByRole("option").map((o) => o.textContent)).toEqual([f.goalPlaceholder, f.goalShared("Fondo de emergencia")]);
    await user.selectOptions(goal, goals[0]!.id);
    await user.type(field(f.name), "Aporte a Fondo de emergencia");
    await user.type(screen.getByRole("textbox", { name: f.amount }), "300000");
    await user.click(screen.getByRole("button", { name: f.submitContribution }));
    expect(actions.createRecurrenceAction.mock.calls[0]![0]).toMatchObject({ kind: "goal_contribution", goalId: goals[0]!.id, fundingMode: "reserved",
      amount: { kind: "fixed", pesos: "300000" } });
    expect(await screen.findByText(f.errors.goalNotOpen)).toBeTruthy();
  });

  it("sin metas activas lo dice y no deja programar", async () => {
    const user = userEvent.setup();
    open({ goals: [] });
    await user.click(radio(copy.recurrences.kind.goal_contribution));
    expect(screen.getByText(f.noGoals)).toBeTruthy();
  });
});

describe("Crear (07·2b, 07·2g) · la pareja", { timeout: 20000 }, () => {
  it("en Nosotros: solo gasto; ingreso y aporte apagados con su explicación", () => {
    open({ context: "us" });
    expect(screen.getByRole("heading", { name: f.createTitleUs })).toBeTruthy();
    expect(radio(copy.recurrences.kind.income).disabled).toBe(true);
    expect(radio(copy.recurrences.kind.goal_contribution).disabled).toBe(true);
    expect(screen.getByText(f.usOnlyExpense)).toBeTruthy();
    expect(screen.queryByRole("radio", { name: f.scopeMe })).toBeNull();
  });

  it("pagador, responsable y reparto; el reparto viaja como modo y porcentaje, y las partes las calcula el servidor", async () => {
    const user = userEvent.setup();
    actions.createRecurrenceAction.mockResolvedValue({ status: "ok", value: { ruleId: "r", version: 1, pastPendingCount: 0 } });
    open({ context: "us" });
    await fillExpense(user, "Internet", "95000");
    await user.selectOptions(screen.getByRole("combobox", { name: f.payer }), TOMAS);
    await user.selectOptions(screen.getByRole("combobox", { name: f.responsible }), SARA);
    await user.click(radio(f.splitPercent));
    const percent = screen.getByRole("spinbutton", { name: f.percentMine("Sara") });
    await user.clear(percent);
    await user.type(percent, "60");
    await user.click(screen.getByRole("button", { name: f.submit }));
    expect(actions.createRecurrenceAction.mock.calls[0]![0]).toMatchObject({ context: "us", kind: "expense",
      shared: { payerUserId: TOMAS, responsibleUserId: SARA, splitMode: "percent", percentFirst: 60, partsPesos: null } });
  });

  it("en Yo, «La pareja» se elige solo con pareja activa", () => {
    open({ members: null });
    expect(radio(f.scopeMe).checked).toBe(true);
    expect(radio(f.scopeUs).disabled).toBe(true);
  });
});
