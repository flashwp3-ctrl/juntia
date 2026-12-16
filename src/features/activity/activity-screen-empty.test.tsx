// Vacíos añadidos (pasada visual del 16 dic 2026; decisión de los fundadores, «Inclúyelos también») — capa: componentes (Vitest + RTL).
// Con Actividad vacía a 1440 no hay nada que elegir: el panel «Elige un movimiento» no se muestra y el vacío ocupa las dos
// columnas. jsdom no evalúa `:has()`, así que se prueba la estructura de la que depende: la marca `data-activity-empty`
// solo en el vacío real (Yo y Nosotros), dentro de la columna de la lista (`peer/list`, que ocupa las dos columnas con ella),
// y el panel que se oculta con esa marca; con movimientos, la marca no está y el panel sigue como hoy.
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { saraPrivateOctober2026, sharedOctober2026 } from "@/domain/golden/october-2026";
import { ContextProvider } from "@/components/shell/context-selector";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import type { SharedTransaction } from "@/lib/db/types";
import { ActivityFiltersProvider } from "./activity-filters";
import { ActivityScreen } from "./activity-screen";
import { copy } from "@/lib/copy/es";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/actividad" }));
const idle = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() };
const members = [{ userId: "sara", name: "Sara", joinOrder: 1 as const, isMe: true }, { userId: "tomas", name: "Tomás", joinOrder: 2 as const, isMe: false }];
const navigation = { previous: null, next: null };
const emptySummary = { totalMinor: "0", count: 0, byCategory: {} };
const expenses: SharedTransaction[] = sharedOctober2026.map((row) => ({ ...row, createdBy: row.payerUserId, updatedBy: null, movedFromMe: false }));

function screenOf(props: Partial<Parameters<typeof ActivityScreen>[0]>) {
  // El contexto elegido en el cliente coincide con el del servidor, como al llegar a la pantalla.
  window.localStorage.setItem("juntia:context", props.server ?? "me");
  const { container } = render(
    <ContextProvider><AnnotateProvider actions={idle}><ActivityFiltersProvider>
      <ActivityScreen server="me" today="2026-10-31" listMonth="2026-10" data={null} {...props} />
    </ActivityFiltersProvider></AnnotateProvider></ContextProvider>,
  );
  const aside = container.querySelector<HTMLElement>("aside")!;
  const list = aside.previousElementSibling as HTMLElement;
  return { container, aside, list };
}

describe("vacíos añadidos (Inclúyelos también): Actividad vacía no ofrece «Elige un movimiento»", () => {
  it("Yo, mes vacío: la marca del vacío está en la columna de la lista, que ocupa las dos columnas, y el panel se oculta", () => {
    const { list, aside } = screenOf({ server: "me", data: { ok: true, value: { rows: [], month: "2026-10", navigation } } });
    expect(list.querySelector("[data-activity-empty]")).toBeTruthy();
    expect(list.className).toContain("peer/list");
    expect(list.className).toContain("has-[[data-activity-empty]]:col-span-2");
    expect(aside.className).toContain("peer-has-[[data-activity-empty]]/list:hidden");
  });

  it("Nosotros, mes vacío: igual", () => {
    const { list, aside } = screenOf({ server: "us", couple: { data: { ok: true, value: { expenses: [], settlements: [], summary: emptySummary, month: "2026-10", navigation } }, members } });
    expect(list.querySelector("[data-activity-empty]")).toBeTruthy();
    expect(aside.className).toContain("peer-has-[[data-activity-empty]]/list:hidden");
  });

  // Guarda de comportamiento existente (pasa también sin el cambio): con movimientos, nada cambia.
  it("guarda · con movimientos y ninguno elegido, no hay marca: el panel «Elige un movimiento» sigue como hoy", () => {
    const me = screenOf({ server: "me", data: { ok: true, value: { rows: [...saraPrivateOctober2026], month: "2026-10", navigation } } });
    expect(me.container.querySelector("[data-activity-empty]")).toBeNull();
    expect(me.aside.textContent).not.toBe("");
  });

  it("guarda · Nosotros con movimientos: tampoco hay marca", () => {
    const { container } = screenOf({ server: "us", couple: { data: { ok: true, value: { expenses, settlements: [], summary: { totalMinor: "284000000", count: 6, byCategory: {} }, month: "2026-10", navigation } }, members } });
    expect(container.querySelector("[data-activity-empty]")).toBeNull();
  });

  // Revisión temprana del PR #208: el panel de detalle solo desaparece con el mes vacío. Con movimientos sigue, haya o no
  // uno elegido, y con un detalle abierto nunca se oculta ni la lista le quita su columna.
  const hidden = "peer-has-[[data-activity-empty]]/list:hidden";
  const meData = (rows: typeof saraPrivateOctober2026) => ({ ok: true as const, value: { rows: [...rows], month: "2026-10", navigation } });

  it("guarda · Yo con movimientos y ninguno elegido: el panel dice «Elige un movimiento» y la lista no ocupa las dos columnas", () => {
    const { aside, list } = screenOf({ server: "me", data: meData(saraPrivateOctober2026) });
    expect(list.querySelector("[data-activity-empty]")).toBeNull();
    expect(aside.textContent).toContain(copy.detail.pick.title);
    expect(list.className).not.toMatch(/(^|\s)col-span-2/);
  });

  it("Yo con un movimiento elegido: el panel muestra su detalle y no lleva la clase que lo oculta", () => {
    const row = saraPrivateOctober2026[0];
    const { aside, list } = screenOf({ server: "me", data: meData(saraPrivateOctober2026), selectedId: row.id, detail: <p>detalle de {row.id}</p> });
    expect(aside.textContent).toBe(`detalle de ${row.id}`);
    expect(aside.className).not.toContain(hidden);
    expect(list.className).not.toContain("col-span-2");
  });

  it("Nosotros con un movimiento elegido: igual", () => {
    const { aside } = screenOf({ server: "us", couple: { data: { ok: true, value: { expenses, settlements: [], summary: { totalMinor: "284000000", count: 6, byCategory: {} }, month: "2026-10", navigation } }, members }, selectedId: expenses[0].id, detail: <p>detalle</p> });
    expect(aside.textContent).toBe("detalle");
    expect(aside.className).not.toContain(hidden);
  });

  it("un detalle abierto con el mes vacío (enlace a un movimiento de otro mes): el panel no se oculta y la lista no ocupa su columna", () => {
    const { aside, list } = screenOf({ server: "me", data: meData([]), selectedId: "otro-mes", detail: <p>detalle</p> });
    expect(list.querySelector("[data-activity-empty]")).toBeTruthy();
    expect(aside.textContent).toBe("detalle");
    expect(aside.className).not.toContain(hidden);
    expect(list.className).not.toContain("col-span-2");
  });
});
