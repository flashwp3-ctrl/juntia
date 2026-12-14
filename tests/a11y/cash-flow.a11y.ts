// 011 PR B · T030 — axe de Flujo con datos sembrados, en los dos temas, a 390 y 1440.
// Criterio (tasks.md, T030): «axe con sesión en la ruta, en claro y oscuro». Los estados en reposo sin datos (vacío, sin
// cuentas y Nosotros sin pareja) van en route-registry.ts; estos necesitan un ingreso, un gasto, una cuenta con una meta de
// emergencia vinculada y el gasto esencial declarado, sembrados por las funciones reales (src/lib/db/cash-flow.ts y
// net-worth.ts): solo con A11Y_JOB=e2e, y cada título termina en «con sesión». Datos ficticios. Ninguna espera fija.
// Decisión 21: el caso de 390 corre en cada PR; el de 1440 lleva @sweep. El barrido de anchos comprueba que la página no
// se desplace en horizontal.
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { todayInBogota } from "../../src/domain/transactions";
import { declareEssentialExpense, linkGoalToAccount } from "../../src/lib/db/cash-flow";
import { createNetWorthItem } from "../../src/lib/db/net-worth";
import { copy } from "../../src/lib/copy/es";
import { axe, signedContext, sweep } from "../support/a11y";
import { seedCouple, type SeededUser } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const k = copy.cashFlow;
const main = (page: Page) => page.locator("main");
const minor = (pesos: bigint) => (pesos * 100n).toString();

async function bothThemes(page: Page, label: string, width: number) {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme });
    await axe(page, `${colorScheme} ${width}px · ${label}`);
  }
}

async function call(user: SeededUser, name: string, args: Record<string, unknown>) {
  const { data, error } = await user.client.rpc(name, { p_idempotency_key: randomUUID(), ...args });
  if (error) throw error;
  return data as Record<string, unknown>;
}

/** Un ingreso y un gasto de hoy, dos cuentas con su saldo, una meta de emergencia con saldo vinculada a ella y el gasto esencial. */
async function seedFlow(user: SeededUser) {
  const today = todayInBogota();
  await call(user, "create_transaction", { p_type: "income", p_amount_minor: minor(4_200_000n), p_category_id: "income", p_transaction_date: today, p_description: "Salario" });
  await call(user, "create_transaction", { p_type: "expense", p_amount_minor: minor(380_000n), p_category_id: "market", p_transaction_date: today, p_description: "Mercado" });
  const account = await createNetWorthItem(user.client, {
    idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "savings", name: "Cuenta de ahorros", availability: "on_demand",
    maturityDate: null, firstSnapshot: { amountMinor: 6_500_000n * 100n, asOfDate: today },
  });
  // Una segunda cuenta con saldo: «Vincular una meta» solo sale donde hay una meta que vincular (la del fondo ya está en la otra).
  await createNetWorthItem(user.client, {
    idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "cash", name: "Billetera", availability: "on_demand",
    maturityDate: null, firstSnapshot: { amountMinor: 180_000n * 100n, asOfDate: today },
  });
  const goal = await call(user, "create_goal", { p_context: "me", p_name: "Fondo de emergencia", p_goal_type: "emergency", p_target_minor: minor(9_000_000n), p_target_month: null });
  await call(user, "contribute_to_goal", { p_goal_id: goal.id, p_amount_minor: minor(2_600_000n), p_entry_date: today, p_funding_mode: "reserved" });
  await linkGoalToAccount(user.client, { idempotencyKey: randomUUID(), goalId: String(goal.id), itemId: account.itemId, expectedVersion: null });
  await declareEssentialExpense(user.client, { idempotencyKey: randomUUID(), context: "me", amountMinor: 1_950_000n * 100n, expectedCurrentId: null });
}

if (JOB === "e2e") test.describe("Flujo (011, PR B)", () => {
  for (const width of [390, 1440] as const) {
    test(`Flujo · axe de «Entra y sale», «Dónde está el dinero», la cobertura y sus hojas · ${width}px · con sesión`, width === 1440 ? { tag: "@sweep" } : {}, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const pair = await seedCouple({ index: testInfo.parallelIndex * 2 + (width === 390 ? 0 : 1) });
      await seedFlow(pair.sara);
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await page.setViewportSize({ width, height: 900 });

      await page.goto("/plan/flujo");
      await expect(main(page).getByRole("region", { name: k.real.title, exact: true })).toBeVisible();
      await bothThemes(page, "«Entra y sale» del mes en curso", width);
      if (width === 390) await sweep(page, "entra y sale");

      await main(page).getByRole("tab", { name: k.sections.money, exact: true }).click();
      await expect(main(page).getByRole("region", { name: k.coverage.title, exact: true })).toBeVisible();
      await bothThemes(page, "«Dónde está el dinero» con la cobertura teórica", width);
      if (width === 390) await sweep(page, "dónde está el dinero");

      await main(page).getByRole("button", { name: k.coverage.change, exact: true }).click();
      await expect(page.getByRole("dialog", { name: k.essentialSheet.title, exact: true })).toBeVisible();
      await bothThemes(page, "hoja del gasto esencial", width);
      await page.keyboard.press("Escape");
      await main(page).getByRole("button", { name: k.money.earmark.link, exact: true }).first().click();
      await expect(page.getByRole("dialog", { name: k.linkSheet.title("Billetera"), exact: true })).toBeVisible();
      await bothThemes(page, "hoja de vincular una meta", width);
      await page.keyboard.press("Escape");
      await context.close();
    });
  }
});
