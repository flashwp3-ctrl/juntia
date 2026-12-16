// UX lote 1, cambio 4 — capa: componentes (Vitest + RTL). Decisión de los fundadores (petición del PR): «Quita el texto
// «Atajo N» del bloque lateral «Anotar gasto» (escritorio, ≥ 1280 px). El atajo de teclado N sigue funcionando igual, pero
// sin ninguna indicación visible, como un easter egg. Conserva aria-keyshortcuts para lectores de pantalla». Esto sustituye
// la nota «04·7 (sidebar): bloque bosque con el atajo N visible» del diseño. En el celular no cambia nada.
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell, PageHeader } from "@/components/shell/app-shell";
import { ContextProvider } from "@/components/shell/context-selector";
import { AccountProvider } from "@/features/account/account-context";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import { copy } from "@/lib/copy/es";
import { onestSemiboldEm, pageTitleBoxNarrow, pageTitleEm } from "@/lib/text-fit";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => "/", useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
const idleActions = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() };

function renderShell() {
  return render(
    <AccountProvider displayName="Sara" theme="system">
      <ContextProvider>
        <AnnotateProvider actions={idleActions}>
          <AppShell><main id="contenido">contenido</main></AppShell>
        </AnnotateProvider>
      </ContextProvider>
    </AccountProvider>,
  );
}

describe("Bloque lateral «Anotar gasto» (UX lote 1, cambio 4)", () => {
  it("no muestra ninguna indicación visible del atajo, pero lo conserva para lectores de pantalla", () => {
    const { container } = renderShell();
    const side = container.querySelector<HTMLElement>('[data-annotate-trigger="side"]')!;
    expect(side).toBeTruthy();
    expect(side.textContent).toContain(copy.nav.annotateBlock);
    expect(side.textContent).not.toMatch(/atajo/i);
    // Ni «N» suelta como texto del bloque: el nombre es solo «Anotar gasto».
    expect(side.textContent?.trim()).toBe(copy.nav.annotateBlock);
    expect(side.getAttribute("aria-keyshortcuts")).toBe(copy.nav.shortcut);
    // El + de la barra móvil sigue igual: mismo atajo para lectores, mismo nombre.
    expect(container.querySelector('[data-annotate-trigger="bar"]')?.getAttribute("aria-keyshortcuts")).toBe(copy.nav.shortcut);
  });

  it("la clave de copy del rótulo ya no existe", () => {
    expect("shortcutLabel" in copy.nav).toBe(false);
  });
});

// F08 (auditoría Impeccable, nov 2026): «Hola, Tomás» + avatar + selector no cabían en una línea a 390 y el selector bajaba.
// El título escala si es largo. PR #207 (fundadores, 15 dic 2026, literal: «sí, de acuerdo con tu recomendación»): ya no se
// trunca. Ocupa su ancho entero y el selector toma lo que sobra (iguales si caben, naturales si no); si ni así cabe, el
// selector baja de línea. La geometría se comprobó con Chromium (capturas del PR); aquí se fijan las clases que la deciden.
describe("PageHeader: el saludo escala y nunca se trunca (F08, PR 207)", () => {
  const header = (title: string, variant?: "destination" | "account") =>
    render(<AccountProvider displayName="Sara" theme="system"><ContextProvider><PageHeader title={title} variant={variant} /></ContextProvider></AccountProvider>).container.querySelector("h1")!;

  it("un título largo junto al selector escala por debajo de 1024 y no se trunca, sin cambiar el tamaño de escritorio", () => {
    const h1 = header("Hola, Alejandro");
    expect(h1.className).toContain("text-[clamp(1.375rem,6.2vw,1.875rem)]");
    expect(h1.className).not.toMatch(/\btruncate\b/);
    // Sin min-w-0: no baja de su texto (como mucho, parte en palabras si no cabe ni solo en su fila); no crece.
    expect(h1.className).not.toContain("min-w-0");
    expect(h1.className).toContain("flex-[0_1_auto]");
    expect(h1.className).toContain("lg:text-[clamp(2.4375rem,3.7vw,var(--display-xl-size))]");
  });

  // PR #207 (fundadores, 16 dic 2026, literal: «sí, de acuerdo con tus recomendaciones»; opción (a)): con el selector al lado,
  // la caja del título mide su ancho calculado en em (pageTitleEm), el mismo con Brygada que con su respaldo; la fila del
  // selector no cambia cuando llega la fuente (CLS 0, medido con la fuente demorada en las capturas del PR).
  it("junto al selector, la caja del título mide su ancho en em calculado, sin depender de la fuente; nunca más ancha que la fila", () => {
    const h1 = header("Hola, Carolina");
    const em = pageTitleEm("Hola, Carolina");
    // Por encima de 410 px, la caja en em (pageTitleEm); por debajo, la de la variante 3 (pageTitleBoxNarrow).
    expect(h1.style.getPropertyValue("--title-box-wide")).toBe(`${em}em`);
    expect(h1.style.getPropertyValue("--title-box-narrow")).toBe(pageTitleBoxNarrow("Hola, Carolina"));
    expect(h1.className).toContain("max-[410px]:[--title-box:var(--title-box-narrow)]");
    expect(h1.style.flexBasis).toBe("var(--title-box, var(--title-box-wide))");
    expect(h1.style.minWidth).toBe("min(var(--title-box, var(--title-box-wide)), 100%)");
    expect(header("Seguridad y sesión", "account").getAttribute("style")).toBeNull();
  });

  it("pageTitleEm: nunca por debajo del texto con Brygada ni con su respaldo (suma de avances con el tracking), con un 2 % de reserva", () => {
    // Anchos medidos en Chromium, en em, sin tracking (16 dic 2026): [Brygada 1918 500, Brygada Fallback 500].
    const measured: Record<string, [number, number]> = { "Hola, Daniela": [6.242, 6.368], "Hola, Carolina": [6.667, 6.745], "Hola, Juan Pablo": [7.65, 7.962], "Hola, Alejandro": [7.28, 7.355], "Hola, Sara": [4.743, 4.865] };
    for (const [text, widths] of Object.entries(measured)) {
      const painted = Math.max(...widths) - 0.015 * [...text].length;
      expect(pageTitleEm(text)).toBeGreaterThanOrEqual(painted);
      expect(pageTitleEm(text)).toBeLessThanOrEqual(painted * 1.03);
    }
    // Un carácter fuera de las tablas cuenta como ancho: la caja nunca queda corta.
    expect(pageTitleEm("Hola, Zoë")).toBeGreaterThan(pageTitleEm("Hola, Zoe"));
  });

  // PR #207, variante 3 (fundadores, 16 dic 2026, literal: «la combinación, saludo más chico y selector más angosto»). jsdom no
  // hace layout: aquí se calcula la fila con los mismos valores que pinta el navegador (letra del título clamp(22px, 6,2vw, 30px),
  // caja pageTitleBoxNarrow, avatar de 44 px con −2 px de margen, huecos de 10 px, columna con 20 px a cada lado, segmentos de
  // 13 px con 8 px de relleno y riel de 3 px). La caja es la misma con Brygada y con su respaldo, así que la fila no cambia cuando
  // llega la fuente: CLS 0 por construcción. El CLS medido con la fuente demorada 3 s está en el cuerpo del PR.
  // El corte quedó en 410 px y no en 400 (pre-revisión del gestor, 16 dic 2026): en los iPhone de 402 px «Hola, Flor», con la
  // letra y el relleno de siempre, quedaba desigual. Por encima del corte se comprueba también la regla de siempre (letra 7,4vw
  // para los cortos, 12 px de relleno y la caja pageTitleEm).
  it("variante 3: segmentos iguales con «Hola, Alejo» y «Hola, Flor» en todos los iPhone (375 a 440), con una caja que no depende de la fuente", () => {
    const boxPx = (text: string, fontPx: number) => {
      const [, fallback, brygada, reserve] = /^max\(([\d.]+)em, calc\(([\d.]+)em \+ ([\d.]+)px\)\)$/.exec(pageTitleBoxNarrow(text))!.map(Number);
      return { box: Math.max(fallback * fontPx, brygada * fontPx + reserve), fallback: fallback * fontPx, brygada: brygada * fontPx };
    };
    const equalSelector = 2 * (onestSemiboldEm("Nosotros") * 13 + 16) + 6;
    const clamp = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value));
    for (const width of [375, 390, 393, 402, 414, 428, 430, 440]) {
      if (width >= 410) {
        const room = width - 40 - 42 - 2 * 10 - (2 * (onestSemiboldEm("Nosotros") * 13 + 24) + 6);
        for (const text of ["Hola, Alejo", "Hola, Flor"]) {
          const fontPx = text.length > 10 ? clamp(22, 0.062 * width, 30) : clamp(25, 0.074 * width, 30);
          expect(pageTitleEm(text) * fontPx, `${text} a ${width}`).toBeLessThanOrEqual(room);
        }
        continue;
      }
      const fontPx = clamp(22, 0.062 * width, 30);
      const room = width - 40 - 42 - 2 * 10 - equalSelector;
      for (const text of ["Hola, Alejo", "Hola, Flor"]) {
        const { box, fallback, brygada } = boxPx(text, fontPx);
        expect(box, `${text} a ${width}`).toBeLessThanOrEqual(room);
        // Nunca por debajo de ninguna de las dos fuentes, ni de Brygada con el redondeo de Linux medido en CI (+0,55 px por letra).
        expect(box).toBeGreaterThanOrEqual(Math.max(fallback, brygada + 0.55 * [...text].length));
      }
    }
  });

  it("variante 3: por debajo de 410 px todo título usa la letra del saludo largo; por encima, sin cambios", () => {
    const short = header("Hola, Sara").className;
    expect(short).toContain("text-[clamp(1.5625rem,7.4vw,1.875rem)]");
    expect(short).toContain("max-[410px]:text-[clamp(1.375rem,6.2vw,1.875rem)]");
    expect(header("Hola, Alejandro").className).toContain("text-[clamp(1.375rem,6.2vw,1.875rem)]");
  });

  it("«Hola, Sara» y los destinos conservan su tamaño; sin selector (Mi cuenta) no escala", () => {
    for (const title of ["Hola, Sara", copy.nav.activity]) expect(header(title).className).toContain("text-[clamp(1.5625rem,7.4vw,1.875rem)]");
    // Mi cuenta no tiene selector al lado: no encoge por debajo de 410 px ni lleva caja calculada.
    const account = header("Seguridad y sesión", "account");
    expect(account.className).toContain("text-[clamp(1.5625rem,7.4vw,1.875rem)]");
    expect(account.className).not.toContain("max-[410px]");
    expect(account.getAttribute("style")).toBeNull();
  });
});
