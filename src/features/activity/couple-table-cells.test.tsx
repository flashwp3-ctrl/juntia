// VI2 (pasada visual del 16 dic 2026) — capa: componentes (Vitest + RTL). En la tabla de escritorio de Actividad · Nosotros,
// «Pagó · reparto» y «Fecha» se partían palabra a palabra y la liquidación se leía «Liquidado · no es un8 dic gasto»
// (RESPONSIVE_SPECIFICATIONS: tabla de 5 columnas con el detalle de 400 px). jsdom no mide, así que se prueba la estructura
// que lo impide en todas las variantes de fila (gasto, liquidación, anulada, movido, pendiente y asiento de meta): cada
// celda de texto deja 16 px antes de la siguiente; lo que dice va en unidades que no se parten (y que, si no caben, bajan
// enteras o se cortan con elipsis); la fecha va en una línea; y los encabezados tampoco se parten.
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { settlementOctober25, sharedOctober2026 } from "@/domain/golden/october-2026";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import { ExpenseFundingProvider } from "@/features/expenses/goal-funding/funding-context";
import type { ExpenseFundingView } from "@/features/expenses/goal-funding/types";
import type { GoalEntryView } from "@/features/goals/types";
import { rowMode } from "@/features/shared/shared-format";
import { copy } from "@/lib/copy/es";
import type { SharedTransaction } from "@/lib/db/types";
import { ActivityFiltersProvider } from "./activity-filters";
import { CoupleActivityView, type CoupleSettlementView } from "./couple-activity-view";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => router, usePathname: () => "/actividad" }));
const idle = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() };

const members = [{ userId: "sara", name: "Sara", joinOrder: 1 as const, isMe: true }, { userId: "tomas", name: "Tomás", joinOrder: 2 as const, isMe: false }];
const expenses: SharedTransaction[] = sharedOctober2026.map((row, index) => ({ ...row, createdBy: row.payerUserId, updatedBy: null, movedFromMe: index === 1 }));
const active: CoupleSettlementView = { ...settlementOctober25, note: null, version: 1 };
const voided: CoupleSettlementView = { ...settlementOctober25, id: "settlement-voided", status: "voided", note: null, version: 2 };
const summary = { totalMinor: "284000000", count: 6, byCategory: { home: "160000000" } };
const contribution = {
  id: "7aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", goalId: "44444444-4444-4444-8444-444444444444", goalName: "Japón", kind: "contribution", memberUserId: "sara",
  amountMinor: "50000000", effectiveDate: "2026-10-22", fundingMode: "reserved", reason: null, transactionId: null, transactionDescription: null,
  voided: false, voidedReason: null, createdBy: "sara", createdAt: "2026-10-22T17:00:00.000Z",
} as unknown as GoalEntryView;
// «Pendiente»: un gasto con una solicitud de fondos viva lleva PENDIENTE DE {nombre} en la columna de «Pagó · reparto».
const pending = { goalId: contribution.goalId, goalName: "Japón", usedMinor: "0", pendingMinor: "100000", funded: false, uses: [], request: { status: "pending", memberUserId: "tomas" } } as unknown as ExpenseFundingView;

function table() {
  const { container } = render(
    <AnnotateProvider actions={idle}><ActivityFiltersProvider>
      <ExpenseFundingProvider byTransaction={{ [expenses[2].id]: pending }} people={members}>
        <CoupleActivityView expenses={expenses} settlements={[active, voided]} month="2026-10" today="2026-10-31" navigation={{ previous: null, next: null }} members={members} summary={summary} goalEntries={[contribution]} setAsideMinor="50000000" />
      </ExpenseFundingProvider>
    </ActivityFiltersProvider></AnnotateProvider>,
  );
  return container.querySelector("table")!;
}
const cellsOf = (row: Element) => [...row.querySelectorAll("td")];
const units = (cell: Element) => [...cell.querySelectorAll<HTMLElement>("[data-meta-unit]")];

describe("VI2: la tabla de Nosotros no parte ni monta el texto de sus columnas", () => {
  it("los encabezados «Pagó · reparto» y «Fecha» no se parten y dejan 16 px antes de la siguiente columna", () => {
    const headers = [...table().querySelectorAll("thead th")];
    for (const th of [headers[1], headers[2]]) {
      expect(th.className).toContain("whitespace-nowrap");
      expect(th.className).toContain("pr-4");
    }
  });

  it("en todas las variantes de fila, cada celda de texto tiene relleno a la derecha y la fecha va en una línea", () => {
    const rows = [...table().querySelectorAll("tbody tr")];
    // 6 gastos (uno movido y uno pendiente), 2 liquidaciones (una anulada) y 1 aporte.
    expect(rows).toHaveLength(9);
    for (const row of rows) {
      const [, meta, date, amount] = cellsOf(row);
      expect(meta.className).toContain("pr-4");
      expect(date.className).toContain("pr-4");
      expect(date.className).toContain("whitespace-nowrap");
      expect(amount.className).toContain("pr-3");
      expect(amount.className).toContain("whitespace-nowrap");
      // Lo que dice «Pagó · reparto» va entero en unidades que no se parten.
      expect(units(meta).length).toBeGreaterThan(0);
      for (const unit of units(meta)) {
        expect(unit.className).toContain("whitespace-nowrap");
        expect(unit.className).toContain("truncate");
      }
      expect(meta.querySelector("[data-meta-units]")?.className).toContain("flex-wrap");
    }
  });

  it("liquidación: «Liquidado · no es un gasto» es una sola unidad, separada de la fecha", () => {
    const row = table().querySelector(`tbody tr:has([data-settlement-id="${active.id}"])`)!;
    const [, meta, date] = cellsOf(row);
    expect(units(meta).map((unit) => unit.textContent)).toEqual([copy.shared.row.settlement]);
    expect(date.textContent).toBe("25 oct");
  });

  it("liquidación anulada: «Anulada» es otra unidad, que baja entera si no cabe", () => {
    const row = table().querySelector(`tbody tr:has([data-settlement-id="${voided.id}"])`)!;
    expect(units(cellsOf(row)[1]).map((unit) => unit.textContent)).toEqual([copy.shared.row.settlement, `· ${copy.balance.settlements.voided}`]);
  });

  it("gasto movido desde Yo: «· movido desde Yo» es su propia unidad", () => {
    const row = table().querySelector(`tbody tr:has([data-transaction-id="${expenses[1].id}"])`)!;
    const payer = members.find((member) => member.userId === expenses[1].payerUserId)!.name;
    expect(units(cellsOf(row)[1]).map((unit) => unit.textContent)).toEqual([copy.shared.row.table(payer, rowMode(expenses[1])), `· ${copy.move.movedFromMe}`]);
  });

  // Guarda de comportamiento existente: PENDIENTE ya iba fuera de las unidades antes de VI2; la prueba no detecta el cambio.
  it("gasto pendiente (guarda): la marca PENDIENTE va en su propia línea, sin partirse", () => {
    const row = table().querySelector(`tbody tr:has([data-transaction-id="${expenses[2].id}"])`)!;
    const badge = cellsOf(row)[1].querySelector<HTMLElement>("[data-confirmation=pending]")!;
    expect(badge.className).toContain("whitespace-nowrap");
    expect(badge.closest("[data-meta-units]")).toBeNull();
  });

  it("asiento de meta: las mismas celdas que los gastos", () => {
    const row = table().querySelector(`tbody tr[data-entry-id="${contribution.id}"]`)!;
    const [, meta, date] = cellsOf(row);
    expect(units(meta).map((unit) => unit.textContent)).toEqual([copy.activity.table.goalContribution("Sara")]);
    expect(date.className).toContain("whitespace-nowrap");
  });

  // Pre-revisión del gestor (M2): el retiro y el uso llevan texto libre (la meta, el motivo, la descripción). Va partido por
  // « · » en unidades: el nombre de la persona queda fijo y el texto libre se parte dentro de sus 14rem, sin cortarse.
  it("retiro con un motivo largo y uso con su descripción: el texto libre va entero, en unidades que se parten", () => {
    const reason = "Adelanto del pasaje de Tomás porque la aerolínea cambió la fecha del vuelo de regreso";
    const withdrawal = { ...contribution, id: "7bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", kind: "withdrawal", memberUserId: "tomas", fundingMode: null, reason, createdBy: "tomas" } as unknown as GoalEntryView;
    const usage = { ...contribution, id: "7ccccccc-cccc-4ccc-8ccc-cccccccccccc", kind: "usage", fundingMode: null, transactionId: expenses[0].id, transactionDescription: "Mercado de la semana con lo del asado" } as unknown as GoalEntryView;
    const { container } = render(
      <AnnotateProvider actions={idle}><ActivityFiltersProvider>
        <CoupleActivityView expenses={expenses} settlements={[]} month="2026-10" today="2026-10-31" navigation={{ previous: null, next: null }} members={members} summary={summary} goalEntries={[withdrawal, usage]} setAsideMinor="50000000" />
      </ActivityFiltersProvider></AnnotateProvider>,
    );
    const metaOf = (id: string) => cellsOf(container.querySelector(`tbody tr[data-entry-id="${id}"]`)!)[1];

    const retiro = units(metaOf(withdrawal.id));
    expect(retiro.map((unit) => unit.textContent)).toEqual(["Japón", `· ${reason}`, "· Tomás"]);
    expect(retiro.map((unit) => unit.hasAttribute("data-meta-free"))).toEqual([true, true, false]);
    for (const unit of retiro.filter((u) => u.hasAttribute("data-meta-free"))) {
      expect(unit.className).toContain("[overflow-wrap:anywhere]");
      expect(unit.className).toContain("whitespace-normal");
      expect(unit.className).not.toContain("truncate");
    }
    expect(retiro[2].className).toContain("whitespace-nowrap");

    const uso = units(metaOf(usage.id));
    expect(uso.map((unit) => unit.textContent)).toEqual([copy.goalExpense.detail.rowMeta("Sara", "x").split(" · ")[0], "· Mercado de la semana con lo del asado"]);
    expect(uso.map((unit) => unit.hasAttribute("data-meta-free"))).toEqual([false, true]);
  });
});
