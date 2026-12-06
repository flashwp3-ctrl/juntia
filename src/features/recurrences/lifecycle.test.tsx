// 007 PR A2c · T072 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T072): «Componentes del ciclo de vida (07·11) en `src/features/recurrences/lifecycle.test.tsx`:
// pausar, reanudar, finalizar y eliminar con `EndPreview`, que nombra la lista exacta que se cancela (FR-007, FR-076); la vista
// previa de la pausa de un compromiso finito (P-9); «Terminó» sin decir que una deuda está pagada; no se puede reanudar una regla
// que agotó sus posiciones.» Y de T070 (corte de A2, fila A2c): «la pausa por meta inactiva y la reanudación explícita hacia una
// meta activa» (07·12, pausa; solo la dueña reanuda). Cumple: FR-006, FR-007, FR-034, FR-034a, FR-035–FR-038a, FR-076; P-9.
// Datos de contracts/dataset.md, ficticios: la Cuota inicial del apartamento (24 ocurrencias, día 10), Streaming y Portátil nuevo.
import { configure, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { lifecycleOffer, pausePreview, runsOf } from "./lifecycle-model";
import type { DetailData, OccurrenceView, RuleView } from "./model";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r", useSearchParams: () => new URLSearchParams() }));
const lifecycle = vi.hoisted(() => ({
  pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(),
  endPreviewAction: vi.fn(), lifecycleWriteStatusAction: vi.fn(async () => ({ state: "not_found" })),
}));
vi.mock("./lifecycle-actions", () => lifecycle);
vi.mock("./actions", () => ({ updateRecurrenceAction: vi.fn(), changeFrequencyAction: vi.fn(), recurrenceWriteStatusAction: vi.fn() }));
vi.mock("./occurrence-actions", () => ({ confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(), linkSuggestionsAction: vi.fn(), linkSearchAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn() }));
vi.mock("@/domain/transactions", async (original) => ({ ...(await original<object>()), openedToday: (rendered: string) => rendered }));
const notify = vi.hoisted(() => vi.fn());
vi.mock("@/features/expenses/annotate-provider", () => ({ useOptionalAnnotate: () => ({ notify, offerOccurrenceUndo: vi.fn() }) }));

const { RecurrenceDetail } = await import("./recurrence-detail");
const { RecurrenceLifecycle } = await import("./lifecycle");

const ID = "11111111-1111-4111-8111-111111111111";
const GOAL = "44444444-4444-4444-8444-444444444444";
const TODAY = "2026-11-14";
const minor = (pesos: number) => String(pesos * 100);
const l = copy.recurrences.lifecycle;
afterEach(() => vi.clearAllMocks());

const cuota: RuleView = {
  id: ID, kind: "expense", context: "me", name: "Cuota inicial", state: "active", unit: "month", interval: 1,
  amount: { kind: "fixed", minor: minor(2_000_000) }, conditional: false, condition: null, categoryId: "home", goalId: null,
  startDate: "2026-05-10", endDate: null, total: 24, nextDate: "2026-12-10", nextPosition: 8, version: 3,
  day: { ref_day: 10, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-05-01T12:00:00-05:00",
};
const streaming: RuleView = { ...cuota, name: "Streaming", total: null, amount: { kind: "fixed", minor: minor(38_900) }, day: { ...cuota.day, ref_day: 20 } };
const row = (position: number, plannedDate: string, state: OccurrenceView["state"], over: Partial<OccurrenceView> = {}): OccurrenceView => ({
  ruleId: ID, position, plannedDate, state, name: null, total: 24, amount: cuota.amount, kind: "expense", categoryId: "home", condition: null,
  versionNo: 3, certainty: null, reopened: false, archived: false, activityHref: null, ...over,
});
const data = (over: Partial<DetailData> = {}): DetailData => ({
  rule: cuota, today: TODAY, c: 7, lastDate: "2028-04-10",
  rows: [row(8, "2026-12-10", "forecast"), row(7, "2026-11-10", "pending")],
  facts: [{ position: 12, plannedDate: "2027-04-10", state: "skipped" }],
  pauses: [], goalName: null, members: null, createdBy: null, editedBy: null, version: {},
  calendar: { unit: "month", interval: 1, origin: "2026-05-01", days: [{ from: 1, ref_day: 10 }], count: 24 },
  minCount: null, versions: [{ versionNo: 3, amount: cuota.amount, conditional: false }], goalStatus: null, ...over,
});
const expected = (positions: number[]) => positions.map((p) => ({ position: p, planned_date: `${2026 + Math.floor((p + 3) / 12)}-${String(((p + 3) % 12) + 1).padStart(2, "0")}-10`, version_no: 3 }));
// Posición 7 = 2026-11-10 (por confirmar); 8 = 2026-12-10 … 24 = 2028-04-10. La 12 tiene su omisión y no se cancela.
const cuotaList = expected([7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]);

describe("Qué ofrece cada estado (tabla «Estados y transiciones»)", () => {
  const offer = (state: RuleView["state"], over: Partial<DetailData> = {}) => lifecycleOffer(data({ rule: { ...cuota, state }, ...over }));
  it("activa: pausar, finalizar y eliminar; en pausa: reanudar, finalizar y eliminar", () => {
    expect(offer("active")).toEqual({ pause: true, resume: null, end: true, remove: true });
    expect(offer("paused")).toEqual({ pause: false, resume: "available", end: true, remove: true });
  });
  it("terminada, finalizada o archivada: ninguna salida", () => {
    for (const s of ["ended_auto", "ended_manual", "archived"] as const) expect(offer(s)).toEqual({ pause: false, resume: null, end: false, remove: false });
  });
  it("terminó sola durante la pausa: el motivo de que no se reanuda (07·11h; F101-15)", () => {
    expect(offer("ended_auto", { pauses: [{ k: 3, from: "2027-01-02", to: null }] }).resume).toBe("exhausted");
    expect(lifecycleOffer(data({ rule: { ...streaming, state: "ended_auto", endDate: "2027-03-01" }, pauses: [{ k: 1, from: "2027-01-02", to: null }] })).resume).toBe("endDatePassed");
  });
  it("un aporte en pausa solo se reanuda hacia una meta activa (FR-034)", () => {
    const contribution = { ...cuota, kind: "goal_contribution" as const, goalId: GOAL, state: "paused" as const };
    expect(lifecycleOffer(data({ rule: contribution, goalStatus: "completed" })).resume).toBe("goalInactive");
    expect(lifecycleOffer(data({ rule: contribution, goalStatus: "archived" })).resume).toBe("goalInactive");
    expect(lifecycleOffer(data({ rule: contribution, goalStatus: "active" })).resume).toBe("available");
  });
});

describe("Vista previa de la pausa de un compromiso finito (07·11b; P-9; ADR-016 §6.3)", () => {
  it("consume lo que cae entre hoy y la reanudación hipotética, sin tocar lo que ya tiene hechos", () => {
    const d = data();
    expect(pausePreview(d.calendar, TODAY, "2027-01-15", d.facts)).toEqual([{ position: 8, plannedDate: "2026-12-10" }, { position: 9, plannedDate: "2027-01-10" }]);
    // La 12 tiene su omisión: no se consume.
    expect(pausePreview(d.calendar, TODAY, "2027-05-01", d.facts).map((p) => p.position)).toEqual([8, 9, 10, 11]);
    expect(pausePreview(d.calendar, TODAY, TODAY, d.facts)).toEqual([]);
  });
  it("los tramos de posiciones consecutivas", () => {
    expect(runsOf([{ position: 8 }, { position: 9 }, { position: 11 }]).map((r) => [r.first.position, r.last.position])).toEqual([[8, 9], [11, 11]]);
  });
});

describe("Pausar (07·11a, 07·11b)", () => {
  it("una recurrencia sin fin: sin vista previa; pausar manda la versión leída y avisa", async () => {
    lifecycle.pauseRecurrenceAction.mockResolvedValueOnce({ status: "ok", value: { version: 4 } });
    render(<RecurrenceLifecycle data={data({ rule: streaming })} />);
    await userEvent.click(screen.getByRole("button", { name: l.pause }));
    const sheet = await screen.findByRole("dialog", { name: l.pauseTitle("Streaming") });
    expect(within(sheet).getByText(l.pauseBody)).toBeTruthy();
    expect(within(sheet).queryByLabelText(l.resumeOn)).toBeNull();
    await userEvent.click(within(sheet).getByRole("button", { name: l.pause }));
    expect(lifecycle.pauseRecurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ ruleId: ID, expectedVersion: 3, idempotencyKey: expect.any(String) }));
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ message: l.done.pause }));
    expect(router.refresh).toHaveBeenCalled();
  });

  it("un compromiso de 24: explica lo que se consumiría, que cuenta para N y que la última no cambia; nunca «aplazar»", async () => {
    render(<RecurrenceLifecycle data={data()} />);
    await userEvent.click(screen.getByRole("button", { name: l.pause }));
    const sheet = await screen.findByRole("dialog", { name: l.pauseTitle("Cuota inicial") });
    const date = within(sheet).getByLabelText(l.resumeOn);
    fireEvent.change(date, { target: { value: "2027-01-15" } });
    expect(within(sheet).getByText(l.consumed("8 y 9", "10 dic y 10 ene"))).toBeTruthy();
    expect(within(sheet).getByText(l.countsForN(24))).toBeTruthy();
    expect(within(sheet).getByText(l.lastStays("10 abr 2028"))).toBeTruthy();
    expect(within(sheet).getByText(l.resumeOnHelp)).toBeTruthy();
    expect(within(sheet).getByText(l.stillOwed)).toBeTruthy();
    expect(sheet.textContent ?? "").not.toMatch(/aplaz/i);
    expect(sheet.textContent ?? "").not.toMatch(/pagad/i);
  });
});

describe("Reanudar (07·11c, 07·11h)", () => {
  it("una en pausa: reanudar desde hoy, sin recuperar las fechas de la pausa", async () => {
    lifecycle.resumeRecurrenceAction.mockResolvedValueOnce({ status: "ok", value: { version: 5 } });
    render(<RecurrenceLifecycle data={data({ rule: { ...streaming, state: "paused" }, pauses: [{ k: 1, from: "2026-10-01", to: null }] })} />);
    expect(screen.queryByRole("button", { name: l.pause })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: l.resume }));
    const sheet = await screen.findByRole("dialog", { name: l.resumeTitle("Streaming") });
    expect(within(sheet).getByText(l.resumeBody)).toBeTruthy();
    await userEvent.click(within(sheet).getByRole("button", { name: l.resume }));
    expect(lifecycle.resumeRecurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ ruleId: ID, expectedVersion: 3 }));
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ message: l.done.resume }));
  });

  it("una que agotó sus posiciones durante la pausa: el motivo, sin botón de reanudar (F101-15)", () => {
    render(<RecurrenceLifecycle data={data({ rule: { ...cuota, state: "ended_auto" }, pauses: [{ k: 3, from: "2027-01-02", to: null }] })} />);
    expect(screen.getByText(l.resumeExhausted)).toBeTruthy();
    expect(screen.queryByRole("button", { name: l.resume })).toBeNull();
    expect(screen.queryByRole("button", { name: l.end })).toBeNull();
  });
});

describe("Finalizar (07·11d, 07·11e) con EndPreview", () => {
  it("un compromiso finito: la lista exacta del servidor (por confirmar una a una y las futuras en tramos) y la misma lista de vuelta", async () => {
    lifecycle.endPreviewAction.mockResolvedValueOnce({ ok: true, value: { hasHistory: true, expected: cuotaList } });
    lifecycle.endRecurrenceAction.mockResolvedValueOnce({ status: "ok", value: { cancelledCount: 17 } });
    render(<RecurrenceLifecycle data={data()} />);
    await userEvent.click(screen.getByRole("button", { name: l.end }));
    const sheet = await screen.findByRole("dialog", { name: l.endTitle("Cuota inicial") });
    expect(lifecycle.endPreviewAction).toHaveBeenCalledWith({ ruleId: ID, mode: "end" });
    const box = await within(sheet).findByRole("region", { name: l.cancels });
    expect(within(box).getByText("7 de 24 · 10 nov")).toBeTruthy();
    expect(within(box).getByText("$2.000.000")).toBeTruthy();
    expect(within(box).getByText(copy.recurrences.occurrenceState.pending)).toBeTruthy();
    expect(within(box).getByText(l.andRuns(`${l.run(8, 11, "10 dic 2026", "10 mar 2027")} y ${l.run(13, 24, "10 may 2027", "10 abr 2028")}`))).toBeTruthy();
    expect(within(box).getByText(l.keptSkipped(12))).toBeTruthy();
    expect(within(sheet).getByText(l.confirmedStay)).toBeTruthy();
    await userEvent.click(within(sheet).getByRole("button", { name: l.end }));
    expect(lifecycle.endRecurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ ruleId: ID, expectedVersion: 3, expected: cuotaList }));
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ message: l.done.end }));
  });

  it("una recurrencia sin fin: las por confirmar y «No se crearán más desde hoy»; las previstas no se cancelan (P3)", async () => {
    lifecycle.endPreviewAction.mockResolvedValueOnce({ ok: true, value: { hasHistory: true, expected: [{ position: 3, planned_date: "2026-11-20", version_no: 3 }] } });
    render(<RecurrenceLifecycle data={data({ rule: streaming, facts: [], rows: [row(3, "2026-11-20", "forecast")] })} />);
    await userEvent.click(screen.getByRole("button", { name: l.end }));
    const box = await screen.findByRole("region", { name: l.cancels });
    expect(within(box).getByText(l.noMore("14 nov"))).toBeTruthy();
    expect(within(box).queryByText(/Y las ocurrencias/)).toBeNull();
  });

  it("si la lista cambió (occurrenceChanged), la vuelve a leer y el siguiente intento lleva la lista y la clave nuevas", async () => {
    lifecycle.endPreviewAction
      .mockResolvedValueOnce({ ok: true, value: { hasHistory: true, expected: cuotaList } })
      .mockResolvedValueOnce({ ok: true, value: { hasHistory: true, expected: cuotaList.slice(1) } });
    lifecycle.endRecurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "occurrenceChanged" }).mockResolvedValueOnce({ status: "ok", value: { cancelledCount: 16 } });
    render(<RecurrenceLifecycle data={data()} />);
    await userEvent.click(screen.getByRole("button", { name: l.end }));
    const sheet = await screen.findByRole("dialog", { name: l.endTitle("Cuota inicial") });
    await within(sheet).findByRole("region", { name: l.cancels });
    await userEvent.click(within(sheet).getByRole("button", { name: l.end }));
    expect(await within(sheet).findByText(l.listChanged)).toBeTruthy();
    expect(lifecycle.endPreviewAction).toHaveBeenCalledTimes(2);
    await userEvent.click(within(sheet).getByRole("button", { name: l.end }));
    const [first, second] = lifecycle.endRecurrenceAction.mock.calls.map(([p]) => p as { idempotencyKey: string; expected: unknown });
    expect(second!.expected).toEqual(cuotaList.slice(1));
    expect(second!.idempotencyKey).not.toBe(first!.idempotencyKey);
  });

  it("un error al leer la lista no escribe nada y ofrece reintentar", async () => {
    lifecycle.endPreviewAction.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true, value: { hasHistory: true, expected: cuotaList } });
    render(<RecurrenceLifecycle data={data()} />);
    await userEvent.click(screen.getByRole("button", { name: l.end }));
    const sheet = await screen.findByRole("dialog", { name: l.endTitle("Cuota inicial") });
    expect(await within(sheet).findByText(l.loadError)).toBeTruthy();
    expect(within(sheet).queryByRole("button", { name: l.end })).toBeNull();
    await userEvent.click(within(sheet).getByRole("button", { name: l.retry }));
    expect(await within(sheet).findByRole("region", { name: l.cancels })).toBeTruthy();
    expect(lifecycle.endRecurrenceAction).not.toHaveBeenCalled();
  });

  it("un resultado desconocido nunca dice que no se hizo: «Comprobar estado» consulta end_recurring_rule", async () => {
    lifecycle.endPreviewAction.mockResolvedValueOnce({ ok: true, value: { hasHistory: true, expected: cuotaList } });
    lifecycle.endRecurrenceAction.mockResolvedValue({ status: "unknown" });
    render(<RecurrenceLifecycle data={data()} />);
    await userEvent.click(screen.getByRole("button", { name: l.end }));
    const sheet = await screen.findByRole("dialog", { name: l.endTitle("Cuota inicial") });
    await within(sheet).findByRole("region", { name: l.cancels });
    await userEvent.click(within(sheet).getByRole("button", { name: l.end }));
    expect(await within(sheet).findByText(copy.writes.unknown)).toBeTruthy();
    await userEvent.click(within(sheet).getByRole("button", { name: copy.writes.check }));
    expect(lifecycle.lifecycleWriteStatusAction).toHaveBeenCalledWith(expect.objectContaining({ action: "end_recurring_rule" }));
  });
});

describe("Eliminar (07·11f, 07·11g)", () => {
  it("sin historia: se borra, sin lista que cancelar, y vuelve a Recurrentes", async () => {
    lifecycle.endPreviewAction.mockResolvedValueOnce({ ok: true, value: { hasHistory: false, expected: [{ position: 1, planned_date: "2026-11-05", version_no: 1 }] } });
    lifecycle.deleteRecurrenceAction.mockResolvedValueOnce({ status: "ok", value: { disposition: "deleted" } });
    render(<RecurrenceLifecycle data={data({ rule: { ...streaming, name: "Clases de natación" }, facts: [] })} />);
    await userEvent.click(screen.getByRole("button", { name: l.remove }));
    const sheet = await screen.findByRole("dialog", { name: l.removeTitle("Clases de natación") });
    expect(await within(sheet).findByText(l.withoutHistory)).toBeTruthy();
    expect(within(sheet).getByText(l.disappear)).toBeTruthy();
    expect(within(sheet).queryByRole("region", { name: l.cancels })).toBeNull();
    await userEvent.click(within(sheet).getByRole("button", { name: l.remove }));
    expect(lifecycle.deleteRecurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ ruleId: ID, expected: [{ position: 1, planned_date: "2026-11-05", version_no: 1 }] }));
    expect(router.replace).toHaveBeenCalledWith("/plan/recurrentes");
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ message: l.done.remove }));
  });

  it("con historia: se archiva con la misma lista y confirmación que finalizar (D6, F101-9)", async () => {
    lifecycle.endPreviewAction.mockResolvedValueOnce({ ok: true, value: { hasHistory: true, expected: [{ position: 9, planned_date: "2026-11-03", version_no: 1 }] } });
    lifecycle.deleteRecurrenceAction.mockResolvedValueOnce({ status: "ok", value: { disposition: "archived" } });
    render(<RecurrenceLifecycle data={data({ rule: { ...streaming, name: "Clases de yoga" }, facts: [] })} />);
    await userEvent.click(screen.getByRole("button", { name: l.remove }));
    const sheet = await screen.findByRole("dialog", { name: l.removeTitle("Clases de yoga") });
    expect(await within(sheet).findByText(l.withHistory)).toBeTruthy();
    expect(within(sheet).getByRole("region", { name: l.cancels })).toBeTruthy();
    expect(within(sheet).getByText(l.confirmedInActivity)).toBeTruthy();
    await userEvent.click(within(sheet).getByRole("button", { name: l.archive }));
    expect(lifecycle.endPreviewAction).toHaveBeenCalledWith({ ruleId: ID, mode: "delete" });
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ message: l.done.archive }));
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
  });
});

describe("Terminó sin deuda pagada (FR-037)", () => {
  it("el detalle de una que terminó sola no dice que la deuda está pagada y no ofrece acciones de ciclo de vida", () => {
    render(<RecurrenceDetail data={data({ rule: { ...cuota, state: "ended_auto" }, rows: [] })} />);
    expect(screen.getByText(copy.recurrences.detail.notDebt)).toBeTruthy();
    expect(document.body.textContent ?? "").not.toMatch(/(?<!no es una deuda )pagad[ao]/i);
    expect(screen.queryByRole("group", { name: l.label })).toBeNull();
  });
});

describe("Aporte programado: la pausa por meta inactiva (07·12f; D7, F101-7) y la reanudación explícita", () => {
  const portatil: RuleView = { ...cuota, kind: "goal_contribution", name: "Aporte a Portátil nuevo", goalId: GOAL, total: null, state: "paused",
    amount: { kind: "fixed", minor: minor(150_000) }, fundingMode: "reserved", day: { ...cuota.day, ref_day: 15 } };
  const paused = (goalStatus: DetailData["goalStatus"]) => data({
    rule: portatil, goalName: "Portátil nuevo", goalStatus, facts: [],
    rows: [row(2, "2026-10-15", "pending", { kind: "goal_contribution", amount: portatil.amount, total: null })],
    pauses: [{ k: 0, from: "2026-11-08", to: null, reason: "goal_inactive" }],
  });

  it("la meta lograda: el aviso, sin Reanudar, con la nota de que el 100 % no pausa; confirmar no se ofrece y vincular sí", () => {
    render(<RecurrenceDetail data={paused("completed")} />);
    expect(screen.getByText(l.goalPaused.completed("Portátil nuevo", "8 nov"))).toBeTruthy();
    expect(screen.getByText(l.goalResumeNote)).toBeTruthy();
    expect(screen.queryByRole("button", { name: l.resume })).toBeNull();
    const confirm = screen.getByRole("button", { name: /^Confirmar/ });
    expect(confirm.hasAttribute("disabled") || confirm.getAttribute("aria-disabled") === "true").toBe(true);
    expect(screen.getByText(l.goalClosedRow)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Vincular/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: l.end })).toBeTruthy();
  });

  it("la meta archivada: el aviso dice que se archivó", () => {
    render(<RecurrenceDetail data={paused("archived")} />);
    expect(screen.getByText(l.goalPaused.archived("Portátil nuevo", "8 nov"))).toBeTruthy();
  });

  it("la meta activa otra vez: no se reanuda sola; Reanudar es explícito y, si la meta dejó de estar activa, lo dice (goalNotOpen)", async () => {
    lifecycle.resumeRecurrenceAction.mockResolvedValueOnce({ status: "rejected", error: "goalNotOpen" });
    render(<RecurrenceDetail data={paused("active")} />);
    expect(screen.getByText(l.goalPaused.reactivated("Portátil nuevo", "8 nov"))).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: l.resume }));
    const sheet = await screen.findByRole("dialog", { name: l.resumeTitle("Aporte a Portátil nuevo") });
    await userEvent.click(within(sheet).getByRole("button", { name: l.resume }));
    expect(await within(sheet).findByText(l.goalNotOpen)).toBeTruthy();
  });
});
