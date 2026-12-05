// 007 PR A2a · T080 — capa: componentes (Vitest + RTL). Decisión de los fundadores (5 dic 2026), por recomendación de GPT: las
// dos diferencias funcionales de T079 con el comp 07·5 (specs/007-recurrentes-calendario/comps/07-05.png) se agregan.
// 1. En la lista de lo que se cancela, cada ocurrencia que se cancela sola lleva su importe a la derecha, como en 07·5b y 07·5c
//    («Gimnasio · 1 nov … $120.000»; «Cuota 7 de 24 · 10 nov … $2.000.000»). Los tramos seguidos («Las 8 a 11 · …») van sin
//    importe, como en 07·5c: un solo importe junto a un tramo se leería como el total.
// 2. El resumen «Frecuencia nueva»: la frecuencia elegida en palabras («Cada mes, el 3», 07·5a), que cambia con la elección.
// Datos ficticios, en pesos colombianos.
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import type { DetailData, RuleView } from "./model";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/recurrentes/r" }));
const actions = vi.hoisted(() => ({ changeFrequencyAction: vi.fn(), recurrenceWriteStatusAction: vi.fn(async () => ({ state: "not_found" })) }));
vi.mock("./actions", () => actions);
vi.mock("@/domain/transactions", async (original) => ({ ...(await original<object>()), openedToday: (rendered: string) => rendered }));

const { FrequencyChangeSheet } = await import("./frequency-change");

const ID = "11111111-1111-4111-8111-111111111111";
const minor = (pesos: number) => String(pesos * 100);
const ch = copy.recurrences.change;

const rule: RuleView = {
  id: ID, kind: "expense", context: "me", name: "Cuota inicial del apartamento", state: "active", unit: "month", interval: 1,
  amount: { kind: "fixed", minor: minor(2_000_000) }, conditional: false, condition: null, categoryId: "home", goalId: null,
  startDate: "2026-05-10", endDate: null, total: 24, nextDate: "2026-12-10", nextPosition: 8, version: 3,
  day: { ref_day: 10, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-05-01T12:00:00-05:00",
};
const data = (over: Partial<DetailData> = {}): DetailData => ({
  rule, today: "2026-11-14", c: 7, lastDate: "2028-04-10", rows: [],
  facts: [{ position: 6, plannedDate: "2026-10-10", state: "confirmed" }],
  pauses: [], goalName: null, members: null, createdBy: null, editedBy: null,
  version: { name: rule.name, amount_kind: "fixed", amount_minor: minor(2_000_000), amount_min_minor: null, amount_max_minor: null, income_type: null,
    certainty: null, condition_text: null, category_id: "home", payer_user_id: null, split_mode: null, split_percents: null, parts: null,
    responsible_user_id: null, funding_mode: null },
  calendar: { unit: "month", interval: 1, origin: "2026-05-01", days: [{ from: 1, ref_day: 10 }], count: 24 },
  minCount: { min: 7, reason: "arrived" },
  versions: [{ versionNo: 3, amount: rule.amount, conditional: false }], ...over,
});
const expected = [7, 8, 9, 10, 11, 13].map((position) => ({ position, planned_date: `2026-${String(position + 4).padStart(2, "0")}-10`, version_no: 3 }));
afterEach(() => vi.clearAllMocks());

const cancelList = () => screen.getByRole("heading", { name: ch.cancelsN(expected.length) }).parentElement!;

describe("T080 · Cambiar frecuencia (07·5): importes en lo que se cancela", () => {
  it("cada ocurrencia que se cancela sola lleva su importe; el tramo seguido, no", () => {
    render(<FrequencyChangeSheet data={data()} preview={{ hasHistory: true, c: 7, nPrime: 16, expected }} onClose={vi.fn()} />);
    const items = within(cancelList()).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]!.textContent).toBe(ch.positions(7, 11, shortDate(expected[0]!.planned_date), shortDate(expected[4]!.planned_date)));
    expect(within(items[1]!).getByText(ch.positions(13, 13, shortDate(expected[5]!.planned_date), shortDate(expected[5]!.planned_date)))).toBeTruthy();
    expect(within(items[1]!).getByText("$2.000.000")).toBeTruthy();
  });

  it("un importe estimado se muestra como rango con su rótulo, nunca como punto medio", () => {
    const range = { kind: "range" as const, min: minor(180_000), max: minor(240_000) };
    render(<FrequencyChangeSheet data={data({ rule: { ...rule, amount: range }, versions: [{ versionNo: 3, amount: range, conditional: false }] })}
      preview={{ hasHistory: true, c: 7, nPrime: 16, expected: [{ position: 9, planned_date: "2027-01-10", version_no: 3 }] }} onClose={vi.fn()} />);
    const item = within(screen.getByRole("heading", { name: ch.cancelsN(1) }).parentElement!).getByRole("listitem");
    expect(within(item).getByText(copy.recurrences.amount.range("$180.000", "$240.000"))).toBeTruthy();
    expect(within(item).getByText(copy.recurrences.amount.estimated)).toBeTruthy();
  });
});

describe("T080 · Cambiar frecuencia (07·5): el resumen «Frecuencia nueva»", () => {
  it("dice la frecuencia elegida en palabras y cambia con la elección", async () => {
    const user = userEvent.setup();
    render(<FrequencyChangeSheet data={data()} preview={{ hasHistory: true, c: 7, nPrime: 16, expected }} onClose={vi.fn()} />);
    const summary = screen.getByRole("group", { name: ch.newFrequency });
    expect(within(summary).getByText(copy.recurrences.frequency.month(1, "10"))).toBeTruthy();
    await user.selectOptions(screen.getByRole("combobox", { name: copy.recurrences.form.frequency }), "quarter");
    expect(within(summary).getByText(copy.recurrences.frequency.month(3, "10"))).toBeTruthy();
  });
});

// Ronda 4 de GPT sobre c33351e. F147-9: el importe y la certeza de lo que se cancela salen de la versión de cada ocurrencia
// (`version_no` de la vista previa), no de la regla vigente. Una versión que el detalle no trae no se sustituye por la vigente:
// la fila va sin importe. F147-10: el resumen «Frecuencia nueva» solo se muestra con una sucesora válida.
describe("Ronda 4 · F147-9: importe y certeza por versión", () => {
  const versions: DetailData["versions"] = [
    { versionNo: 2, amount: { kind: "range", min: minor(180_000), max: minor(240_000) }, conditional: true },
    { versionNo: 3, amount: { kind: "fixed", minor: minor(2_000_000) }, conditional: false },
  ];
  const v2 = [{ position: 7, planned_date: "2026-11-10", version_no: 2 }, { position: 9, planned_date: "2027-01-10", version_no: 3 },
    { position: 11, planned_date: "2027-03-10", version_no: 1 }];
  const items = () => within(screen.getByRole("heading", { name: ch.cancelsN(3) }).parentElement!).getAllByRole("listitem");

  it("una pendiente de la versión 2 muestra el importe y la certeza de la 2, no los de la vigente", () => {
    render(<FrequencyChangeSheet data={data({ versions, rule: { ...rule, conditional: false } })} preview={{ hasHistory: true, c: 7, nPrime: 16, expected: v2 }} onClose={vi.fn()} />);
    const [old, current] = items();
    expect(within(old!).getByText(copy.recurrences.amount.range("$180.000", "$240.000"))).toBeTruthy();
    expect(within(old!).getByText(copy.recurrences.amount.conditional)).toBeTruthy();
    expect(within(current!).getByText("$2.000.000")).toBeTruthy();
    expect(within(current!).queryByText(copy.recurrences.amount.conditional)).toBeNull();
  });

  it("una versión que el detalle no trae no toma el importe de la vigente: va sin importe", () => {
    render(<FrequencyChangeSheet data={data({ versions })} preview={{ hasHistory: true, c: 7, nPrime: 16, expected: v2 }} onClose={vi.fn()} />);
    const missing = items()[2]!;
    expect(missing.textContent).toBe(ch.positions(11, 11, shortDate("2027-03-10"), shortDate("2027-03-10")));
  });
});

describe("Ronda 4 · F147-10: «Frecuencia nueva» solo con una sucesora válida", () => {
  it("con N′ ≤ 0 no aparece hasta que se amplía el compromiso", async () => {
    const user = userEvent.setup();
    render(<FrequencyChangeSheet data={data({ rule: { ...rule, total: 4 }, c: 4 })} preview={{ hasHistory: true, c: 4, nPrime: 0, expected: [] }} onClose={vi.fn()} />);
    expect(screen.queryByRole("group", { name: ch.newFrequency })).toBeNull();
    await user.type(screen.getByRole("spinbutton", { name: ch.extend }), "6");
    expect(screen.getByRole("group", { name: ch.newFrequency })).toBeTruthy();
  });
});
