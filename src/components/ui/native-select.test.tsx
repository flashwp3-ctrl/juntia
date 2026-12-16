// El `select` nativo — capa: componentes (Vitest + RTL). Hallazgo del fundador en Safari del iPhone (16 dic 2026, literal:
// «la altura de los select es muy pequeña … en general todos los select»). Con la apariencia nativa, Safari de iOS ignora el
// alto, el relleno y el fondo del `select`: medía unos 40 px y sin fondo, junto a campos de texto de 48 a 64 px con fondo.
// jsdom no dibuja: aquí se fija lo que Safari necesita (`appearance-none`), el alto mínimo de 48 px (objetivo táctil de al
// menos 44) y el contenedor de campo, y que ningún `select` de la app quede fuera del componente común.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GoalFormSheet } from "@/features/goals/goal-form-sheet";
import { SelectField } from "@/features/recurrences/form-fields";
import { NativeSelect, SELECT_FIELD } from "./native-select";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));

const classes = (element: Element) => element.className.split(/\s+/);
function expectField(select: HTMLElement) {
  expect(classes(select)).toEqual(expect.arrayContaining(["appearance-none", "min-h-12", "bg-sunken", "shadow-[var(--comp-field-inset)]", "w-full"]));
}

describe("NativeSelect", () => {
  it("por defecto: sin apariencia nativa, 48 px de alto mínimo y el contenedor de campo del Input, con la flecha propia", () => {
    render(<NativeSelect aria-label="Tipo" defaultValue="savings"><option value="savings">Ahorros</option></NativeSelect>);
    const select = screen.getByRole("combobox", { name: "Tipo" });
    expectField(select);
    expect(SELECT_FIELD).toContain("min-h-12");
    const caret = select.parentElement!.querySelector("svg")!;
    expect(caret.getAttribute("aria-hidden")).toBe("true");
    expect(caret.getAttribute("class")).toContain("pointer-events-none");
  });

  it("con el contenedor de otra pantalla (proyecciones, simulador): lo conserva y tampoco usa la apariencia nativa", () => {
    render(<NativeSelect aria-label="Horizonte" className="min-h-12 rounded-[var(--radius-md)] bg-raised px-3"><option>12 meses</option></NativeSelect>);
    const select = screen.getByRole("combobox", { name: "Horizonte" });
    expect(classes(select)).toEqual(expect.arrayContaining(["appearance-none", "min-h-12", "bg-raised"]));
  });
});

describe("NativeSelect · flecha (revisión del PR 210, N4)", () => {
  it("deshabilitado: la flecha se atenúa con el select", () => {
    render(<NativeSelect aria-label="Año" disabled><option>2027</option></NativeSelect>);
    const select = screen.getByRole("combobox", { name: "Año" });
    expect(classes(select)).toContain("peer");
    expect(select.parentElement!.querySelector("svg")!.getAttribute("class")).toContain("peer-disabled:opacity-60");
  });

  it("en línea (la píldora del horizonte): ancho del contenido, la flecha con el color del texto y sin el relleno de campo", () => {
    render(<NativeSelect inline aria-label="Otro" className="min-h-11 bg-transparent"><option>Otro</option></NativeSelect>);
    const select = screen.getByRole("combobox", { name: "Otro" });
    expect(classes(select)).not.toContain("w-full");
    expect(classes(select)).not.toContain("pr-9");
    expect(classes(select.parentElement!)).toContain("inline-flex");
    expect(select.parentElement!.querySelector("svg")!.getAttribute("class")).not.toContain("text-ink-secondary");
  });
});

describe("Todos los select de la app pasan por NativeSelect", () => {
  it("ningún archivo de src escribe un <select> propio (con 1cbee116: patrimonio, meta, proyecciones, simulador de crédito)", () => {
    const files = execSync("git ls-files src", { encoding: "utf8" }).split("\n").filter((file) => /\.tsx$/.test(file) && !/\.test\.tsx$/.test(file) && !file.endsWith("native-select.tsx"));
    const raw = files.filter((file) => /<select\b/.test(readFileSync(file, "utf8")));
    expect(raw).toEqual([]);
  });

  it("la fecha objetivo de «Nueva meta»: mes y año con el contenedor de campo", () => {
    const never = () => new Promise<never>(() => {});
    render(<GoalFormSheet open onClose={() => {}} context={"me" as never} today="2026-12-16" idempotencyKey="33333333-3333-4333-8333-333333333333" actions={{ create: never, update: never, check: never } as never} onDone={() => {}} />);
    const selects = screen.getAllByRole("combobox");
    expect(selects.length).toBeGreaterThanOrEqual(2);
    selects.forEach(expectField);
  });

  it("Recurrentes (SelectField): el mismo componente", () => {
    render(<SelectField label="Frecuencia" value="monthly" onChange={() => {}}><option value="monthly">Mensual</option></SelectField>);
    expectField(screen.getByRole("combobox", { name: "Frecuencia" }));
  });
});
