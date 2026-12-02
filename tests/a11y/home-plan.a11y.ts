// 006 · T068 · La tarjeta del plan en curso en Inicio (FR-040a; comp 12, aprobado el 2 dic 2026; D3). Con el plan
// «Cartagena» de seedPlans (de la pareja, en curso, $2.400.000 compartidos de $3.000.000 y un privado de Sara de $150.000):
// a 390×844 va antes de «Anotar gasto» y no lo empuja fuera de la primera pantalla; a 390×667 (menos de 740 px de alto
// útil, la [V] del comp), justo después; a 1440, en la fila del héroe. En Yo, solo el total compartido. Un solo enlace por
// pantalla, con nombre accesible igual a su texto visible; sin movimiento con movimiento reducido. Axe en claro y oscuro.
// Necesita la pareja sembrada por las funciones reales: va con A11Y_JOB=e2e, y cada título termina en «con sesión».
import { expect, test, type Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { axe, overflow, signedContext, tabTo } from "../support/a11y";
import { seedPlans } from "../support/outings";
import { seedCouple } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
// El bloque «Anotar gasto» de Inicio (no el botón de la barra inferior).
const annotate = (page: Page) => page.getByRole("button", { name: `${copy.nav.annotateBlock} ${copy.home.annotateHint}` }).filter({ visible: true });
// El borde de arriba de la barra inferior fija: lo que queda debajo no está en la primera pantalla.
const firstScreenBottom = (page: Page) => page.locator("[data-annotate-trigger=bar]").evaluate((node) => (node.closest("nav") ?? node).getBoundingClientRect().top);
const cards = (page: Page) => page.getByRole("link", { name: /^Cartagena / }).filter({ visible: true });

async function noHorizontalScroll(page: Page, label: string) {
  const result = await overflow(page);
  expect(result.scrollWidth, `${label}: scroll horizontal (${result.wide.join(", ")})`).toBeLessThanOrEqual(result.clientWidth);
}

if (JOB === "e2e") test.describe("Inicio · tarjeta del plan en curso (T068 de la 006)", () => {
  for (const colorScheme of THEMES) {
    test(`Inicio · tarjeta del plan en 390×844, 390×667 y 1440, en Nosotros y en Yo · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      const ids = await seedPlans(pair);
      const visibleName = "Cartagena En curso";

      const us = await signedContext(browser, baseURL!, pair.sara, colorScheme, "us");
      const page = us.page;
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");
      await expect(cards(page)).toHaveCount(1);
      const card = cards(page).first();
      await expect(card).toHaveAttribute("href", `/actividad/planes/${ids.cartagena}`);
      // El nombre accesible es el texto visible (sin ícono de contexto en Nosotros). La inicial gigante de la franja es
      // decorativa (aria-hidden), como en la tarjeta de 06·1: no cuenta como texto.
      const name = await card.evaluate((node) => {
        const copyOf = node.cloneNode(true) as HTMLElement;
        copyOf.querySelectorAll("[aria-hidden=true]").forEach((hidden) => hidden.remove());
        document.body.append(copyOf);
        const text = copyOf.innerText.replace(/\s+/g, " ").trim();
        copyOf.remove();
        return text;
      });
      expect(name.startsWith(visibleName)).toBe(true);
      await expect(card).toHaveAccessibleName(name);
      await expect(card).toContainText("Gastaron $2.400.000");
      await expect(card).toContainText("Quedan $600.000");
      await expect(page.locator("[data-home-plan=before]")).toBeVisible();
      await expect(page.locator("[data-home-plan=after]")).toBeHidden();
      const [cardBox, ctaBox] = await Promise.all([card.boundingBox(), annotate(page).boundingBox()]);
      expect(cardBox!.height, "146 px con presupuesto").toBeCloseTo(146, -1);
      expect(cardBox!.y + cardBox!.height, "la tarjeta va antes de «Anotar gasto»").toBeLessThanOrEqual(ctaBox!.y);
      expect(ctaBox!.y + ctaBox!.height, "«Anotar gasto» entero en la primera pantalla a 390×844, por encima de la barra").toBeLessThanOrEqual(await firstScreenBottom(page));
      // Tabulación: la tarjeta antes que «Anotar gasto».
      await page.locator("body").focus();
      await tabTo(page, /Cartagena En curso/, 40);
      await expect(card).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(annotate(page)).toBeFocused();
      // Movimiento reducido: sin la escala al tocar.
      expect(await card.evaluate((node) => getComputedStyle(node).transitionDuration)).toBe("0s");
      await axe(page, label("Nosotros 390×844"));
      await noHorizontalScroll(page, label("Nosotros 390×844"));

      // Menos de 740 px de alto útil: justo después de «Anotar gasto», que sigue entero en la primera pantalla.
      await page.setViewportSize({ width: 390, height: 667 });
      await expect(page.locator("[data-home-plan=after]")).toBeVisible();
      await expect(page.locator("[data-home-plan=before]")).toBeHidden();
      await expect(cards(page)).toHaveCount(1);
      const [shortCta, shortCard] = await Promise.all([annotate(page).boundingBox(), cards(page).first().boundingBox()]);
      expect(shortCta!.y + shortCta!.height, "«Anotar gasto» entero en la primera pantalla a 390×667, por encima de la barra").toBeLessThanOrEqual(await firstScreenBottom(page));
      expect(shortCta!.y + shortCta!.height, "la tarjeta va después de «Anotar gasto»").toBeLessThanOrEqual(shortCard!.y);
      await axe(page, label("Nosotros 390×667"));

      // 1440: en la fila del héroe, a la derecha (columnas 8 a 12), alineada abajo.
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(page.locator("[data-home-plan=lg]")).toBeVisible();
      await expect(cards(page)).toHaveCount(1);
      const [hero, wide] = await Promise.all([page.locator("#couple-hero").boundingBox(), cards(page).first().boundingBox()]);
      expect(wide!.x, "a la derecha del héroe").toBeGreaterThan(hero!.x + hero!.width / 2);
      expect(wide!.height, "158 px con presupuesto a 1440").toBeCloseTo(158, -1);
      await axe(page, label("Nosotros 1440"));
      await noHorizontalScroll(page, label("Nosotros 1440"));
      await us.context.close();

      // En Yo: el mismo plan de la pareja, solo con su total compartido (el privado de Sara de $150.000 no cambia nada).
      const me = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      await me.page.setViewportSize({ width: 390, height: 844 });
      await me.page.goto("/");
      await expect(cards(me.page)).toHaveCount(1);
      const mine = cards(me.page).first();
      await expect(mine).toHaveAccessibleName(/^Cartagena Plan de la pareja En curso · .+ Gastaron \$2\.400\.000 Quedan \$600\.000 de \$3\.000\.000$/);
      await expect(mine).not.toContainText("2.550.000");
      await expect(mine).not.toContainText(/Solo tú lo ves|privad/i);
      await axe(me.page, label("Yo 390×844"));
      await me.page.setViewportSize({ width: 1440, height: 900 });
      await expect(me.page.locator("[data-home-plan=lg]")).toBeVisible();
      await axe(me.page, label("Yo 1440"));
      await noHorizontalScroll(me.page, label("Yo 1440"));
      await me.context.close();
    });
  }
});
