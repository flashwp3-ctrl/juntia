// 008 PR B: los pocos comparadores de DOM que usan las pruebas de la distribución. El repositorio no instala jest-dom; estos
// cubren lo justo (presencia, atributos, texto, marcado, desactivado, foco) sin añadir dependencias.
import { expect } from "vitest";

type El = Element | null | undefined;
const text = (el: El) => (el?.textContent ?? "").replace(/\s+/g, " ");
const disabledOf = (el: El) => Boolean(el && ((el as HTMLInputElement).disabled || el.getAttribute("aria-disabled") === "true"));

expect.extend({
  toBeInTheDocument(received: El) {
    const pass = Boolean(received && received.ownerDocument?.contains(received));
    return { pass, message: () => `se esperaba que el elemento ${pass ? "no " : ""}estuviera en el documento` };
  },
  toHaveAttribute(received: El, name: string, value?: string) {
    const actual = received?.getAttribute(name) ?? null;
    const pass = value === undefined ? actual !== null : actual === value;
    return { pass, message: () => `atributo ${name}: se esperaba ${pass ? "otro valor que " : ""}${String(value)}, llegó ${String(actual)}` };
  },
  toHaveTextContent(received: El, expected: string | RegExp) {
    const actual = text(received);
    const pass = typeof expected === "string" ? actual.includes(expected) : expected.test(actual);
    return { pass, message: () => `texto: se esperaba ${pass ? "que no tuviera" : "que tuviera"} ${String(expected)}, llegó «${actual}»` };
  },
  toBeChecked(received: El) {
    const pass = Boolean((received as HTMLInputElement | null)?.checked || received?.getAttribute("aria-checked") === "true");
    return { pass, message: () => `se esperaba ${pass ? "no " : ""}marcado` };
  },
  toBeDisabled(received: El) {
    const pass = disabledOf(received);
    return { pass, message: () => `se esperaba ${pass ? "no " : ""}desactivado` };
  },
  toBeEnabled(received: El) {
    const pass = Boolean(received) && !disabledOf(received);
    return { pass, message: () => `se esperaba ${pass ? "desactivado" : "activo"}` };
  },
  toHaveFocus(received: El) {
    const pass = Boolean(received) && received!.ownerDocument?.activeElement === received;
    return { pass, message: () => `se esperaba ${pass ? "sin" : "con"} el foco; lo tiene ${received?.ownerDocument?.activeElement?.outerHTML.slice(0, 80)}` };
  },
  toContainElement(received: El, child: El) {
    const pass = Boolean(received && child && received.contains(child));
    return { pass, message: () => `se esperaba que ${pass ? "no " : ""}contuviera el elemento` };
  },
});

interface DomMatchers<R = unknown> {
  toBeInTheDocument(): R;
  toHaveAttribute(name: string, value?: string): R;
  toHaveTextContent(expected: string | RegExp): R;
  toBeChecked(): R;
  toBeDisabled(): R;
  toBeEnabled(): R;
  toHaveFocus(): R;
  toContainElement(child: Element | null): R;
}
declare module "vitest" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unused-vars -- la firma de vitest
  interface Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown> extends DomMatchers<R> {}
}
