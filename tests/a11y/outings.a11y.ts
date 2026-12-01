// 006 PR B · T070 / FR-071; SC-007. Accesibilidad de Planes: la lista y el detalle en claro y en oscuro, los estados de FR-071
// (con presupuesto, excedido, sin presupuesto, personal, cerrado, privado propio aparte) y las hojas de crear, añadir gastos y
// cerrar, y sin scroll horizontal a 360, 390, 430, 1024 y 1440. Como Metas y Balance, necesita una pareja con planes
// sembrados por las funciones reales, que el registro de una sola cuenta no siembra: va aquí, solo con A11Y_JOB=e2e, y cada
// título termina en «con sesión».
import { expect, test, type Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { axe, overflow, signedContext, tabTo } from "../support/a11y";
import { seedPlans } from "../support/outings";
import { seedCouple } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const WIDTHS = [360, 390, 430, 1024, 1440] as const;

async function noHorizontalScroll(page: Page, label: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const result = await overflow(page);
    expect(result.scrollWidth, `${label} · ${width}px: scroll horizontal (${result.wide.join(", ")})`).toBeLessThanOrEqual(result.clientWidth);
  }
  await page.setViewportSize({ width: 390, height: 900 });
}

if (JOB === "e2e") test.describe("Planes · lista, detalle y hojas (PR B de la 006)", () => {
  for (const colorScheme of THEMES) {
    test(`Planes · axe de la lista, el detalle, sus estados y sus hojas · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      const ids = await seedPlans(pair);

      const us = await signedContext(browser, baseURL!, pair.sara, colorScheme, "us");
      const page = us.page;
      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto("/actividad/planes");
      await expect(page.getByRole("heading", { name: copy.outings.list.active })).toBeVisible();
      await axe(page, label("lista en Nosotros"));
      await noHorizontalScroll(page, label("lista en Nosotros"));

      await page.getByRole("button", { name: copy.outings.list.create }).filter({ visible: true }).first().click();
      await expect(page.getByRole("dialog", { name: copy.outings.form.createTitle })).toBeVisible();
      await axe(page, label("hoja de crear plan"));
      await page.keyboard.press("Escape");

      for (const [id, state] of [[ids.cartagena, "detalle con presupuesto"], [ids.boda, "detalle excedido"], [ids.santa, "detalle cerrado"]] as const) {
        await page.goto(`/actividad/planes/${id}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await axe(page, label(state));
        await noHorizontalScroll(page, label(state));
      }

      await page.goto(`/actividad/planes/${ids.cartagena}`);
      await page.getByRole("button", { name: copy.outings.actions.addExpenses }).filter({ visible: true }).first().click();
      await expect(page.getByRole("dialog", { name: copy.outings.add.title("Cartagena") }).getByText("Propinas")).toBeVisible();
      await axe(page, label("hoja de añadir gastos"));
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: copy.outings.actions.close }).filter({ visible: true }).first().click();
      await expect(page.getByRole("alertdialog", { name: copy.outings.detail.closeTitle("Cartagena") })).toBeVisible();
      await axe(page, label("confirmación de cerrar"));
      await page.keyboard.press("Escape");
      // F130-8: en Anotar a 390, con la sugerencia «¿Es de Cartagena?», el foco del teclado la deja entera a la vista, por
      // encima del pie fijo con «Guardar» (no tapada a medias), y se puede pulsar.
      await page.goto("/actividad/planes");
      await page.locator("body").focus();
      await page.keyboard.press("n");
      const suggestion = page.getByRole("button", { name: copy.outings.picker.suggestion("Cartagena") });
      await expect(suggestion).toBeVisible();
      await tabTo(page, copy.outings.picker.suggestion("Cartagena"), 60);
      await expect(suggestion).toBeFocused();
      const [chipBox, saveBox] = await Promise.all([suggestion.boundingBox(), page.getByRole("button", { name: /^Guardar/ }).boundingBox()]);
      expect(chipBox!.y + chipBox!.height, "la sugerencia enfocada queda por encima de «Guardar»").toBeLessThanOrEqual(saveBox!.y);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") })).toBeVisible();
      await page.keyboard.press("Escape");

      await us.context.close();

      // En Yo: los dos grupos de la lista, el privado propio aparte (Q6) y un plan personal sin fechas ni presupuesto.
      const me = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      await me.page.setViewportSize({ width: 390, height: 900 });
      await me.page.goto("/actividad/planes");
      await expect(me.page.getByRole("heading", { name: copy.outings.list.mine })).toBeVisible();
      await axe(me.page, label("lista en Yo"));
      await me.page.goto(`/actividad/planes/${ids.cartagena}`);
      await expect(me.page.getByRole("heading", { name: copy.outings.detail.privateTitle })).toBeVisible();
      await axe(me.page, label("detalle con privado propio"));
      await noHorizontalScroll(me.page, label("detalle con privado propio"));
      await me.page.goto(`/actividad/planes/${ids.pueblo}`);
      await expect(me.page.getByRole("heading", { level: 1, name: "Ir al pueblo" })).toBeVisible();
      await axe(me.page, label("detalle personal sin fechas ni presupuesto"));
      await me.context.close();
    });
  }
});
