// 007 · T093, el PR de la solución · La condición histórica por versión en «Por confirmar» (pending-model.ts, pending-load.ts) y
// en el detalle de una regla (load.ts), con el patrón de F161-1 del calendario: una instancia condicional de otra versión muestra
// la condición de SU versión, nunca la de la vigente. Datos ficticios; sin red: las lecturas de la base están simuladas.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OccurrenceTransport, RuleOverviewTransport } from "@/lib/db/recurrences";
import { row, rule } from "./calendar/calendar-fixtures";
import type { RuleView } from "./model";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/features/activity/load", () => ({ today: () => "2026-11-14" }));
const db = vi.hoisted(() => ({
  recurringPendingPage: vi.fn(), listRecurringRules: vi.fn(), recurringRuleDetail: vi.fn(), occurrencesBetween: vi.fn(),
  recurringPendingCounts: vi.fn(), homePendingModule: vi.fn(), recurringEndPreview: vi.fn(),
}));
vi.mock("@/lib/db/recurrences", () => db);
vi.mock("@/lib/db/goals", () => ({ getGoal: vi.fn(async () => null), listGoals: vi.fn(async () => []) }));

const { pendingItem, pendingPageOf } = await import("./pending-model");
const { readPendingPage } = await import("./pending-load");
const { loadRecurrenceDetail } = await import("./load");

const ANTES = "Si hay utilidades";
const AHORA = "Si se renueva el contrato";
const BONO = "0000aaaa-0000-4000-8000-000000000001";

const bono: RuleView = rule({ id: BONO, name: "Bono", kind: "income", categoryId: null, certainty: "conditional", incomeType: "extraordinary",
  conditional: true, condition: AHORA, currentVersionNo: 2, nextPosition: 3 });
const fijo: RuleView = rule({ name: "Arriendo", currentVersionNo: 2 });
const conditional = { certainty: "conditional" as const, income_type: "extraordinary" as const };
const viejaPendiente = row(bono, { planned_date: "2026-10-03", position: 1, version_no: 1, state: "pending", ...conditional });
const nuevaPendiente = row(bono, { planned_date: "2026-11-03", position: 2, version_no: 2, state: "pending", ...conditional });
const fijoPendiente = row(fijo, { planned_date: "2026-11-05", position: 1, version_no: 1, state: "pending" });
const versiones = [
  { version_no: 1, condition_text: ANTES, certainty: "conditional", day_from_position: 1, ref_day: 3, amount_kind: "fixed", amount_minor: "50000000", name: "Bono" },
  { version_no: 2, condition_text: AHORA, certainty: "conditional", day_from_position: 2, ref_day: 3, amount_kind: "fixed", amount_minor: "50000000", name: "Bono" },
];

/** La fila de recurring_rules_overview de la que sale `bono` (lo justo para ruleView). */
const overview = (over: Partial<RuleOverviewTransport> = {}) => ({
  id: BONO, kind: "income", context: "me", goal_id: null, unit: "month", interval: 1, start_date: "2026-10-03", end_date: null, occurrence_count: null,
  lifecycle: "open", ended_on: null, archived_at: null, version: 2, created_at: "2026-09-01T12:00:00-05:00", current_version_no: 2, name: "Bono",
  amount_kind: "fixed", amount_minor: "50000000", amount_min_minor: null, amount_max_minor: null, income_type: "extraordinary", certainty: "conditional",
  condition_text: AHORA, category_id: null, payer_user_id: null, split_mode: null, split_percents: null, parts: null, responsible_user_id: null,
  funding_mode: null, ref_day: 3, weekday: null, semimonth_days: null, once_date: null, state: "active", next_date: "2026-12-03", next_position: 3,
  last_fact_date: null, ...over,
}) as unknown as RuleOverviewTransport;

beforeEach(() => {
  for (const f of Object.values(db)) f.mockReset();
});

describe("«Por confirmar» · condición de la versión efectiva (pending-model.ts)", () => {
  const rules = new Map([bono, fijo].map((r) => [r.id, r]));
  it("con el historial, cada instancia muestra la condición de su versión", () => {
    const history = new Map([[BONO, new Map([[1, ANTES], [2, AHORA]])]]);
    const page = pendingPageOf([viejaPendiente, nuevaPendiente, fijoPendiente], rules, new Map(), history);
    expect(page.items.map((i) => i.view.condition)).toEqual([ANTES, AHORA, null]);
  });
  it("sin el historial, una instancia antigua no hereda la condición de la vigente", () => {
    expect(pendingItem(viejaPendiente, bono, undefined)!.view.condition).toBeNull();
    expect(pendingItem(nuevaPendiente, bono, undefined)!.view.condition).toBe(AHORA);
  });
});

describe("«Por confirmar» · la lectura del historial (pending-load.ts)", () => {
  it("lee el detalle solo de las reglas de la página con una instancia condicional de otra versión, una vez por regla", async () => {
    db.recurringPendingPage.mockResolvedValue([viejaPendiente, nuevaPendiente, fijoPendiente] satisfies OccurrenceTransport[]);
    db.listRecurringRules.mockResolvedValue([overview(), overview({ id: fijo.id, name: "Arriendo", kind: "expense", certainty: null, condition_text: null })]);
    db.recurringRuleDetail.mockResolvedValue({ rule: overview(), versions: versiones, pauses: [], consumed: [] });
    const page = await readPendingPage("me", null);
    expect(db.recurringRuleDetail).toHaveBeenCalledTimes(1);
    expect(db.recurringRuleDetail).toHaveBeenCalledWith({}, BONO);
    expect(page.items.map((i) => [i.view.versionNo, i.view.condition])).toEqual([[1, ANTES], [2, AHORA], [1, null]]);
  });
  it("sin instancias de otra versión no lee ningún detalle", async () => {
    db.recurringPendingPage.mockResolvedValue([nuevaPendiente]);
    db.listRecurringRules.mockResolvedValue([overview()]);
    await readPendingPage("me", null);
    expect(db.recurringRuleDetail).not.toHaveBeenCalled();
  });
});

describe("detalle de una regla · condición de la versión efectiva (load.ts)", () => {
  it("cada fila muestra la condición de su versión, con las versiones que el detalle ya trae", async () => {
    db.recurringRuleDetail.mockResolvedValue({ rule: overview(), versions: versiones, pauses: [], consumed: [] });
    db.occurrencesBetween.mockResolvedValue([
      viejaPendiente, nuevaPendiente,
      row(bono, { planned_date: "2026-12-03", position: 3, version_no: 2, state: "forecast", ...conditional }),
    ]);
    const loaded = await loadRecurrenceDetail(BONO, "/plan/recurrentes", null);
    if (!loaded.ok || !loaded.value) throw new Error("el detalle no cargó");
    const byPosition = new Map(loaded.value.rows.map((r) => [r.position, r.condition]));
    expect(byPosition.get(1)).toBe(ANTES);
    expect(byPosition.get(2)).toBe(AHORA);
    expect(byPosition.get(3)).toBe(AHORA);
    // Una sola lectura del detalle: el historial no cuesta otra.
    expect(db.recurringRuleDetail).toHaveBeenCalledTimes(1);
  });
});
