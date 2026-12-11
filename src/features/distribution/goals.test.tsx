// 008 PR B · T057 — capa: componentes (RTL) y unidad. US5: provisiones y metas (D-8, D-20, D-A; 34.18; FR-031, FR-032).
// Datos ficticios.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "./test-matchers";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));
vi.mock("./actions", () => actions);
const db = vi.hoisted(() => ({ distributionScreen: vi.fn(), listGoalsByScope: vi.fn(), activeCouple: vi.fn() }));
vi.mock("@/lib/db/distribution", () => ({ distributionScreen: db.distributionScreen }));
vi.mock("@/lib/db/goals", () => ({ listGoalsByScope: db.listGoalsByScope }));
vi.mock("@/features/couple/shared-load", () => ({ activeCouple: db.activeCouple }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));

const { DistributionView } = await import("./distribution-view");
const { DistributionEditor } = await import("./distribution-editor");
const { loadDistribution } = await import("./load");
const { CAR, LAPTOP, TRIP, BIKE, data, meScreen } = await import("./test-fixtures");

const kindOf = (goal: string) => screen.getByRole("radiogroup", { name: `Tipo de ${goal}` });

describe("T057 · US5 · provisiones y metas", () => {
  beforeEach(() => { vi.clearAllMocks(); actions.saveDistributionAction.mockResolvedValue({ status: "ok", value: { version: 5 } }); });

  // «selector "Meta | Provisión" por meta, "Provisión" desactivada en las metas sin fecha con el motivo (D-8)».
  it("cada meta tiene «Meta | Provisión»; sin fecha, «Provisión» está desactivada con el motivo", () => {
    const screenData = meScreen({ allocations: [...meScreen().allocations, { destination: "goal", goal_id: LAPTOP, amount_minor: "0" }] });
    render(<DistributionEditor data={data(screenData)} variant="page" />);
    expect(within(kindOf("Revisión del carro")).getByRole("radio", { name: "Provisión" })).toBeChecked();
    expect(within(kindOf("Viaje a Cartagena")).getByRole("radio", { name: "Meta" })).toBeChecked();
    expect(within(kindOf("Portátil nuevo")).getByRole("radio", { name: "Provisión" })).toBeDisabled();
    expect(screen.getAllByText("Solo las metas con fecha pueden ser provisión.").length).toBeGreaterThan(0);
  });

  // «D-A: la marca guardada sobre una meta que perdió la fecha se conserva, la meta sigue en "Provisiones" con "Esta meta ya
  // no tiene fecha" en texto, y en la edición pasa a "Meta" pero no vuelve a "Provisión"».
  it("D-A: la provisión cuya meta perdió la fecha se conserva con su nota en la vista", () => {
    const lost = meScreen({
      goals: [{ id: CAR, name: "Revisión del carro", active: true, has_target_month: false }, { id: TRIP, name: "Viaje a Cartagena", active: true, has_target_month: true }],
    });
    render(<DistributionView data={data(lost, { goals: [{ id: CAR, name: "Revisión del carro", status: "active", targetMonth: null }] })} />);
    const provisions = screen.getByRole("listitem", { name: "Provisiones" });
    expect(within(provisions).getByText("Revisión del carro")).toBeInTheDocument();
    expect(within(provisions).getByText("Esta meta ya no tiene fecha")).toBeInTheDocument();
  });
  it("D-A: en la edición la marca se conserva y se puede pasar a «Meta», pero no volver a «Provisión»", async () => {
    const lost = meScreen({ goals: [{ id: CAR, name: "Revisión del carro", active: true, has_target_month: false }, { id: TRIP, name: "Viaje a Cartagena", active: true, has_target_month: true }] });
    render(<DistributionEditor data={data(lost, { goals: [{ id: CAR, name: "Revisión del carro", status: "active", targetMonth: null }, { id: TRIP, name: "Viaje a Cartagena", status: "active", targetMonth: "2027-04-01" }] })} variant="page" />);
    const group = kindOf("Revisión del carro");
    expect(within(group).getByRole("radio", { name: "Provisión" })).toBeChecked();
    expect(screen.getByText("Esta meta ya no tiene fecha")).toBeInTheDocument();
    fireEvent.click(within(group).getByRole("radio", { name: "Meta" }));
    expect(within(group).getByRole("radio", { name: "Provisión" })).toBeDisabled();
  });
  it("D-A: guardar sin tocarla envía la marca tal cual", async () => {
    const lost = meScreen({ goals: [{ id: CAR, name: "Revisión del carro", active: true, has_target_month: false }, { id: TRIP, name: "Viaje a Cartagena", active: true, has_target_month: true }] });
    render(<DistributionEditor data={data(lost)} variant="page" />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    fireEvent.click(screen.getByRole("radio", { name: "Desde este mes" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar" })); });
    expect(actions.saveDistributionAction.mock.calls[0][0].payload.provision_goal_ids).toEqual([CAR]);
  });

  // «metas archivadas o logradas con "Ya no está activa…" y no elegibles para asignaciones nuevas (D-20; 34.18)».
  it("las metas inactivas se ven con su estado y no se pueden elegir", () => {
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    fireEvent.click(screen.getByRole("button", { name: "Elegir metas privadas" }));
    const sheet = screen.getByRole("dialog", { name: "Elegir metas privadas" });
    expect(within(sheet).getByRole("checkbox", { name: /Bicicleta/ })).toBeDisabled();
    expect(within(sheet).getByText("Lograda · no admite asignaciones nuevas")).toBeInTheDocument();
    expect(within(sheet).getByRole("checkbox", { name: /Curso de inglés/ })).toBeDisabled();
    expect(within(sheet).getByRole("checkbox", { name: /Portátil nuevo/ })).toBeEnabled();
  });
  it("una meta inactiva que ya tenía asignación se ve con «Ya no está activa…»", () => {
    const withBike = meScreen({
      allocations: [...meScreen().allocations, { destination: "goal", goal_id: BIKE, amount_minor: "10000000" }],
      goals: [...meScreen().goals, { id: BIKE, name: "Bicicleta", active: false, has_target_month: false }],
      destinations: [...meScreen().destinations, { shown_as: "goals", goal_id: BIKE, label: null, assigned_minor: "10000000", executed_minor: "0", paid_with_goal_minor: null }],
    });
    render(<DistributionView data={data(withBike)} />);
    expect(within(screen.getByRole("listitem", { name: "Bicicleta" })).getByText("Ya no está activa: no admite asignaciones nuevas.")).toBeInTheDocument();
  });

  // «en Yo solo metas privadas y en Nosotros solo compartidas (FR-031)».
  it("Yo lee solo las metas privadas y Nosotros solo las compartidas", async () => {
    db.distributionScreen.mockResolvedValue(meScreen());
    db.listGoalsByScope.mockResolvedValue([]);
    db.activeCouple.mockResolvedValue(null);
    await loadDistribution("me", "2027-01-01");
    expect(db.listGoalsByScope).toHaveBeenLastCalledWith(expect.anything(), "personal");
    db.activeCouple.mockResolvedValue([{ userId: "u1", name: "Tomás", joinOrder: 1, isMe: true }, { userId: "u2", name: "Sara", joinOrder: 2, isMe: false }]);
    await loadDistribution("us", "2027-01-01");
    expect(db.listGoalsByScope).toHaveBeenLastCalledWith(expect.anything(), "shared");
  });

  // «la ayuda dice que la meta no cambia en Metas».
  it("la ayuda dice que la meta no cambia en Metas", () => {
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    expect(screen.getByText("Una meta está en provisiones o en metas, no en las dos. Marcarla como provisión no la cambia en Metas.")).toBeInTheDocument();
  });
});
