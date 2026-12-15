// 007 PR A2a · T056 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T056): «Componentes del detalle, editar y «Cambiar frecuencia» (07·3–07·5): lo editable de ADR-016
// §3.4; la unidad, el intervalo y el origen solo por «Cambiar frecuencia»; la vista previa con la lista exacta, lo que la anterior
// conserva y N′; c = 0 y N′ = 0 (R19); con N′ ≥ 2, «una sola fecha» no se ofrece como destino (F143-11); el conflicto de
// versión». Y F142-9 (corte de A2): A2b añade a las filas confirmar, vincular y omitir; A2c, pausar, finalizar y eliminar (07·11).
// Cumple: FR-004, FR-005; ADR-016 §3.4, §6.1; research R19. Datos de contracts/dataset.md (D-1, D-2), ficticios.
import { configure, render, screen, within } from "@testing-library/react";
import { shortDate } from "@/lib/format";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { DetailData, OccurrenceView, RuleView } from "./model";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r" }));
const actions = vi.hoisted(() => ({ updateRecurrenceAction: vi.fn(), changeFrequencyAction: vi.fn(), recurrenceWriteStatusAction: vi.fn(async () => ({ state: "not_found" })) }));
vi.mock("./actions", () => actions);
// A2b: las filas abiertas montan las hojas de la instancia, que importan sus Server Actions; esta prueba no escribe.
// A2c: las Server Actions del ciclo de vida (07·11) y de las metas de 07·8e no corren en el navegador de prueba.
vi.mock("./lifecycle-actions", () => ({ endPreviewAction: vi.fn(async () => ({ ok: false })), pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(), lifecycleWriteStatusAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn(async () => ({ ok: true, goals: [] })) }));
vi.mock("./occurrence-actions", () => ({ confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(), linkSuggestionsAction: vi.fn(), linkSearchAction: vi.fn() }));
// ADR-020: estas pruebas fijan la fecha por props; la del dispositivo (openedToday) se prueba en recurrences-opened-today.test.tsx.
vi.mock("@/domain/transactions", async (original) => ({ ...(await original<object>()), openedToday: (rendered: string) => rendered }));

const { RecurrenceDetail } = await import("./recurrence-detail");
const { RecurrenceEditSheet } = await import("./recurrence-edit");
const { FrequencyChangeSheet } = await import("./frequency-change");

const ID = "11111111-1111-4111-8111-111111111111";
const SARA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOMAS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const minor = (pesos: number) => String(pesos * 100);
const d = copy.recurrences.detail;
const e = copy.recurrences.edit;
const ch = copy.recurrences.change;

const rule: RuleView = {
  id: ID, kind: "expense", context: "me", name: "Cuota inicial del apartamento", state: "active", unit: "month", interval: 1,
  amount: { kind: "fixed", minor: minor(2_000_000) }, conditional: false, condition: null, categoryId: "home", goalId: null,
  startDate: "2026-05-10", endDate: null, total: 24, nextDate: "2026-12-10", nextPosition: 8, version: 3,
  day: { ref_day: 10, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-05-01T12:00:00-05:00",
};
const row = (position: number, plannedDate: string, state: OccurrenceView["state"], over: Partial<OccurrenceView> = {}): OccurrenceView => ({
  ruleId: ID, position, plannedDate, state, name: null, total: 24, amount: rule.amount, kind: "expense", categoryId: "home", condition: null,
  versionNo: 1, certainty: null, reopened: false, archived: false, activityHref: state === "confirmed" ? `/actividad/tx-${position}` : null, ...over,
});
const data = (over: Partial<DetailData> = {}): DetailData => ({
  rule, today: "2026-11-14", c: 7, lastDate: "2028-04-10",
  rows: [row(8, "2026-12-10", "forecast"), row(7, "2026-11-10", "pending"), row(6, "2026-10-10", "confirmed"), row(5, "2026-09-10", "confirmed")],
  facts: [{ position: 5, plannedDate: "2026-09-10", state: "confirmed" }, { position: 6, plannedDate: "2026-10-10", state: "confirmed" },
    { position: 12, plannedDate: "2027-04-10", state: "skipped" }],
  pauses: [{ k: 2, from: "2026-06-03", to: "2026-07-28" }], goalName: null, members: null, createdBy: null, editedBy: null,
  version: { name: rule.name, amount_kind: "fixed", amount_minor: minor(2_000_000), amount_min_minor: null, amount_max_minor: null, income_type: null,
    certainty: null, condition_text: null, category_id: "home", payer_user_id: null, split_mode: null, split_percents: null, parts: null,
    responsible_user_id: null, funding_mode: null },
  calendar: { unit: "month", interval: 1, origin: "2026-05-01", days: [{ from: 1, ref_day: 10 }], count: 24 },
  minCount: { min: 12, reason: "skipped" }, versions: [{ versionNo: rule.version, amount: rule.amount, conditional: rule.conditional }], ...over,
});
afterEach(() => vi.clearAllMocks());

describe("Detalle (07·3)", () => {
  it("estado, importe, «Va en la 7 de 24», la pausa como aviso neutro y las instancias", () => {
    render(<RecurrenceDetail data={data()} />);
    expect(screen.getByRole("heading", { level: 1, name: rule.name })).toBeTruthy();
    expect(screen.getByText(copy.recurrences.scope.me)).toBeTruthy();
    expect(screen.getByText(copy.recurrences.ruleState.active)).toBeTruthy();
    expect(screen.getByText("$2.000.000", { selector: "[data-hero-amount] *" })).toBeTruthy();
    expect(screen.getByText(d.progress(7, 24, "10 abr 2028"))).toBeTruthy();
    expect(screen.getByText(d.pause(2, "3 jun", "28 jul", 24))).toBeTruthy();
    const list = screen.getByRole("list", { name: d.instances });
    expect(within(list).getAllByRole("listitem").map((li) => li.getAttribute("data-state"))).toEqual(["forecast", "pending", "confirmed", "confirmed"]);
    // B10: cada enlace dice de qué instancia es; los dos ya no se llaman igual.
    const links = within(list).getAllByRole("link", { name: new RegExp(`^${d.seeActivity} · `) });
    expect(links).toHaveLength(2);
    expect(new Set(links.map((l) => l.textContent)).size).toBe(2);
  });

  it("A2b y A2c: Editar y Cambiar frecuencia, en las filas abiertas Confirmar, Vincular y Omitir, y el ciclo de vida de la regla", () => {
    render(<RecurrenceDetail data={data()} />);
    expect(screen.getByRole("link", { name: d.edit }).getAttribute("href")).toBe(`/plan/recurrentes/${ID}/editar`);
    expect(screen.getByRole("link", { name: d.changeFrequency }).getAttribute("href")).toBe(`/plan/recurrentes/${ID}/editar?vista=frecuencia`);
    const a = copy.recurrences.occurrence.actions;
    expect(screen.getAllByRole("button", { name: new RegExp(`^${a.confirm}`) })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: new RegExp(`^${a.skip}`) })).toHaveLength(2);
    const l = copy.recurrences.lifecycle;
    const life = screen.getByRole("group", { name: l.label });
    expect(within(life).getAllByRole("button")).toHaveLength(3);
    for (const name of [l.pause, l.end, l.remove]) expect(within(life).getByRole("button", { name })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/pagad/);
  });

  it("compartida: responsable, quién suele pagar con su reparto, y la autoría", () => {
    const members = [{ userId: SARA, name: "Sara", isMe: true, joinOrder: 1 }, { userId: TOMAS, name: "Tomás", isMe: false, joinOrder: 2 }];
    render(<RecurrenceDetail data={data({ rule: { ...rule, context: "us", name: "Arriendo", total: null, payerId: TOMAS, responsibleId: TOMAS, splitMode: "equal" },
      members, createdBy: "Sara", editedBy: { name: "Tomás", date: "2026-11-12" }, lastDate: null, minCount: null })} />);
    expect(screen.getByText(copy.recurrences.scope.us)).toBeTruthy();
    expect(screen.getByText(d.responsible("Tomás"))).toBeTruthy();
    expect(screen.getByText(d.payer("Tomás", copy.recurrences.split.even))).toBeTruthy();
    expect(document.body.textContent).toContain(`${d.created("Sara")} · ${d.edited("Tomás", "12 nov")}`);
  });

  it("archivada: lo dice, sin acciones de edición, y su pendiente lo dice en la fila", () => {
    render(<RecurrenceDetail data={data({ rule: { ...rule, state: "archived", archivedAt: "2026-11-02T10:00:00-05:00", total: null },
      rows: [row(7, "2026-10-25", "pending", { archived: true, total: null })], lastDate: null, minCount: null })} />);
    expect(screen.getByText(d.archived("2 nov"))).toBeTruthy();
    expect(screen.queryByRole("link", { name: d.edit })).toBeNull();
    expect(screen.getByText(d.archivedRow)).toBeTruthy();
  });

  it("terminó sola: lo dice sin llamarla deuda pagada", () => {
    render(<RecurrenceDetail data={data({ rule: { ...rule, state: "ended_auto", total: 6, nextDate: null, nextPosition: null }, rows: [], c: 6 })} />);
    expect(screen.getByText(d.endedAuto(6))).toBeTruthy();
    expect(screen.getByText(d.notDebt)).toBeTruthy();
  });
});

describe("Editar (07·4)", { timeout: 20000 }, () => {
  it("contexto, tipo y frecuencia de solo lectura; la frecuencia lleva a «Cambiar frecuencia»", () => {
    render(<RecurrenceEditSheet data={data()} onClose={vi.fn()} />);
    expect(screen.getAllByText(e.readOnly)).toHaveLength(3);
    expect(screen.getByText(e.contextHelp)).toBeTruthy();
    expect(screen.getByRole("link", { name: d.changeFrequency }).getAttribute("href")).toBe(`/plan/recurrentes/${ID}/editar?vista=frecuencia`);
    expect(screen.queryByRole("combobox", { name: copy.recurrences.form.frequency })).toBeNull();
  });

  it("reducir N: lo que cambia, lo que se quita y la omitida que no cambia; viaja solo el cambio", async () => {
    const user = userEvent.setup();
    actions.updateRecurrenceAction.mockResolvedValue({ status: "ok", value: { version: 4 } });
    const onClose = vi.fn();
    render(<RecurrenceEditSheet data={data()} onClose={onClose} />);
    expect(screen.getByText(e.countHelp(12, "skipped"))).toBeTruthy();
    const count = screen.getByLabelText(copy.recurrences.form.countLabel);
    await user.clear(count);
    await user.type(count, "20");
    expect(screen.getByText(e.appliesFrom(8, "10 dic"))).toBeTruthy();
    expect(screen.getByText(e.removed(21, 24))).toBeTruthy();
    expect(screen.getByText(e.keptSkip(12))).toBeTruthy();
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction.mock.calls[0]![0]).toMatchObject({ ruleId: ID, expectedVersion: 3, changes: { occurrence_count: 20 } });
    expect(Object.keys(actions.updateRecurrenceAction.mock.calls[0]![0].changes)).toEqual(["occurrence_count"]);
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("por debajo del mínimo lo dice y no envía", async () => {
    const user = userEvent.setup();
    render(<RecurrenceEditSheet data={data()} onClose={vi.fn()} />);
    const count = screen.getByLabelText(copy.recurrences.form.countLabel);
    await user.clear(count);
    await user.type(count, "11");
    expect(screen.getByText(e.countError(12, "skipped"))).toBeTruthy();
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction).not.toHaveBeenCalled();
  });

  it("sin cambios no envía", async () => {
    const user = userEvent.setup();
    render(<RecurrenceEditSheet data={data()} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(screen.getByText(e.noChanges)).toBeTruthy();
    expect(actions.updateRecurrenceAction).not.toHaveBeenCalled();
  });

  it("conflicto de versión: no se sobrescribió nada, y se revisa con lo vigente", async () => {
    const user = userEvent.setup();
    actions.updateRecurrenceAction.mockResolvedValue({ status: "rejected", error: "versionConflict" });
    render(<RecurrenceEditSheet data={data()} onClose={vi.fn()} />);
    const name = screen.getByLabelText(copy.recurrences.form.name);
    await user.clear(name);
    await user.type(name, "Cuota del apartamento");
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(await screen.findByText(e.conflictSelf)).toBeTruthy();
    expect(actions.updateRecurrenceAction.mock.calls[0]![0].changes).toEqual({ name: "Cuota del apartamento" });
    await user.click(screen.getByRole("button", { name: e.review }));
    expect(router.refresh).toHaveBeenCalled();
  });
});

describe("Cambiar frecuencia (07·5)", { timeout: 20000 }, () => {
  const expected = [7, 8, 9, 10, 11, 13].map((position) => ({ position, planned_date: `2026-${String(position + 4).padStart(2, "0")}-10`, version_no: 3 }));

  it("con N: N′, la lista exacta de lo que se cancela, y «una sola fecha» no se ofrece con N′ ≥ 2", async () => {
    const user = userEvent.setup();
    actions.changeFrequencyAction.mockResolvedValue({ status: "ok", value: { disposition: "end", newRuleId: "n", pastPendingCount: 0 } });
    render(<FrequencyChangeSheet data={data()} preview={{ hasHistory: true, c: 7, nPrime: 16, expected }} onClose={vi.fn()} />);
    expect(screen.getByText(ch.nPrime(16, 24, 7, 1))).toBeTruthy();
    expect(screen.getByText(ch.cancelsN(6))).toBeTruthy();
    // La lista exacta (posiciones y fechas, por tramos seguidos) y que no se revierte (decisión «Fusionar A2a sola», 5 dic 2026).
    const list = screen.getByRole("heading", { name: ch.cancelsN(6) }).parentElement!;
    // T080: la ocurrencia que se cancela sola lleva además su importe (recurrences-t080.test.tsx); aquí, solo el texto.
    expect(within(list).getAllByRole("listitem").map((li) => li.firstChild!.textContent)).toEqual([
      ch.positions(7, 11, shortDate(expected[0]!.planned_date), shortDate(expected[4]!.planned_date)), ch.positions(13, 13, shortDate(expected[5]!.planned_date), shortDate(expected[5]!.planned_date)),
    ]);
    expect(within(list).getByText(`${ch.cancelsNote} ${ch.cancelsFinal}`)).toBeTruthy();
    expect(screen.getByText(ch.history)).toBeTruthy();
    const select = screen.getByRole("combobox", { name: copy.recurrences.form.frequency });
    expect(within(select).queryByRole("option", { name: copy.recurrences.form.frequencies.once })).toBeNull();
    await user.click(screen.getByRole("button", { name: d.changeFrequency }));
    const payload = actions.changeFrequencyAction.mock.calls[0]![0];
    expect(payload).toMatchObject({ ruleId: ID, expectedVersion: 3, expected, allowNoSuccessor: false,
      newRule: { unit: "month", interval: 1, start_date: "2026-12-10", day: { ref_day: 10 }, end_date: null, occurrence_count: null,
        version: { name: rule.name, amount_minor: minor(2_000_000), category_id: "home" } } });
  });

  it("con N′ = 1, «una sola fecha» sí se ofrece", () => {
    render(<FrequencyChangeSheet data={data()} preview={{ hasHistory: true, c: 22, nPrime: 1, expected: [] }} onClose={vi.fn()} />);
    expect(within(screen.getByRole("combobox", { name: copy.recurrences.form.frequency })).getByRole("option", { name: copy.recurrences.form.frequencies.once })).toBeTruthy();
  });

  it("N′ = 0: lo dice y pide ampliar antes de crear la regla nueva", async () => {
    const user = userEvent.setup();
    actions.changeFrequencyAction.mockResolvedValue({ status: "ok", value: { disposition: "end", newRuleId: "n", pastPendingCount: 0 } });
    render(<FrequencyChangeSheet data={data({ rule: { ...rule, total: 4 }, c: 4 })} preview={{ hasHistory: true, c: 4, nPrime: 0, expected: [] }} onClose={vi.fn()} />);
    expect(screen.getByText(ch.none(4))).toBeTruthy();
    const submit = screen.getByRole("button", { name: d.changeFrequency }) as HTMLButtonElement;
    expect(submit.getAttribute("aria-disabled")).toBe("true");
    await user.type(screen.getByLabelText(ch.extend), "6");
    await user.click(submit);
    expect(actions.changeFrequencyAction.mock.calls[0]![0].newRule.occurrence_count).toBe(6);
  });

  it("c = 0: sin historia se elimina, y la nueva empieza en la fecha inicial de la anterior", () => {
    render(<FrequencyChangeSheet data={data({ c: 0, facts: [], rule: { ...rule, startDate: "2027-01-10" } })}
      preview={{ hasHistory: false, c: 0, nPrime: 24, expected: [] }} onClose={vi.fn()} />);
    expect(screen.getByText(ch.noHistory)).toBeTruthy();
    expect((screen.getByLabelText(copy.recurrences.form.start) as HTMLInputElement).value).toBe("2027-01-10");
  });

  it("un aporte con la meta inactiva no ofrece el cambio", () => {
    render(<FrequencyChangeSheet data={data({ rule: { ...rule, kind: "goal_contribution", state: "paused", goalId: "g" }, goalName: "Portátil nuevo" })}
      preview={{ hasHistory: true, c: 7, nPrime: 16, expected }} goalInactive onClose={vi.fn()} />);
    expect(screen.getByText(ch.goalInactive("Portátil nuevo"))).toBeTruthy();
    expect(screen.queryByRole("button", { name: d.changeFrequency })).toBeNull();
  });
});
