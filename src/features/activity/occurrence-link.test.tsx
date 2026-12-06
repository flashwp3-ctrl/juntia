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
const db = vi.hoisted(() => ({ occurrenceLinksOf: vi.fn(), inactivePrivateLinks: vi.fn(), occurrenceAt: vi.fn(), occurrencesBetween: vi.fn() }));
vi.mock("@/lib/db/recurrences", () => db);
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));

const { OccurrenceLinks } = await import("./occurrence-link");
const { CHAIN_CONCURRENCY, loadOccurrenceLinks } = await import("./occurrence-link-load");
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
afterEach(() => vi.resetAllMocks());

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

const RESTORED_ANY = "aaaaaaaa-0000-4000-8000-0000000000ff";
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
      { link_id: "a", created_at: "2026-11-08T15:00:00Z", rule_id: PRIVATE_RULE, position: 3, planned_date: "2026-11-08" },
      { link_id: "b", created_at: "2026-10-01T15:00:00Z", rule_id: "88888888-8888-4888-8888-888888888888", position: 1, planned_date: "2026-10-01" },
    ]);
    db.occurrenceAt.mockResolvedValueOnce(occ({}));
    db.occurrencesBetween.mockImplementation(async (_c: unknown, i: { ruleId: string }) => i.ruleId === PRIVATE_RULE
      ? [occ({ rule_id: PRIVATE_RULE, context: "me", position: 3, link_mode: "created", linked_transaction_id: "x" })]
      // Otra cadena privada cuyo movimiento efectivo es otro gasto: no se muestra aquí.
      : [occ({ rule_id: "88888888-8888-4888-8888-888888888888", context: "me", position: 1, effective_transaction_id: "otro" })]);
    const links = await loadOccurrenceLinks(SHARED_TX, { chain: "moved" });
    expect(links.map((l) => [l.ruleId, l.chained])).toEqual([[SHARED_RULE, false], [PRIVATE_RULE, true]]);
    expect(db.occurrencesBetween).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ ruleId: PRIVATE_RULE, context: "me", from: "2026-11-08", to: "2026-11-08" }));
  });

  it("una instancia reabierta (su movimiento se anuló) no se enlaza", async () => {
    db.occurrenceLinksOf.mockResolvedValueOnce([sharedLink]);
    db.occurrenceAt.mockResolvedValueOnce(occ({ state: "pending", reopened: true }));
    expect(await loadOccurrenceLinks(SHARED_TX, { chain: false })).toEqual([]);
  });

  // F155-2 (ronda 1): con más de 20 vínculos privados inactivos, el que cumple este gasto no se pierde. F155-6 (ronda 2): sin una
  // lectura por vínculo; las instancias se leen una vez por regla, en el rango de fechas de sus candidatos.
  it("F155-2 y F155-6: el vínculo 25 se encuentra con una lectura por regla, no 25", async () => {
    db.occurrenceLinksOf.mockResolvedValueOnce([]);
    const many = [...Array(25).keys()].map((n) => ({ link_id: `l${n}`, created_at: `2026-11-${String(n + 1).padStart(2, "0")}T00:00:00Z`, rule_id: PRIVATE_RULE,
      position: n + 1, planned_date: `2026-${String(Math.floor(n / 28) + 10).padStart(2, "0")}-${String((n % 28) + 1).padStart(2, "0")}` }));
    db.inactivePrivateLinks.mockResolvedValueOnce(many);
    db.occurrencesBetween.mockResolvedValueOnce(many.map((m) => occ({ rule_id: PRIVATE_RULE, context: "me", position: m.position, planned_date: m.planned_date,
      effective_transaction_id: m.position === 25 ? SHARED_TX : `otro-${m.position}` })));
    const links = await loadOccurrenceLinks(SHARED_TX, { chain: "moved" });
    expect(links.map((l) => [l.position, l.chained])).toEqual([[25, true]]);
    expect(db.occurrencesBetween).toHaveBeenCalledTimes(1);
    expect(db.occurrencesBetween).toHaveBeenCalledWith(expect.anything(), { from: "2026-10-01", to: "2026-10-25", context: "me", ruleId: PRIVATE_RULE });
    expect(db.occurrenceAt).not.toHaveBeenCalled();
  });

  // F155-6: el número de lecturas de la cadena depende de las reglas, no del historial; y como mucho CHAIN_CONCURRENCY a la vez.
  it.each([25, 250])("F155-6: %i vínculos en 5 reglas cuestan 5 lecturas, con la concurrencia acotada", async (n) => {
    db.occurrenceLinksOf.mockResolvedValueOnce([]);
    const rules = [...Array(5).keys()].map((r) => `9999999${r}-9999-4999-8999-999999999999`);
    db.inactivePrivateLinks.mockResolvedValueOnce([...Array(n).keys()].map((k) => ({ link_id: `l${k}`, created_at: "2026-11-01T00:00:00Z",
      rule_id: rules[k % 5]!, position: k + 1, planned_date: "2026-11-01" })));
    let inFlight = 0;
    let peak = 0;
    db.occurrencesBetween.mockImplementation(async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return [];
    });
    expect(await loadOccurrenceLinks(RESTORED_ANY, { chain: "restored" })).toEqual([]);
    expect(db.occurrencesBetween).toHaveBeenCalledTimes(5);
    expect(db.occurrenceAt).not.toHaveBeenCalled();
    expect(peak).toBeLessThanOrEqual(CHAIN_CONCURRENCY);
  });

  // F155-6: un gasto corriente sin vínculo directo, sin historial privado inactivo, no lee ninguna instancia.
  it("F155-6: sin vínculos privados inactivos, ninguna lectura de instancias", async () => {
    db.occurrenceLinksOf.mockResolvedValueOnce([]);
    db.inactivePrivateLinks.mockResolvedValueOnce([]);
    expect(await loadOccurrenceLinks(RESTORED_ANY, { chain: "restored" })).toEqual([]);
    expect(db.occurrencesBetween).not.toHaveBeenCalled();
    expect(db.occurrenceAt).not.toHaveBeenCalled();
  });

  // F155-3 (FR-018a): confirmar (privado original) → Mover a Pareja (compartido) → Deshacer Mover a Pareja (privado NUEVO, con
  // restored_from_transaction_id; undo_reclassify_to_shared, 20261106000400_shared_money_functions.sql:241) → anular (ninguno).
  it("F155-3: la cadena completa enlaza cada nodo a su instancia y la tarjeta de «movido» solo en el compartido", async () => {
    const ORIGINAL = "aaaaaaaa-0000-4000-8000-000000000001";
    const RESTORED = "aaaaaaaa-0000-4000-8000-000000000002";
    const privateLink = { ...sharedLink, transaction_id: ORIGINAL, rule_id: PRIVATE_RULE, position: 3, mode: "created", rule_name: "Arriendo", context: "me" as const };
    const inactive = [{ link_id: "l1", created_at: "2026-11-08T15:00:00Z", rule_id: PRIVATE_RULE, position: 3, planned_date: "2026-11-08" }];
    const mine = (over: Partial<OccurrenceTransport>) => occ({ rule_id: PRIVATE_RULE, context: "me", position: 3, name: "Arriendo", link_mode: "created", linked_transaction_id: ORIGINAL, ...over });

    // 1) Recién confirmado: el privado original tiene su vínculo directo y no se busca ninguna cadena.
    db.occurrenceLinksOf.mockResolvedValueOnce([privateLink]);
    db.occurrenceAt.mockResolvedValueOnce(mine({ effective_transaction_id: ORIGINAL }));
    expect((await loadOccurrenceLinks(ORIGINAL, { chain: "restored" })).map((l) => [l.ruleId, l.chained])).toEqual([[PRIVATE_RULE, false]]);
    expect(db.inactivePrivateLinks).not.toHaveBeenCalled();

    // 2) Movido a la pareja: en el compartido, la autora ve la tarjeta privada.
    db.occurrenceLinksOf.mockResolvedValueOnce([]);
    db.inactivePrivateLinks.mockResolvedValueOnce(inactive);
    db.occurrencesBetween.mockResolvedValueOnce([mine({ effective_transaction_id: SHARED_TX })]);
    expect((await loadOccurrenceLinks(SHARED_TX, { chain: "moved" })).map((l) => [l.ruleId, l.chained])).toEqual([[PRIVATE_RULE, true]]);

    // 3) Deshecho el movimiento: el privado restaurado (otro id, sin vínculo directo) se enlaza como un vínculo propio, sin la
    //    tarjeta de «movido a la pareja».
    db.occurrenceLinksOf.mockResolvedValueOnce([]);
    db.inactivePrivateLinks.mockResolvedValueOnce(inactive);
    db.occurrencesBetween.mockResolvedValueOnce([mine({ effective_transaction_id: RESTORED })]);
    const restored = await loadOccurrenceLinks(RESTORED, { chain: "restored" });
    expect(restored).toEqual([{ ruleId: PRIVATE_RULE, name: "Arriendo", position: 3, total: null, plannedDate: "2026-11-08", chained: false }]);
    render(<OccurrenceLinks links={restored} />);
    expect(screen.getByRole("link", { name: new RegExp(fromRule("Arriendo", "8 nov")) })).toBeTruthy();
    expect(screen.queryByText(t.privateBody)).toBeNull();

    // 4) Anulado el restaurado: la instancia vuelve a por confirmar y nada se enlaza.
    db.occurrenceLinksOf.mockResolvedValueOnce([]);
    db.inactivePrivateLinks.mockResolvedValueOnce(inactive);
    db.occurrencesBetween.mockResolvedValueOnce([mine({ state: "pending", reopened: true, effective_transaction_id: RESTORED, effective_voided_at: "2026-11-09T00:00:00Z" })]);
    expect(await loadOccurrenceLinks(RESTORED, { chain: "restored" })).toEqual([]);
  });

  it("si la lectura falla, el detalle del movimiento se ve igual, sin enlace (nunca un error en Actividad)", async () => {
    db.occurrenceLinksOf.mockRejectedValueOnce(new Error("red"));
    expect(await loadOccurrenceLinks(SHARED_TX, { chain: "moved" })).toEqual([]);
  });
});
