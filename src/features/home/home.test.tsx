// T062 / FR-040–FR-043; US-5.1–5.4, US-5.6; SC-008 — capa: componente (Vitest + RTL).
// Criterio literal (spec, US-5.1): «el gasto del mes es **412.900** y la suma por categoría coincide con las filas del
// dataset». US-5.2: «no aparecen "Tu parte compartida", filas compartidas, saldos, "presupuesto", "restante",
// "excedido" ni barras de límite». US-5.4: vacío «nunca "$0"». US-5.6: error «con Reintentar». US-5.3: Nosotros «sin
// ninguna cifra ni dato privado».
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
// La hoja de Anotar no se abre en estas pruebas: sus acciones no se llaman.
const idleActions = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() };
import { ContextProvider } from "@/components/shell/context-selector";
import { saraPrivateOctober2026 } from "@/domain/golden/october-2026";
import { copy } from "@/lib/copy/es";
import { ContextView } from "@/features/context/context-view";
import { LoadError } from "@/features/context/load-error";
import { HomeView } from "./home-view";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ refresh }), usePathname: () => "/" }));

const wrap = (node: ReactNode) => render(<ContextProvider><AnnotateProvider actions={idleActions}>{node}</AnnotateProvider></ContextProvider>);
const october = (rows = saraPrivateOctober2026) => <HomeView rows={rows} month="2026-10" today="2026-10-24" />;
// La tabla de la spec («Dataset dorado de P0-1»), copiada, no recalculada.
const breakdown = [
  ["transport", "45.000"], ["services", "59.700"], ["restaurants", "62.500"], ["health", "38.400"],
  ["shopping", "96.000"], ["entertainment", "34.000"], ["market", "27.300"], ["other", "50.000"],
] as const;

const clearCookie = () => { document.cookie = "juntia_context=; Path=/; Max-Age=0"; };
beforeEach(() => { window.localStorage.clear(); clearCookie(); document.documentElement.removeAttribute("data-context"); refresh.mockClear(); });

describe("Inicio en Yo (T062)", () => {
  it("con el dataset dorado de octubre muestra 412.900 y el desglose literal de la tabla", () => {
    wrap(october());
    const hero = screen.getByRole("region", { name: copy.home.spentIn("octubre") });
    expect(hero.textContent).toMatch(/\$\s?412\.900/);
    const tiles = screen.getByRole("region", { name: copy.home.breakdownTitle });
    for (const [category, amount] of breakdown) {
      const tile = within(tiles).getByRole("listitem", { name: new RegExp(`^${copy.categories[category]}, `) });
      expect(tile.textContent).toContain(amount);
    }
    expect(within(tiles).getAllByRole("listitem")).toHaveLength(8);
    // El ingreso no suma al gasto ni aparece como categoría del desglose.
    expect(tiles.textContent).not.toContain("86.000");
    expect(screen.getByRole("link", { name: /^Reembolso EPS, más 86\.000 pesos/ })).toBeTruthy();
  });

  // Revisión del PR 216: una categoría que esta versión no conoce (nueva en la base con la app abierta, o tras volver a una
  // versión anterior) se pinta con el ícono de «Otra» y la pantalla no lanza. Las clases y el nombre quedan vacíos (límite).
  it("PR 216: un movimiento con una categoría desconocida se pinta con el ícono de «Otra» y no lanza", () => {
    const [base] = saraPrivateOctober2026;
    const rows = [
      { ...base, id: "conocida", type: "expense" as const, categoryId: "other" as const, description: "Conocida" },
      { ...base, id: "desconocida", type: "expense" as const, categoryId: "pets" as never, description: "Desconocida" },
    ];
    wrap(october(rows));
    const tiles = within(screen.getByRole("region", { name: copy.home.breakdownTitle })).getAllByRole("listitem");
    expect(tiles).toHaveLength(2);
    const glyphs = tiles.map((tile) => tile.querySelector("svg")!.innerHTML);
    expect(glyphs[0]).not.toBe("");
    expect(glyphs[1]).toBe(glyphs[0]);
    const recent = ["Conocida", "Desconocida"].map((name) => screen.getByRole("link", { name: new RegExp(`^${name}`) }).querySelector("svg")!.innerHTML);
    expect(recent[1]).toBe(recent[0]);
  });

  it("no finge presupuesto, límite ni nada compartido", () => {
    const { container } = wrap(october());
    expect(container.textContent).not.toMatch(/presupuesto|restante|excedido|Tu parte compartida|te alcanza|le debe|por saldar/i);
    expect(container.querySelector("[role='progressbar'], [role='meter'], progress, meter")).toBeNull();
  });

  it("vacío: el estado diseñado con la invitación a Anotar, nunca «$0»", () => {
    const { container } = wrap(october([]));
    expect(screen.getByRole("heading", { name: copy.home.empty.title })).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.home.empty.action })).toBeTruthy();
    expect(container.textContent).not.toMatch(/[0-9]|\$/);
  });

  it("error: lo explica y Reintentar vuelve a pedir los datos", async () => {
    wrap(<LoadError />);
    expect(screen.getByRole("heading", { name: copy.load.error.title })).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("button", { name: copy.states.retry }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("en Nosotros: «todavía no disponible», sin ninguna cifra ni dato privado", () => {
    window.localStorage.setItem("juntia:context", "us");
    const { container } = wrap(<ContextView server="us" me={null} />);
    expect(screen.getByRole("heading", { name: copy.us.title })).toBeTruthy();
    expect(container.textContent).not.toMatch(/[0-9]|\$|Taxi|Reembolso/);
    expect(refresh).not.toHaveBeenCalled();
  });

  // F44-1 (revisión del PR #44): el servidor pinta el contexto de la cookie; si el dispositivo recuerda otro, se reescribe
  // la cookie y se pide la página otra vez, sin enseñar nunca datos de la otra respuesta.
  it("F44-1: con Yo en el dispositivo y Nosotros en el servidor, Skeleton, cookie «me» y una sola recarga", () => {
    window.localStorage.setItem("juntia:context", "me");
    document.cookie = "juntia_context=us; Path=/";
    const { container } = wrap(<ContextView server="us" me={october()} pending={<p>cargando</p>} />);
    expect(screen.getByText("cargando")).toBeTruthy();
    expect(container.textContent).not.toMatch(/Taxi|412/);
    expect(document.cookie).toContain("juntia_context=me");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("F44-1: con Nosotros en el dispositivo y Yo en el servidor, el estado no disponible, cookie «us» y una recarga", () => {
    window.localStorage.setItem("juntia:context", "us");
    const { container } = wrap(<ContextView server="me" me={october()} />);
    expect(screen.getByRole("heading", { name: copy.us.title })).toBeTruthy();
    expect(container.textContent).not.toMatch(/Taxi|412/);
    expect(document.cookie).toContain("juntia_context=us");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  // F44-1, segunda ronda: sin cookie (o con una no válida) el servidor no construye la vista privada (`server` null).
  it("F44-1: sin cookie y Nosotros en el dispositivo: el estado no disponible, cookie «us» y una recarga", () => {
    window.localStorage.setItem("juntia:context", "us");
    const { container } = wrap(<ContextView server={null} me={null} pending={<p>cargando</p>} />);
    expect(screen.getByRole("heading", { name: copy.us.title })).toBeTruthy();
    expect(container.textContent).not.toMatch(/cargando|[0-9]/);
    expect(document.cookie).toContain("juntia_context=us");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("F44-1: sin cookie ni preferencia en el dispositivo: Yo (la 001) con su Skeleton, cookie «me» y una recarga", () => {
    const { container } = wrap(<ContextView server={null} me={null} pending={<p>cargando</p>} />);
    expect(screen.getByText("cargando")).toBeTruthy();
    expect(container.textContent).not.toMatch(/[0-9]|\$/);
    expect(document.cookie).toContain("juntia_context=me");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("F44-1: con el mismo contexto en los dos lados no hay recarga", () => {
    wrap(<ContextView server="me" me={october()} />);
    expect(screen.getByRole("region", { name: copy.home.spentIn("octubre") })).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });
});

// 005 T016 · FR-012 (US-13): «ni el registro, ni Anotar, ni Inicio, ni la invitación a la pareja exigen crear un
// presupuesto». Inicio se pinta sin ningún presupuesto, con datos y vacío, y su control principal (Anotar) está habilitado.
describe("US-13 · Inicio no exige presupuesto (005 T016)", () => {
  it("sin ningún presupuesto: ni aviso ni bloqueo que pida crearlo, y Anotar habilitado", () => {
    for (const rows of [saraPrivateOctober2026, []]) {
      const { container, unmount } = wrap(october(rows));
      expect(container.textContent).not.toMatch(/presupuesto/i);
      if (rows.length === 0) {
        const annotate = screen.getByRole("button", { name: copy.home.empty.action });
        expect(annotate.hasAttribute("disabled")).toBe(false);
        expect(annotate.getAttribute("aria-disabled")).not.toBe("true");
      }
      unmount();
    }
  });
});

describe("006-T068 · la tarjeta del plan en curso en Inicio · Yo (comp 12)", () => {
  const finca = { id: "finca", scope: "me" as const, name: "Ir a la finca", startsOn: "2026-10-20", endsOn: "2026-10-26", budgetMinor: 50_000_000n,
    outingType: "outing" as const, status: "active" as const, version: 1, totalMinor: 31_000_000n, createdAt: "2026-10-01T12:00:00-05:00" };
  it("sin plan elegible, Inicio queda como hoy: ni tarjeta ni fila del héroe", () => {
    const { container } = wrap(october());
    expect(container.querySelector("[data-home-plan], [data-home-hero-row]")).toBeNull();
  });
  it("con plan: la fila del héroe a 1440 y, en móvil, antes de «Anotar gasto» (y después, solo en pantallas bajas)", () => {
    const { container } = wrap(<HomeView rows={saraPrivateOctober2026} month="2026-10" today="2026-10-24" plan={finca} />);
    const row = container.querySelector("[data-home-hero-row]")!;
    expect(row.querySelector("#home-hero")).toBeTruthy();
    expect(row.querySelector("[data-home-plan=lg]")).toBeTruthy();
    const annotate = screen.getAllByRole("button").find((b) => b.textContent?.includes(copy.nav.annotateBlock))!;
    const order = [...container.querySelectorAll("[data-home-plan], button")].filter((n) => n.hasAttribute("data-home-plan") || n === annotate)
      .map((n) => n.getAttribute("data-home-plan") ?? "anotar");
    expect(order).toEqual(["lg", "before", "anotar", "after"]);
  });
});

describe("006 · D5 · Inicio sin movimientos del mes con un plan en curso · Yo", () => {
  const finca = { id: "finca", scope: "me" as const, name: "Ir a la finca", startsOn: "2026-11-28", endsOn: "2026-12-03", budgetMinor: null,
    outingType: "outing" as const, status: "active" as const, version: 1, totalMinor: 31_000_000n, createdAt: "2026-11-01T12:00:00-05:00" };
  it("la tarjeta va en un solo sitio, antes del estado vacío («Sí, antes del vacío»)", () => {
    const { container } = wrap(<HomeView rows={[]} month="2026-12" today="2026-12-01" plan={finca} />);
    const slots = container.querySelectorAll("[data-home-plan]");
    expect([...slots].map((n) => n.getAttribute("data-home-plan"))).toEqual(["empty"]);
    const empty = screen.getByText(copy.home.empty.title);
    expect(slots[0]!.compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("sin plan, el vacío queda como hoy", () => {
    const { container } = wrap(<HomeView rows={[]} month="2026-12" today="2026-12-01" />);
    expect(container.querySelector("[data-home-plan]")).toBeNull();
  });
});
