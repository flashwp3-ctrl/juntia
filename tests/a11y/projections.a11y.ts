// 012 PR B · T031 — axe de Proyecciones con datos sembrados, en los dos temas, a 390 y 1440 (SC-009). Los estados en reposo
// sin datos van en route-registry.ts; estos necesitan una cuenta con saldo, un ingreso recurrente y un escenario, sembrados
// por las funciones reales: solo con A11Y_JOB=e2e, y cada título termina en «con sesión». Datos ficticios. Ninguna espera
// fija. Decisión 21: el caso de 390 corre en cada PR; el de 1440 lleva @sweep.
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { todayInBogota } from "../../src/domain/transactions";
import { createNetWorthItem } from "../../src/lib/db/net-worth";
import { saveScenario } from "../../src/lib/db/projections";
import { copy } from "../../src/lib/copy/es";
import { axe, signedContext, sweep } from "../support/a11y";
import { seedCouple, type SeededUser } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const k = copy.projections;
const main = (page: Page) => page.locator("main");

async function bothThemes(page: Page, label: string, width: number) {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme });
    await axe(page, `${colorScheme} ${width}px · ${label}`);
  }
}

/** Una cuenta a la vista, un ingreso mensual y un escenario «Viaje» con un gasto único. */
async function seedProjection(user: SeededUser): Promise<string> {
  const today = todayInBogota();
  await createNetWorthItem(user.client, {
    idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "savings", name: "Cuenta de ahorros", availability: "on_demand",
    maturityDate: null, firstSnapshot: { amountMinor: 6_500_000n * 100n, asOfDate: today },
  });
  const { error } = await user.client.rpc("create_recurring_rule", {
    p_idempotency_key: randomUUID(), p_kind: "income", p_context: "me", p_goal_id: null, p_unit: "month", p_interval: 1, p_start_date: today,
    p_day: { ref_day: Number(today.slice(8)) }, p_end_date: null, p_occurrence_count: null,
    p_version: { name: "Salario", amount_kind: "fixed", amount_minor: (4_200_000n * 100n).toString(), income_type: "usual", certainty: "fixed" },
  });
  if (error) throw error;
  const saved = await saveScenario(user.client, {
    idempotencyKey: randomUUID(), context: "me", scenarioId: null, expectedVersion: null, name: "Viaje", horizonMonths: 6,
    adjustments: [{ id: randomUUID(), position: 1, kind: "expense_once", label: "Viaje", amount: 1_200_000n, startsOn: today, installments: null, shareFirstMemberBp: null }],
  });
  return saved.scenarioId;
}

if (JOB === "e2e") test.describe("Proyecciones (012, PR B)", () => {
  for (const width of [390, 1440] as const) {
    test(`Proyecciones · axe de la base, los escenarios, el editor con su hoja y la comparación · ${width}px · con sesión`, width === 1440 ? { tag: "@sweep" } : {}, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const pair = await seedCouple({ index: testInfo.parallelIndex * 2 + (width === 390 ? 0 : 1) });
      const scenarioId = await seedProjection(pair.sara);
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await page.setViewportSize({ width, height: 900 });

      await page.goto("/plan/proyecciones");
      await expect(main(page).getByRole("region", { name: k.assumptions.title, exact: true })).toBeVisible();
      await bothThemes(page, "la base", width);
      if (width === 390) await sweep(page, "la base");

      await main(page).getByRole("button", { name: k.assumptions.declare, exact: true }).click();
      await expect(page.getByRole("dialog", { name: k.assumptions.sheetTitle, exact: true })).toBeVisible();
      await bothThemes(page, "hoja de los supuestos", width);
      await page.keyboard.press("Escape");

      await page.goto(`/plan/proyecciones?seccion=escenarios&compara=${scenarioId}`);
      await expect(main(page).getByRole("region", { name: k.compare.title, exact: true })).toBeVisible();
      await bothThemes(page, "lista y comparación", width);
      if (width === 390) await sweep(page, "comparación");

      await page.goto(`/plan/proyecciones?seccion=escenarios&escenario=${scenarioId}`);
      await expect(main(page).getByLabel(k.editor.name)).toHaveValue("Viaje");
      await bothThemes(page, "editor", width);
      if (width === 390) await sweep(page, "editor");

      await main(page).getByRole("button", { name: k.editor.add, exact: true }).click();
      const dialog = page.getByRole("dialog", { name: k.editor.addTitle, exact: true });
      await expect(dialog).toBeVisible();
      await bothThemes(page, "selector de tipo de ajuste", width);
      await dialog.getByRole("button", { name: new RegExp(k.kinds.expense_monthly) }).click();
      await bothThemes(page, "hoja de gasto mensual", width);
      await page.keyboard.press("Escape");
      await context.close();
    });
  }
});
