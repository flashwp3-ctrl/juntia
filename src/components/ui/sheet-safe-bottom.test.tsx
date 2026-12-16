// El área segura inferior en las hojas — capa: componentes (Vitest + RTL). Regresión del PR #207, en producción (Alejandro,
// PWA del iPhone 17 Pro Max, 440 × 956, 16 dic 2026, literal: «el boton se corta en el bottom en casi todos»; captura: «Nueva
// meta» con «✓ Crear meta» contra el borde inferior). Con `viewport-fit=cover`, el contenido llega bajo el indicador de
// inicio. Las hojas que no son `bare` suman `20px + var(--sheet-safe-bottom, env(safe-area-inset-bottom))` en su área; las
// `bare` lo dejan a su contenido, y tres marcos no lo ponían: GoalSheetFrame (Nueva meta, Aportar, Retirar), OutingSheetFrame
// (planes, atajos, recurrentes) y la hoja de presupuesto. Con el teclado, la hoja pone `--sheet-safe-bottom: 0px`: el área
// segura queda debajo del teclado. jsdom no resuelve `env()`: aquí se fija la regla en las clases y la variable.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoalSheetFrame } from "@/features/goals/goal-sheet-frame";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { BudgetSheet } from "@/features/plan/budget-sheet";
import { BottomSheet } from "./bottom-sheet";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));

const SAFE = "pb-[calc(20px+var(--sheet-safe-bottom,env(safe-area-inset-bottom)))]";
type Listener = () => void;
let viewport: { height: number; offsetTop: number; scale: number; set: (height: number) => void; addEventListener: (type: string, listener: Listener) => void; removeEventListener: (type: string, listener: Listener) => void };
beforeEach(() => {
  const listeners = new Set<Listener>();
  viewport = {
    height: 956, offsetTop: 0, scale: 1,
    addEventListener: (_, listener) => { listeners.add(listener); },
    removeEventListener: (_, listener) => { listeners.delete(listener); },
    set: (height) => { viewport.height = height; act(() => { for (const listener of listeners) listener(); }); },
  };
  vi.spyOn(window, "innerHeight", "get").mockReturnValue(956);
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); Reflect.deleteProperty(window, "visualViewport"); });

const sheet = () => document.querySelector<HTMLElement>("[data-bottom-sheet]")!;
const area = () => sheet().querySelector<HTMLElement>(".overflow-y-auto")!;
/** El relleno inferior de la hoja: el del área (hojas no `bare`) o el del contenido que la llena (marcos `bare`). */
const bottomPadding = () => [area(), area().firstElementChild as HTMLElement].map((node) => node.className).join(" ");

const KEY = "33333333-3333-4333-8333-333333333333";
const frames = [
  { name: "GoalSheetFrame (Nueva meta, Aportar, Retirar)", mount: () => render(<GoalSheetFrame open title="Nueva meta" icon="piggy-bank" onClose={() => {}} phase="idle" onRetry={() => {}}><button type="submit">Crear meta</button></GoalSheetFrame>) },
  { name: "OutingSheetFrame (planes, atajos, recurrentes)", mount: () => render(<OutingSheetFrame title="Nuevo plan" onClose={() => {}} phase="idle" onRetry={() => {}}><button type="submit">Crear plan</button></OutingSheetFrame>) },
  { name: "BudgetSheet (presupuesto)", mount: () => render(<BudgetSheet open onClose={() => {}} context="me" row={null} rows={[]} month="2026-12" idempotencyKey={KEY} actions={{ create: vi.fn(), update: vi.fn(), check: vi.fn() }} onDone={() => {}} />) },
  { name: "BottomSheet sin `bare` (liquidar, crédito, patrimonio…)", mount: () => render(<BottomSheet open onOpenChange={() => {}} title="Liquidar"><button type="submit">Registrar</button></BottomSheet>) },
];

describe("El botón principal no queda bajo el indicador de inicio", () => {
  it.each(frames)("$name: sin teclado suma el área segura inferior (con un mínimo de 20 px) bajo el botón", ({ mount }) => {
    mount();
    // Con 1cbee116, los tres marcos `bare` no tenían ningún relleno inferior: el botón llegaba al borde de la pantalla.
    expect(bottomPadding()).toContain(SAFE);
    expect(sheet().style.getPropertyValue("--sheet-safe-bottom")).toBe("");
  });

  it.each(frames)("$name: con el teclado abierto no la suma (queda debajo del teclado): 20 px sobre el teclado", ({ mount }) => {
    mount();
    viewport.set(620);
    expect(bottomPadding()).toContain(SAFE);
    expect(sheet().style.getPropertyValue("--sheet-safe-bottom")).toBe("0px");
  });

  // Revisión del #210 (N6): se simulan los 768 px (matchMedia), no solo la clase.
  it.each(frames.slice(0, 3))("$name como diálogo (768 px): es el panel de §Modal y el relleno de la hoja solo rige por debajo de md", ({ mount }) => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 768px)", media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    try {
      mount();
      expect(document.querySelector("[data-bottom-sheet]")).toBeNull();
      const panel = document.querySelector<HTMLElement>("[data-modal]")!;
      expect(panel).not.toBeNull();
      expect(panel.style.getPropertyValue("--sheet-safe-bottom")).toBe("");
      // El contenido lleva el relleno con `max-md:`: desde 768 px no se aplica y manda el pb-[22px] del panel.
      const content = panel.querySelector<HTMLElement>('[class*="max-md:pb-"]')!;
      expect(content.className).toContain(`max-md:${SAFE}`);
      expect(content.className.split(/\s+/)).not.toContain(SAFE);
      expect(panel.querySelector(`[class~="${SAFE}"]`)).toBeNull();
      expect(panel.className).toContain("pb-[22px]");
    } finally { vi.unstubAllGlobals(); }
  });
});
