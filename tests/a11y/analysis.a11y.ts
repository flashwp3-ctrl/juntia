// 004 PR E · T072 — axe de Análisis (S3) y la PlanningNote.
// Criterio literal (tasks.md, T072): «ligero (Análisis en Yo y Nosotros, con y sin presupuesto, PlanningNote abierta) y
// `@sweep`». Cumple: FR-101, FR-102; FR-115; US-3, escenario 5.
// Decisión 21: el nivel ligero corre en cada PR (390 px, dos temas, cada estado una vez); el barrido completo (siete anchos,
// 200 %, teclado y 44 px) lleva @sweep y lo lanza el gestor a mano. Necesita la pareja dorada (octubre con presupuestos de
// Nosotros, aportes a Japón y los gastos privados de Sara) sembrada por la base y las funciones reales, que el registro de una
// sola cuenta no siembra: va aquí, solo con A11Y_JOB=e2e, y cada título termina en «con sesión».
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { sharedOctober2026 } from "../../src/domain/golden/october-2026";
import { formatMoney, moneyFromPesos } from "../../src/domain/money";
import { monthTitle } from "../../src/lib/format";
import { createSharedExpense } from "../../src/lib/db/shared-expenses";
import { copy } from "../../src/lib/copy/es";
import { axe, largeText, overflow, signedContext, sweep, tabTo, target44 } from "../support/a11y";
import { seedCouple } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
// El octubre del dataset dorado: el de Nosotros tiene presupuestos (parte B); el de Yo de Sara, ninguno (US-1).
const OCTOBER = "/plan/analisis?mes=2026-10";
const region = (page: Page, name: string) => page.getByRole("main").getByRole("region", { name });

async function bothThemes(page: Page, label: string) {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme });
    await axe(page, `${colorScheme} 390px · ${label}`);
  }
}
const usReady = (page: Page) => expect(region(page, copy.analysis.chapters.where).getByRole("img", { name: copy.plan.bar(copy.categories.market, "640.000", "900.000", 71) })).toBeVisible();
const meReady = (page: Page) => expect(region(page, copy.analysis.chapters.where).getByText(copy.analysis.where.noBudgets.me)).toBeVisible();
/** F71-3 (decisión de los fundadores del 11 nov 2026): la tabla visible desplegable «Ver cifras exactas» bajo el gráfico. */
async function openFigures(page: Page) {
  const toggle = region(page, copy.analysis.chapters.compared).getByRole("button", { name: copy.analysis.compared.show });
  await toggle.click();
  await expect(region(page, copy.analysis.chapters.compared).getByRole("button", { name: copy.analysis.compared.hide })).toHaveAttribute("aria-expanded", "true");
  await expect(region(page, copy.analysis.chapters.compared).getByRole("table", { name: copy.analysis.compared.table })).toBeVisible();
}
async function openNote(page: Page) {
  const how = region(page, copy.analysis.chapters.setAside).getByRole("button", { name: copy.analysis.note.how });
  await how.click();
  await expect(how).toHaveAttribute("aria-expanded", "true");
}

if (JOB === "e2e") test.describe("Análisis (004, PR E)", () => {
  test("Análisis · axe de Nosotros con presupuesto, la PlanningNote y las cifras exactas abiertas y Yo sin presupuesto · light y dark · 390px · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex, golden: true });
    const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    await page.goto(OCTOBER);
    await usReady(page);
    // Revisión del gestor del PR #71 (bloqueante 1): con movimiento reducido, tras una carga completa ningún capítulo queda
    // escondido esperando su entrada; axe audita los cuatro.
    await expect(page.locator("main [data-chapter-phase]")).toHaveCount(4);
    await expect(page.locator("main [data-chapter-phase]:not([data-chapter-phase='shown'])")).toHaveCount(0);
    // El recorrido con presupuesto de la spec 5 (T071), sobre esta misma siembra (revisión del PR #71, 6): US-3, escenarios 1 y
    // 2. Octubre de Nosotros: el gasto sin comparación (sin gastos compartidos en septiembre, Q10), límite y desviación,
    // lo apartado por persona y la PlanningNote con $3.740.000.
    const amount = region(page, copy.analysis.chapters.amount);
    await expect(amount).toContainText(copy.analysis.spent.us);
    await expect(amount).toContainText("$2.840.000");
    await expect(amount).not.toContainText("%");
    const where = region(page, copy.analysis.chapters.where);
    await expect(where.getByText(copy.plan.over.us("$20.000", 105))).toBeVisible();
    await expect(where.getByText(copy.plan.leftPercent("$20.000", 92))).toBeVisible();
    await expect(region(page, copy.analysis.chapters.setAside).getByText("$900.000 · Sara $500.000 · Tomás $400.000. Va aparte: no es gasto.")).toBeVisible();
    await bothThemes(page, "Análisis en Nosotros con presupuesto");
    await openNote(page);
    await expect(region(page, copy.analysis.chapters.setAside).getByRole("group", { name: copy.analysis.note.overline })).toContainText("$3.740.000");
    await expect(page.getByRole("main")).not.toContainText(/total gastado/i);
    await openFigures(page);
    await expect(region(page, copy.analysis.chapters.compared).getByRole("row", { name: /Octubre 2026/ })).toContainText("$2.840.000");
    await bothThemes(page, "Análisis en Nosotros con la PlanningNote y las cifras exactas abiertas");
    await context.close();

    // Yo de Sara en octubre, sin presupuestos personales: solo gasto y categorías; ninguna barra, límite, 0 % ni EXCEDIDO.
    const me = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    await me.page.goto(OCTOBER);
    await meReady(me.page);
    await expect(region(me.page, copy.analysis.chapters.amount)).toContainText(`${copy.analysis.spent.me}`);
    await expect(region(me.page, copy.analysis.chapters.amount)).toContainText("$1.912.900");
    const mine = region(me.page, copy.analysis.chapters.where);
    await expect(mine.getByRole("img")).toHaveCount(0);
    await expect(mine.locator("[data-budget-bar], [data-elapsed-mark]")).toHaveCount(0);
    await expect(region(me.page, copy.analysis.chapters.setAside).getByText("$500.000. Va aparte: no es gasto.")).toBeVisible();
    expect(await me.page.locator("main").innerText()).not.toMatch(/\$0(?![.\d])|\b0 %|EXCEDIDO/);
    await bothThemes(me.page, "Análisis en Yo sin presupuesto");
    await me.context.close();

    // Revisión F71-2 del PR #71, con movimiento NORMAL (el resto del archivo usa `reduce`): a 390 px el capítulo 4 empieza bajo
    // el pliegue y espera su entrada con opacidad 0. Al llegar con Tab a «Cómo se calcula», el botón enfocado y su capítulo
    // tienen opacidad efectiva 1 y ninguna transformación en ese mismo instante (sin esperar a la animación de entrada).
    const motion = await browser.newContext({ baseURL, serviceWorkers: "block", reducedMotion: "no-preference", colorScheme: "light", viewport: { width: 390, height: 900 } });
    await motion.addCookies(pair.sara.cookies);
    await motion.addCookies([{ name: "juntia_context", value: "us", domain: new URL(baseURL!).hostname, path: "/" }]);
    await motion.addInitScript(() => window.localStorage.setItem("juntia:context", "us"));
    const moving = await motion.newPage();
    await moving.goto(OCTOBER);
    await usReady(moving);
    await expect(moving.locator("main [data-chapter-phase='waiting']").first()).toBeAttached();
    await tabTo(moving, copy.analysis.note.how);
    const seen = await moving.evaluate(() => {
      const button = document.activeElement as HTMLElement;
      let opacity = 1;
      for (let node: HTMLElement | null = button; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
      const chapter = button.closest<HTMLElement>("[data-chapter-phase]")!;
      return { opacity, chapterOpacity: getComputedStyle(chapter).opacity, transform: getComputedStyle(chapter).transform, phase: chapter.dataset.chapterPhase };
    });
    console.log(`F71-2 · foco en «Cómo se calcula» con movimiento normal: ${JSON.stringify(seen)}`);
    expect(seen).toMatchObject({ opacity: 1, chapterOpacity: "1", transform: "none", phase: "shown" });
    await motion.close();
  });

  test("barrido de siete anchos y 200 %: Análisis en Nosotros con la PlanningNote y las cifras exactas abiertas, y en Yo · con sesión", { tag: "@sweep" }, async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex, golden: true });
    const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    await page.goto(OCTOBER);
    await usReady(page);
    await openNote(page);
    await openFigures(page);
    await sweep(page, "Análisis en Nosotros");
    await largeText(page, "Análisis en Nosotros");
    // Las cifras exactas abiertas a 320 px y con el texto al 200 %, sin desbordar (F71-3).
    await page.setViewportSize({ width: 320, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    const narrow = await overflow(page);
    console.log(`Análisis con las cifras exactas · 320px · 200 %: scrollWidth ${narrow.scrollWidth} / ${narrow.clientWidth}; cortado: ${narrow.clipped.length}`);
    expect.soft(narrow.scrollWidth, "320px · 200 %: sin scroll horizontal").toBeLessThanOrEqual(narrow.clientWidth);
    expect.soft(narrow.clipped, "320px · 200 %: sin texto cortado").toEqual([]);
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
    // PR del paso 4b (autorizado el 27 nov 2026; maestro, decisión 30): la tabla de cifras exactas cabe en su `figure` y cada
    // importe se ve entero (geometría de su texto: dentro del `figure` y de la ventana, sin recortar), en los 7 anchos al 100 % y a
    // 320, 360 y 390 con la raíz al 200 %, donde las filas pasan a dos líneas si no caben.
    for (const [width, root] of [...[360, 390, 430, 768, 1024, 1280, 1440].map((value) => [value, ""] as const), [320, "200%"], [360, "200%"], [390, "200%"]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((size) => { document.documentElement.style.fontSize = size; }, root);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const fit = await region(page, copy.analysis.chapters.compared).getByRole("table", { name: copy.analysis.compared.table }).evaluate((table) => {
        const figure = table.closest("figure")!.getBoundingClientRect();
        const amounts = [...table.querySelectorAll("tbody td")].map((cell) => {
          const range = document.createRange();
          range.selectNodeContents(cell);
          const text = range.getBoundingClientRect();
          return { text: (cell.textContent ?? "").trim(), whole: text.width > 0 && text.left >= figure.left - 0.5 && text.right <= figure.right + 0.5 && text.right <= document.documentElement.clientWidth + 0.5 && cell.scrollWidth <= cell.clientWidth + 1 };
        });
        return { table: Math.round(table.getBoundingClientRect().width * 100) / 100, figure: Math.round(figure.width * 100) / 100, amounts };
      });
      const label = `cifras exactas · ${width}px${root ? " · 200 %" : ""}`;
      console.log(`${label}: tabla ${fit.table} en un figure de ${fit.figure}; importes ${fit.amounts.map((item) => `${item.text}${item.whole ? "" : " (cortado)"}`).join(", ")}`);
      expect.soft(fit.table, `${label}: la tabla cabe en su figure`).toBeLessThanOrEqual(fit.figure);
      expect.soft(fit.amounts.length, `${label}: hay importes`).toBeGreaterThan(0);
      for (const item of fit.amounts) expect.soft(item.whole, `${label}: «${item.text}» entero, dentro del figure y de la ventana`).toBe(true);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
    await context.close();
    const me = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    await me.page.goto(OCTOBER);
    await meReady(me.page);
    await sweep(me.page, "Análisis en Yo");
    await largeText(me.page, "Análisis en Yo");
    await me.context.close();
  });

  test("teclado y 44 px: la flecha de mes y «Cómo se calcula» con Enter · con sesión", { tag: "@sweep" }, async ({ browser, baseURL }, testInfo) => {
    const pair = await seedCouple({ index: testInfo.parallelIndex, golden: true });
    const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    await page.goto(OCTOBER);
    await usReady(page);
    const next = copy.analysis.nextMonth("Noviembre 2026");
    for (const name of [next, copy.analysis.note.how, copy.analysis.compared.show]) await target44(page, name, name === next ? "link" : "button");
    // En orden de lectura: el selector de mes antes que los capítulos, y «Cómo se calcula» dentro del capítulo 4.
    await tabTo(page, next);
    await tabTo(page, copy.analysis.note.how);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: copy.analysis.note.how })).toHaveAttribute("aria-expanded", "true");
    await expect(region(page, copy.analysis.chapters.setAside).getByRole("definition").last()).toHaveText("$3.740.000");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: copy.analysis.note.how })).toHaveAttribute("aria-expanded", "false");
    await context.close();
  });
  // PR 119, ronda 2 (F119-4): la tabla de cifras exactas con varios meses y agregados extremos. A la pareja dorada (octubre:
  // $2.840.000 en seis gastos compartidos) se le suman cinco meses, de mayo a septiembre de 2026, con 1, 2, 3, 4 y 5 gastos
  // compartidos de 999.999.998 cada uno: hasta $4.999.999.990 en un mes. Análisis enseña hasta seis meses con gasto (HISTORY), así
  // que se esperan los seis, en orden, con su mes y su importe completos calculados de las fixtures. En los 7 anchos al 100 % y a
  // 320, 360 y 390 al 200 %: cada fila esperada con su mes y su importe enteros (dentro del figure y de la ventana, sin recortar) y
  // la tabla dentro de su figure. Y al 200 %, con la container query activa, al cerrar la tabla queda oculta.
  test("cifras exactas con seis meses y agregados extremos: cada mes y su importe enteros en los 7 anchos y al 200 %, y la tabla cerrada se oculta · con sesión", { tag: "@sweep" }, async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex, golden: true });
    const half = moneyFromPesos(499_999_999n);
    const extra = [["2026-05", 1], ["2026-06", 2], ["2026-07", 3], ["2026-08", 4], ["2026-09", 5]] as const;
    for (const [month, count] of extra) {
      for (let item = 0; item < count; item += 1) {
        await createSharedExpense(pair.sara.client, {
          idempotencyKey: randomUUID(), amount: moneyFromPesos(999_999_998n), categoryId: "home", transactionDate: `${month}-1${item}`, description: `Extremo ${month} ${item + 1}`,
          payerUserId: pair.sara.id, splitMode: "equal", splitPercents: null, allocations: [{ userId: pair.sara.id, amount: half }, { userId: pair.tomas.id, amount: half }],
        });
      }
    }
    const october = sharedOctober2026.reduce((sum, row) => sum + row.amount.amountMinor, 0n);
    const expected = [...extra.map(([month, count]) => ({ month, minor: 99_999_999_800n * BigInt(count) })), { month: "2026-10", minor: october }]
      .map(({ month, minor }) => ({ month: monthTitle(month), amount: formatMoney({ amountMinor: minor, currency: "COP" }) }));
    const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    await page.goto(OCTOBER);
    await usReady(page);
    await openFigures(page);
    const table = region(page, copy.analysis.chapters.compared).getByRole("table", { name: copy.analysis.compared.table });
    for (const [width, root] of [...[360, 390, 430, 768, 1024, 1280, 1440].map((value) => [value, ""] as const), [320, "200%"], [360, "200%"], [390, "200%"]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((size) => { document.documentElement.style.fontSize = size; }, root);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const seen = await table.evaluate((node, rows) => {
        const figure = node.closest("figure")!.getBoundingClientRect();
        const limit = document.documentElement.clientWidth;
        const whole = (element: Element | null, text: string) => {
          if (!element || (element.textContent ?? "").trim() !== text) return false;
          const range = document.createRange();
          range.selectNodeContents(element);
          const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
          return rects.length > 0 && rects.every((rect) => rect.left >= figure.left - 0.5 && rect.right <= figure.right + 0.5 && rect.right <= limit + 0.5) && (element as HTMLElement).scrollWidth <= (element as HTMLElement).clientWidth + 1;
        };
        const body = [...node.querySelectorAll("tbody tr")];
        return {
          table: Math.round(node.getBoundingClientRect().width * 100) / 100, figure: Math.round(figure.width * 100) / 100, document: document.documentElement.scrollWidth, limit,
          rows: rows.map((row, index) => ({ ...row, monthWhole: whole(body[index]?.querySelector("th") ?? null, row.month), amountWhole: whole(body[index]?.querySelector("td") ?? null, row.amount) })),
          count: body.length,
        };
      }, expected);
      const label = `seis meses extremos · ${width}px${root ? " · 200 %" : ""}`;
      console.log(`${label}: documento ${seen.document}/${seen.limit}; tabla ${seen.table} en un figure de ${seen.figure}; filas ${seen.count}; ${seen.rows.filter((row) => !row.monthWhole || !row.amountWhole).map((row) => `${row.month} ${row.amount} cortado`).join(", ") || "todo entero"}`);
      expect.soft(seen.document, `${label}: sin scroll horizontal`).toBeLessThanOrEqual(seen.limit);
      expect.soft(seen.count, `${label}: los seis meses`).toBe(expected.length);
      expect.soft(seen.table, `${label}: la tabla cabe en su figure`).toBeLessThanOrEqual(seen.figure);
      for (const row of seen.rows) {
        expect.soft(row.monthWhole, `${label}: «${row.month}» entero, en su sitio`).toBe(true);
        expect.soft(row.amountWhole, `${label}: «${row.amount}» de ${row.month} entero, dentro del figure y de la ventana`).toBe(true);
      }
    }
    // Al 200 % (container query activa, a 390), cerrar la tabla la oculta. F119-7: la tabla se localiza por el id que controla el
    // botón (`aria-controls`), no por su rol: una tabla oculta no tiene rol accesible y `getByRole` no la encontraría aunque siguiera
    // pintada.
    const toggle = region(page, copy.analysis.chapters.compared).getByRole("button", { name: copy.analysis.compared.hide });
    const controlled = await toggle.getAttribute("aria-controls");
    expect(controlled, "el botón dice qué tabla controla").toBeTruthy();
    const byId = page.locator(`[id="${controlled}"]`);
    await expect(byId, "390 · 200 %: la tabla está a la vista antes de cerrar").toBeVisible();
    await toggle.click();
    await expect(byId, "390 · 200 %: la tabla cerrada se oculta").toBeHidden();
    await expect(byId, "390 · 200 %: la tabla cerrada sigue en el DOM, con hidden").toHaveAttribute("hidden", "");
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
    await context.close();
  });
});
