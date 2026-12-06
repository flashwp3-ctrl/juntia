// 007 PR A2a · Ronda 2 de la revisión del PR #147 — capa: componentes (Vitest + RTL). Datos ficticios, en pesos colombianos.
// F147-1: con N′ ≤ 0, «Finalizar sin regla nueva» o ampliar N; «una sola fecha» no se ofrece. F147-3: los tres modos de reparto
// en Editar, sin calcular con entradas inválidas, y el reparto por importe que deja de sumar al cambiar el importe. F147-4: «Qué
// cambia» con el calendario resultante (día desde c + 1 o c + 2, P7, fecha final). F147-5: lo vigente tras un conflicto, con
// props y versiones nuevas, y un solo destino tras cambiar la frecuencia (también al recuperar `completed`).
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { DetailData, RuleView } from "./model";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r" }));
const actions = vi.hoisted(() => ({ updateRecurrenceAction: vi.fn(), changeFrequencyAction: vi.fn(), recurrenceWriteStatusAction: vi.fn() }));
vi.mock("./actions", () => actions);
// A2b: las filas abiertas montan las hojas de la instancia, que importan sus Server Actions; esta prueba no escribe.
// A2c: las Server Actions del ciclo de vida (07·11) y de las metas de 07·8e no corren en el navegador de prueba.
vi.mock("./lifecycle-actions", () => ({ endPreviewAction: vi.fn(async () => ({ ok: false })), pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(), lifecycleWriteStatusAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn(async () => ({ ok: true, goals: [] })) }));
vi.mock("./occurrence-actions", () => ({ confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(), linkSuggestionsAction: vi.fn(), linkSearchAction: vi.fn() }));
// Las fechas se fijan por props; la del dispositivo (openedToday) se prueba en recurrences-opened-today.test.tsx.
vi.mock("@/domain/transactions", async (original) => ({ ...(await original<object>()), openedToday: (rendered: string) => rendered }));

const { RecurrenceEditSheet } = await import("./recurrence-edit");
const { FrequencyChangeSheet } = await import("./frequency-change");
const { afterFrequencyChange } = await import("./edit-route");
const { RecurrenceDetail } = await import("./recurrence-detail");

const ID = "11111111-1111-4111-8111-111111111111";
const SARA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOMAS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const members = [{ userId: SARA, name: "Sara", isMe: true, joinOrder: 1 }, { userId: TOMAS, name: "Tomás", isMe: false, joinOrder: 2 }];
const minor = (pesos: number) => String(pesos * 100);
const f = copy.recurrences.form;
const e = copy.recurrences.edit;
const ch = copy.recurrences.change;

const rule: RuleView = {
  id: ID, kind: "expense", context: "me", name: "Cuota del gimnasio", state: "active", unit: "month", interval: 1,
  amount: { kind: "fixed", minor: minor(120_000) }, conditional: false, condition: null, categoryId: "health", goalId: null,
  startDate: "2026-05-10", endDate: null, total: 24, nextDate: "2026-12-10", nextPosition: 8, version: 3,
  day: { ref_day: 10, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-05-01T12:00:00-05:00",
};
const version = { name: rule.name, amount_kind: "fixed", amount_minor: minor(120_000), amount_min_minor: null, amount_max_minor: null, income_type: null,
  certainty: null, condition_text: null, category_id: "health", payer_user_id: null, split_mode: null, split_percents: null, parts: null,
  responsible_user_id: null, funding_mode: null };
const data = (over: Partial<DetailData> = {}): DetailData => ({
  rule, today: "2026-11-14", c: 7, lastDate: "2028-04-10", rows: [], facts: [], pauses: [], goalName: null, members: null, createdBy: null, editedBy: null,
  version, calendar: { unit: "month", interval: 1, origin: "2026-05-01", days: [{ from: 1, ref_day: 10 }], count: 24 },
  minCount: { min: 7, reason: "arrived" }, versions: [{ versionNo: rule.version, amount: rule.amount, conditional: rule.conditional }], ...over,
});
const sharedRule = (over: Partial<RuleView> = {}): RuleView => ({ ...rule, context: "us", name: "Internet", total: null, amount: { kind: "fixed", minor: minor(90_000) },
  payerId: TOMAS, responsibleId: SARA, splitMode: "equal", parts: { [SARA]: minor(45_000), [TOMAS]: minor(45_000) }, ...over });
const sharedData = (r: RuleView) => data({ rule: r, members, lastDate: null, minCount: null,
  calendar: { unit: "month", interval: 1, origin: "2026-05-01", days: [{ from: 1, ref_day: 10 }], count: null } });
afterEach(() => vi.clearAllMocks());

describe("F147-1 · Cambiar frecuencia con N′ = 0", { timeout: 20000 }, () => {
  const ended = data({ rule: { ...rule, total: 7 }, c: 7 });
  const preview = { hasHistory: true, c: 7, nPrime: 0, expected: [] };

  it("ofrece las dos salidas de R19; «Finalizar sin regla nueva» viaja con p_allow_no_successor y sin N", async () => {
    const user = userEvent.setup();
    actions.changeFrequencyAction.mockResolvedValue({ status: "ok", value: { disposition: "ended", newRuleId: null, pastPendingCount: 0 } });
    const onDone = vi.fn();
    const onClose = vi.fn();
    render(<FrequencyChangeSheet data={ended} preview={preview} onClose={onClose} onDone={onDone} />);
    expect(screen.getByText(ch.none(7))).toBeTruthy();
    expect(within(screen.getByRole("combobox", { name: f.frequency })).queryByRole("option", { name: f.frequencies.once })).toBeNull();
    await user.click(screen.getByRole("button", { name: ch.endOnly }));
    const payload = actions.changeFrequencyAction.mock.calls[0]![0];
    expect(payload).toMatchObject({ allowNoSuccessor: true, newRule: { occurrence_count: null } });
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith({ disposition: "ended", newRuleId: null, pastPendingCount: 0 }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("ampliar N: viaja el N pedido, sin p_allow_no_successor", async () => {
    const user = userEvent.setup();
    actions.changeFrequencyAction.mockResolvedValue({ status: "ok", value: { disposition: "ended", newRuleId: "n", pastPendingCount: 0 } });
    render(<FrequencyChangeSheet data={ended} preview={preview} onClose={vi.fn()} onDone={vi.fn()} />);
    await user.type(screen.getByLabelText(ch.extend), "6");
    await user.click(screen.getByRole("button", { name: ch.submit }));
    expect(actions.changeFrequencyAction.mock.calls[0]![0]).toMatchObject({ allowNoSuccessor: false, newRule: { unit: "month", occurrence_count: 6 } });
  });

  it("una sola fecha que ya llegó (N′ = 0): la hoja no parte de «una sola fecha», que no podría ampliarse (JT407)", async () => {
    const user = userEvent.setup();
    actions.changeFrequencyAction.mockResolvedValue({ status: "ok", value: { disposition: "ended", newRuleId: "n", pastPendingCount: 0 } });
    const once = data({ rule: { ...rule, unit: "once", total: null, day: { ref_day: null, weekday: null, semimonth_days: null, once_date: "2026-11-10" } }, c: 1,
      calendar: { unit: "once", interval: 1, origin: "2026-11-10", days: [{ from: 1, once_date: "2026-11-10" }], count: null } });
    render(<FrequencyChangeSheet data={once} preview={{ hasHistory: true, c: 1, nPrime: 0, expected: [] }} onClose={vi.fn()} onDone={vi.fn()} />);
    expect((screen.getByRole("combobox", { name: f.frequency }) as HTMLSelectElement).value).toBe("month");
    await user.type(screen.getByLabelText(ch.extend), "3");
    await user.click(screen.getByRole("button", { name: ch.submit }));
    expect(actions.changeFrequencyAction.mock.calls[0]![0].newRule).toMatchObject({ unit: "month", occurrence_count: 3 });
  });
});

describe("F147-5 · Cambiar frecuencia: un destino y lo vigente tras revisar", { timeout: 20000 }, () => {
  const expected = [8, 9, 10].map((position) => ({ position, planned_date: `2026-${String(position + 4).padStart(2, "0")}-10`, version_no: 3 }));

  it("el éxito llama a un solo destino, también al recuperar `completed` con «Comprobar estado»", async () => {
    const user = userEvent.setup();
    actions.changeFrequencyAction.mockResolvedValue({ status: "unknown" });
    actions.recurrenceWriteStatusAction.mockResolvedValue({ state: "completed", value: { disposition: "ended", newRuleId: "nueva", pastPendingCount: 0 } });
    const onDone = vi.fn();
    const onClose = vi.fn();
    render(<FrequencyChangeSheet data={data()} preview={{ hasHistory: true, c: 7, nPrime: 16, expected }} onClose={onClose} onDone={onDone} />);
    await user.click(screen.getByRole("button", { name: ch.submit }));
    await user.click(await screen.findByRole("button", { name: copy.writes.check }));
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
    expect(afterFrequencyChange(ID, { disposition: "ended", newRuleId: "nueva", pastPendingCount: 0 })).toBe("/plan/recurrentes/nueva");
    expect(afterFrequencyChange(ID, { disposition: "ended", newRuleId: null, pastPendingCount: 0 })).toBe(`/plan/recurrentes/${ID}`);
    expect(afterFrequencyChange(ID, { disposition: "deleted", newRuleId: null, pastPendingCount: 0 })).toBe("/plan/recurrentes");
  });

  it("lista que cambió: «Revisar» trae lo vigente; se conserva la frecuencia elegida y la siguiente escritura usa la lista, la versión y una clave nuevas", async () => {
    const user = userEvent.setup();
    actions.changeFrequencyAction.mockResolvedValueOnce({ status: "rejected", error: "occurrenceChanged" })
      .mockResolvedValueOnce({ status: "ok", value: { disposition: "ended", newRuleId: "n", pastPendingCount: 0 } });
    const { rerender } = render(<FrequencyChangeSheet data={data()} preview={{ hasHistory: true, c: 7, nPrime: 16, expected }} onClose={vi.fn()} onDone={vi.fn()} />);
    await user.selectOptions(screen.getByRole("combobox", { name: f.frequency }), "week");
    await user.click(screen.getByRole("button", { name: ch.submit }));
    const first = actions.changeFrequencyAction.mock.calls[0]![0];
    await user.click(await screen.findByRole("button", { name: e.review }));
    expect(router.refresh).toHaveBeenCalled();
    // Lo vigente: Tomás confirmó la 8 en otro dispositivo (versión 4); el corte pasó a 8 y la lista ya no la incluye.
    const now = [9, 10].map((position) => ({ position, planned_date: `2026-${String(position + 4).padStart(2, "0")}-10`, version_no: 3 }));
    rerender(<FrequencyChangeSheet data={data({ rule: { ...rule, version: 4 }, c: 8, today: "2026-12-10",
      facts: [{ position: 8, plannedDate: "2026-12-10", state: "confirmed" }] })} preview={{ hasHistory: true, c: 8, nPrime: 15, expected: now }} onClose={vi.fn()} onDone={vi.fn()} />);
    expect(screen.getByText(ch.changed)).toBeTruthy();
    expect((screen.getByRole("combobox", { name: f.frequency }) as HTMLSelectElement).value).toBe("week");
    expect(screen.getByText(ch.cancelsN(2))).toBeTruthy();
    await user.click(screen.getByRole("button", { name: ch.submit }));
    const second = actions.changeFrequencyAction.mock.calls[1]![0];
    expect(second).toMatchObject({ expectedVersion: 4, expected: now, newRule: { unit: "week" } });
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey);
    // El arranque por omisión se recalcula con «hoy» y el corte vigentes: la primera fecha posterior al 10 de diciembre.
    expect(second.newRule.start_date > "2026-12-10").toBe(true);
  });
});

describe("F147-3 · Editar el reparto", { timeout: 20000 }, () => {
  it("los tres modos: 50/50, porcentaje y por importe, con las partes en el orden de ingreso", async () => {
    const user = userEvent.setup();
    actions.updateRecurrenceAction.mockResolvedValue({ status: "ok", value: { version: 4 } });
    const { unmount } = render(<RecurrenceEditSheet data={sharedData(sharedRule({ splitMode: "percent", splitPercents: [60, 40], parts: { [SARA]: minor(54_000), [TOMAS]: minor(36_000) } }))} onClose={vi.fn()} />);
    await user.click(screen.getByRole("radio", { name: f.splitEven }));
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction.mock.calls[0]![0].changes).toEqual({ split_mode: "equal", split_percents: null, parts: { [SARA]: minor(45_000), [TOMAS]: minor(45_000) } });
    unmount();

    render(<RecurrenceEditSheet data={sharedData(sharedRule())} onClose={vi.fn()} />);
    await user.click(screen.getByRole("radio", { name: f.splitPercent }));
    const percent = screen.getByLabelText(f.percentMine("Sara"));
    await user.clear(percent);
    await user.type(percent, "70");
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction.mock.calls[1]![0].changes).toEqual({ split_mode: "percent", split_percents: [70, 30], parts: { [SARA]: minor(63_000), [TOMAS]: minor(27_000) } });
  });

  it("por importe: se habilita con importe fijo y viaja con las partes escritas", async () => {
    const user = userEvent.setup();
    actions.updateRecurrenceAction.mockResolvedValue({ status: "ok", value: { version: 4 } });
    render(<RecurrenceEditSheet data={sharedData(sharedRule())} onClose={vi.fn()} />);
    const amountOption = screen.getByRole("radio", { name: f.splitAmount }) as HTMLInputElement;
    expect(amountOption.disabled).toBe(false);
    await user.click(amountOption);
    const sara = screen.getByLabelText(f.partOf("Sara"));
    const tomas = screen.getByLabelText(f.partOf("Tomás"));
    await user.clear(sara);
    await user.type(sara, "60000");
    await user.clear(tomas);
    await user.type(tomas, "30000");
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction.mock.calls[0]![0].changes).toEqual({ split_mode: "amount", split_percents: null, parts: { [SARA]: minor(60_000), [TOMAS]: minor(30_000) } });
  });

  it("una regla por importe que cambia de importe: las partes viejas ya no suman, lo dice y no envía hasta corregirlas", async () => {
    const user = userEvent.setup();
    actions.updateRecurrenceAction.mockResolvedValue({ status: "ok", value: { version: 4 } });
    render(<RecurrenceEditSheet data={sharedData(sharedRule({ splitMode: "amount", parts: { [SARA]: minor(60_000), [TOMAS]: minor(30_000) } }))} onClose={vi.fn()} />);
    const amount = screen.getByRole("textbox", { name: f.amount });
    await user.clear(amount);
    await user.type(amount, "100000");
    expect(screen.getByText(f.errors.split)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction).not.toHaveBeenCalled();
    const tomas = screen.getByLabelText(f.partOf("Tomás"));
    await user.clear(tomas);
    await user.type(tomas, "40000");
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction.mock.calls[0]![0].changes).toEqual({ amount_kind: "fixed", amount_minor: minor(100_000), amount_min_minor: null,
      amount_max_minor: null, split_mode: "amount", split_percents: null, parts: { [SARA]: minor(60_000), [TOMAS]: minor(40_000) } });
  });

  it("entradas inválidas no rompen la hoja: sin porcentaje o sin importe, lo dice y no calcula ni envía", async () => {
    const user = userEvent.setup();
    render(<RecurrenceEditSheet data={sharedData(sharedRule())} onClose={vi.fn()} />);
    await user.click(screen.getByRole("radio", { name: f.splitPercent }));
    await user.clear(screen.getByLabelText(f.percentMine("Sara")));
    await user.clear(screen.getByRole("textbox", { name: f.amount }));
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(screen.getByText(f.errors.percent)).toBeTruthy();
    expect(screen.getByText(f.errors.amount)).toBeTruthy();
    expect(actions.updateRecurrenceAction).not.toHaveBeenCalled();
  });
});

describe("F147-4 · «Qué cambia» con el calendario resultante", { timeout: 20000 }, () => {
  it("día nuevo cuya c + 1 cae después de hoy: rige desde la c + 1, con la fecha del día nuevo, y las próximas fechas", async () => {
    const user = userEvent.setup();
    render(<RecurrenceEditSheet data={data()} onClose={vi.fn()} />);
    const day = screen.getByLabelText(f.dayOfMonth);
    await user.clear(day);
    await user.type(day, "20");
    expect(screen.getByText(e.appliesFrom(8, "20 dic"))).toBeTruthy();
    expect(screen.queryByText(/El día nuevo rige desde/)).toBeNull();
    expect(screen.getByText("20 dic · 20 ene · 20 feb")).toBeTruthy();
  });

  it("día nuevo con la c + 1 ya en su periodo: los datos desde la c + 1 con su fecha, el día desde la c + 2 (regla del periodo en curso)", async () => {
    const user = userEvent.setup();
    // Día 15: la 7 es el 15 nov, posterior al 14 nov (hoy), así que c = 6. Con el día 10, la 7 caería el 10 nov (≤ hoy).
    const on15 = data({ rule: { ...rule, day: { ...rule.day, ref_day: 15 } }, c: 6, minCount: { min: 6, reason: "arrived" },
      calendar: { unit: "month", interval: 1, origin: "2026-05-01", days: [{ from: 1, ref_day: 15 }], count: 24 } });
    render(<RecurrenceEditSheet data={on15} onClose={vi.fn()} />);
    const day = screen.getByLabelText(f.dayOfMonth);
    await user.clear(day);
    await user.type(day, "10");
    expect(screen.getByText(e.appliesFrom(7, "15 nov"))).toBeTruthy();
    expect(screen.getByText(e.dayFromNext(8, "10 dic", 7))).toBeTruthy();
    expect(screen.getByText("15 nov · 10 dic · 10 ene")).toBeTruthy();
  });

  it("P7: una posición con fecha fijada conserva su fecha en la vista previa", async () => {
    const user = userEvent.setup();
    // La 8 se omitió con su fecha fijada (10 dic): al cambiar el día, la 8 sigue en el 10 dic.
    render(<RecurrenceEditSheet data={data({ facts: [{ position: 8, plannedDate: "2026-12-10", state: "skipped" }], minCount: { min: 8, reason: "skipped" } })} onClose={vi.fn()} />);
    const day = screen.getByLabelText(f.dayOfMonth);
    await user.clear(day);
    await user.type(day, "20");
    expect(screen.getByText(e.appliesFrom(8, "10 dic"))).toBeTruthy();
    expect(screen.getByText("10 dic · 20 ene · 20 feb")).toBeTruthy();
  });

  it("fecha final: lo que se quita al adelantarla y lo que se añade al alargarla; no antes de lo que ya tiene algo registrado", async () => {
    const user = userEvent.setup();
    const withEnd = data({ rule: { ...rule, total: null, endDate: "2027-06-10" }, lastDate: null, minCount: null,
      facts: [{ position: 9, plannedDate: "2027-01-10", state: "skipped" }],
      calendar: { unit: "month", interval: 1, origin: "2026-05-01", days: [{ from: 1, ref_day: 10 }], end_date: "2027-06-10", count: null } });
    render(<RecurrenceEditSheet data={withEnd} onClose={vi.fn()} />);
    const end = screen.getByLabelText(f.endDateLabel);
    await user.clear(end);
    await user.type(end, "2027-03-10");
    expect(screen.getByText(e.removed(12, 14))).toBeTruthy();
    await user.clear(end);
    await user.type(end, "2027-09-10");
    expect(screen.getByText(e.added(15, 17))).toBeTruthy();
    await user.clear(end);
    await user.type(end, "2026-12-20");
    expect(screen.getByText(e.endDateError("10 ene"))).toBeTruthy();
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction).not.toHaveBeenCalled();
  });
});

describe("F147-5 · Editar tras un conflicto de versión", { timeout: 20000 }, () => {
  it("llega lo vigente: lo no tocado toma el valor nuevo, lo tocado se conserva, se nombra lo que cambió y la siguiente escritura usa la versión nueva", async () => {
    const user = userEvent.setup();
    actions.updateRecurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "versionConflict" })
      .mockResolvedValueOnce({ status: "ok", value: { version: 5 } });
    const onClose = vi.fn();
    const { rerender } = render(<RecurrenceEditSheet data={data()} onClose={onClose} />);
    await user.selectOptions(screen.getByLabelText(f.category), "transport");
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(await screen.findByText(e.conflictSelf)).toBeTruthy();
    expect(router.refresh).toHaveBeenCalled();
    // Lo vigente: Sara renombró la regla y subió el importe desde otro dispositivo (versión 4).
    const current = data({ rule: { ...rule, version: 4, name: "Gimnasio y piscina", amount: { kind: "fixed", minor: minor(150_000) } } });
    rerender(<RecurrenceEditSheet data={current} onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: e.review }));
    expect((screen.getByLabelText(f.name) as HTMLInputElement).value).toBe("Gimnasio y piscina");
    expect((screen.getByLabelText(f.category) as HTMLSelectElement).value).toBe("transport");
    expect(screen.getByText(e.currentChanged(`${f.name}, ${f.amount}`))).toBeTruthy();
    await user.click(screen.getByRole("button", { name: e.submit }));
    const second = actions.updateRecurrenceAction.mock.calls[1]![0];
    expect(second).toMatchObject({ expectedVersion: 4, changes: { category_id: "transport" } });
    expect(Object.keys(second.changes)).toEqual(["category_id"]);
    expect(second.idempotencyKey).not.toBe(actions.updateRecurrenceAction.mock.calls[0]![0].idempotencyKey);
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});

describe("F147-7 · El historial completo, por tramos", () => {
  it("lo por venir y lo por confirmar siempre; lo resuelto de 12 en 12, sin límite silencioso", async () => {
    const user = userEvent.setup();
    const row = (position: number, state: "forecast" | "pending" | "confirmed" | "skipped") => ({
      ruleId: ID, position, plannedDate: `20${String(24 + Math.floor((position - 1) / 12)).padStart(2, "0")}-${String(((position - 1) % 12) + 1).padStart(2, "0")}-10`,
      state, name: null, total: null, amount: rule.amount, kind: "expense" as const, categoryId: "health", condition: null, versionNo: 1, certainty: null, reopened: false, archived: false,
      activityHref: state === "confirmed" ? `/actividad/tx-${position}` : null });
    // 30 resueltas (1 a 30), la 31 por confirmar y la 32 prevista, de la más reciente a la más antigua, como las arma load.ts.
    const rows = [row(32, "forecast"), row(31, "pending"), ...[...Array(30).keys()].map((i) => row(30 - i, i % 7 === 3 ? "skipped" : "confirmed"))];
    render(<RecurrenceDetail data={data({ rule: { ...rule, total: null }, lastDate: null, rows })} />);
    const list = () => within(screen.getByRole("list", { name: copy.recurrences.detail.instances })).getAllByRole("listitem");
    expect(list()).toHaveLength(14);
    expect(list().map((li) => li.getAttribute("data-state")).slice(0, 2)).toEqual(["forecast", "pending"]);
    await user.click(screen.getByRole("button", { name: copy.recurrences.detail.more(12, 18) }));
    expect(list()).toHaveLength(26);
    await user.click(screen.getByRole("button", { name: copy.recurrences.detail.more(6, 6) }));
    expect(list()).toHaveLength(32);
    expect(screen.queryByRole("button", { name: /Ver .* más/ })).toBeNull();
  });
});
