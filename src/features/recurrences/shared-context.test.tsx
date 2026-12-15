// 007 PR A2b · T066 (la parte de confirmar en Nosotros; crear, la lista, el detalle y «sin pareja» son de A2a) y las acciones
// de las filas del detalle — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T066): «[…] el Deshacer de un gasto compartido solo para quien confirmó; la cadena de P6 vista por
// cada persona (07·15).» La cadena vista en Actividad la prueba src/features/activity/occurrence-link.test.tsx (T074).
// Cumple: FR-003, FR-062; research R9 (void_shared_expense con `undo`; solo lo ve la sesión que confirmó).
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import type { SharedActions } from "@/features/expenses/shared-types";
import { copy } from "@/lib/copy/es";
import type { DetailData, OccurrenceView, RuleView } from "./model";
import { RULE, SARA, TODAY, TOMAS, TX, members, minor, sharedTarget } from "./occurrence-fixtures";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({
  confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(), linkSuggestionsAction: vi.fn(async () => ({ ok: true, value: [] })), linkSearchAction: vi.fn(),
}));
// A2c: las Server Actions del ciclo de vida (07·11) y de las metas de 07·8e no corren en el navegador de prueba.
vi.mock("./lifecycle-actions", () => ({ endPreviewAction: vi.fn(async () => ({ ok: false })), pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(), lifecycleWriteStatusAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn(async () => ({ ok: true, goals: [] })) }));
vi.mock("./occurrence-actions", () => actions);
vi.mock("./actions", () => ({ updateRecurrenceAction: vi.fn(), changeFrequencyAction: vi.fn(), recurrenceWriteStatusAction: vi.fn() }));

const { ConfirmSheet } = await import("./confirm-sheet");
const { RecurrenceDetail } = await import("./recurrence-detail");
const c = copy.recurrences.occurrence.confirm;
const a = copy.recurrences.occurrence.actions;
afterEach(() => vi.clearAllMocks());

describe("Confirmar en Nosotros (07·8b, 07·8e)", () => {
  it("el toque único enseña quién suele pagar y el reparto de la versión; el Deshacer es void_shared_expense con su versión", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    const voidShared = vi.fn<SharedActions["voidShared"]>(async () => ({ status: "ok", value: { id: TX, version: 2 } }));
    render(
      <AnnotateProvider actions={{ create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() }} today={TODAY} context="us"
        sharedActions={{ create: vi.fn(), update: vi.fn(), voidShared, check: vi.fn() }}>
        <ConfirmSheet target={sharedTarget()} today={TODAY} members={members} onClose={vi.fn()} />
      </AnnotateProvider>,
    );
    expect(await screen.findByText(new RegExp(`${copy.recurrences.detail.paid("Sara")} · 50/50`))).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: c.oneTap.expense("$95.000") }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ context: "us", draft: null }));
    await userEvent.click(within(await screen.findByRole("status")).getByRole("button", { name: copy.annotate.undo }));
    expect(voidShared).toHaveBeenCalledWith(expect.objectContaining({ transactionId: TX, expectedVersion: 1, reason: "undo" }));
  });

  it("en el borrador se cambian el pagador y el reparto; viaja solo lo que cambió", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    render(<ConfirmSheet target={sharedTarget()} today={TODAY} members={members} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: c.changeFirst }));
    await userEvent.selectOptions(screen.getByLabelText(c.payer), TOMAS);
    await userEvent.click(screen.getByRole("radio", { name: c.splitPercent }));
    const percent = screen.getByLabelText(c.percentOf("Sara"));
    await userEvent.clear(percent);
    await userEvent.type(percent, "60");
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
      // Otro reparto con el mismo importe: viajan las partes del nuevo modo (sin ellas la base usaba las 50/50 de la versión, JT110).
      draft: { payer_user_id: TOMAS, split_mode: "percent", split_percents: [60, 40], parts: { [SARA]: minor(57_000), [TOMAS]: minor(38_000) } },
    }));
  });

  // F158-1 (revisión de GPT de #158): las cantidades de la versión solo valen para su total. Con otro importe la hoja ya no pasa a
  // 50/50 en silencio: la persona elige 50/50 o Porcentaje, o vuelve al importe original y viajan las partes históricas.
  describe("con reparto por importe y otro importe, la persona elige el reparto (F158-1)", () => {
    const byAmount = () => sharedTarget({ version: { ...sharedTarget().version, splitMode: "amount", parts: { [SARA]: minor(60_000), [TOMAS]: minor(35_000) } } });
    const openWith = async (pesos: string) => {
      actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
      render(<ConfirmSheet target={byAmount()} today={TODAY} members={members} onClose={vi.fn()} />);
      await userEvent.click(await screen.findByRole("button", { name: c.changeFirst }));
      await typeAmount(pesos);
    };
    const typeAmount = async (pesos: string) => {
      const amount = screen.getByLabelText(c.amount);
      await userEvent.clear(amount);
      await userEvent.type(amount, pesos);
    };
    const save = () => userEvent.click(screen.getByRole("button", { name: c.save }));

    it("sin elegir reparto no se envía nada y el selector lo pide con un error de campo", async () => {
      await openWith("100000");
      await save();
      expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
      const group = screen.getByRole("group", { name: c.split });
      expect(within(group).getByText(c.splitRequired)).toBeTruthy();
      expect(group.getAttribute("aria-describedby")).toBeTruthy();
    });

    it("elegir 50/50 quita el error y confirma con las partes del importe nuevo", async () => {
      await openWith("100000");
      await save();
      await userEvent.click(screen.getByRole("radio", { name: c.splitEven }));
      expect(screen.queryByText(c.splitRequired)).toBeNull();
      await save();
      expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
        draft: { amount_minor: minor(100_000), split_mode: "equal", split_percents: null, parts: { [SARA]: minor(50_000), [TOMAS]: minor(50_000) } },
      }));
    });

    it("elegir Porcentaje confirma con sus partes", async () => {
      await openWith("100000");
      await userEvent.click(screen.getByRole("radio", { name: c.splitPercent }));
      const percent = screen.getByLabelText(c.percentOf("Sara"));
      await userEvent.clear(percent);
      await userEvent.type(percent, "60");
      await save();
      expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
        draft: { amount_minor: minor(100_000), split_mode: "percent", split_percents: [60, 40], parts: { [SARA]: minor(60_000), [TOMAS]: minor(40_000) } },
      }));
    });

    it("volver al importe original: «Como en la recurrencia» vale y viajan las partes de la versión (sin parts ni split_mode)", async () => {
      await openWith("100000");
      await save();
      expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
      await typeAmount("95000");
      await save();
      expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft: {} }));
    });

    it("regla de rango por importe: el total escrito igual a sus cantidades vale sin elegir; otro total pide elegir", async () => {
      const range = sharedTarget({ amount: { kind: "range", min: minor(80_000), max: minor(95_000) }, version: byAmount().version });
      actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
      render(<ConfirmSheet target={range} today={TODAY} members={members} onClose={vi.fn()} />);
      await screen.findByLabelText(c.amount);
      await typeAmount("90000");
      await save();
      expect(actions.confirmOccurrenceAction).not.toHaveBeenCalled();
      expect(screen.getByText(c.splitRequired)).toBeTruthy();
      await typeAmount("95000");
      await save();
      expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft: { amount_minor: minor(95_000) } }));
    });
  });
});

// Defecto de la corrida T079 de A2c (6 dic 2026): confirmar en Nosotros con otro importe fallaba siempre con JT110 `invalidSplit`,
// porque la hoja no mandaba partes y la base reutilizaba las de la versión, que suman el importe viejo. Ahora viajan las partes
// del importe nuevo, con el redondeo de Anotar (ADR-002 v1); la base las vuelve a validar.
describe("Confirmar en Nosotros con otro importe: viajan las partes del importe nuevo", () => {
  const confirmWith = async (t: ReturnType<typeof sharedTarget>, pesos: string, viaChange = true) => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    render(<ConfirmSheet target={t} today={TODAY} members={members} onClose={vi.fn()} />);
    if (viaChange) await userEvent.click(await screen.findByRole("button", { name: c.changeFirst }));
    const amount = await screen.findByLabelText(c.amount);
    await userEvent.clear(amount);
    await userEvent.type(amount, pesos);
    await userEvent.click(screen.getByRole("button", { name: c.save }));
  };

  it("50/50: Internet llega más caro y cada uno pone la mitad; el peso que sobra va a quien entró primero", async () => {
    await confirmWith(sharedTarget(), "105001");
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
      draft: { amount_minor: minor(105_001), parts: { [SARA]: minor(52_501), [TOMAS]: minor(52_500) } },
    }));
  });

  it("por porcentaje: los porcentajes de la versión sobre el importe nuevo, sin repetir el modo", async () => {
    const byPercent = sharedTarget({ version: { ...sharedTarget().version, splitMode: "percent", splitPercents: [60, 40], parts: { [SARA]: minor(57_000), [TOMAS]: minor(38_000) } } });
    await confirmWith(byPercent, "105001");
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
      draft: { amount_minor: minor(105_001), parts: { [SARA]: minor(63_001), [TOMAS]: minor(42_000) } },
    }));
  });

  it("regla de rango: el borrador abre sin toque único y las partes salen del importe que se escribe", async () => {
    const range = sharedTarget({ amount: { kind: "range", min: minor(80_000), max: minor(120_000) } });
    await confirmWith(range, "97300", false);
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({
      draft: { amount_minor: minor(97_300), parts: { [SARA]: minor(48_650), [TOMAS]: minor(48_650) } },
    }));
  });

  it("el mismo importe y solo otro pagador: sin partes, valen las de la versión", async () => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    render(<ConfirmSheet target={sharedTarget()} today={TODAY} members={members} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: c.changeFirst }));
    await userEvent.selectOptions(screen.getByLabelText(c.payer), TOMAS);
    await userEvent.click(screen.getByRole("button", { name: c.save }));
    expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft: { payer_user_id: TOMAS } }));
  });
});

// F157-1 (revisión de GPT de A2c): con el mismo importe, cambiar solo el porcentaje o el modo también daba JT110. El borrador
// efectivo lleva sus partes y, al pasar a 50/50, quita los porcentajes de la versión (null de JSON).
describe("Confirmar en Nosotros con el mismo importe y otro reparto (F157-1)", () => {
  const byPercent = () => sharedTarget({ version: { ...sharedTarget().version, splitMode: "percent", splitPercents: [60, 40], parts: { [SARA]: minor(57_000), [TOMAS]: minor(38_000) } } });
  const byAmount = () => sharedTarget({ version: { ...sharedTarget().version, splitMode: "amount", parts: { [SARA]: minor(60_000), [TOMAS]: minor(35_000) } } });
  const open = async (t: ReturnType<typeof sharedTarget>) => {
    actions.confirmOccurrenceAction.mockResolvedValueOnce({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    render(<ConfirmSheet target={t} today={TODAY} members={members} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: c.changeFirst }));
  };
  const setPercent = async (value: string) => {
    await userEvent.click(screen.getByRole("radio", { name: c.splitPercent }));
    const percent = screen.getByLabelText(c.percentOf("Sara"));
    await userEvent.clear(percent);
    await userEvent.type(percent, value);
  };
  const save = () => userEvent.click(screen.getByRole("button", { name: c.save }));
  const sent = (draft: Record<string, unknown>) => expect(actions.confirmOccurrenceAction).toHaveBeenCalledWith(expect.objectContaining({ draft }));

  it("porcentaje → otro porcentaje (60/40 → 70/30)", async () => {
    await open(byPercent());
    await setPercent("70");
    await save();
    sent({ split_mode: "percent", split_percents: [70, 30], parts: { [SARA]: minor(66_500), [TOMAS]: minor(28_500) } });
  });

  it("porcentaje → 50/50: quita los porcentajes de la versión", async () => {
    await open(byPercent());
    await userEvent.click(screen.getByRole("radio", { name: c.splitEven }));
    await save();
    sent({ split_mode: "equal", split_percents: null, parts: { [SARA]: minor(47_500), [TOMAS]: minor(47_500) } });
  });

  it("partes por importe → porcentaje", async () => {
    await open(byAmount());
    await setPercent("60");
    await save();
    sent({ split_mode: "percent", split_percents: [60, 40], parts: { [SARA]: minor(57_000), [TOMAS]: minor(38_000) } });
  });

  it("partes por importe → 50/50", async () => {
    await open(byAmount());
    await userEvent.click(screen.getByRole("radio", { name: c.splitEven }));
    await save();
    sent({ split_mode: "equal", split_percents: null, parts: { [SARA]: minor(47_500), [TOMAS]: minor(47_500) } });
  });

  it("partes por importe sin cambios («como en la recurrencia»): sin partes, valen las de la versión", async () => {
    await open(byAmount());
    await save();
    sent({});
  });
});

// El detalle de la otra persona: la instancia confirmada se ve con «Ver en Actividad», sin ningún «Deshacer»: el Deshacer es el
// aviso de 6 s de la sesión que confirmó, no una acción de la fila.
const rule: RuleView = {
  id: RULE, kind: "expense", context: "us", name: "Internet", state: "active", unit: "month", interval: 1, amount: { kind: "fixed", minor: minor(95_000) },
  conditional: false, condition: null, categoryId: "services", goalId: null, startDate: "2026-01-12", endDate: null, total: null, nextDate: "2026-12-12",
  nextPosition: 12, version: 1, day: { ref_day: 12, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null,
  payerId: members[0]!.userId, responsibleId: null, splitMode: "equal", splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-01-01T12:00:00-05:00",
};
const row = (position: number, plannedDate: string, state: OccurrenceView["state"]): OccurrenceView => ({
  ruleId: RULE, position, plannedDate, state, name: null, versionNo: 1, certainty: null, total: null, amount: rule.amount, kind: "expense",
  categoryId: "services", condition: null, reopened: false, archived: false, activityHref: state === "confirmed" ? `/actividad/${TX}` : null,
});
const detail = (rows: OccurrenceView[], over: Partial<DetailData> = {}): DetailData => ({
  rule, today: TODAY, c: 11, lastDate: null, rows, facts: [], pauses: [], goalName: null, members, createdBy: "Sara", editedBy: null, version: {},
  calendar: { unit: "month", interval: 1, origin: "2026-01-01", days: [{ from: 1, ref_day: 12 }], count: null }, minCount: null,
  versions: [{ versionNo: 1, amount: rule.amount, conditional: false }], ...over,
});

describe("Las acciones de las filas del detalle (07·3 con A2b)", () => {
  it("por confirmar y la siguiente prevista: Confirmar, Vincular y Omitir; confirmada: solo «Ver en Actividad», sin Deshacer", () => {
    render(<RecurrenceDetail data={detail([row(12, "2026-12-12", "forecast"), row(11, "2026-11-12", "pending"), row(10, "2026-10-12", "confirmed")])} />);
    const list = screen.getByRole("list", { name: copy.recurrences.detail.instances });
    const items = within(list).getAllByRole("listitem");
    for (const item of items.slice(0, 2)) {
      for (const name of [a.confirm, a.link, a.skip]) expect(within(item).getByRole("button", { name: new RegExp(`^${name}`) })).toBeTruthy();
    }
    expect(within(items[2]!).queryByRole("button")).toBeNull();
    expect(within(items[2]!).getByRole("link", { name: new RegExp(`^${copy.recurrences.detail.seeActivity} · `) })).toBeTruthy();
    // Las filas no llevan acciones de la regla: pausar, finalizar y eliminar son del ciclo de vida (07·11, A2c), fuera de la lista.
    expect(within(list).queryByRole("button", { name: /^(Pausar|Finalizar|Eliminar)/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/pagad/);
  });

  it("los botones nombran la instancia para el lector de pantalla", () => {
    render(<RecurrenceDetail data={detail([row(11, "2026-11-12", "pending")])} />);
    // B10: el nombre dice el pago y la fecha, no solo la fecha.
    expect(screen.getByRole("button", { name: `${a.confirm} ${copy.recurrences.calendar.of("Internet", "12 nov")}` })).toBeTruthy();
  });

  it("abrir Confirmar desde la fila pide las sugerencias de esa instancia", async () => {
    render(<RecurrenceDetail data={detail([row(11, "2026-11-12", "pending")])} />);
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${a.confirm}`) }));
    expect(actions.linkSuggestionsAction).toHaveBeenCalledWith({ ruleId: RULE, position: 11 });
    expect(await screen.findByRole("button", { name: c.oneTap.expense("$95.000") })).toBeTruthy();
  });
});
