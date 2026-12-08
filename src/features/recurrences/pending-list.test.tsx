// 007 PR B1 · T088 y T089 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T088): «la lista con cursor en páginas de 30, «Todo confirmado» sin culpa y 30 por confirmar».
// T089: «su entrada dentro de Recurrentes (F142-9): el acceso desde el segmentado y desde la tarjeta de /plan, con el recuento
// autorizado de recurring_pending_counts (FR-050), sin badge en la pestaña Plan (C-7)». En B1 no hay segmentado (corte de B,
// 8 dic 2026): la entrada va en la cabecera de la lista de Recurrentes y en la tarjeta de /plan. Cumple: FR-050, FR-051; C-1,
// C-7; 07·7a, 07·7e, 07·7f; F142-9. Datos ficticios de contracts/dataset.md (D-1, D-7): Sara y Tomás, en pesos colombianos.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { members, minor, TODAY } from "./occurrence-fixtures";
import type { OccurrenceTransport } from "@/lib/db/recurrences";
import type { RuleView } from "./model";
import { PENDING_PAGE, pendingItem, pendingPageOf, type PendingPage } from "./pending-model";

const choose = vi.fn();
vi.mock("@/components/shell/context-selector", () => ({ useOptionalContextChoice: () => ({ choose }) }));
vi.mock("next/navigation", async (original) => ({
  unstable_rethrow: (await original<typeof import("next/navigation")>()).unstable_rethrow,
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/plan/recurrentes/por-confirmar",
}));
// Las hojas de A2b tienen sus propias pruebas; aquí solo importa cuál se abre y con qué instancia.
vi.mock("./confirm-sheet", () => ({ ConfirmSheet: ({ target }: { target: { name: string; position: number } }) => <div role="dialog" aria-label={`Hoja confirmar ${target.name} ${target.position}`} /> }));
vi.mock("./link-sheet", () => ({ LinkSheet: ({ target }: { target: { name: string; position: number } }) => <div role="dialog" aria-label={`Hoja vincular ${target.name} ${target.position}`} /> }));

const { PendingList } = await import("./pending-list");
const { RecurrencesList } = await import("./recurrences-list");
const { PlanRecurrencesCard } = await import("@/features/plan/plan-recurrences-card");

let seq = 0;
const id = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;
const rule = (over: Partial<RuleView>): RuleView => ({
  id: id(), kind: "expense", context: "me", name: "Regla", state: "active", unit: "month", interval: 1,
  amount: { kind: "fixed", minor: minor(100_000) }, conditional: false, condition: null, categoryId: "home", goalId: null,
  startDate: "2026-01-05", endDate: null, total: null, nextDate: "2026-12-05", nextPosition: null, version: 1,
  day: { ref_day: 5, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-01-01T12:00:00-05:00", currentVersionNo: 1, ...over,
});
const row = (r: RuleView, over: Partial<OccurrenceTransport> = {}): OccurrenceTransport => ({
  rule_id: r.id, kind: r.kind, context: r.context, position: 1, planned_date: "2026-11-01", version_no: 1, state: "pending", reopened: false,
  occurrence_id: null, occurrence_count: r.total, name: r.name, amount_kind: r.amount.kind,
  amount_minor: r.amount.kind === "fixed" ? r.amount.minor : null, amount_min_minor: r.amount.kind === "range" ? r.amount.min : null,
  amount_max_minor: r.amount.kind === "range" ? r.amount.max : null, income_type: null, certainty: r.certainty, category_id: r.categoryId,
  goal_id: r.goalId, link_id: null, link_mode: null, linked_transaction_id: null, linked_goal_entry_id: null, effective_transaction_id: null,
  effective_goal_entry_id: null, effective_voided_at: null, unskipped_at: null, rule_created_at: r.createdAt, ...over,
});

// 07·7a: las siete de Sara en Yo, de la más antigua a la más reciente.
const yoga = rule({ name: "Clases de yoga", state: "ended_auto", amount: { kind: "fixed", minor: minor(90_000) } });
const portatil = rule({ name: "Aporte a Portátil nuevo", kind: "goal_contribution", categoryId: null, goalId: "g-portatil", amount: { kind: "fixed", minor: minor(150_000) } });
const bici = rule({ name: "Mantenimiento de bicicleta", state: "archived", amount: { kind: "fixed", minor: minor(70_000) } });
const gimnasio = rule({ name: "Gimnasio", amount: { kind: "fixed", minor: minor(120_000) } });
const fondo = rule({ name: "Aporte a Fondo de emergencia", kind: "goal_contribution", categoryId: null, goalId: "g-fondo", amount: { kind: "fixed", minor: minor(300_000) } });
const cuota = rule({ name: "Cuota inicial del apartamento", total: 24, amount: { kind: "fixed", minor: minor(2_000_000) }, currentVersionNo: 3 });
const streaming = rule({ name: "Streaming", amount: { kind: "fixed", minor: minor(38_900) } });
const goals = new Map([["g-portatil", "closed"], ["g-fondo", "active"]]);
const rules = new Map([yoga, portatil, bici, gimnasio, fondo, cuota, streaming].map((r) => [r.id, r]));
const sara = [
  row(yoga, { planned_date: "2026-10-03" }),
  row(portatil, { planned_date: "2026-10-15" }),
  row(bici, { planned_date: "2026-10-25" }),
  row(gimnasio, { planned_date: "2026-11-01" }),
  row(fondo, { planned_date: "2026-11-01" }),
  // Fijada en una versión anterior: la hoja necesita los datos de esa versión, que solo lee el detalle.
  row(cuota, { planned_date: "2026-11-10", position: 7, version_no: 2 }),
  // Reabierta por D1 antes de su fecha: confirmada antes de tiempo y anulada (caso E de D-7).
  row(streaming, { planned_date: "2026-11-20", reopened: true, effective_voided_at: "2026-11-13T15:00:00Z" }),
];
const page = (rows: OccurrenceTransport[]): PendingPage => pendingPageOf(rows, rules, goals);
const loadMore = vi.fn();
const view = (p: PendingPage, over: Partial<Parameters<typeof PendingList>[0]> = {}) =>
  render(<PendingList context="me" initial={p} counts={{ own: 7, couple: 2 }} today={TODAY} members={members} loadMore={loadMore} {...over} />);
const text = () => document.body.textContent ?? "";
// WCAG 2.5.3 (#160): el nombre de la fila sale de su contenido y empieza con «Verbo {nombre} · {fecha}».
const startsWith = (label: string) => new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);

beforeEach(() => { loadMore.mockReset(); choose.mockReset(); });

describe("07·7a · «Por confirmar»", () => {
  it("en Yo: lo tuyo de cualquier mes, por fecha y la más antigua primero, con su importe y su estado; lo de la pareja, aparte", () => {
    view(page(sara));
    expect(screen.getByText(copy.recurrences.pending.intro.me)).toBeTruthy();
    const days = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(days).toEqual([shortDate("2026-10-03"), shortDate("2026-10-15"), shortDate("2026-10-25"), shortDate("2026-11-01"), shortDate("2026-11-10"),
      `${shortDate("2026-11-20")} · ${copy.recurrences.pending.notYet}`]);
    const names = screen.getAllByTestId("pending-name").map((n) => n.textContent);
    expect(names).toEqual(["Clases de yoga", "Aporte a Portátil nuevo", "Mantenimiento de bicicleta", "Gimnasio", "Aporte a Fondo de emergencia", "Cuota inicial del apartamento", "Streaming"]);
    expect(screen.getAllByText(copy.recurrences.occurrenceState.pending)).toHaveLength(7);
    expect(text()).toContain("$90.000");
    expect(text()).toContain("$2.000.000");
    // Las notas de cada estado (07·7a).
    expect(screen.getByText(copy.recurrences.pending.ended)).toBeTruthy();
    expect(screen.getByText(copy.recurrences.detail.archivedRow)).toBeTruthy();
    expect(screen.getByText(copy.recurrences.lifecycle.goalClosedRow)).toBeTruthy();
    expect(screen.getByText(copy.recurrences.detail.reopenedRow)).toBeTruthy();
    expect(screen.getByText(copy.recurrences.position(7, 24))).toBeTruthy();
    // Lo de la pareja no se mezcla: una línea aparte con su recuento y el cambio a Nosotros.
    expect(screen.getByText(copy.recurrences.pending.couple(2))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: copy.recurrences.pending.seeUs }));
    expect(choose).toHaveBeenCalledWith("us");
  });

  it("sin culpa: nada de «atrasado», «vencido» ni «debes», y ningún total que sume las filas", () => {
    view(page(sara));
    expect(text()).not.toMatch(/atrasad|vencid|debes|mora|total/i);
  });

  it("confirmar ocurre aquí, no en Inicio: cada fila abre la hoja de confirmar de su instancia (C-1)", () => {
    view(page(sara));
    fireEvent.click(screen.getByRole("button", { name: startsWith(copy.recurrences.pending.confirmRow("Gimnasio", shortDate("2026-11-01"))) }));
    expect(screen.getByRole("dialog", { name: "Hoja confirmar Gimnasio 1" })).toBeTruthy();
  });

  it("un aporte cuya meta ya no admite aportes no se confirma: se vincula (07·12f)", () => {
    view(page(sara));
    expect(screen.queryByRole("button", { name: startsWith(copy.recurrences.pending.confirmRow("Aporte a Portátil nuevo", shortDate("2026-10-15"))) })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: startsWith(copy.recurrences.pending.linkRow("Aporte a Portátil nuevo", shortDate("2026-10-15"))) }));
    expect(screen.getByRole("dialog", { name: "Hoja vincular Aporte a Portátil nuevo 1" })).toBeTruthy();
  });

  it("una instancia fijada en otra versión lleva a su detalle, que conoce todas las versiones (FR-012a)", () => {
    view(page(sara));
    const link = screen.getByRole("link", { name: startsWith(copy.recurrences.pending.openRow("Cuota inicial del apartamento", shortDate("2026-11-10"))) });
    expect(link.getAttribute("href")).toBe(`/plan/recurrentes/${cuota.id}`);
  });

  it("en Nosotros: solo lo compartido, sin la línea de la pareja (ya es la pareja)", () => {
    const internet = rule({ name: "Internet", context: "us", amount: { kind: "fixed", minor: minor(95_000) } });
    render(<PendingList context="us" initial={pendingPageOf([row(internet, { planned_date: "2026-11-05" })], new Map([[internet.id, internet]]), new Map())}
      counts={{ couple: 1 }} today={TODAY} members={members} loadMore={loadMore} />);
    expect(screen.getByText(copy.recurrences.pending.intro.us)).toBeTruthy();
    expect(screen.queryByRole("button", { name: copy.recurrences.pending.seeUs })).toBeNull();
    expect(screen.getAllByTestId("pending-name").map((n) => n.textContent)).toEqual(["Internet"]);
  });
});

describe("07·7a · cursor en páginas de 30 (R10)", () => {
  const many = [...Array(PENDING_PAGE + 1).keys()].map((i) => {
    const r = rule({ name: `Regla ${String(i + 1).padStart(2, "0")}` });
    rules.set(r.id, r);
    return row(r, { planned_date: `2026-${i < 15 ? "10" : "11"}-${String((i % 15) + 1).padStart(2, "0")}` });
  });

  it("la primera página trae 30 y el cursor de la última; «Cargar más» pide la siguiente y la añade al final", async () => {
    const first = page(many);
    expect(first.items).toHaveLength(PENDING_PAGE);
    expect(first.next).toEqual({ plannedDate: many[29]!.planned_date, ruleId: many[29]!.rule_id, position: many[29]!.position });
    const second: PendingPage = { items: [pendingItem(many[30]!, rules.get(many[30]!.rule_id), undefined)!], next: null };
    loadMore.mockResolvedValueOnce({ ok: true, page: second });
    view(first, { counts: { own: 31, couple: 0 } });
    expect(screen.getAllByTestId("pending-name")).toHaveLength(PENDING_PAGE);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: copy.recurrences.pending.more })); });
    expect(loadMore).toHaveBeenCalledWith("me", first.next);
    expect(screen.getAllByTestId("pending-name")).toHaveLength(PENDING_PAGE + 1);
    expect(screen.queryByRole("button", { name: copy.recurrences.pending.more })).toBeNull();
  });

  it("exactamente 30 por confirmar: una sola página, sin «Cargar más»", () => {
    const thirty = page(many.slice(0, PENDING_PAGE));
    expect(thirty.items).toHaveLength(PENDING_PAGE);
    expect(thirty.next).toBeNull();
    view(thirty, { counts: { own: 30, couple: 0 } });
    expect(screen.queryByRole("button", { name: copy.recurrences.pending.more })).toBeNull();
  });

  it("si la página siguiente falla, lo cargado se queda y se puede reintentar", async () => {
    loadMore.mockResolvedValueOnce({ ok: false });
    view(page(many), { counts: { own: 31, couple: 0 } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: copy.recurrences.pending.more })); });
    expect(screen.getAllByTestId("pending-name")).toHaveLength(PENDING_PAGE);
    expect(screen.getByRole("alert").textContent).toBe(copy.recurrences.pending.moreError);
    expect(screen.getByRole("button", { name: copy.recurrences.pending.more })).toBeTruthy();
  });

  it("F160-2: una respuesta vieja de «Cargar más» que llega después de que cambió la página base se ignora, sin duplicar ni perder el cursor", async () => {
    // La página tiene 1–30; se pide 31–60; se confirma la 1 y el servidor vuelve a pintar 2–31; llega la respuesta vieja con la 31.
    const extra = rule({ name: "Regla 32" });
    rules.set(extra.id, extra);
    const rows = [...many, row(extra, { planned_date: "2026-11-20" })];
    const first = page(rows);
    let resolve!: (value: { ok: true; page: PendingPage }) => void;
    loadMore.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
    const props = { context: "me" as const, counts: { own: 32, couple: 0 }, today: TODAY, members, loadMore };
    const { rerender } = render(<PendingList initial={first} {...props} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: copy.recurrences.pending.more })); });
    expect(loadMore).toHaveBeenCalledWith("me", first.next);

    const after = page(rows.slice(1));
    expect(after.items.map((i) => i.view.name)).toContain("Regla 31");
    rerender(<PendingList initial={after} {...props} />);
    const stale: PendingPage = { items: rows.slice(30).map((r) => pendingItem(r, rules.get(r.rule_id), undefined)!), next: null };
    await act(async () => { resolve({ ok: true, page: stale }); });

    const names = screen.getAllByTestId("pending-name").map((n) => n.textContent);
    expect(names).toHaveLength(PENDING_PAGE);
    expect(new Set(names).size).toBe(names.length);
    expect(names[0]).toBe("Regla 02");
    // El cursor es el de la página nueva: «Cargar más» sigue y pide desde la última de 2–31.
    loadMore.mockResolvedValueOnce({ ok: true, page: { items: [pendingItem(rows[31]!, extra, undefined)!], next: null } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: copy.recurrences.pending.more })); });
    expect(loadMore).toHaveBeenLastCalledWith("me", after.next);
    expect(screen.getAllByTestId("pending-name").map((n) => n.textContent)).toEqual([...names, "Regla 32"]);
  });

  it("F160-2a: si la petición se rechaza (excepción o red), se ve el error, lo cargado se queda y el reintento pide el mismo cursor", async () => {
    const first = page(many);
    const second: PendingPage = { items: [pendingItem(many[30]!, rules.get(many[30]!.rule_id), undefined)!], next: null };
    loadMore.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce({ ok: true, page: second });
    view(first, { counts: { own: 31, couple: 0 } });
    const more = () => screen.getByRole("button", { name: copy.recurrences.pending.more });
    await act(async () => { fireEvent.click(more()); });
    expect(screen.getByRole("alert").textContent).toBe(copy.recurrences.pending.moreError);
    expect(screen.getAllByTestId("pending-name")).toHaveLength(PENDING_PAGE);
    await act(async () => { fireEvent.click(more()); });
    expect(loadMore.mock.calls.map((c) => c[1])).toEqual([first.next, first.next]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByTestId("pending-name")).toHaveLength(PENDING_PAGE + 1);
  });

  it("F160-2a: el rechazo de una petición vieja, que llega después de que cambió la página base, se ignora", async () => {
    const extra = rule({ name: "Regla 34" });
    rules.set(extra.id, extra);
    const rows = [...many, row(extra, { planned_date: "2026-11-22" })];
    const first = page(rows);
    let reject!: (error: unknown) => void;
    loadMore.mockImplementationOnce(() => new Promise((_, r) => { reject = r; }));
    const props = { context: "me" as const, counts: { own: 32, couple: 0 }, today: TODAY, members, loadMore };
    const { rerender } = render(<PendingList initial={first} {...props} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: copy.recurrences.pending.more })); });
    const after = page(rows.slice(1));
    rerender(<PendingList initial={after} {...props} />);
    await act(async () => { reject(new TypeError("Failed to fetch")); });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByTestId("pending-name")[0]!.textContent).toBe("Regla 02");
    loadMore.mockResolvedValueOnce({ ok: true, page: { items: [pendingItem(rows[31]!, extra, undefined)!], next: null } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: copy.recurrences.pending.more })); });
    expect(loadMore).toHaveBeenLastCalledWith("me", after.next);
  });

  it("F160-2: si una página siguiente falla, lo ya cargado se queda y el reintento pide el mismo cursor", async () => {
    const first = page(many);
    const cursor = { plannedDate: "2026-11-16", ruleId: many[30]!.rule_id, position: many[30]!.position };
    const second: PendingPage = { items: [pendingItem(many[30]!, rules.get(many[30]!.rule_id), undefined)!], next: cursor };
    const extra = rule({ name: "Regla 33" });
    rules.set(extra.id, extra);
    const third: PendingPage = { items: [pendingItem(row(extra, { planned_date: "2026-11-21" }), extra, undefined)!], next: null };
    loadMore.mockResolvedValueOnce({ ok: true, page: second }).mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true, page: third });
    view(first, { counts: { own: 32, couple: 0 } });
    const more = () => screen.getByRole("button", { name: copy.recurrences.pending.more });
    await act(async () => { fireEvent.click(more()); });
    await act(async () => { fireEvent.click(more()); });
    expect(screen.getAllByTestId("pending-name")).toHaveLength(PENDING_PAGE + 1);
    expect(screen.getByRole("alert").textContent).toBe(copy.recurrences.pending.moreError);
    await act(async () => { fireEvent.click(more()); });
    expect(loadMore.mock.calls.map((c) => c[1])).toEqual([first.next, cursor, cursor]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByTestId("pending-name")).toHaveLength(PENDING_PAGE + 2);
    expect(screen.queryByRole("button", { name: copy.recurrences.pending.more })).toBeNull();
  });
});

describe("07·7e · «Todo confirmado»", () => {
  it("sin nada por confirmar: «Todo confirmado», sin culpa ni cifras", () => {
    view({ items: [], next: null }, { counts: { own: 0, couple: 0 } });
    expect(screen.getByRole("heading", { name: copy.recurrences.pending.allDone.title })).toBeTruthy();
    expect(screen.getByText(copy.recurrences.pending.allDone.body)).toBeTruthy();
    expect(text()).not.toMatch(/\$|atrasad|al día/i);
    expect(screen.queryByText(copy.recurrences.pending.couple(0))).toBeNull();
  });

  it("en Yo, lo de la pareja sigue aparte aunque lo tuyo esté confirmado", () => {
    view({ items: [], next: null }, { counts: { own: 0, couple: 2 } });
    expect(screen.getByRole("heading", { name: copy.recurrences.pending.allDone.title })).toBeTruthy();
    expect(screen.getByText(copy.recurrences.pending.couple(2))).toBeTruthy();
  });
});

describe("T089 · la entrada a «Por confirmar» (F142-9; C-7)", () => {
  it("en la cabecera de la lista de Recurrentes, con el recuento del contexto", () => {
    render(<RecurrencesList context="me" rules={[gimnasio]} pending={7} />);
    const link = screen.getByRole("link", { name: copy.recurrences.pending.entry(7) });
    expect(link.getAttribute("href")).toBe("/plan/recurrentes/por-confirmar");
  });

  it("sin nada por confirmar, la entrada sigue sin un cero ni un aviso", () => {
    render(<RecurrencesList context="us" rules={[]} pending={0} />);
    const link = screen.getByRole("link", { name: copy.recurrences.pending.entryNone });
    expect(link.getAttribute("href")).toBe("/plan/recurrentes/por-confirmar");
    expect(link.textContent).not.toMatch(/\b0\b/);
  });

  it("la tarjeta de /plan: el enlace a la lista y, aparte, el de «Por confirmar» con los recuentos de un solo contexto", () => {
    render(<PlanRecurrencesCard context="me" pending={{ own: 7, couple: 2 }} />);
    expect(screen.getByRole("link", { name: new RegExp(copy.recurrences.planCard.title) }).getAttribute("href")).toBe("/plan/recurrentes");
    const entry = screen.getByRole("link", { name: copy.recurrences.planCard.pendingMe(7, 2) });
    expect(entry.getAttribute("href")).toBe("/plan/recurrentes/por-confirmar");
    expect(copy.recurrences.planCard.pendingMe(7, 2)).toBe("7 tuyas por confirmar · 2 de la pareja, aparte");
  });

  it("la tarjeta en Nosotros solo cuenta lo compartido; sin nada, solo el enlace a la lista", () => {
    const { unmount } = render(<PlanRecurrencesCard context="us" pending={{ couple: 2 }} />);
    expect(screen.getByRole("link", { name: copy.recurrences.planCard.pendingUs(2) })).toBeTruthy();
    unmount();
    render(<PlanRecurrencesCard context="me" pending={{ own: 0, couple: 0 }} />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    // Si el recuento no se pudo leer, la tarjeta no inventa un número.
    render(<PlanRecurrencesCard context="me" pending={null} />);
    expect(within(document.body).queryAllByText(/por confirmar/)).toHaveLength(0);
  });

  it("la pestaña Plan no lleva recuento (C-7): la entrada vive dentro de Plan", async () => {
    const nav = await import("@/components/shell/nav-destinations");
    expect(JSON.stringify(nav)).not.toMatch(/badge|"count"|por confirmar/i);
  });
});
