// 007 PR A2a · T076 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T076): «Estados de 07·15 que tocan a A2 (vacío en Yo y en Nosotros sin «$0», sin pareja, carga
// con skeleton, error de red distinto de vacío, nombre de 60, condición de 140, rango y desconocido, regla archivada con
// pendientes, reabierta por D1)». El vacío y el rango en la lista están en recurrences-list.test.tsx; la archivada con su
// pendiente, en recurrence-detail.test.tsx. Aquí, el resto, para lo que A2a pinta. Cumple: FR-080, FR-081; contracts/ui.md.
// Datos ficticios, en pesos colombianos.
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { DetailData, OccurrenceView, RuleView } from "./model";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes" }));
// A2b: las filas abiertas montan las hojas de la instancia, que importan sus Server Actions; esta prueba no escribe.
// A2c: las Server Actions del ciclo de vida (07·11) y de las metas de 07·8e no corren en el navegador de prueba.
vi.mock("./lifecycle-actions", () => ({ endPreviewAction: vi.fn(async () => ({ ok: false })), pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(), lifecycleWriteStatusAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn(async () => ({ ok: true, goals: [] })) }));
vi.mock("./occurrence-actions", () => ({ confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(), linkSuggestionsAction: vi.fn(), linkSearchAction: vi.fn() }));

const { RecurrencesList } = await import("./recurrences-list");
const { RecurrenceDetail } = await import("./recurrence-detail");
const { RecurrenceNotFound, RecurrencesLoadError, RecurrencesNoCouple, RecurrencesSkeleton } = await import("./recurrences-states");

const ZERO = /\$\s?0(?![.\d])/;
const minor = (pesos: number) => String(pesos * 100);
const NAME_60 = "Cuota de administración del conjunto residencial Las Acacias";
const CONDITION_140 = "Solo si el inquilino del local renueva el contrato en enero y no pide rebaja por las obras de la calle, que siguen sin fecha de terminación.";
let seq = 0;
const rule = (over: Partial<RuleView>): RuleView => ({
  id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, kind: "expense", context: "me", name: "Regla", state: "active",
  unit: "month", interval: 1, amount: { kind: "fixed", minor: minor(100_000) }, conditional: false, condition: null, categoryId: "home",
  goalId: null, startDate: "2026-01-05", endDate: null, total: null, nextDate: "2026-12-05", nextPosition: null, version: 1,
  day: { ref_day: 5, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-01-01T12:00:00-05:00", ...over,
});
const occurrence = (r: RuleView, position: number, plannedDate: string, state: OccurrenceView["state"], over: Partial<OccurrenceView> = {}): OccurrenceView => ({
  ruleId: r.id, position, plannedDate, state, name: null, total: r.total, amount: r.amount, kind: r.kind, categoryId: r.categoryId,
  condition: r.condition, versionNo: 1, certainty: null, reopened: false, archived: false, activityHref: null, ...over,
});
const detail = (r: RuleView, rows: OccurrenceView[]) => ({
  rule: r, today: "2026-11-14", c: 0, lastDate: null, rows, facts: [], pauses: [], goalName: null, members: null, createdBy: null, editedBy: null,
  version: {}, calendar: { unit: "month", interval: 1, origin: "2026-01-01", days: [{ from: 1, ref_day: 5 }], count: null }, minCount: { min: 1, reason: "none" },
}) as unknown as DetailData;
const hero = () => document.querySelector("[data-hero-amount]")?.textContent ?? "";
afterEach(() => vi.clearAllMocks());

describe("07·15 · carga, error y sin pareja", () => {
  it("la carga es un skeleton ocupado con su etiqueta, sin cifras", () => {
    const { container } = render(<RecurrencesSkeleton />);
    const group = container.querySelector("[aria-busy='true']");
    expect(group?.getAttribute("data-skeleton-of")).toBe("recurrentes");
    expect(group?.textContent).toContain(copy.recurrences.load.loading);
    expect(container.textContent).not.toMatch(ZERO);
  });

  it("el error de red no se parece al vacío: lo dice y reintenta pidiendo la página otra vez", async () => {
    render(<RecurrencesLoadError />);
    screen.getByRole("heading", { name: copy.recurrences.load.title });
    expect(screen.queryByText(copy.recurrences.empty.me.title)).toBeNull();
    expect(document.body.textContent).not.toMatch(ZERO);
    await userEvent.click(screen.getByRole("button", { name: copy.recurrences.load.retry }));
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("Nosotros sin pareja: lo dice, lleva a Mi pareja y no enseña cifras ni recuentos", () => {
    render(<RecurrencesNoCouple />);
    const n = copy.recurrences.empty.noCouple;
    screen.getByRole("heading", { name: n.title });
    expect(screen.getByRole("link", { name: n.action }).getAttribute("href")).toBe("/cuenta/pareja");
    expect(document.body.textContent).not.toMatch(/\d/);
  });

  it("una regla ajena o inexistente es «No encontramos», con su h1 y la vuelta a la lista", () => {
    render(<RecurrenceNotFound />);
    screen.getByRole("heading", { level: 1, name: copy.recurrences.notFound.title });
    expect(screen.getByRole("link", { name: copy.recurrences.detail.back }).getAttribute("href")).toBe("/plan/recurrentes");
  });
});

describe("07·15 · textos largos y formas del importe", () => {
  it("un nombre de 60 se ve entero en la fila y en el detalle", () => {
    expect(NAME_60).toHaveLength(60);
    const long = rule({ name: NAME_60 });
    const { unmount } = render(<RecurrencesList context="me" rules={[long]} />);
    screen.getByRole("link", { name: new RegExp(`^${NAME_60}`) });
    unmount();
    render(<RecurrenceDetail data={detail(long, [])} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(NAME_60);
  });

  it("una condición de 140 se lee completa en el detalle, y el ingreso desconocido no enseña cifra", () => {
    expect(CONDITION_140).toHaveLength(140);
    const local = rule({ name: "Arriendo del local", kind: "income", categoryId: null, certainty: "conditional", conditional: true,
      incomeType: "extraordinary", condition: CONDITION_140, amount: { kind: "unknown" } });
    render(<RecurrenceDetail data={detail(local, [occurrence(local, 1, "2026-12-05", "forecast")])} />);
    expect(document.body.textContent).toContain(CONDITION_140);
    expect(hero()).toContain(copy.recurrences.amount.unknown);
    expect(hero()).toContain(copy.recurrences.amount.conditional);
    expect(hero()).not.toMatch(/\$/);
  });

  it("un rango se dice como rango estimado", () => {
    const servicios = rule({ name: "Servicios públicos", amount: { kind: "range", min: minor(180_000), max: minor(240_000) } });
    render(<RecurrenceDetail data={detail(servicios, [])} />);
    expect(hero()).toContain("$180.000");
    expect(hero()).toContain("$240.000");
    expect(hero()).toContain(copy.recurrences.amount.estimated);
  });
});

describe("07·15 · reabierta por D1", () => {
  it("la instancia vuelve a «Por confirmar» con su nota y se puede resolver de nuevo, sin aspecto de error (07·13e)", () => {
    const r = rule({ name: "Arriendo", total: 12, nextPosition: 4, nextDate: "2026-12-05" });
    render(<RecurrenceDetail data={detail(r, [occurrence(r, 3, "2026-11-05", "pending", { reopened: true })])} />);
    const list = screen.getByRole("list", { name: copy.recurrences.detail.instances });
    const item = within(list).getByRole("listitem");
    expect(item.textContent).toContain(copy.recurrences.occurrenceState.pending);
    expect(item.textContent).toContain(copy.recurrences.detail.reopenedRow);
    expect(within(item).getByRole("button", { name: new RegExp(`^${copy.recurrences.occurrence.actions.confirm}`) })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("07·15 · error de red en el detalle", () => {
  it("sin título en el encabezado de la página, el error lleva el h1", () => {
    render(<RecurrencesLoadError headingLevel={1} />);
    screen.getByRole("heading", { level: 1, name: copy.recurrences.load.title });
  });
});
