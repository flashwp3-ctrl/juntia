// VI3 (pasada visual del 16 dic 2026) — capa: componentes (Vitest + RTL). Balance vacío era una tarjeta con un ícono suelto
// de 24 px y sin acción, y decía tres veces que no había gastos (la tarjeta, «Desglose» y «Liquidaciones»). Ahora es el
// estado vacío de Inicio y Actividad (handoff: ficha de 88 y texto útil; COMPONENT_SPECIFICATIONS §SharedBalance, «sin
// gastos compartidos (vacío con explicación)»), con una sola acción. El copy es el que ya existía.
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { computeBalance } from "@/domain/balances";
import { beforeSettlement, settlementOctober25, sharedOctober2026 } from "@/domain/golden/october-2026";
import { moneyFromPesos } from "@/domain/money";
import type { SharedTransaction } from "@/lib/db/types";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import { copy } from "@/lib/copy/es";
import { BalanceScreen } from "./balance-screen";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => router, usePathname: () => "/balance" }));
const idle = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() };
const members = [{ userId: "sara", name: "Sara", joinOrder: 1 as const, isMe: true }, { userId: "tomas", name: "Tomás", joinOrder: 2 as const, isMe: false }];

describe("VI3: Balance sin ningún gasto compartido", () => {
  it("un solo estado vacío, con la ficha de 88, su explicación y «Anotar el primero»; sin desglose ni liquidaciones vacíos", () => {
    const data = { balance: computeBalance([], [], members), month: "2026-10", navigation: { previous: null, next: null }, expenses: [], totalMinor: "0", settlements: [] };
    const { container } = render(<AnnotateProvider actions={idle}><BalanceScreen data={data} members={members} today="2026-10-31" /></AnnotateProvider>);
    const state = container.querySelector<HTMLElement>("[data-provisional-state]")!;
    expect(state.querySelector("[data-state-chip]")?.className).toContain("size-[88px]");
    expect(screen.getByRole("heading", { name: copy.balance.empty.title })).toBeTruthy();
    expect(screen.getByText(copy.balance.empty.description)).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: copy.couple.home.empty.action })).toBeTruthy();
    // Lo dice una vez: ni «Desglose de octubre» con su «no hay gastos», ni «Liquidaciones de octubre» con su «no registraron».
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(screen.queryByText(copy.balance.breakdown.empty("octubre"))).toBeNull();
    expect(screen.queryByText(copy.balance.settlements.empty("octubre"))).toBeNull();
    expect(container.querySelector("[data-shared-balance]")).toBeNull();
  });
});

// Revisión temprana del PR #208: el vacío es «sin ningún gasto compartido ni liquidación», no «saldo neto en cero». Si la
// pareja tiene gastos que se compensan, o ya liquidó todo, Balance dice «Al día», con sus barras, y no el vacío.
describe("VI3: Balance al día no se confunde con Balance vacío", () => {
  const navigation = { previous: null, next: null };
  const screenWith = (data: Parameters<typeof BalanceScreen>[0]["data"]) =>
    render(<AnnotateProvider actions={idle}><BalanceScreen data={data} members={members} today="2026-10-31" /></AnnotateProvider>);
  const expectSettledNotEmpty = (container: HTMLElement) => {
    expect(container.querySelector("[data-provisional-state]")).toBeNull();
    expect(screen.queryByRole("heading", { name: copy.balance.empty.title })).toBeNull();
    expect(container.querySelector("[data-shared-balance]")).toBeTruthy();
    expect(screen.getByRole("heading", { name: copy.balance.settled })).toBeTruthy();
  };

  it("dos gastos del mes que se compensan (neto cero): «Al día», con el desglose del mes", () => {
    const half = (payer: string, index: number): SharedTransaction => ({
      ...sharedOctober2026[index], id: `compensa-${index}`, payerUserId: payer, amount: moneyFromPesos(100000n), splitMode: "equal", splitPercents: null,
      allocations: [{ userId: "sara", amount: moneyFromPesos(50000n) }, { userId: "tomas", amount: moneyFromPesos(50000n) }],
      createdBy: payer, updatedBy: null, movedFromMe: false,
    });
    const expenses = [half("sara", 0), half("tomas", 1)];
    const balance = computeBalance(expenses, [], members);
    expect(balance.every((row) => row.net.amountMinor === 0n)).toBe(true);
    const { container } = screenWith({ balance, month: "2026-10", navigation, expenses, totalMinor: "20000000", settlements: [] });
    expectSettledNotEmpty(container);
    expect(screen.getByRole("table", { name: copy.balance.breakdown.caption("octubre") })).toBeTruthy();
  });

  it("todo liquidado en meses anteriores y este mes sin nada: el saldo acumulado sigue «Al día», no el vacío", () => {
    const balance = computeBalance(beforeSettlement.expenses, [{ ...settlementOctober25, amount: moneyFromPesos(429900n) }], members);
    expect(balance.every((row) => row.net.amountMinor === 0n)).toBe(true);
    const { container } = screenWith({ balance, month: "2026-11", navigation, expenses: [], totalMinor: null, settlements: [] });
    expectSettledNotEmpty(container);
  });
});

// Pre-revisión del gestor (M1): todo anulado deja el saldo en cero, pero esos meses siguen en el historial (F60-1, Q11).
// Si hay un mes al que ir, Balance no muestra el vacío: se queda como estaba, con las flechas para llegar a ese mes.
describe("VI3: con historial navegable no hay vacío", () => {
  it("diciembre sin nada y octubre con un gasto y su liquidación anulados: las flechas llevan a octubre", () => {
    const data = { balance: computeBalance([], [], members), month: "2026-12", navigation: { previous: "2026-10", next: null }, expenses: [], totalMinor: null, settlements: [] };
    const { container } = render(<AnnotateProvider actions={idle}><BalanceScreen data={data} members={members} today="2026-12-20" /></AnnotateProvider>);
    expect(container.querySelector("[data-provisional-state]")).toBeNull();
    const previous = container.querySelector<HTMLAnchorElement>('a[href="/balance?mes=2026-10#desglose"]');
    expect(previous).toBeTruthy();
  });
});
