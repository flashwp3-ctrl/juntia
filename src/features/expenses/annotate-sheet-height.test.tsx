// Anotar: el alto de la hoja al cambiar de contexto y de vista — capa: componentes (Vitest + RTL). Regresión del PR #207, en
// producción (Alejandro, PWA del iPhone 17 Pro Max, 16 dic 2026, literal): «brica la primera vez q aparece y despues lo q
// pasa si cambio a tu queda el espacio ocupado en blanco» y, con «Cómo se pagó», «es como si se cerrara la modal y abriera
// la otra». Con 1cbee116, `holdKey={view}` retenía el alto que ganaba Nosotros (el resumen del reparto en el pie, B1) y la
// hoja se desplazaba entera en lugar de interpolar su alto. jsdom no hace layout: el alto del área de la hoja se calcula del
// contenido (Solo tú 600 px, Nosotros 674 con el resumen, «Cómo se pagó» 300) y `animate` de Motion se registra.
import { act, configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { AnnotateProvider, useAnnotate } from "./annotate-provider";
import type { ExpenseActions } from "./types";
import type { CoupleForSheet, SharedActions } from "./shared-types";
import type { FundingGoal, GoalFundingActions } from "./goal-funding/types";

configure({ asyncUtilTimeout: 5000 });
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/" }));
type Options = { onUpdate?: (value: number) => void; onComplete?: () => void };
const state = vi.hoisted(() => ({ heights: [] as { from: number; to: number; options: Options }[] }));
vi.mock("motion/react", async (original) => {
  const actual = await original<typeof import("motion/react")>();
  return {
    ...actual,
    animate: (value: unknown, to: unknown, options: Options = {}) => {
      if (typeof value === "number") state.heights.push({ from: value, to: to as number, options });
      return { stop: () => {} };
    },
  };
});

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const couple: CoupleForSheet = { members: [{ userId: SARA, name: "Sara", joinOrder: 1, isMe: true }, { userId: TOMAS, name: "Tomás", joinOrder: 2, isMe: false }] };
const bike: FundingGoal = {
  id: "55555555-5555-4555-8555-555555555555", name: "Bicicleta de ruta", goalType: "other", status: "active", version: 2, balanceMinor: "105000000", targetMinor: "300000000", progressPercent: 35,
  members: [{ userId: SARA, availableMinor: "105000000" }],
};
const never = () => new Promise<never>(() => {});
const actions = { create: never, update: never, voidTransaction: never } as unknown as ExpenseActions;
const shared = { create: never, update: never, voidShared: never, check: async () => ({ state: "not_found" as const }) } as unknown as SharedActions;
const funding = { loadGoals: vi.fn(async () => ({ ok: true, goals: [bike] })), create: never, approve: never, reject: never, cancel: never, removeUsage: never, undoExpense: never, check: never } as unknown as GoalFundingActions;

// El alto natural del área de la hoja según lo que muestra.
const natural = () => {
  if (document.querySelector('[role="radiogroup"][aria-label="' + copy.goalExpense.paidWith.label + '"]')) return 300;
  return document.querySelector("[data-sheet-dock]")?.textContent?.includes("Pagó") ? 674 : 600;
};
let callbacks: (() => void)[] = [];
const layout = () => act(() => { for (const callback of callbacks) callback(); });
/** Termina la última interpolación del alto (como al acabar el spring). */
const settle = () => act(() => state.heights.at(-1)?.options.onComplete?.());
beforeEach(() => {
  state.heights = [];
  callbacks = [];
  vi.stubGlobal("ResizeObserver", class { constructor(callback: () => void) { callbacks.push(callback); } observe() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    if (!this.classList.contains("overflow-y-auto") || !this.closest("[data-bottom-sheet]")) return 0;
    // Con un alto fijo (la interpolación en curso), el área mide eso; si no, su contenido. En los dos casos, nunca menos que
    // su alto mínimo: en CSS, min-height manda sobre height (revisión del #210, B1: el doble anterior lo ignoraba). No modela
    // max-height (jsdom no resuelve su min(calc(…))): estas pruebas no abren el teclado.
    const base = this.style.height ? parseFloat(this.style.height) : natural();
    const min = /min\((\d+)px/.exec(this.style.minHeight);
    return Math.max(base, min ? Number(min[1]) : 0);
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function Trigger() {
  const { openFrom } = useAnnotate();
  return <button type="button" onClick={(event) => openFrom(event.currentTarget)}>{copy.nav.annotate}</button>;
}
async function openSheet() {
  const user = userEvent.setup();
  render(<AnnotateProvider actions={actions} sharedActions={shared} couple={couple} context="me" today="2026-11-05" goalFunding={funding}><Trigger /></AnnotateProvider>);
  await user.click(screen.getByRole("button", { name: copy.nav.annotate }));
  const dialog = await screen.findByRole("dialog", { name: copy.annotate.title.expense });
  layout();
  const area = dialog.querySelector<HTMLElement>(".overflow-y-auto") ?? document.querySelector<HTMLElement>("[data-bottom-sheet] .overflow-y-auto")!;
  return { user, dialog, area };
}
const pick = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getByRole("radio", { name }));
  layout();
};

describe("Anotar · Solo tú ↔ Nosotros: el alto crece y se encoge, sin hueco ni brinco", { timeout: 15000 }, () => {
  it("Nosotros interpola el alto de 600 a 674 (la primera vez también) y al volver a Solo tú se encoge a 600, sin hueco", async () => {
    const { user, area } = await openSheet();
    await pick(user, copy.context.us);
    expect(state.heights.at(-1)).toMatchObject({ from: 600, to: 674 });
    // El primer fotograma sigue en 600: con e8751857, la retención fijaba min-height 674 y la hoja saltaba (revisión, B1).
    expect(area.offsetHeight).toBe(600);
    settle();
    expect(area.offsetHeight).toBe(674);
    await pick(user, copy.annotate.onlyYou);
    // Con 1cbee116 el alto mínimo retenía 674 px: el resumen se iba y quedaba su espacio en blanco.
    expect(area.style.minHeight).not.toContain("674px");
    expect(state.heights.at(-1)).toMatchObject({ from: 674, to: 600 });
  });

  it("alternar varias veces no acumula espacio: Solo tú siempre vuelve a 600", async () => {
    const { user, area } = await openSheet();
    for (let round = 0; round < 3; round += 1) {
      await pick(user, copy.context.us);
      settle();
      await pick(user, copy.annotate.onlyYou);
      settle();
      expect(area.offsetHeight).toBe(600);
    }
  });
});

describe("Anotar ↔ «Cómo se pagó»: una sola hoja, con el alto interpolado en los dos sentidos", { timeout: 15000 }, () => {
  it("abrir «Cómo se pagó» y volver: la misma hoja (no se vuelve a montar) y el alto va 600 → 300 → 600", async () => {
    const { user, dialog } = await openSheet();
    await user.click(await screen.findByRole("button", { name: new RegExp(`^${copy.goalExpense.paidWith.label}:`) }));
    await screen.findByRole("radiogroup", { name: copy.goalExpense.paidWith.label });
    layout();
    // Con 1cbee116 no se interpolaba el alto: la hoja entera bajaba 300 px y volvía a subir, como si se cerrara y se abriera.
    expect(state.heights.at(-1)).toMatchObject({ from: 600, to: 300 });
    settle();
    await user.click(screen.getByRole("button", { name: copy.goalExpense.back }));
    await screen.findByRole("button", { name: new RegExp(`^${copy.goalExpense.paidWith.label}:`) });
    layout();
    expect(state.heights.at(-1)).toMatchObject({ from: 300, to: 600 });
    expect(dialog.querySelector<HTMLElement>(".overflow-y-auto")?.offsetHeight ?? document.querySelector<HTMLElement>("[data-bottom-sheet] .overflow-y-auto")!.offsetHeight).toBe(300);
    expect(screen.getByRole("dialog", { name: copy.annotate.title.expense })).toBe(dialog);
  });
});
