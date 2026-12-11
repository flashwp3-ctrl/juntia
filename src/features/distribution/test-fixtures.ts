// 008 PR B: lecturas ficticias de `distribution_screen` para las pruebas de componentes (contracts/db-api.md, «Lecturas
// expuestas»). Las cifras son de los comps (enero de 2027, base de $4.000.000), no datos reales.
import type { DistributionScreen } from "@/lib/db/distribution";
import type { DistributionData, GoalOption } from "./model";

export const TRIP = "aaaaaaaa-0000-4000-8000-000000000001";
export const CAR = "aaaaaaaa-0000-4000-8000-000000000002";
export const LAPTOP = "aaaaaaaa-0000-4000-8000-000000000003";
export const BIKE = "aaaaaaaa-0000-4000-8000-000000000004";
export const COURSE = "aaaaaaaa-0000-4000-8000-000000000005";
export const FUND = "aaaaaaaa-0000-4000-8000-000000000006";

export const goalOptions: GoalOption[] = [
  { id: TRIP, name: "Viaje a Cartagena", status: "active", targetMonth: "2027-04-01" },
  { id: CAR, name: "Revisión del carro", status: "active", targetMonth: "2027-06-01" },
  { id: LAPTOP, name: "Portátil nuevo", status: "active", targetMonth: null },
  { id: BIKE, name: "Bicicleta", status: "completed", targetMonth: null },
  { id: COURSE, name: "Curso de inglés", status: "archived", targetMonth: "2027-02-01" },
];

/** Yo, enero de 2027 en curso, con la distribución de los comps (08·4). */
export function meScreen(over: Partial<DistributionScreen> = {}): DistributionScreen {
  return {
    context: "me", month: "2027-01-01", today: "2027-01-14", current_month: "2027-01-01", horizon_last_month: "2028-01-01",
    version: 4, effective_revision_id: "bbbbbbbb-0000-4000-8000-000000000001",
    rule: { kind: "standing", month: "2027-01-01", base: { state: "own", amount_minor: "400000000", written_on: "2027-01-02" } },
    allocations: [
      { destination: "day_to_day", amount_minor: "100000000" },
      { destination: "commitments", amount_minor: "80000000" },
      { destination: "goal", goal_id: TRIP, amount_minor: "30000000" },
      { destination: "goal", goal_id: CAR, amount_minor: "20000000" },
      { destination: "other", label: "Abonos a la tarjeta", amount_minor: "5000000" },
    ],
    provision_goal_ids: [CAR],
    shared_figure_minor: "150000000",
    goals: [
      { id: TRIP, name: "Viaje a Cartagena", active: true, has_target_month: true },
      { id: CAR, name: "Revisión del carro", active: true, has_target_month: true },
    ],
    destinations: [
      { shown_as: "day_to_day", goal_id: null, label: null, assigned_minor: "100000000", executed_minor: "45000000", paid_with_goal_minor: "40000000" },
      { shown_as: "commitments", goal_id: null, label: null, assigned_minor: "80000000", executed_minor: "52000000", paid_with_goal_minor: null },
      { shown_as: "provisions", goal_id: CAR, label: null, assigned_minor: "20000000", executed_minor: "20000000", paid_with_goal_minor: null },
      { shown_as: "goals", goal_id: TRIP, label: null, assigned_minor: "30000000", executed_minor: "10000000", paid_with_goal_minor: null },
      { shown_as: "shared", goal_id: null, label: null, assigned_minor: "150000000", executed_minor: "105000000", paid_with_goal_minor: null },
      { shown_as: "other", goal_id: null, label: "Abonos a la tarjeta", assigned_minor: "5000000", executed_minor: null, paid_with_goal_minor: null },
    ],
    figures: null,
    ...over,
  };
}

/** Yo sin distribución: solo lo ejecutado, sin asignaciones (contracts/db-api.md). */
export function meEmpty(over: Partial<DistributionScreen> = {}): DistributionScreen {
  return meScreen({
    version: null, effective_revision_id: null, rule: null, allocations: [], provision_goal_ids: [], shared_figure_minor: null, goals: [],
    destinations: [{ shown_as: "day_to_day", goal_id: null, label: null, assigned_minor: null, executed_minor: "35000000", paid_with_goal_minor: null }],
    ...over,
  });
}

/** Nosotros (Tomás mira), con las dos cifras declaradas. */
export function usScreen(over: Partial<DistributionScreen> = {}): DistributionScreen {
  return {
    context: "us", month: "2027-01-01", today: "2027-01-14", current_month: "2027-01-01", horizon_last_month: "2028-01-01",
    version: 4, effective_revision_id: "bbbbbbbb-0000-4000-8000-000000000002",
    rule: { kind: "standing", month: "2027-01-01", base: { state: "none", amount_minor: null, written_on: null } },
    allocations: [
      { destination: "commitments", amount_minor: "120000000" },
      { destination: "day_to_day", amount_minor: "80000000" },
      { destination: "goal", goal_id: FUND, amount_minor: "20000000" },
    ],
    provision_goal_ids: [],
    shared_figure_minor: null,
    goals: [{ id: FUND, name: "Fondo de emergencia", active: true, has_target_month: false }],
    destinations: [
      { shown_as: "commitments", goal_id: null, label: null, assigned_minor: "120000000", executed_minor: "120000000", paid_with_goal_minor: null },
      { shown_as: "day_to_day", goal_id: null, label: null, assigned_minor: "80000000", executed_minor: "50000000", paid_with_goal_minor: null },
      { shown_as: "goals", goal_id: FUND, label: null, assigned_minor: "20000000", executed_minor: "15000000", paid_with_goal_minor: null },
    ],
    figures: [
      { person: "me", rank: 2, name: "Tomás", amount_minor: "100000000" },
      { person: "partner", rank: 1, name: "Sara", amount_minor: "150000000" },
    ],
    ...over,
  };
}

export const data = (screen: DistributionScreen, over: Partial<DistributionData> = {}): DistributionData => ({
  screen, goals: screen.context === "me" ? goalOptions : [{ id: FUND, name: "Fondo de emergencia", status: "active", targetMonth: null }], coupleActive: true, ...over,
});
