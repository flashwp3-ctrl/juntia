// 009 PR B · T032 — axe de Créditos y deudas con un crédito sembrado, en los dos temas, a 390 y 1440.
// Criterio (tasks.md, T032): «axe con sesión, en claro y oscuro, de 360 a 1440». Los estados en reposo sin crédito (vacío,
// Nosotros sin pareja, registrar y no encontrado) van en route-registry.ts; estos necesitan un crédito de Yo con seguros y un
// abono, y uno de Nosotros, sembrados por las funciones reales (src/lib/db/credits.ts): solo con A11Y_JOB=e2e, y cada
// título termina en «con sesión». Datos ficticios. Ninguna espera fija. Decisión 21: el caso de 390 corre en cada PR; el de
// 1440 lleva @sweep, como los 1440 px de los demás archivos. El barrido de anchos (360 a 1440) comprueba que la página no se
// desplace en horizontal, también en la tabla a 390.
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { shiftMonth, todayInBogota } from "../../src/domain/transactions";
import { createCredit, recordCreditEvent } from "../../src/lib/db/credits";
import { copy } from "../../src/lib/copy/es";
import { axe, signedContext, sweep } from "../support/a11y";
import { seedCouple, type SeededUser } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const k = copy.credits;
const main = (page: Page) => page.locator("main");

async function bothThemes(page: Page, label: string, width: number) {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme });
    await axe(page, `${colorScheme} ${width}px · ${label}`);
  }
}

/** Un crédito desde el desembolso, hace 14 meses, con seguros y un abono; y uno de Nosotros. */
async function seedCredits(user: SeededUser) {
  const today = todayInBogota();
  const start = `${shiftMonth(today.slice(0, 7), -14)}-05`;
  const first = `${shiftMonth(today.slice(0, 7), -13)}-05`;
  const terms = { startKind: "disbursement" as const, startDate: start, rateEaMillionths: 108_000, termMonths: 180, firstDueDate: first, payDay: 5 };
  const me = await createCredit(user.client, {
    idempotencyKey: randomUUID(), context: "me", name: "Apartamento", ...terms,
    principalMinor: 150_000_000n * 100n, installmentMinor: 1_700_000n * 100n, insuranceMinor: 120_000n * 100n,
  });
  await recordCreditEvent(user.client, {
    idempotencyKey: randomUUID(), creditId: me.creditId, expectedVersion: me.version,
    event: { kind: "prepayment", effectiveDate: `${shiftMonth(today.slice(0, 7), -2)}-10`, amountMinor: 5_000_000n * 100n, mode: "term" },
  });
  const us = await createCredit(user.client, {
    idempotencyKey: randomUUID(), context: "us", name: "Carro", ...terms, termMonths: 60,
    principalMinor: 40_000_000n * 100n, installmentMinor: 880_000n * 100n,
  });
  return { me: me.creditId, us: us.creditId };
}

if (JOB === "e2e") test.describe("Créditos y deudas (009, PR B)", () => {
  for (const width of [390, 1440] as const) {
    test(`Créditos · axe de la lista, el detalle, las hojas, la tabla, el simulador y Nosotros · ${width}px · con sesión`, width === 1440 ? { tag: "@sweep" } : {}, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const pair = await seedCouple({ index: testInfo.parallelIndex * 2 + (width === 390 ? 0 : 1) });
      const ids = await seedCredits(pair.sara);
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await page.setViewportSize({ width, height: 900 });

      await page.goto("/plan/creditos");
      await expect(main(page).getByRole("region", { name: k.list.shared })).toBeVisible();
      await bothThemes(page, "lista de Yo con Nosotros aparte", width);

      await page.goto(`/plan/creditos/${ids.me}`);
      await expect(main(page).getByRole("heading", { name: "Apartamento", level: 1 })).toBeVisible();
      await bothThemes(page, "detalle de Yo", width);

      await main(page).getByRole("button", { name: k.actions.prepayment }).click();
      await expect(page.getByRole("dialog", { name: k.prepaymentSheet.title })).toBeVisible();
      await bothThemes(page, "hoja del abono", width);
      await page.keyboard.press("Escape");
      await main(page).getByRole("button", { name: k.actions.statement }).click();
      await expect(page.getByRole("dialog", { name: k.statementSheet.title })).toBeVisible();
      await bothThemes(page, "hoja del saldo del extracto", width);
      await page.keyboard.press("Escape");

      await page.goto(`/plan/creditos/${ids.me}/tabla`);
      await expect(main(page).getByRole("heading", { name: k.table.title, level: 1 })).toBeVisible();
      await bothThemes(page, "tabla de cuotas", width);
      if (width === 390) await sweep(page, "tabla de cuotas");

      await page.goto(`/plan/creditos/${ids.me}/simular`);
      await main(page).getByRole("textbox", { name: k.simulator.amount }).fill("10000000");
      await expect(main(page).getByRole("heading", { name: k.simulator.term })).toBeVisible();
      await bothThemes(page, "simulador con las dos alternativas", width);
      if (width === 390) await sweep(page, "simulador");

      await context.close();
      const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
      await us.page.setViewportSize({ width, height: 900 });
      await us.page.goto(`/plan/creditos/${ids.us}`);
      await expect(main(us.page).getByText(k.shares.title)).toBeVisible();
      await bothThemes(us.page, "detalle de Nosotros con la responsabilidad acordada", width);
      if (width === 390) await sweep(us.page, "detalle de Nosotros");
      await us.context.close();
    });
  }
});
