// 006 PR B · T061 — capa: componentes (Vitest + RTL). El plan en la fila de Actividad (06·5g): en la línea secundaria, en el
// nombre accesible y sin segunda línea; sin plan, la fila queda como hoy.
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExpenseRow } from "@/components/ui/expense-row";
import { moneyFromPesos } from "@/domain/money";
import { SharedRow } from "@/features/shared/shared-row";
import { copy } from "@/lib/copy/es";
import { ExpensePlansProvider } from "./expense-plans";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/actividad" }));
const SARA = "11111111-1111-4111-8111-111111111111";
const tx = { id: "7d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", type: "expense" as const, amount: moneyFromPesos(70_000n), categoryId: "entertainment" as const,
  transactionDate: "2026-12-07", description: "Castillo San Felipe", status: "active" as const, version: 1, createdAt: "2026-12-07T15:00:00Z", updatedAt: "2026-12-07T15:00:00Z" };

describe("Plan en la fila de Actividad (06·5g)", () => {
  it("fila privada: «· Cartagena» en la línea secundaria y en el nombre accesible", () => {
    render(<ExpenseRow transaction={tx} href="/actividad/x" dateLabel="Hoy" plan="Cartagena" />);
    const tag = document.querySelector("[data-plan-tag]")!;
    expect(tag.textContent).toContain("Cartagena");
    expect(screen.getByRole("link").textContent).toContain(copy.outings.rowPlan("Cartagena"));
  });

  it("sin plan, no hay etiqueta", () => {
    render(<ExpenseRow transaction={tx} href="/actividad/x" dateLabel="Hoy" />);
    expect(document.querySelector("[data-plan-tag]")).toBeNull();
  });

  it("fila compartida: el plan sale del contexto que da el servidor", () => {
    const row = { id: tx.id, categoryId: "entertainment" as const, transactionDate: "2026-12-07", description: "Castillo San Felipe", amount: moneyFromPesos(70_000n),
      payerUserId: SARA, splitMode: "equal" as const, splitPercents: null, version: 1, movedFromMe: false } as unknown as Parameters<typeof SharedRow>[0]["row"];
    render(<ExpensePlansProvider byTransaction={{ [tx.id]: "Cartagena" }}>
      <SharedRow row={row} members={[{ userId: SARA, name: "Sara", joinOrder: 1, isMe: true }]} href="/actividad/x" dateLabel="Hoy" />
    </ExpensePlansProvider>);
    expect(document.querySelector("[data-plan-tag]")?.textContent).toContain("Cartagena");
    expect(screen.getByRole("link").textContent).toContain(copy.outings.rowPlan("Cartagena"));
  });
});
