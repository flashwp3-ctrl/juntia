// 007 PR A2b · T074 — capa: componentes (Vitest + RTL) y la unión de la capa de servidor con los adaptadores simulados.
// Criterio literal (tasks.md, T074): «Componentes del enlace de Actividad (07·13): el enlace a la instancia solo para quien la
// tiene (lectura `occurrence_links`), y el movimiento igual a cualquier otro para la otra persona.» Con T066: la cadena de P6
// vista por cada persona (07·13b–d): Tomás ve un gasto compartido sin rastro de la recurrencia privada de Sara; Sara ve, solo ella,
// que su recurrencia privada la sigue cumpliendo ese gasto. Cumple: FR-019, FR-018a; F101-2; ADR-016 §8 y §9; 07·13.
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { OccurrenceTransport } from "@/lib/db/recurrences";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ occurrenceLinksOf: vi.fn(), inactivePrivateLinks: vi.fn(), occurrenceAt: vi.fn() }));
vi.mock("@/lib/db/recurrences", () => db);
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));

const { OccurrenceLinks } = await import("./occurrence-link");
const { loadOccurrenceLinks } = await import("./occurrence-link-load");
const t = copy.recurrences.activityLink;
const fromRule = t.from; // FR-010 vigila las llamadas a `.from(`.
const SHARED_TX = "55555555-5555-4555-8555-555555555555";
const PRIVATE_RULE = "66666666-6666-4666-8666-666666666666";
const SHARED_RULE = "77777777-7777-4777-8777-777777777777";

const occ = (over: Partial<OccurrenceTransport>): OccurrenceTransport => ({
  rule_id: SHARED_RULE, kind: "expense", context: "us", position: 11, planned_date: "2026-11-08", version_no: 1, state: "confirmed", reopened: false,
  occurrence_id: "o", occurrence_count: null, name: "Plan de celular", amount_kind: "fixed", amount_minor: "6500000", amount_min_minor: null, amount_max_minor: null,
  income_type: null, certainty: null, category_id: "services", goal_id: null, link_id: "l", link_mode: "linked", linked_transaction_id: SHARED_TX,
  linked_goal_entry_id: null, effective_transaction_id: SHARED_TX, effective_goal_entry_id: null, effective_voided_at: null, unskipped_at: null,
  rule_created_at: "2026-01-01T00:00:00Z", ...over,
});
const sharedLink = { transaction_id: SHARED_TX, goal_entry_id: null, rule_id: SHARED_RULE, position: 11, planned_date: "2026-11-08", version_no: 1, mode: "linked",
  created_at: "2026-11-08T15:00:00Z", rule_name: "Plan de celular", context: "us" as const };
afterEach(() => vi.clearAllMocks());

describe("El enlace de 07·13 (componente)", () => {
  it("con N: «De la recurrencia Curso de inglés · 6 de 6», enlazado a su detalle", () => {
    render(<OccurrenceLinks links={[{ ruleId: PRIVATE_RULE, name: "Curso de inglés", position: 6, total: 6, plannedDate: "2026-11-10", chained: false }]} />);
    const link = screen.getByRole("link", { name: new RegExp(fromRule("Curso de inglés", "6 de 6")) });
    expect(link.getAttribute("href")).toBe(`/plan/recurrentes/${PRIVATE_RULE}`);
  });

  it("sin N, con la fecha prevista; y la tarjeta privada de la cadena de P6", () => {
    render(<OccurrenceLinks links={[
      { ruleId: SHARED_RULE, name: "Plan de celular", position: 11, total: null, plannedDate: "2026-11-08", chained: false },
      { ruleId: PRIVATE_RULE, name: "Plan de celular", position: 3, total: null, plannedDate: "2026-11-08", chained: true },
    ]} />);
    expect(screen.getByRole("link", { name: new RegExp(fromRule("Plan de celular", "8 nov")) })).toBeTruthy();
    expect(screen.getByText(t.privateTitle("Plan de celular"))).toBeTruthy();
    expect(screen.getByText(t.privateBody)).toBeTruthy();
  });

  it("sin vínculos, nada: el movimiento se ve igual a cualquier otro", () => {
    const { container } = render(<OccurrenceLinks links={[]} />);
    expect(container.textContent).toBe("");
  });
});

describe("La unión de la capa de servidor (sin columnas nuevas en las vistas de Actividad)", () => {
  it("Tomás, en el gasto compartido de la cadena: solo el vínculo compartido; ninguna lectura privada de Sara", async () => {
    db.occurrenceLinksOf.mockResolvedValueOnce([sharedLink]);
    db.occurrenceAt.mockResolvedValueOnce(occ({}));
    const links = await loadOccurrenceLinks(SHARED_TX, { chain: false });
    expect(links).toEqual([{ ruleId: SHARED_RULE, name: "Plan de celular", position: 11, total: null, plannedDate: "2026-11-08", chained: false }]);
    expect(db.inactivePrivateLinks).not.toHaveBeenCalled();
  });

  it("Sara, en el mismo gasto: el vínculo compartido y, solo para ella, su recurrencia privada que la sigue cumpliendo", async () => {
    db.occurrenceLinksOf.mockResolvedValueOnce([sharedLink]);
    db.inactivePrivateLinks.mockResolvedValueOnce([
      { rule_id: PRIVATE_RULE, position: 3, planned_date: "2026-11-08" },
      { rule_id: "88888888-8888-4888-8888-888888888888", position: 1, planned_date: "2026-10-01" },
    ]);
    db.occurrenceAt
      .mockResolvedValueOnce(occ({}))
      .mockResolvedValueOnce(occ({ rule_id: PRIVATE_RULE, context: "me", position: 3, link_mode: "created", linked_transaction_id: "x" }))
      // Otra cadena privada cuyo movimiento efectivo es otro gasto: no se muestra aquí.
      .mockResolvedValueOnce(occ({ rule_id: "88888888-8888-4888-8888-888888888888", context: "me", effective_transaction_id: "otro" }));
    const links = await loadOccurrenceLinks(SHARED_TX, { chain: true });
    expect(links.map((l) => [l.ruleId, l.chained])).toEqual([[SHARED_RULE, false], [PRIVATE_RULE, true]]);
    expect(db.occurrenceAt).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ ruleId: PRIVATE_RULE, context: "me" }));
  });

  it("una instancia reabierta (su movimiento se anuló) no se enlaza", async () => {
    db.occurrenceLinksOf.mockResolvedValueOnce([sharedLink]);
    db.occurrenceAt.mockResolvedValueOnce(occ({ state: "pending", reopened: true }));
    expect(await loadOccurrenceLinks(SHARED_TX, { chain: false })).toEqual([]);
  });

  it("si la lectura falla, el detalle del movimiento se ve igual, sin enlace (nunca un error en Actividad)", async () => {
    db.occurrenceLinksOf.mockRejectedValueOnce(new Error("red"));
    expect(await loadOccurrenceLinks(SHARED_TX, { chain: true })).toEqual([]);
  });
});
