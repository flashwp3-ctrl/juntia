// 008 PR B · T063 — capa: componentes (RTL). El copy prohibido sobre los textos y los `aria-label` renderizados en Yo y en
// Nosotros, en todos los estados de las Fases 13 a 19 (FR-015, FR-024, FR-046, FR-070–FR-072, FR-082; SC-006; DEC-R17,
// DEC-G04). La nota fija de «Sin asignar», que niega la disponibilidad, no cuenta (SC-006). Datos ficticios.
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "./test-matchers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
vi.mock("./actions", () => ({
  saveDistributionAction: vi.fn(async () => ({ status: "ok", value: { version: 5 } })), checkDistributionWriteAction: vi.fn(),
  readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn(async () => ({ status: "ok", page: { entries: [], next_cursor: null, newest: null } })),
}));

const { DistributionView } = await import("./distribution-view");
const { DistributionEditor } = await import("./distribution-editor");
const { DistributionEntry } = await import("./distribution-entry");
const { copy } = await import("@/lib/copy/es");
const { data, meEmpty, meScreen, usScreen } = await import("./test-fixtures");

const ALLOWED = [copy.distribution.unassigned.noteMe, copy.distribution.unassigned.noteUs, copy.distribution.editor.baseHelp("2 ene"), copy.distribution.editor.baseHelpNew];
// «0 "te alcanza", "puedes pagarlo", "tienes disponible", "dinero disponible", "excedente", "Total gastado"» (T063).
const FORBIDDEN = [/te alcanza/i, /puedes pagarlo/i, /tienes disponible/i, /dinero disponible/i, /excedente/i, /total gastado/i,
  // «FR-015: ni "ingreso previsto", "ingreso real", "previsto vs. real", "te faltó/sobró" referidos al ingreso».
  /ingreso previsto/i, /ingreso real/i, /previsto vs\.? real/i, /te faltó/i, /te sobró/i,
  // «FR-046 y FR-082: ningún total que sume las dos vistas ni "total del hogar"».
  /total del hogar/i, /entre los dos suman/i];
// «y "aportaste", "recibió" o "ingreso" aplicadas a la cifra de lo común».
const SHARED_FIGURE = /(aportaste|recibió|ingreso)[^.]{0,60}(lo común|cifra)|(lo común|cifra)[^.]{0,60}(aportaste|recibió|ingreso)/i;

function rendered(node: HTMLElement): string {
  const labels = [...node.querySelectorAll("[aria-label]")].map((el) => el.getAttribute("aria-label")).join(" · ");
  let text = `${node.textContent ?? ""} · ${labels}`;
  for (const allowed of ALLOWED) text = text.split(allowed).join(" ");
  return text;
}
function check(text: string, state: string) {
  for (const pattern of FORBIDDEN) expect(text, `${state}: ${pattern}`).not.toMatch(pattern);
  expect(text, `${state}: cifra de lo común`).not.toMatch(SHARED_FIGURE);
}

const stale = { kind: "standing" as const, month: "2026-09-01", base: { state: "own" as const, amount_minor: "400000000", written_on: "2026-09-02" } };
const states = [
  ["Yo vacío", data(meEmpty())], ["Yo con distribución", data(meScreen())], ["Yo desactualizada", data(meScreen({ rule: stale }))],
  ["Yo sin base", data(meScreen({ rule: { kind: "standing", month: "2027-01-01", base: { state: "none", amount_minor: null, written_on: null } } }))],
  ["Yo mes futuro con ajuste", data(meScreen({ month: "2027-03-01", rule: { kind: "adjustment", month: "2027-03-01", base: { state: "inherited", amount_minor: "400000000", written_on: "2027-01-02" } } }))],
  ["Yo mes pasado", data(meScreen({ month: "2026-12-01" }))], ["Nosotros", data(usScreen())],
  ["Nosotros vacío", data(usScreen({ rule: null, version: null, allocations: [], destinations: [] }))],
  ["Nosotros sin cifras", data(usScreen({ figures: usScreen().figures!.map((f) => ({ ...f, amount_minor: null })) }))],
] as const;

describe("T063 · copy prohibido", () => {
  it("ninguna vista dice lo prohibido, en ningún estado", () => {
    for (const [state, value] of states) {
      const { container } = render(<DistributionView data={value} />);
      check(rendered(container), state);
      cleanup();
      const entry = render(<DistributionEntry screen={value.screen} />);
      check(rendered(entry.container), `${state} · entrada de Plan`);
      cleanup();
    }
  });
  it("ninguna edición dice lo prohibido, tampoco en el diálogo ni guardando", async () => {
    for (const [state, value] of states.filter(([, v]) => v.screen.month >= v.screen.current_month)) {
      const { container } = render(<DistributionEditor data={value} variant="page" />);
      check(rendered(document.body), `${state} · edición`);
      await act(async () => { fireEvent.click(container.querySelector("button[type=submit]")!); });
      check(rendered(document.body), `${state} · edición tras guardar`);
      cleanup();
    }
  });
  // «cambiar de vista no acumula importes» (FR-046, FR-082): Nosotros no trae ninguna cifra de la vista de Yo.
  it("cambiar de vista no acumula importes: Nosotros no muestra la base ni los destinos de Yo", () => {
    const me = render(<DistributionView data={data(meScreen())} />).container.textContent ?? "";
    cleanup();
    const us = render(<DistributionView data={data(usScreen())} />).container.textContent ?? "";
    expect(me).toContain("$4.000.000");
    expect(us).not.toContain("$4.000.000");
    expect(us).not.toContain("$2.500.000");
  });
});
