// 010 PR B · T031 — axe de Patrimonio con elementos sembrados, en los dos temas, a 390 y 1440.
// Criterio (tasks.md, T031): «axe con sesión, en claro y oscuro, a 390 y 1440». Los estados en reposo sin elementos (vacío,
// Nosotros sin pareja y no encontrado) van en route-registry.ts; estos necesitan cuentas, un bien con su crédito y una otra
// deuda de Yo, y un elemento de Nosotros, sembrados por las funciones reales (src/lib/db/net-worth.ts y credits.ts): solo con
// A11Y_JOB=e2e, y cada título termina en «con sesión». Datos ficticios. Ninguna espera fija. Decisión 21: el caso de 390 corre
// en cada PR; el de 1440 lleva @sweep. El barrido de anchos comprueba que la página no se desplace en horizontal.
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { shiftMonth, todayInBogota } from "../../src/domain/transactions";
import { createCredit } from "../../src/lib/db/credits";
import { createNetWorthItem, linkCreditToItem } from "../../src/lib/db/net-worth";
import { copy } from "../../src/lib/copy/es";
import { axe, signedContext, sweep } from "../support/a11y";
import { seedCouple, type SeededUser } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const k = copy.netWorth;
const main = (page: Page) => page.locator("main");

async function bothThemes(page: Page, label: string, width: number) {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme });
    await axe(page, `${colorScheme} ${width}px · ${label}`);
  }
}

/** Una cuenta al día, un CDT desactualizado, una cuenta sin saldo, un bien con su crédito y una otra deuda; y uno de Nosotros. */
async function seedNetWorth(user: SeededUser) {
  const today = todayInBogota();
  const old = `${shiftMonth(today.slice(0, 7), -5)}-01`;
  const item = (over: Parameters<typeof createNetWorthItem>[1]) => createNetWorthItem(user.client, over);
  await item({ idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "savings", name: "Cuenta de ahorros", availability: "on_demand", firstSnapshot: { amountMinor: 8_420_000n * 100n, asOfDate: today } });
  await item({ idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "cdt", name: "CDT", availability: "term", firstSnapshot: { amountMinor: 20_000_000n * 100n, asOfDate: old } });
  await item({ idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "cash", name: "Efectivo", availability: "on_demand" });
  const home = await item({ idempotencyKey: randomUUID(), context: "me", itemClass: "asset", itemType: "home", name: "Apartamento", availability: null, firstSnapshot: { amountMinor: 320_000_000n * 100n, asOfDate: old } });
  await item({ idempotencyKey: randomUUID(), context: "me", itemClass: "liability", itemType: "credit_card", name: "Tarjeta", availability: null, firstSnapshot: { amountMinor: 1_250_000n * 100n, asOfDate: today } });
  const start = `${shiftMonth(today.slice(0, 7), -14)}-05`;
  const credit = await createCredit(user.client, {
    idempotencyKey: randomUUID(), context: "me", name: "Crédito hipotecario", startKind: "disbursement", startDate: start, rateEaMillionths: 108_000,
    termMonths: 180, firstDueDate: `${shiftMonth(today.slice(0, 7), -13)}-05`, payDay: 5, principalMinor: 150_000_000n * 100n, installmentMinor: 1_700_000n * 100n,
  });
  await linkCreditToItem(user.client, { idempotencyKey: randomUUID(), itemId: home.itemId, expectedVersion: home.version, creditId: credit.creditId });
  const us = await item({ idempotencyKey: randomUUID(), context: "us", itemClass: "asset", itemType: "vehicle", name: "Carro", availability: null, firstSnapshot: { amountMinor: 60_000_000n * 100n, asOfDate: today } });
  return { home: home.itemId, us: us.itemId };
}

if (JOB === "e2e") test.describe("Patrimonio (010, PR B)", () => {
  for (const width of [390, 1440] as const) {
    test(`Patrimonio · axe del resumen, «Revisar saldos», el alta, el detalle y Nosotros · ${width}px · con sesión`, width === 1440 ? { tag: "@sweep" } : {}, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const pair = await seedCouple({ index: testInfo.parallelIndex * 2 + (width === 390 ? 0 : 1) });
      const ids = await seedNetWorth(pair.sara);
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await page.setViewportSize({ width, height: 900 });

      await page.goto("/plan/patrimonio");
      await expect(main(page).getByRole("region", { name: k.sections.accounts })).toBeVisible();
      await bothThemes(page, "resumen de Yo con tu parte de Nosotros aparte", width);
      if (width === 390) await sweep(page, "resumen");

      await main(page).getByRole("button", { name: k.actions.review }).first().click();
      await expect(page.getByRole("dialog", { name: k.review.title })).toBeVisible();
      await bothThemes(page, "«Revisar saldos»", width);
      await page.keyboard.press("Escape");
      await main(page).getByRole("button", { name: k.actions.add, exact: true }).click();
      await expect(page.getByRole("dialog", { name: k.form.createTitle })).toBeVisible();
      await bothThemes(page, "agregar a Patrimonio", width);
      await page.keyboard.press("Escape");

      await page.goto(`/plan/patrimonio/${ids.home}`);
      await expect(main(page).getByRole("heading", { name: "Apartamento", level: 1 })).toBeVisible();
      await expect(main(page).getByText(k.detail.credit.equity)).toBeVisible();
      await bothThemes(page, "detalle de un bien con su crédito", width);
      if (width === 390) await sweep(page, "detalle");

      await context.close();
      const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
      await us.page.setViewportSize({ width, height: 900 });
      await us.page.goto("/plan/patrimonio");
      await expect(main(us.page).getByRole("region", { name: k.sections.assets })).toBeVisible();
      await bothThemes(us.page, "resumen de Nosotros", width);
      await us.page.goto(`/plan/patrimonio/${ids.us}`);
      await expect(main(us.page).getByRole("heading", { name: "Carro", level: 1 })).toBeVisible();
      await bothThemes(us.page, "detalle de Nosotros", width);
      await us.context.close();
    });
  }
});
