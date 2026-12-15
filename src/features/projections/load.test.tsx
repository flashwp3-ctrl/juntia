// 012 PR B · F198-01. El cargador de /plan/proyecciones con la lectura simulada, sin Supabase: abrir un escenario de
// horizonte menor, igual o mayor que el de la base trae su id, nombre, versión y ajustes, con una sola lectura, y guardar
// actualiza ese escenario. La lectura simulada recorta el horizonte como projection_inputs (supabase/tests/21).
import { cleanup, render, screen as page, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Scenario } from "@/domain/projections";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/plan/proyecciones", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/shell/context-selector", () => ({ ContextSelector: () => null, useOptionalContextChoice: () => null }));
vi.mock("@/features/couple/load", () => ({ loadCouple: vi.fn(async () => ({ status: "none" })) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));

const saveScenarioAction = vi.fn(async (payload: unknown) => ({ status: "ok" as const, value: { kind: "scenario" as const, scenarioId: "s", version: 8 }, payload }));
vi.mock("./actions", () => ({
  saveScenarioAction, projectionSnapshotAction: vi.fn(), declareBaseAssumptionsAction: vi.fn(), setAssetPaymentMarkAction: vi.fn(),
  deleteScenarioAction: vi.fn(), checkProjectionWriteAction: vi.fn(),
}));

type Stored = Scenario & { version: number };
const stored = new Map<string, Stored>();
type Ask = { context: "me" | "us"; horizonMonths?: number; scenarioIds?: readonly string[] };
const projectionOverview = vi.fn(async (_client: unknown, ask: Ask) => {
  const { compare } = await import("@/domain/projections");
  const { DbError } = await import("@/lib/db/errors");
  const { anaWorld } = await import("@/domain/golden/projections");
  const selected = (ask.scenarioIds ?? []).map((id) => {
    const found = stored.get(id);
    if (!found) throw new DbError("projectionScenarioNotFound");
    return found;
  });
  const horizonMonths = Math.min(ask.horizonMonths ?? 12, ...selected.map((s) => s.horizonMonths));
  const input = anaWorld();
  return {
    read: {
      context: ask.context, horizonMonths, input, assumptions: null, marks: [], creditLinks: [], selected,
      scenarios: [...stored.values()].map((s) => ({ id: s.id, name: s.name, horizonMonths: s.horizonMonths, version: s.version })),
    },
    comparison: compare(input, { context: ask.context, horizonMonths, scenarios: selected }),
  };
});
vi.mock("@/lib/db/projections", () => ({ projectionOverview, projectionRead: vi.fn(), projectionReadProblems: () => [] }));

const { loadProjections } = await import("./load");
const { ProjectionsView } = await import("./projections-screen");
const { copy } = await import("@/lib/copy/es");
const { ADJ, scenario } = await import("@/domain/golden/projections");
const c = copy.projections;

const open = (id: string | null, editing = true) => loadProjections({
  context: "me", section: "scenarios", horizonMonths: null, scenarioId: id, editing, compareIds: [], prefill: null, volver: "/plan/proyecciones",
});

beforeEach(() => {
  stored.clear();
  projectionOverview.mockClear();
  saveScenarioAction.mockClear();
});
afterEach(cleanup);

describe("Abrir un escenario (F198-01)", () => {
  // Sin supuestos declarados, el horizonte de la base es 12.
  it.each([["menor", 4], ["igual", 12], ["mayor", 36]])("horizonte %s que el de la base: se abre el guardado, con una lectura, y guardar lo actualiza", async (_label, months) => {
    stored.set("viaje", { ...scenario("Viaje", months, [ADJ.trip]), id: "viaje", version: 7 });
    const loaded = await open("viaje");
    if (loaded.status !== "ok") throw new Error(loaded.status);
    expect(loaded.screen.open).toMatchObject({ id: "viaje", name: "Viaje", version: 7, horizonMonths: months, adjustments: [ADJ.trip] });
    expect(loaded.screen.snapshot?.horizonMonths).toBe(months);
    expect(projectionOverview).toHaveBeenCalledTimes(1);

    const user = userEvent.setup();
    render(<ProjectionsView screen={loaded.screen} editing="viaje" />);
    expect((page.getByLabelText(c.editor.name) as HTMLInputElement).value).toBe("Viaje");
    await user.click(page.getByRole("button", { name: c.editor.save }));
    await waitFor(() => expect(saveScenarioAction).toHaveBeenCalledTimes(1));
    expect(saveScenarioAction.mock.calls[0]![0]).toMatchObject({ scenarioId: "viaje", expectedVersion: 7, name: "Viaje", horizonMonths: months });
    expect((saveScenarioAction.mock.calls[0]![0] as { adjustments: unknown[] }).adjustments).toHaveLength(1);
  });

  it("un escenario que no está es «no encontrado», nunca un editor vacío", async () => {
    expect((await open("otro")).status).toBe("notFound");
  });

  it("uno nuevo lee al horizonte de la base y no trae ninguno abierto", async () => {
    const loaded = await open(null);
    if (loaded.status !== "ok") throw new Error(loaded.status);
    expect(loaded.screen.open).toBeNull();
    expect(loaded.screen.snapshot?.horizonMonths).toBe(12);
    expect(projectionOverview).toHaveBeenCalledTimes(1);
  });
});
