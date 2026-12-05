// Gate de CI de a4e9d2a (PR #147): la espera de analyzeAtRest no se cumplía nunca en 38 pruebas porque exigía opacidad 1
// y ninguna animación en curso también a los hermanos fijos del diálogo. jsdom no anima: las animaciones se simulan con
// getAnimations.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dialogsAtRest } from "./dialogs-at-rest";

type Fake = { playState: AnimationPlayState; iterations: number };
const animations = new Map<Element, { own: Fake[]; subtree?: Fake[] }>();
const asAnimation = ({ playState, iterations }: Fake) => ({ playState, effect: { getTiming: () => ({ iterations }) } }) as unknown as Animation;

beforeEach(() => {
  document.body.innerHTML = `
    <nav id="nav" style="position: fixed; opacity: 0.6">Inicio</nav>
    <div id="portal">
      <div id="scrim" style="position: fixed; opacity: 0.5"></div>
      <div id="sheet" role="dialog"><h2>Nueva recurrencia</h2><span id="spinner"></span></div>
    </div>`;
  // jsdom no implementa getAnimations.
  if (!("getAnimations" in Element.prototype)) Object.defineProperty(Element.prototype, "getAnimations", { configurable: true, writable: true, value: () => [] });
  vi.spyOn(Element.prototype, "getAnimations").mockImplementation(function (this: Element, options?: GetAnimationsOptions) {
    const entry = animations.get(this);
    return [...(entry?.own ?? []), ...(options?.subtree ? (entry?.subtree ?? []) : [])].map(asAnimation);
  });
});
afterEach(() => { animations.clear(); vi.restoreAllMocks(); });

const el = (id: string) => document.getElementById(id)!;

describe("dialogsAtRest", () => {
  it("se cumple con una barra fija y una capa de fondo translúcidas y una animación infinita en curso", () => {
    animations.set(el("nav"), { own: [{ playState: "running", iterations: Infinity }] });
    animations.set(el("scrim"), { own: [{ playState: "running", iterations: 1 }] });
    animations.set(el("sheet"), { own: [], subtree: [{ playState: "running", iterations: Infinity }] });
    expect(dialogsAtRest()).toBe(true);
  });

  it("se cumple sin diálogos", () => {
    el("portal").remove();
    expect(dialogsAtRest()).toBe(true);
  });

  it("espera mientras el diálogo no tiene opacidad 1", () => {
    el("sheet").style.opacity = "0.13";
    expect(dialogsAtRest()).toBe(false);
  });

  it("espera mientras un ancestro del diálogo no tiene opacidad 1, aunque el diálogo sí", () => {
    el("portal").style.opacity = "0.4";
    expect(dialogsAtRest()).toBe(false);
  });

  it("espera mientras corre una animación finita en el diálogo, su contenido o un ancestro", () => {
    animations.set(el("sheet"), { own: [], subtree: [{ playState: "running", iterations: 1 }] });
    expect(dialogsAtRest()).toBe(false);
    animations.set(el("sheet"), { own: [], subtree: [{ playState: "finished", iterations: 1 }] });
    expect(dialogsAtRest()).toBe(true);
    animations.set(el("portal"), { own: [{ playState: "running", iterations: 1 }] });
    expect(dialogsAtRest()).toBe(false);
  });
});
