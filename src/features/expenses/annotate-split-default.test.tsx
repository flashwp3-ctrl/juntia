// B1 de la auditoría de UX del 15 dic 2026 — capa: componentes (Vitest + RTL).
// Decisión de los fundadores del 15 de diciembre de 2026, literal «50/50, quien anota»: un gasto nuevo en Nosotros
// arranca siempre en 50/50, con los dos participantes y quien anota como pagador, sin heredar el último reparto; una
// edición conserva el suyo. El resumen de pagador y reparto vive en el pie fijo, sobre Guardar, para que se vea antes de
// guardar con el teclado abierto (390 × 844). La posición en píxeles no se puede medir en jsdom: aquí se fija que el
// resumen está dentro del pie (`data-sheet-dock`); la comprobación en el iPhone va en la lista del PR.
import { configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { AnnotateProvider, useAnnotate } from "./annotate-provider";
import type { ExpenseActions } from "./types";
import type { CoupleForSheet, SavedShared, SharedActions } from "./shared-types";

configure({ asyncUtilTimeout: 5000 });
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => router, usePathname: () => "/" }));

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
// Antes de B1 la hoja recibía el último reparto de esta persona (`last`, leído por el layout); ya no existe. Que guardar
// un 70/30 no cambie la apertura siguiente lo fija annotate-shared.test.tsx.
const couple: CoupleForSheet = {
  members: [{ userId: SARA, name: "Sara", joinOrder: 1, isMe: true }, { userId: TOMAS, name: "Tomás", joinOrder: 2, isMe: false }],
};
const saved: SavedShared = {
  id: "9d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", categoryId: "restaurants", transactionDate: "2026-10-18", description: "Cena",
  amountMinor: "24000000", payerUserId: TOMAS, splitMode: "percent", splitPercents: [70, 30], parts: { [SARA]: "16800000", [TOMAS]: "7200000" },
  version: 3, createdBy: TOMAS, updatedBy: null, updatedAt: "2026-10-18T15:00:00.000Z", movedFromMe: false,
};
const noPrivate: ExpenseActions = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() };
const shared: SharedActions = {
  create: vi.fn(), update: vi.fn(), voidShared: vi.fn(), check: vi.fn(async () => ({ state: "not_found" as const })),
};

function Page() {
  const { openFrom, openEditShared } = useAnnotate();
  return (
    <>
      <button type="button" onClick={(event) => openFrom(event.currentTarget)}>{copy.nav.annotate}</button>
      <button type="button" onClick={(event) => openEditShared(saved, event.currentTarget, () => {})}>{copy.detail.edit}</button>
    </>
  );
}

function setup() {
  const user = userEvent.setup();
  render(<AnnotateProvider actions={noPrivate} sharedActions={shared} couple={couple} context="us" today="2026-11-05"><Page /></AnnotateProvider>);
  return { user };
}
const summary = () => screen.getByRole("button", { name: new RegExp(`^${copy.shared.summary.open}`) });

afterEach(() => { Object.values(router).forEach((fn) => fn.mockClear()); });

describe("B1, «50/50, quien anota» (fundadores, 15 dic 2026)", () => {
  it("un gasto nuevo en Nosotros arranca en 50/50 con los dos y quien anota como pagador", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: copy.nav.annotate }));
    await screen.findByRole("dialog", { name: copy.annotate.title.expense });
    const text = summary().textContent ?? "";
    expect(text).toContain(copy.shared.summary.paid("Sara", copy.shared.mode.equal));
    expect(text).toContain(copy.shared.summary.both("Sara", "Tomás"));
    expect(text).not.toContain("Pagó Tomás");
    expect(text).not.toContain("55/45");
  });

  it("el resumen de pagador y reparto va en el pie fijo, antes que Guardar", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: copy.nav.annotate }));
    await screen.findByRole("dialog", { name: copy.annotate.title.expense });
    const dock = summary().closest("[data-sheet-dock]");
    expect(dock).not.toBeNull();
    const save = screen.getByRole("button", { name: /^Guardar/ });
    expect(dock!.contains(save)).toBe(true);
    // El resumen precede a Guardar en el orden del documento (y del foco).
    expect(summary().compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // M4 (pre-revisión del gestor, 16 dic 2026; corrección de GPT): con el teclado abierto o el texto ampliado, el resumen se
  // compacta sin ocultar el reparto. Qué queda a la vista en cada caso lo fija split-summary-compact.test.tsx; aquí, que la hoja
  // real lo usa dentro del pie. El alto medido va en el PR.
  it("con el teclado abierto o el texto ampliado, el resumen se compacta sin ocultar el reparto", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: copy.nav.annotate }));
    await screen.findByRole("dialog", { name: copy.annotate.title.expense });
    const row = summary();
    expect(row.className).toContain("in-data-[keyboard]:min-h-[44px]");
    expect(row.className).toContain("@max-[16rem]/dock:min-h-[44px]");
    expect(row.closest("[data-sheet-dock]")!.className).toContain("@container/dock");
    const second = screen.getByText(copy.shared.summary.both("Sara", "Tomás"), { exact: false });
    expect(second.className).toContain("in-data-[keyboard]:inline");
    expect(second.className).not.toContain("sr-only");
    expect(second.className).not.toMatch(/\bhidden\b/);
    expect(row.textContent).toContain(copy.shared.summary.both("Sara", "Tomás"));
  });

  // Opción (a) del gestor (16 dic 2026): con el texto ampliado el pie deja de ser fijo y va al final del contenido. El criterio
  // es una consulta de contenedor en rem sobre el formulario (menos de 16rem de ancho): jsdom no la evalúa, así que aquí se
  // fijan las dos posiciones en las clases; las medidas a 375 × 667 van en el PR.
  it("el pie es fijo con la letra al 100 % y va en el flujo con el texto ampliado, con el resumen antes de Guardar", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: copy.nav.annotate }));
    await screen.findByRole("dialog", { name: copy.annotate.title.expense });
    const dock = summary().closest<HTMLElement>("[data-sheet-dock]")!;
    expect(dock.className).toMatch(/(^|\s)max-md:sticky(\s|$)/);
    expect(dock.className).toContain("@max-[16rem]/annotate:!static");
    // El contenedor de la consulta es el formulario de la hoja, que contiene el pie.
    const form = dock.closest("form")!;
    expect(form.className).toContain("@container/annotate");
    // En el flujo, Guardar es lo último del formulario: se llega desplazándose, después del resumen.
    const save = screen.getByRole("button", { name: /^Guardar/ });
    expect(summary().compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("una edición conserva su propio reparto: «Pagó Tomás · 70/30»", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: copy.detail.edit }));
    await screen.findByRole("dialog", { name: copy.annotate.editTitle.expense });
    const text = summary().textContent ?? "";
    expect(text).toContain(copy.shared.summary.paid("Tomás", copy.shared.mode.percentOf([70, 30])));
    expect(text).not.toContain(copy.shared.summary.paid("Sara", copy.shared.mode.equal));
  });
});
