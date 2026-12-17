// Segmented — capa: componentes (Vitest + RTL). PR #207, hallazgos del iPhone (15 dic 2026): la perilla se anima solo cuando
// cambia el valor, nunca porque el control se movió en la página («hay ese salto raro»), y con `fixedWidth` todos los segmentos
// miden lo que la etiqueta más larga («esto deberia tener igual tamaño no?»).
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onestSemiboldEm } from "@/lib/text-fit";
import { MotionProvider } from "@/components/motion-provider";
import { fixedWidthBox, knobStart, Segmented } from "./segmented";

const calls = vi.hoisted(() => ({ animate: [] as unknown[][], velocity: [] as number[], reduced: false }));
vi.mock("motion/react", async (original) => {
  const actual = await original<typeof import("motion/react")>();
  return { ...actual, useReducedMotion: () => calls.reduced, animate: (...args: unknown[]) => {
    calls.animate.push(args);
    // La velocidad con la que arranca cada valor: `animate` la hereda del MotionValue (PR 212).
    calls.velocity.push((args[0] as { getVelocity: () => number }).getVelocity());
    return { stop: () => {} };
  } };
});

beforeEach(() => { calls.animate = []; calls.velocity = []; });
afterEach(() => { calls.reduced = false; vi.restoreAllMocks(); });

const options = [{ value: "me", label: "Yo" }, { value: "us", label: "Nosotros" }] as const;
type V = (typeof options)[number]["value"];

/** Cajas falsas: «Yo» en x = 100 + shift y «Nosotros» 80 px a su derecha (jsdom no hace layout). */
let shift = 0;
/** Los elementos cuya caja se leyó: una animación de layout (el layoutId de antes) mide la perilla en cada cambio de layout. */
let measured: HTMLElement[] = [];
function mockBoxes() {
  measured = [];
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    measured.push(this);
    const index = this.dataset.value === "us" ? 1 : 0;
    const left = 100 + shift + index * 80;
    return { left, right: left + 80, top: 50 + shift, bottom: 88 + shift, width: 80, height: 38, x: left, y: 50 + shift, toJSON: () => ({}) } as DOMRect;
  });
}

function Harness({ offset = 0 }: { offset?: number }) {
  const [value, setValue] = useState<V>("me");
  return (
    <MotionProvider>
      <div style={{ marginTop: offset }}>
        <Segmented role="radiogroup" label="Contexto" options={options} value={value} onValueChange={setValue} fixedWidth />
      </div>
    </MotionProvider>
  );
}
const knob = () => document.querySelector<HTMLElement>("[data-segmented-knob]")!;

describe("Segmented · perilla", () => {
  it("knobStart: parte de la caja del segmento anterior, relativa al nuevo, sin importar dónde está el control", () => {
    expect(knobStart({ left: 100, top: 50, width: 44 }, { left: 180, top: 50, width: 80 })).toEqual({ x: -80, y: 0, width: 44 });
    // El mismo par desplazado 300 px en la página da el mismo resultado.
    expect(knobStart({ left: 400, top: 350, width: 44 }, { left: 480, top: 350, width: 80 })).toEqual({ x: -80, y: 0, width: 44 });
    // Cambio a mitad de un deslizamiento: parte de donde iba la perilla.
    expect(knobStart({ left: 180, top: 50, width: 80 }, { left: 100, top: 50, width: 80 }, { x: -40, y: 0, width: 60 })).toEqual({ x: 40, y: 0, width: 60 });
    // `wrap`: el segmento nuevo en otra fila.
    expect(knobStart({ left: 100, top: 50, width: 80 }, { left: 100, top: 92, width: 80 })).toEqual({ x: 0, y: -42, width: 80 });
  });

  // M6 (pre-revisión del gestor, 16 dic 2026): estas dos pruebas fallan con la perilla de antes (m.span con layoutId), que
  // Motion medía y animaba en cada cambio de layout: aquí se comprueba que nada mide la perilla ni le pone transform, varios
  // cuadros después.
  const frames = () => act(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

  it("al montar no se anima ni se mide la perilla", async () => {
    mockBoxes();
    render(<Harness />);
    await frames();
    expect(calls.animate).toHaveLength(0);
    expect(measured.filter((node) => node.hasAttribute("data-segmented-knob"))).toHaveLength(0);
    expect(knob().style.transform === "" || knob().style.transform === "none").toBe(true);
  });

  it("al cambiar el valor se desliza desde el segmento anterior (x, y y ancho, con el spring snappy)", async () => {
    mockBoxes();
    render(<Harness />);
    await userEvent.setup().click(screen.getByRole("radio", { name: "Nosotros" }));
    expect(calls.animate).toHaveLength(3);
    expect(calls.animate.map((call) => call[1])).toEqual([0, 0, 80]);
    expect(screen.getByRole("radio", { name: "Nosotros" }).contains(knob())).toBe(true);
    expect(knob().style.transform).toContain("translateX(-80px)");
  });

  // PR 212 (Alejandro, 17 dic 2026, en todos los segmentados y también en escritorio, literal: «cambia a nosotros despues vuelve a
  // yo y despues vuelve y cambia a nosotros»). Con `set`, el salto al punto de partida (de 0 a −80 en x, de "100%" a 80 en el
  // ancho) quedaba como velocidad, `animate` la heredaba y la perilla arrancaba hacia atrás: medido cuadro a cuadro en Chromium y
  // WebKit, el centro iba 22 → −7 px (más allá de «Yo», con el ancho de 44 a 18) antes de llegar a «Nosotros». Sin velocidad de
  // arranque, el spring va de forma monótona hacia el valor nuevo y nunca hace A → B → A → B.
  it("el deslizamiento arranca sin velocidad: nunca vuelve hacia el valor anterior antes de llegar al nuevo", async () => {
    mockBoxes();
    render(<Harness />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: "Nosotros" }));
    await user.click(screen.getByRole("radio", { name: "Yo" }));
    expect(calls.animate).toHaveLength(6);
    expect(calls.velocity).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("si el control se mueve en la página sin cambiar de valor (una hoja que crece, el teclado), la perilla no se anima", async () => {
    mockBoxes();
    const { rerender } = render(<Harness />);
    await frames();
    const before = knob();
    measured = [];
    shift = 240;
    rerender(<Harness offset={240} />);
    await frames();
    shift = 0;
    expect(calls.animate).toHaveLength(0);
    // Sin valor nuevo, nada lee cajas: ni la perilla ni los segmentos.
    expect(measured).toHaveLength(0);
    expect(knob()).toBe(before);
    expect(knob().style.transform === "" || knob().style.transform === "none").toBe(true);
  });

  it("con movimiento reducido la perilla salta, sin animación", async () => {
    calls.reduced = true;
    mockBoxes();
    render(<Harness />);
    await userEvent.setup().click(screen.getByRole("radio", { name: "Nosotros" }));
    expect(calls.animate).toHaveLength(0);
    expect(knob().className).toMatch(/\binset-0\b/);
  });
});

// PR #207 (fundadores, 15 dic 2026, literal: «sí, de acuerdo con tu recomendación»): iguales cuando caben; si no, cada
// segmento vuelve a su ancho natural y, si ni así caben, pasan a otra fila (F79). Todo en em del texto en Onest (005 · PR B):
// nada se mide en el navegador. jsdom no hace layout: aquí se fijan los valores que lo deciden; la geometría a 390 y a 320
// con la letra al 200 % está en las capturas del PR (docs/audits/2026-12-pr207/selector-ancho).
describe("Segmented · fixedWidth", () => {
  const equal = `calc(${onestSemiboldEm("Nosotros")}em + 2 * var(--seg-pad-x, 0.75rem))`;
  const natural = (label: string) => `max(44px, calc(${onestSemiboldEm(label)}em + 2 * var(--seg-pad-x, 0.75rem)))`;

  it("cada segmento parte de su ancho natural y crece como mucho hasta el de la etiqueta más larga", () => {
    render(<Segmented role="radiogroup" label="Contexto" options={options} value="me" onValueChange={() => {}} fixedWidth />);
    for (const name of ["Yo", "Nosotros"]) {
      const segment = screen.getByRole("radio", { name });
      expect(segment.style.maxWidth).toBe(equal);
      expect(segment.getAttribute("style")).toContain(`flex: 1 1 max(44px, calc(${onestSemiboldEm(name)}em + 2 * var(--seg-pad-x, 0.75rem)))`);
      // El relleno sale de --seg-pad-x (12 px si nadie lo cambia): el selector de contexto lo baja a 8 px por debajo de 410 px.
      expect(segment.className).toContain("px-[var(--seg-pad-x,0.75rem)]");
    }
  });

  it("sin fixedWidth (el Segmented del reparto), el relleno sigue en 12 px (px-3)", () => {
    render(<Segmented role="radiogroup" label="Contexto" options={options} value="me" onValueChange={() => {}} />);
    expect(screen.getByRole("radio", { name: "Nosotros" }).className).toMatch(/\bpx-3\b/);
  });

  it("el riel llena su caja y deja pasar los segmentos a otra fila si no caben ni los naturales", () => {
    render(<Segmented role="radiogroup" label="Contexto" options={options} value="me" onValueChange={() => {}} fixedWidth />);
    const rail = screen.getByRole("radiogroup", { name: "Contexto" });
    expect(rail.className).toMatch(/\bw-full\b/);
    expect(rail.className).toMatch(/\bflex-wrap\b/);
    expect(rail.className).not.toMatch(/\binline-flex\b/);
  });

  it("fixedWidthBox: parte de la suma de los naturales, nunca más ancha que su fila, y crece hasta los segmentos iguales", () => {
    const box = fixedWidthBox(["Yo", "Nosotros"]);
    const sum = `calc(${natural("Yo")} + ${natural("Nosotros")} + 6px)`;
    expect(box).toEqual({ flex: `1 1 ${sum}`, minWidth: `min(100%, ${sum})`, maxWidth: `calc(2 * ${equal} + 6px)`, fontSize: "var(--label-m-size)" });
  });

  it("con stretch no fija el ancho", () => {
    render(<Segmented role="radiogroup" label="Contexto" options={options} value="me" onValueChange={() => {}} fixedWidth stretch />);
    const segment = screen.getByRole("radio", { name: "Yo" });
    expect(segment.style.maxWidth).toBe("");
    expect(segment.getAttribute("style")).toBeNull();
  });
});

describe("Segmented · persistKey (pestañas que cambian de ruta)", () => {
  function Tabs({ value }: { value: V }) {
    return (
      <MotionProvider>
        <Segmented role="tablist" label="Secciones" options={options} value={value} onValueChange={() => {}} stretch persistKey="prueba" />
      </MotionProvider>
    );
  }

  it("la instancia de la página nueva retoma la perilla donde la dejó la anterior y la desliza hasta su valor", () => {
    mockBoxes();
    const first = render(<Tabs value="me" />);
    first.unmount();
    render(<Tabs value="us" />);
    expect(calls.animate).toHaveLength(3);
    expect(calls.animate.map((call) => call[1])).toEqual([0, 0, 80]);
    expect(calls.velocity, "PR 212: arranca sin velocidad, sin ir hacia atrás").toEqual([0, 0, 0]);
  });

  // M3 del pase de Impeccable sobre 5ccaded4 (WebKit, Base/Escenarios: «la perilla se encoge de 176 a 59 px y vuelve a crecer»).
  // Al navegar, la página vieja puede estar oculta cuando se desmonta: la perilla mide 0 × 0 y la nueva arrancaba con ancho 0.
  it("si al desmontar la perilla está oculta (mide 0), la nueva instancia retoma desde el punto de partida, no desde ancho 0", () => {
    mockBoxes();
    const first = render(<Tabs value="me" />);
    first.rerender(<Tabs value="us" />); // el clic: la instancia vieja empieza a deslizarse de «Yo» a «Nosotros»
    calls.animate = [];
    vi.restoreAllMocks();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    first.unmount(); // con la página vieja ya oculta
    mockBoxes();
    render(<Tabs value="us" />);
    expect(calls.animate).toHaveLength(3);
    const [x, , width] = calls.animate.map((call) => (call[0] as { get: () => number }).get());
    // Parte de «Yo» (80 px a la izquierda de «Nosotros», 80 de ancho), no del borde del riel con ancho 0.
    expect(width).toBe(80);
    expect(x).toBe(-80);
  });

  it("sin persistKey, una instancia nueva aparece en su sitio, sin deslizarse", () => {
    mockBoxes();
    const first = render(<MotionProvider><Segmented role="tablist" label="S" options={options} value="me" onValueChange={() => {}} /></MotionProvider>);
    first.unmount();
    render(<MotionProvider><Segmented role="tablist" label="S" options={options} value="us" onValueChange={() => {}} /></MotionProvider>);
    expect(calls.animate).toHaveLength(0);
  });
});
