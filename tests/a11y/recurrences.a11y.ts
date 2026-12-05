// 007 PR A2a · T077 (FR-081; SC-008). Accesibilidad de Recurrentes: la lista (Yo y Nosotros), crear y el detalle, con editar
// y cambiar frecuencia, en claro y en oscuro. WCAG AA con axe (también el contorno punteado de lo previsto, el importe
// secundario y el rótulo «Estimado»); texto al 200 % sin romper filas a 390; movimiento reducido (las hojas no animan más de
// un fundido); sin scroll horizontal a 360, 390, 430, 1024 y 1440. Como Planes, necesita una pareja con reglas sembradas por la
// función real, que el registro de una sola cuenta no siembra: va aquí, solo con A11Y_JOB=e2e, y cada título termina en
// «con sesión». El vacío, crear sin reglas y la regla no encontrada están en el registro (route-registry.ts, área recurrentes).
import { expect, test, type Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { axe, largeText, overflow, signedContext } from "../support/a11y";
import { LONG_NAME, seedRecurrences } from "../support/recurrences";
import { seedCouple } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const WIDTHS = [360, 390, 430, 1024, 1440] as const;
const r = copy.recurrences;

async function noHorizontalScroll(page: Page, label: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const result = await overflow(page);
    expect.soft(result.scrollWidth, `${label} · ${width}px: scroll horizontal (${result.wide.join(", ")})`).toBeLessThanOrEqual(result.clientWidth);
  }
  await page.setViewportSize({ width: 390, height: 900 });
}

/** Con movimiento reducido, lo que anima al abrir una hoja es como mucho un fundido corto. */
async function reducedMotion(page: Page, label: string) {
  const longest = await page.evaluate(() => Math.max(0, ...document.getAnimations().map((a) => Number(a.effect?.getComputedTiming().duration ?? 0))));
  expect.soft(longest, `${label}: con movimiento reducido, nada anima más de 200 ms`).toBeLessThanOrEqual(200);
}

if (JOB === "e2e") test.describe("Recurrentes · lista, crear, detalle, editar y cambiar frecuencia (PR A2a de la 007)", () => {
  for (const colorScheme of THEMES) {
    test(`Recurrentes · axe de la lista, crear, el detalle y sus hojas · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      const ids = await seedRecurrences(pair);

      const me = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      const page = me.page;
      await page.goto("/plan/recurrentes");
      await expect(page.getByRole("heading", { name: r.list.sections.expense })).toBeVisible();
      await axe(page, label("lista en Yo"));
      await noHorizontalScroll(page, label("lista en Yo"));
      await largeText(page, label("lista en Yo"));

      await page.getByRole("link", { name: r.list.create }).filter({ visible: true }).first().click();
      await expect(page.getByRole("dialog", { name: r.form.createTitle })).toBeVisible();
      await reducedMotion(page, label("hoja de crear"));
      await axe(page, label("hoja de crear"));
      await page.keyboard.press("Escape");

      for (const [id, state] of [[ids.cuota, "detalle con N y nombre de 60"], [ids.servicios, "detalle con rango"], [ids.local, "detalle de ingreso condicional sin importe"]] as const) {
        await page.goto(`/plan/recurrentes/${id}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await axe(page, label(state));
        await noHorizontalScroll(page, label(state));
      }
      await page.goto(`/plan/recurrentes/${ids.cuota}`);
      await expect(page.getByRole("heading", { level: 1, name: LONG_NAME })).toBeVisible();
      await largeText(page, label("detalle con N y nombre de 60"));

      await page.goto(`/plan/recurrentes/${ids.arriendo}/editar`);
      await expect(page.getByRole("dialog", { name: r.edit.title("Arriendo") })).toBeVisible();
      await reducedMotion(page, label("hoja de editar"));
      await axe(page, label("hoja de editar"));
      await page.goto(`/plan/recurrentes/${ids.cuota}/editar?vista=frecuencia`);
      await expect(page.getByRole("dialog", { name: r.change.title(LONG_NAME) })).toBeVisible();
      await axe(page, label("hoja de cambiar frecuencia"));
      await noHorizontalScroll(page, label("hoja de cambiar frecuencia"));
      await me.context.close();

      // En Nosotros: solo lo compartido, con su nota; crear de la pareja y el detalle con pagador, reparto y autoría.
      const us = await signedContext(browser, baseURL!, pair.sara, colorScheme, "us");
      await us.page.goto("/plan/recurrentes");
      await expect(us.page.getByText(r.list.usNote)).toBeVisible();
      await axe(us.page, label("lista en Nosotros"));
      await noHorizontalScroll(us.page, label("lista en Nosotros"));
      await us.page.getByRole("link", { name: r.list.createUs }).filter({ visible: true }).first().click();
      await expect(us.page.getByRole("dialog", { name: r.form.createTitleUs })).toBeVisible();
      await axe(us.page, label("hoja de crear de la pareja"));
      await us.page.goto(`/plan/recurrentes/${ids.internet}`);
      await expect(us.page.getByRole("heading", { level: 1, name: "Internet" })).toBeVisible();
      await axe(us.page, label("detalle compartido"));
      await us.context.close();
    });
  }
});
