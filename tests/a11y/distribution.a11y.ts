// 008 PR B · T064 — axe, geometría y foco de la Distribución mensual.
// Criterio literal (tasks.md, T064): «los estados interactivos de R16 (edición, diálogo, guardando, conflicto, error de
// guardado, historial abierto, "Quitar ajuste"), la geometría de R17 (flechas ≥ 44 × 44 con nombre que incluye el mes de
// destino; chips con semántica nativa y ≥ 44 × 44; "Volver a Plan" como link de ≥ 44 px de alto) a 390 y 1440,
// color-contrast en el estado guardando sin la exención de los controles inactivos para el texto explicativo (nota 4), y el
// foco de teclado (orden lógico, foco visible, vuelta al disparador al cerrar hoja, diálogo e historial; al mensaje en el
// conflicto)». Los estados en reposo (vacío en Yo, Nosotros sin pareja y sin cifras, crear) van en route-registry.ts; estos
// necesitan una pareja con distribuciones sembradas por las funciones reales (tests/support/distribution.ts): solo con
// A11Y_JOB=e2e, y cada título termina en «con sesión». Ninguna espera fija. Decisión 21: el caso de 390 corre en cada PR; el
// de 1440 lleva @sweep (barrido a mano en cada hito), como los 1440 px de los demás archivos.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addMonths } from "../../src/domain/distribution";
import { distributionScreen, saveDistributionStanding } from "../../src/lib/db/distribution";
import { copy } from "../../src/lib/copy/es";
import { monthName } from "../../src/lib/format";
import { axe, signedContext, target44 } from "../support/a11y";
import { seedDistribution } from "../support/distribution";
import { seedCouple } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const c = copy.distribution;
const param = (month: string) => month.slice(0, 7);
const main = (page: Page) => page.locator("main");
const long = (month: string) => `${monthName(month)} de ${month.slice(0, 4)}`;

async function bothThemes(page: Page, label: string, width: number) {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme });
    await axe(page, `${colorScheme} ${width}px · ${label}`);
  }
}
/** Retiene la Server Action (POST) para auditar «Guardando…», o la corta para el error de guardado. */
async function holdActions(page: Page, mode: "hold" | "abort") {
  // Retener: la petición queda sin respuesta hasta que se cierra el contexto (no hay espera fija; el contexto la cancela).
  const never = new Promise<void>(() => {});
  // La vista (edición en línea a 1440) y la página de edición: las dos rutas de la distribución.
  await page.route((url) => url.pathname.startsWith("/plan/distribucion"), async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    if (mode === "abort") return route.abort("internetdisconnected");
    await never;
  });
}

if (JOB === "e2e") test.describe("Distribución mensual (008, PR B)", () => {
  for (const width of [390, 1440] as const) {
    test(`Distribución · axe de la vista, la edición, el diálogo, guardando, el error, el conflicto, el historial y «Quitar ajuste» · ${width}px · con sesión`, width === 1440 ? { tag: "@sweep" } : {}, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const pair = await seedCouple({ index: testInfo.parallelIndex * 2 + (width === 390 ? 0 : 1) });
      const seed = await seedDistribution(pair);
      const m = seed.month;
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await page.setViewportSize({ width, height: 900 });

      // La vista de Yo y la geometría de R17.
      await page.goto(`/plan/distribucion?mes=${param(m)}`);
      await expect(main(page).getByRole("region", { name: c.unassigned.label })).toBeVisible();
      await bothThemes(page, "vista de Yo", width);
      await target44(page, c.month.next(long(addMonths(m, 1))), "link");
      await target44(page, c.month.previous(long(addMonths(m, -1))), "link");
      const back = await page.getByRole("link", { name: `${c.back.prefix}${c.back.label}` }).boundingBox();
      expect.soft(back?.height ?? 0, "«Volver a Plan»: alto").toBeGreaterThanOrEqual(44);

      // La edición (página a 390; en línea a 1440) y el foco de teclado hasta Guardar.
      if (width === 390) await page.goto(`/plan/distribucion/editar?contexto=me&mes=${param(m)}`);
      else await main(page).getByRole("button", { name: c.actions.edit(monthName(m)) }).click();
      const form = page.getByRole("form", { name: c.editor.title(monthName(m)) });
      await expect(form).toBeVisible();
      await bothThemes(page, "edición", width);
      for (const name of [c.editor.goal, c.editor.provision]) await target44(page, name, "radio");

      // Elegir metas: la hoja y la vuelta del foco a su disparador.
      const choose = form.getByRole("button", { name: c.editor.chooseMe });
      await choose.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog", { name: c.editor.chooseMe })).toBeVisible();
      await bothThemes(page, "hoja de elegir metas", width);
      await page.keyboard.press("Escape");
      await expect(choose, "el foco vuelve a «Elegir metas»").toBeFocused();

      // El diálogo del mes en curso: Guardar espera la elección; Cancelar devuelve el foco a «Guardar distribución».
      const save = form.getByRole("button", { name: c.editor.save });
      await save.focus();
      await page.keyboard.press("Enter");
      const scope = page.getByRole("dialog", { name: c.scope.title });
      await expect(scope.getByRole("button", { name: c.scope.save })).toHaveAttribute("aria-disabled", "true");
      await scope.getByRole("radio", { name: c.scope.only.title }).check();
      await bothThemes(page, "diálogo «¿Desde cuándo vale este cambio?»", width);
      await page.keyboard.press("Escape");
      await expect(save, "el foco vuelve a Guardar").toBeFocused();

      // Guardando: color-contrast sin la exención de los inactivos para el texto explicativo (nota 4).
      await holdActions(page, "hold");
      await save.click();
      await scope.getByRole("radio", { name: c.scope.from.title }).check();
      await scope.getByRole("button", { name: c.scope.save }).click();
      await expect(form.getByText(c.editor.savingNote)).toBeVisible();
      for (const colorScheme of THEMES) {
        await page.emulateMedia({ colorScheme });
        const contrast = await new AxeBuilder({ page }).include("main [role=status]").withRules(["color-contrast"]).analyze();
        expect.soft(contrast.violations, `${colorScheme} ${width}px · contraste del texto «Guardando…»`).toEqual([]);
      }
      await bothThemes(page, "guardando", width);
      await context.close();

      // El error de guardado (resultado desconocido): alerta con Reintentar.
      const failing = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await failing.page.setViewportSize({ width, height: 900 });
      await failing.page.goto(`/plan/distribucion/editar?contexto=me&mes=${param(m)}`);
      await holdActions(failing.page, "abort");
      await failing.page.getByRole("button", { name: c.editor.save }).click();
      await failing.page.getByRole("dialog", { name: c.scope.title }).getByRole("radio", { name: c.scope.from.title }).check();
      await failing.page.getByRole("dialog", { name: c.scope.title }).getByRole("button", { name: c.scope.save }).click();
      await expect(main(failing.page).getByRole("alert")).toBeVisible();
      await bothThemes(failing.page, "error de guardado", width);
      await failing.context.close();

      // El conflicto en Nosotros: el foco va al mensaje.
      const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
      await us.page.setViewportSize({ width, height: 900 });
      await us.page.goto(`/plan/distribucion/editar?contexto=us&mes=${param(m)}`);
      await expect(us.page.getByRole("form", { name: c.editor.title(monthName(m)) })).toBeVisible();
      const fresh = await distributionScreen(pair.tomas.client, { context: "us", month: m });
      await saveDistributionStanding(pair.tomas.client, {
        idempotencyKey: crypto.randomUUID(), context: "us", expectedVersion: fresh.version, seenMonth: m,
        payload: { base: { mode: "none" }, allocations: fresh.allocations.map((a) => (a.destination === "day_to_day" ? { ...a, amount_minor: "90000000" } : a)), provision_goal_ids: [] },
      });
      await us.page.getByRole("button", { name: c.editor.save }).click();
      await us.page.getByRole("dialog", { name: c.scope.title }).getByRole("radio", { name: c.scope.from.title }).check();
      await us.page.getByRole("dialog", { name: c.scope.title }).getByRole("button", { name: c.scope.save }).click();
      await expect(main(us.page).getByRole("alert")).toContainText(c.conflict.partner("Tomás"));
      await expect.poll(() => us.page.evaluate(() => document.activeElement?.getAttribute("role")), { message: "el foco va al mensaje del conflicto" }).toBe("alert");
      await bothThemes(us.page, "conflicto en Nosotros", width);

      // El historial de Nosotros: hoja a 390, panel a 1440; el foco vuelve a «Ver historial».
      await us.page.goto(`/plan/distribucion?mes=${param(m)}`);
      const history = main(us.page).getByRole("button", { name: c.actions.history });
      await history.focus();
      await us.page.keyboard.press("Enter");
      await expect(us.page.getByRole("dialog", { name: c.history.titleUs })).toBeVisible();
      await expect(us.page.getByText(c.history.version(1)).first()).toBeVisible();
      await bothThemes(us.page, "historial de Nosotros", width);
      await us.page.keyboard.press("Escape");
      await expect(history, "el foco vuelve a «Ver historial»").toBeFocused();
      await us.context.close();

      // «Quitar ajuste» en el mes del ajuste sembrado (+2): la confirmación y la vuelta del foco.
      const clear = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await clear.page.setViewportSize({ width, height: 900 });
      await clear.page.goto(`/plan/distribucion?mes=${param(addMonths(m, 2))}`);
      const trigger = main(clear.page).getByRole("button", { name: c.actions.clearAdjustment(monthName(addMonths(m, 2))) });
      await trigger.focus();
      await clear.page.keyboard.press("Enter");
      await expect(clear.page.getByRole("alertdialog", { name: c.clear.title(monthName(addMonths(m, 2))) })).toBeVisible();
      await bothThemes(clear.page, "«Quitar ajuste»", width);
      await clear.page.keyboard.press("Escape");
      await expect(trigger, "el foco vuelve a «Quitar ajuste»").toBeFocused();
      await clear.context.close();
    });
  }
});
