// SplitSummary compactado — capa: componentes (Vitest + RTL). PR #207, M4 con la corrección de GPT sobre `74bc6b33`: con el
// teclado abierto o el texto ampliado, el resumen se compacta, pero lo esencial del reparto se sigue viendo (quién pagó,
// cuánto le toca a cada uno y quién asume el gasto). B1 existe para que nadie guarde sin darse cuenta un reparto equivocado.
// jsdom no evalúa variantes de Tailwind ni consultas de contenedor: `compactText` calcula qué texto queda a la vista cuando la
// variante está activa, leyendo las clases de cada elemento. Con la versión de `74bc6b33` (la segunda línea en `sr-only`
// compactada) estas pruebas fallan.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";
import { SplitSummary } from "./split-editor";
import type { SheetMember } from "./shared-types";

const ana: SheetMember = { userId: "11111111-1111-4111-8111-111111111111", name: "Ana", joinOrder: 1, isMe: true };
const s = copy.shared.summary;

/** El texto que queda a la vista con la variante `prefix` activa (`in-data-[keyboard]` o `@max-[16rem]/dock`). */
function compactText(root: Element, prefix: string): string {
  const shown = (el: Element): boolean => {
    const classes = (el.getAttribute("class") ?? "").split(/\s+/);
    const has = (name: string) => classes.includes(name);
    const variant = (name: string) => has(`${prefix}:${name}`);
    if (variant("hidden") || variant("sr-only")) return false;
    if ((has("hidden") || has("sr-only")) && !variant("inline") && !variant("block") && !variant("not-sr-only")) return false;
    // Truncar compactado ocultaría el final del texto: si trunca, tiene que partir.
    if (has("truncate") && !variant("whitespace-normal")) throw new Error(`«${el.textContent}» se truncaría compactado`);
    return true;
  };
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
    if (!(node instanceof Element) || !shown(node)) return "";
    return [...node.childNodes].map(walk).join("");
  };
  return walk(root).replace(/\s+/g, " ").trim();
}

function summary(first: string, second: string) {
  render(<div data-keyboard=""><SplitSummary payer={ana} first={first} second={second} invalid={false} onOpen={() => {}} /></div>);
  return screen.getByRole("button");
}

describe.each(["in-data-[keyboard]", "@max-[16rem]/dock"])("SplitSummary compactado (%s)", (prefix) => {
  it("50/50: se ve quién pagó, con quién y cuánto le toca a cada uno", () => {
    const first = s.paid("Ana", copy.shared.mode.equal);
    const second = s.each(s.both("Ana", "Beto"), "$25.000");
    const row = summary(first, second);
    expect(compactText(row, prefix)).toBe(`${first} · ${second}`);
  });

  it("por importe: se ve cuánto le toca a cada uno, no solo quién pagó", () => {
    const first = s.paid("Ana", copy.shared.mode.amount);
    const second = s.parts([["Ana", "$30.000"], ["Beto", "$20.000"]]);
    const row = summary(first, second);
    const text = compactText(row, prefix);
    expect(text).toContain("Ana $30.000");
    expect(text).toContain("Beto $20.000");
    expect(text).toBe(`${first} · ${second}`);
  });

  it("un solo participante: se ve quién asume el gasto", () => {
    const first = s.single("Ana");
    const second = s.one("Beto", "$50.000");
    const row = summary(first, second);
    expect(compactText(row, prefix)).toBe(`${first} · ${second}`);
  });

  it("el nombre accesible no cambia: las dos líneas, sin el « · » visual", () => {
    const first = s.paid("Ana", copy.shared.mode.amount);
    const second = s.parts([["Ana", "$30.000"], ["Beto", "$20.000"]]);
    const row = summary(first, second);
    expect(row.textContent).toContain(first);
    expect(row.textContent).toContain(second);
    expect(row.querySelector("[aria-hidden='true']:not([class*='rounded-[32%]'])")?.textContent).toBe(" · ");
  });
});
