// 007 PR A2a · Ronda 3 de la revisión del PR #147 — capa: componentes (Vitest + RTL). Datos ficticios, en pesos colombianos.
// F147-3/4: una regla con N exige un N entero válido; con el campo vacío lo dice y no escribe, y la vista previa y lo que viaja
// salen de la misma propuesta (si no, una regla de 24 cuotas quedaba indefinida: la RPC no rechaza occurrence_count nulo).
// F147-3: el porcentaje admite enteros de 0 a 100 (ADR-002 §3); una regla con 0/100 se edita sin tocar el reparto.
import { configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

const ID = "11111111-1111-4111-8111-111111111111";
const SARA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOMAS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const members = [{ userId: SARA, name: "Sara", isMe: true, joinOrder: 1 }, { userId: TOMAS, name: "Tomás", isMe: false, joinOrder: 2 }];
const minor = (pesos: number) => String(pesos * 100);
const f = copy.recurrences.form;
const e = copy.recurrences.edit;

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
// Gate de CI de 6d13953: una prueba que llegaba a escribir sin respuesta preparada dejaba un rechazo sin manejar en useWrite
// (`outcome.status` de undefined). Toda escritura de este archivo tiene respuesta.
beforeEach(() => actions.updateRecurrenceAction.mockResolvedValue({ status: "ok", value: { version: 4 } }));


describe("F147-3/4 · N obligatorio en una regla que lo tiene", { timeout: 20000 }, () => {
  it("borrar N: lo dice, no escribe, y la vista previa no anuncia otro N", async () => {
    const user = userEvent.setup();
    render(<RecurrenceEditSheet data={data()} onClose={vi.fn()} />);
    const count = screen.getByLabelText(f.countLabel);
    await user.clear(count);
    expect(screen.getByText(f.errors.count)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction).not.toHaveBeenCalled();
    // Con el campo vacío no hay propuesta de N: ni «se quitan» ni «se añaden» posiciones.
    expect(screen.queryByText(/se quitan|se añaden/i)).toBeNull();
    // Un N válido vuelve a escribir, con el mismo N que la vista previa.
    await user.type(count, "30");
    expect(screen.getByText(e.added(25, 30))).toBeTruthy();
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction.mock.calls[0]![0].changes).toEqual({ occurrence_count: 30 });
  });
});

describe("F147-3 · Porcentajes de 0 a 100 en Editar (ADR-002)", { timeout: 20000 }, () => {
  it("una regla 0/100 se edita solo de nombre, sin tocar el reparto", async () => {
    const user = userEvent.setup();
    actions.updateRecurrenceAction.mockResolvedValue({ status: "ok", value: { version: 4 } });
    render(<RecurrenceEditSheet data={sharedData(sharedRule({ splitMode: "percent", splitPercents: [0, 100], parts: { [SARA]: "0", [TOMAS]: minor(90_000) } }))} onClose={vi.fn()} />);
    expect(screen.queryByText(f.errors.percent)).toBeNull();
    const name = screen.getByRole("textbox", { name: f.name });
    await user.clear(name);
    await user.type(name, "Internet del apartamento");
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction.mock.calls[0]![0].changes).toEqual({ name: "Internet del apartamento" });
  });

  it("100 % para Sara es un reparto válido; 101 no", async () => {
    const user = userEvent.setup();
    actions.updateRecurrenceAction.mockResolvedValue({ status: "ok", value: { version: 4 } });
    render(<RecurrenceEditSheet data={sharedData(sharedRule())} onClose={vi.fn()} />);
    await user.click(screen.getByRole("radio", { name: f.splitPercent }));
    const percent = screen.getByLabelText(f.percentMine("Sara"));
    await user.clear(percent);
    await user.type(percent, "101");
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(screen.getByText(f.errors.percent)).toBeTruthy();
    expect(actions.updateRecurrenceAction).not.toHaveBeenCalled();
    await user.clear(percent);
    await user.type(percent, "100");
    await user.click(screen.getByRole("button", { name: e.submit }));
    expect(actions.updateRecurrenceAction.mock.calls[0]![0].changes).toEqual({ split_mode: "percent", split_percents: [100, 0], parts: { [SARA]: minor(90_000), [TOMAS]: "0" } });
  });
});
