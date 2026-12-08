// 007 PR A2a · ADR-020 (caché de cliente de 30 s; PR #144) — capa: componentes (Vitest + RTL). La pantalla pudo pintarse a las
// 23:59:50 y servirse desde la caché hasta 30 s después. Al abrir crear o editar a las 00:00:20, «hoy» es el del día nuevo,
// no el de la pantalla cacheada (openedToday). Equivalente a goal-sheets-opened-today.test.tsx. Datos ficticios, en pesos.
import { render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { DetailData, RuleView } from "./model";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/plan/recurrentes" }));
vi.mock("./actions", () => ({ createRecurrenceAction: vi.fn(), updateRecurrenceAction: vi.fn(), recurrenceWriteStatusAction: vi.fn() }));
// A2b: las filas abiertas montan las hojas de la instancia, que importan sus Server Actions; esta prueba no escribe.
// A2c: las Server Actions del ciclo de vida (07·11) y de las metas de 07·8e no corren en el navegador de prueba.
vi.mock("./lifecycle-actions", () => ({ endPreviewAction: vi.fn(async () => ({ ok: false })), pauseRecurrenceAction: vi.fn(), resumeRecurrenceAction: vi.fn(), endRecurrenceAction: vi.fn(), deleteRecurrenceAction: vi.fn(), lifecycleWriteStatusAction: vi.fn() }));
vi.mock("@/features/expenses/goal-funding/actions", () => ({ loadFundingGoalsAction: vi.fn(async () => ({ ok: true, goals: [] })) }));
vi.mock("./occurrence-actions", () => ({ confirmOccurrenceAction: vi.fn(), linkOccurrenceAction: vi.fn(), skipOccurrenceAction: vi.fn(), unskipOccurrenceAction: vi.fn(),
  occurrenceWriteStatusAction: vi.fn(), linkSuggestionsAction: vi.fn(), linkSearchAction: vi.fn() }));
const { RecurrenceFormSheet } = await import("./recurrence-form");
const { RecurrenceEditSheet } = await import("./recurrence-edit");
afterEach(() => vi.useRealTimers());

function afterMidnight() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T05:00:20Z")); // 00:00:20 en Bogotá
}

const rule: RuleView = {
  id: "11111111-1111-4111-8111-111111111111", kind: "expense", context: "me", name: "Gimnasio", state: "active", unit: "month", interval: 1,
  amount: { kind: "fixed", minor: "12000000" }, conditional: false, condition: null, categoryId: "health", goalId: null,
  startDate: "2026-09-05", endDate: "2027-06-05", total: null, nextDate: "2026-12-05", nextPosition: 4, version: 1,
  day: { ref_day: 5, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-09-01T12:00:00-05:00",
};
const data = {
  rule, today: "2026-12-04", c: 3, lastDate: "2027-06-05", rows: [], facts: [], pauses: [], goalName: null, members: null, createdBy: null, editedBy: null,
  version: { name: rule.name, amount_kind: "fixed", amount_minor: "12000000", amount_min_minor: null, amount_max_minor: null, income_type: null, certainty: null,
    condition_text: null, category_id: "health", payer_user_id: null, split_mode: null, split_percents: null, parts: null, responsible_user_id: null, funding_mode: null },
  calendar: { unit: "month", interval: 1, origin: "2026-09-01", days: [{ from: 1, ref_day: 5 }], count: null }, minCount: { min: 1, reason: "none" },
} as unknown as DetailData;

it("Crear: pantalla de antes de medianoche, hoja abierta después: empieza el día nuevo", () => {
  afterMidnight();
  render(<RecurrenceFormSheet context="me" members={null} goals={[]} today="2026-12-04" onClose={vi.fn()} />);
  const start = within(screen.getByRole("dialog")).getByLabelText(copy.recurrences.form.start) as HTMLInputElement;
  expect(start.value).toBe("2026-12-05");
});

it("Editar: pantalla de antes de medianoche, hoja abierta después: la fecha final no puede ser anterior al día nuevo", () => {
  afterMidnight();
  render(<RecurrenceEditSheet data={data} onClose={vi.fn()} />);
  const end = within(screen.getByRole("dialog")).getByLabelText(copy.recurrences.form.endDateLabel) as HTMLInputElement;
  expect(end.min).toBe("2026-12-05");
});

// F147-8 (revisión del PR #147): entrada directa a la URL de una hoja a las 00:00:20. El servidor pintó con su fecha (23:59:50);
// el cliente hidrata con esa misma fecha, sin desajuste de hidratación, y justo después pasa al día nuevo del dispositivo.
it("hidratación alrededor de medianoche: sin desajuste, y después el día nuevo (useOpenedToday)", async () => {
  const { renderToString } = await import("react-dom/server");
  const { hydrateRoot } = await import("react-dom/client");
  const { act } = await import("react");
  const { useOpenedToday } = await import("./use-opened-today");
  function Probe({ rendered }: { rendered: string }) {
    const today = useOpenedToday(rendered);
    return <p>{today}</p>;
  }
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T04:59:50Z")); // 23:59:50 en Bogotá: el servidor pinta el 4
  const html = renderToString(<Probe rendered="2026-12-04" />);
  expect(html).toContain("2026-12-04");
  afterMidnight();
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.appendChild(container);
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const recoverable = vi.fn();
  await act(async () => { hydrateRoot(container, <Probe rendered="2026-12-04" />, { onRecoverableError: recoverable }); });
  expect(recoverable).not.toHaveBeenCalled();
  expect(errors.mock.calls.flat().join(" ")).not.toMatch(/hydrat/i);
  expect(container.textContent).toBe("2026-12-05");
  errors.mockRestore();
  container.remove();
});
