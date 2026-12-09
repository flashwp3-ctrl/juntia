// 007 PR C · menor 7 de la revisión del PR #167 (FR-081; ADR-019; comp 07·14). Accesibilidad de los Atajos con datos, en
// claro y en oscuro: Mi cuenta › Atajos con atajos y con el aviso del tope (ADR-019 P1), y Anotar con la fila de Atajos.
// La lista vacía ya está en el registro (route-registry.ts, «/cuenta/atajos · A1 lista»). Como Recurrentes, necesita una
// pareja con atajos sembrados por la función real, que el registro de una sola cuenta no siembra: va aquí, solo con
// A11Y_JOB=e2e, y cada título termina en «con sesión». Tres pasadas de axe por tema.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { axe, signedContext } from "../support/a11y";
import { seedCouple, type SeededUser } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const t = copy.presets;

async function preset(user: SeededUser, context: "me" | "couple", name: string, category: string, extra: Record<string, unknown> = {}) {
  const { error } = await user.client.rpc("create_capture_preset", {
    p_idempotency_key: randomUUID(), p_context: context, p_kind: "expense", p_name: name, p_category_id: category,
    p_amount_minor: null, p_note: null, p_payer_user_id: null, p_split_mode: null, p_split_percents: null, p_parts: null, ...extra,
  });
  if (error) throw new Error(`create_capture_preset: ${error.message}`);
}

if (JOB === "e2e") test.describe("Atajos · la lista, el tope y la fila en Anotar (PR C de la 007)", () => {
  for (const colorScheme of THEMES) {
    test(`Atajos · axe de la lista con atajos, el aviso del tope y Anotar con la fila · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      // Sara en su tope privado (10), con uno de la pareja con reparto y uno con solo el pagador (I1).
      for (let i = 1; i <= 10; i++) await preset(pair.sara, "me", `Atajo privado ${i}`, i % 2 ? "market" : "transport", i === 1 ? { p_amount_minor: "2500000", p_note: "Corrientazo" } : {});
      await preset(pair.sara, "couple", "Arriendo", "home", { p_payer_user_id: pair.sara.id, p_split_mode: "percent", p_split_percents: [60, 40] });
      await preset(pair.tomas, "couple", "Cena", "restaurants", { p_payer_user_id: pair.tomas.id });

      const { context, page } = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      await page.goto("/cuenta/atajos");
      await expect(page.getByRole("list", { name: t.screen.list }).getByRole("listitem")).toHaveCount(12);
      await expect(page.getByText(t.screen.limit.me(10))).toBeVisible();
      await axe(page, label("lista con atajos y el aviso del tope privado"));

      await page.goto("/");
      await page.locator("[data-context-selector][data-hydrated]").first().waitFor({ state: "attached" });
      await page.locator("body").focus();
      await page.keyboard.press("n");
      const sheet = page.getByRole("dialog", { name: copy.annotate.title.expense });
      await expect(sheet.getByRole("toolbar", { name: t.row.label }).getByRole("button")).toHaveCount(12);
      await axe(page, label("Anotar con la fila de Atajos"));
      await sheet.getByRole("button", { name: t.row.use("Arriendo") }).click();
      await expect(sheet.getByText(new RegExp(t.row.notSaved))).toBeVisible();
      await axe(page, label("Anotar con un atajo de la pareja elegido"));
      await context.close();
    });
  }
});
