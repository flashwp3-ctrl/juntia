// 004 PR B · T030 [US2] — Spec E2E 5 «Presupuesto activado/desactivado» (nace en el PR B; el PR E la amplía con Análisis).
// Criterio literal (tasks.md, T030): «crear Restaurantes en Nosotros, editar con conflicto entre Sara y Tomás (dos
// `storageState`), desactivar y volver a «sin presupuesto»; HTML, RSC y prefetch de Plan en Nosotros sin presupuestos
// personales de ninguno». Cumple: FR-114 (spec 5); FR-085; US-2.
// Qué rompería sin que ninguna capa inferior se entere (docs/TESTING.md §4; contracts/ci.md, mitigación b): la hoja real con
// la Server Action y la clave nacida al abrir, el conflicto de versión pintado en la sesión del otro tras releer, la vuelta
// a «sin presupuesto» en la pantalla y lo que el servidor manda en Nosotros. Las validaciones del límite, la vigencia por mes
// y las carreras viven en dominio, pgTAP e integración. Cada test siembra su pareja por la base y las funciones reales
// (regla dura 1); ningún caso se prepara por la interfaz. Solo Chromium, ninguna espera fija, movimiento reducido.
// Los textos se buscan dentro de `main`: con `loading.tsx`, Next deja un instante fuera de `main` la copia oculta del HTML que
// transmite, y `getByText` también encuentra nodos ocultos (falló así en el `e2e:dev` completo).
import { randomUUID } from "node:crypto";
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { moneyFromPesos } from "../../src/domain/money";
import { shiftMonth, todayInBogota } from "../../src/domain/transactions";
import { dateLabel } from "../../src/features/credits/format";
import { copy } from "../../src/lib/copy/es";
import { budgetHistory, budgetMonths, createBudget } from "../../src/lib/db/budgets";
import { distributionScreen } from "../../src/lib/db/distribution";
import { contributeToGoal, createGoal } from "../../src/lib/db/goals";
import { createTransaction } from "../../src/lib/db/transactions";
import { monthName, shortDate } from "../../src/lib/format";
import { captureRsc } from "../support/rsc-capture";
import { seedCouple, seedSharedMovements, type SeededUser } from "../support/seed";
import { runnerSql } from "../integration/support/sql";
import { expect, test } from "./fixtures";

const anonymous = { cookies: [], origins: [] };
test.use({ storageState: anonymous });

const today = () => todayInBogota();
const month = () => `${today().slice(0, 7)}-01`;

async function open(browser: Browser, baseURL: string, user: SeededUser, context: "me" | "us", cookie: string | null = context, width = 390): Promise<{ context: BrowserContext; page: Page }> {
  const browserContext = await browser.newContext({ baseURL, serviceWorkers: "block", reducedMotion: "reduce", viewport: { width, height: 900 } });
  await browserContext.addCookies(user.cookies);
  if (cookie !== null) await browserContext.addCookies([{ name: "juntia_context", value: cookie, domain: new URL(baseURL).hostname, path: "/" }]);
  await browserContext.addInitScript((value) => window.localStorage.setItem("juntia:context", value), context);
  return { context: browserContext, page: await browserContext.newPage() };
}
const restaurants = copy.categories.restaurants;

test("spec 5 · presupuesto activado y desactivado: Sara crea Restaurantes en Nosotros, Tomás choca con su cambio, lo revisa, y al desactivarlo vuelve a «sin presupuesto»", async ({ browser, baseURL }, testInfo) => {
  // 004 PR E (gestor, 11 nov 2026): falla por tiempo solo en corridas completas, en pasos distintos (4 de 4 en juntia-dev);
  // dirigido pasa; caso de dos sesiones con recargas. Sin cambiar ninguna espera interna.
  test.slow();
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  // Los seis gastos compartidos del dataset en el mes en curso: Restaurantes lleva 240.000 y no tiene presupuesto.
  await seedSharedMovements(pair, "recent");
  const sara = await open(browser, baseURL!, pair.sara, "us");
  await sara.page.goto("/plan");
  await expect(sara.page.getByRole("main").getByText(copy.plan.noBudget("$240.000"))).toBeVisible();

  // Crear (US-2.1): activo desde el mes en curso, visible para los dos sin aprobación, con autor y fecha.
  await sara.page.getByRole("button", { name: copy.plan.createFor(restaurants) }).click();
  const create = sara.page.getByRole("dialog", { name: copy.plan.sheet.createTitle });
  await expect(create.getByText(copy.plan.sheet.context.us)).toBeVisible();
  await create.getByRole("textbox", { name: copy.plan.sheet.limit }).fill("260000");
  await create.getByRole("button", { name: copy.plan.sheet.save }).click();
  await expect(create).toBeHidden();
  await expect(sara.page.getByRole("main").getByText(copy.plan.saved.created)).toBeAttached();
  await expect(sara.page.getByRole("main").getByText(copy.plan.leftPercent("$20.000", 92))).toBeVisible();
  await expect(sara.page.getByRole("main").getByText(copy.plan.lastChange(copy.plan.change.create("Sara", restaurants, "$260.000"), shortDate(today())), { exact: false })).toBeVisible();
  const [created] = (await budgetMonths(pair.tomas.client, "us", month())).filter((row) => row.category_id === "restaurants");
  expect(created).toMatchObject({ limit_minor: "26000000", consumed_minor: "24000000", state: "near", version: 1 });

  // Conflicto (US-2.7; §15.6.3 punto 7): Tomás abre Restaurantes con la versión 1; Sara lo sube a 300.000 antes que él.
  const tomas = await open(browser, baseURL!, pair.tomas, "us");
  await tomas.page.goto("/plan");
  await tomas.page.getByRole("button", { name: copy.plan.edit(restaurants) }).click();
  const tomasSheet = tomas.page.getByRole("dialog", { name: copy.plan.sheet.editTitle });
  await expect(tomasSheet.getByRole("textbox", { name: copy.plan.sheet.limit })).toHaveValue("260.000");

  await sara.page.getByRole("button", { name: copy.plan.edit(restaurants) }).click();
  const saraSheet = sara.page.getByRole("dialog", { name: copy.plan.sheet.editTitle });
  await saraSheet.getByRole("textbox", { name: copy.plan.sheet.limit }).fill("300000");
  await saraSheet.getByRole("button", { name: copy.plan.sheet.saveChanges }).click();
  await expect(saraSheet).toBeHidden();
  await expect(sara.page.getByRole("main").getByText(copy.plan.left("$60.000"))).toBeVisible();

  // Tomás guarda con la versión vieja: no se sobrescribe; ve quién lo cambió y el valor vigente, y revisa.
  await tomasSheet.getByRole("textbox", { name: copy.plan.sheet.limit }).fill("280000");
  await tomasSheet.getByRole("button", { name: copy.plan.sheet.saveChanges }).click();
  await expect(tomasSheet.getByText(copy.plan.errors.versionConflict("Sara"))).toBeVisible();
  await expect(tomasSheet.getByText(copy.plan.sheet.current("$300.000"))).toBeVisible();
  expect((await budgetMonths(pair.tomas.client, "us", month())).find((row) => row.category_id === "restaurants")?.limit_minor).toBe("30000000");
  await tomasSheet.getByRole("button", { name: copy.plan.sheet.review }).click();
  await expect(tomasSheet.getByRole("textbox", { name: copy.plan.sheet.limit })).toHaveValue("300.000");
  await tomasSheet.getByRole("textbox", { name: copy.plan.sheet.limit }).fill("320000");
  await tomasSheet.getByRole("button", { name: copy.plan.sheet.saveChanges }).click();
  await expect(tomasSheet).toBeHidden();
  await expect(tomas.page.getByRole("main").getByText(copy.plan.left("$80.000"))).toBeVisible();

  // Desactivar (US-2.5): vuelve a «sin presupuesto»; los gastos y el historial siguen; nunca un límite 0.
  await sara.page.reload();
  await sara.page.getByRole("button", { name: copy.plan.edit(restaurants) }).click();
  const off = sara.page.getByRole("dialog", { name: copy.plan.sheet.editTitle });
  await expect(off.getByRole("list", { name: copy.plan.sheet.history }).getByRole("listitem")).toHaveCount(3);
  await off.getByRole("button", { name: copy.plan.sheet.deactivate }).click();
  await expect(off).toBeHidden();
  await expect(sara.page.getByRole("main").getByText(copy.plan.noBudget("$240.000"))).toBeVisible();
  await expect(sara.page.getByRole("button", { name: copy.plan.createFor(restaurants) })).toBeVisible();
  expect(await sara.page.locator("main").innerText()).not.toMatch(/\$0(?![.\d])|\b0 %/);
  const [after] = (await budgetMonths(pair.tomas.client, "us", month())).filter((row) => row.category_id === "restaurants");
  expect(after).toMatchObject({ limit_minor: null, remaining_minor: null, consumed_minor: "24000000", state: "none" });
  const history = await budgetHistory(pair.tomas.client, after.budget_id!);
  expect(history.map((row) => row.limit_minor)).toEqual([null, "32000000", "30000000", "26000000"]);
  await Promise.all([sara.context.close(), tomas.context.close()]);
});

test("spec 5 · privacidad: ni el HTML, ni el RSC, ni el prefetch de Plan en Nosotros llevan presupuestos personales de ninguno, con la cookie válida, ausente o no válida", async ({ browser, baseURL }, testInfo) => {
  test.slow();
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  await seedSharedMovements(pair, "recent");
  // Un presupuesto personal de cada uno (por la función real) con importes únicos, y uno de Nosotros como control positivo.
  const [saraOwn, tomasOwn, shared] = await Promise.all([
    createBudget(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", categoryId: "health", limit: moneyFromPesos(123400n) }),
    createBudget(pair.tomas.client, { idempotencyKey: randomUUID(), context: "me", categoryId: "entertainment", limit: moneyFromPesos(98700n) }),
    createBudget(pair.sara.client, { idempotencyKey: randomUUID(), context: "us", categoryId: "market", limit: moneyFromPesos(900000n) }),
  ]);
  const PERSONAL = ["123.400", "12340000", "98.700", "9870000", saraOwn.budget_id, tomasOwn.budget_id];
  const leaks = (text: string) => PERSONAL.filter((marker) => text.includes(marker));

  for (const user of [pair.sara, pair.tomas]) {
    for (const cookie of ["us", null, "nosotros"]) {
      const { context, page } = await open(browser, baseURL!, user, "us", cookie);
      for (const rsc of [false, true]) {
        const response = await page.request.get(rsc ? "/plan?_rsc=spec5" : "/plan", { headers: rsc ? { RSC: "1" } : {} });
        expect(response.status()).toBe(200);
        const body = await response.text();
        expect(leaks(body), `${user.displayName} ${cookie ?? "sin cookie"} ${rsc ? "RSC" : "HTML"}`).toEqual([]);
        // Control positivo: con la cookie en Nosotros y la pareja activa, el servidor sí trae el presupuesto compartido.
        if (cookie === "us") expect(body).toContain(shared.budget_id);
      }
      await context.close();
    }
  }

  // Prefetch: Sara en Yo a 1440 (su presupuesto personal se ve, como debe), cambia a Nosotros y navega a Plan.
  const { context, page } = await open(browser, baseURL!, pair.sara, "me", "me", 1440);
  // Cada respuesta RSC se registra al EMPEZAR su petición, con su ruta, la fase en que empezó y la promesa de su cuerpo; los
  // cuerpos se esperan todos antes de comprobarlos (revisiones del gestor y de ChatGPT del PR #67: 1, F67-2 y F67-4).
  // El cuerpo se lee interceptando la petición (`route.fetch()`), no con `response.text()`: en las respuestas RSC transmitidas,
  // Playwright no da el cuerpo y la lectura devolvía "" en silencio, así que no se inspeccionaba nada. La respuesta se entrega
  // tal cual a la página (sin streaming ni caché HTTP mientras dura esta parte; las lecturas directas de HTML y RSC de arriba
  // no se interceptan). Un fallo al leer hace fallar la prueba.
  // Fases (F67-4): `me` antes del clic en «Nosotros»; `switch` desde justo antes del clic hasta que Plan de Nosotros se ve
  // (la transición: el selector escribe la cookie en el navegador y pide `router.refresh()`, un GET con `_rsc`); `us` después.
  // Se interceptan los GET con `_rsc` y, por si el cambio de contexto pasara a una Server Action, los POST con `Next-Action`
  // (su respuesta `text/x-component` trae el árbol refrescado).
  type Phase = "me" | "switch" | "us";
  let phase: Phase = "me";
  const fetched: { path: string; phase: Phase; body: Promise<string> }[] = [];
  await page.route((url) => url.searchParams.has("_rsc") || url.pathname === "/" || url.pathname === "/plan", async (route) => {
    const request = route.request();
    const rsc = request.method() === "GET" && new URL(request.url()).searchParams.has("_rsc");
    const action = request.method() === "POST" && request.headers()["next-action"] !== undefined;
    if (!rsc && !action) return route.continue();
    const started = phase;
    let settle!: (body: string) => void;
    let fail!: (error: unknown) => void;
    fetched.push({ path: new URL(request.url()).pathname, phase: started, body: new Promise<string>((resolve, reject) => { settle = resolve; fail = reject; }) });
    try {
      const response = await route.fetch();
      const body = await response.text();
      settle(body);
      await route.fulfill({ response, body });
    } catch (error) {
      fail(error);
      await route.abort().catch(() => {});
    }
  });
  // En Yo se llega a Plan desde Inicio, en el cliente: su RSC lleva el presupuesto personal de Sara. Es el control de que la
  // captura ve un presupuesto personal cuando viaja; en Nosotros, el mismo camino no debe traerlo.
  await page.goto("/");
  await page.getByRole("navigation", { name: copy.shell.navigation }).getByRole("link", { name: copy.nav.plan }).click();
  await expect(page.getByRole("img", { name: copy.plan.bar(copy.categories.health, "0", "123.400", 0) })).toBeVisible();
  const inMe = await Promise.all(fetched.filter((item) => item.path === "/plan").map((item) => item.body));
  expect(inMe.some((body) => body.includes(saraOwn.budget_id)), "el RSC de Plan en Yo trae el presupuesto personal").toBe(true);
  // Tomás nunca: el personal de Tomás no aparece en el Plan de Sara en Yo.
  expect(leaks(await (await page.request.get("/plan")).text()).filter((marker) => marker === "98.700" || marker === tomasOwn.budget_id)).toEqual([]);
  await page.getByRole("navigation", { name: copy.shell.navigation }).getByRole("link", { name: copy.nav.home }).hover();
  phase = "switch";
  await page.locator("[data-context-selector]:visible").getByRole("radio", { name: copy.context.us }).click();
  await expect(page.getByRole("img", { name: copy.plan.bar(copy.categories.market, "640.000", "900.000", 71) })).toBeVisible();
  phase = "us";
  await page.getByRole("navigation", { name: copy.shell.navigation }).getByRole("link", { name: copy.nav.home }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("navigation", { name: copy.shell.navigation }).getByRole("link", { name: copy.nav.plan }).click();
  await expect(page.getByRole("img", { name: copy.plan.bar(copy.categories.market, "640.000", "900.000", 71) })).toBeVisible();
  expect(leaks(await page.locator("main").innerText())).toEqual([]);
  const afterMe = await Promise.all(fetched.filter((item) => item.phase !== "me").map(async (item) => ({ path: item.path, phase: item.phase, body: await item.body })));
  for (const { path, phase: started, body } of afterMe) expect(leaks(body), `respuesta de ${path} en la fase ${started}`).toEqual([]);
  // La prueba tiene que poder fallar. La transición se inspeccionó: hay respuesta de la fase `switch` con cuerpo, y la de
  // `/plan` trae ya el presupuesto compartido (control positivo).
  const transition = afterMe.filter((item) => item.phase === "switch");
  expect(transition.filter(({ body }) => body.length > 0).length, `respuestas de la transición: ${transition.map((item) => item.path).join(", ")}`).toBeGreaterThan(0);
  expect(transition.some(({ path, body }) => path === "/plan" && body.includes(shared.budget_id))).toBe(true);
  // ADR-020: volver a Plan en Nosotros dentro de los 30 s de la caché de cliente reutiliza el RSC de la transición, que ya se
  // inspeccionó arriba (sin personales y con el compartido); entonces no tiene por qué salir otro RSC completo de /plan. Lo que
  // salga en Nosotros (prefetch o página) se revisó en el bucle de arriba, sin personales, y lo que se ve es Plan de Nosotros
  // (la barra del compartido) sin ningún personal en el texto.
  const plan = afterMe.filter((item) => item.phase === "us" && item.path === "/plan");
  for (const { body } of plan) expect(leaks(body), "RSC de /plan iniciado en Nosotros").toEqual([]);
  await context.close();
});

// 004 PR E · T071 [US3] — la spec 5 crece con Análisis. Criterio literal (tasks.md, T071): «Análisis con y sin presupuesto
// (con presupuesto muestra límite y desviación; sin presupuesto, ninguna barra fingida); HTML, RSC y prefetch de Análisis en
// Nosotros sin datos personales». Cumple: FR-114 (Análisis); FR-085; US-3.
// Por qué en E2E (docs/TESTING.md §4; contracts/ci.md, mitigación b): lo que ninguna capa inferior ve es que la página real
// lee `metric_months` y `budget_months` del contexto de la cookie y el mes de la URL, y lo que el servidor manda en Nosotros.
// Los capítulos, la comparación, el Chart y la PlanningNote con todas sus variantes están en componentes (T070); las cifras
// de las vistas, en dominio, pgTAP e integración. Un caso, la privacidad, con un presupuesto de Nosotros como dato real (con
// presupuesto, límite en la página). El recorrido con y sin presupuesto sobre la pareja dorada vive en el axe ligero de
// tests/a11y/analysis.a11y.ts, que ya sembraba lo mismo (revisión del gestor del PR #71, 6: no pagar dos veces la siembra).
const analysisOf = (month: string) => `/plan/analisis?mes=${month}`;
const chapter = (page: Page, name: string) => page.getByRole("main").getByRole("region", { name });

test("spec 5 · privacidad de Análisis: ni el HTML, ni el RSC, ni el prefetch de Análisis en Nosotros llevan gastos, presupuestos ni metas personales", async ({ browser, baseURL }, testInfo) => {
  test.slow();
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  await seedSharedMovements(pair, "recent");
  // Lo personal de cada uno, por las funciones reales y con importes únicos: un presupuesto de cada uno, un gasto privado de
  // Sara en Salud (ninguna fila compartida es de Salud) y un aporte a una meta personal suya.
  const [saraOwn, tomasOwn] = await Promise.all([
    createBudget(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", categoryId: "health", limit: moneyFromPesos(123400n) }),
    createBudget(pair.tomas.client, { idempotencyKey: randomUUID(), context: "me", categoryId: "entertainment", limit: moneyFromPesos(98700n) }),
    // Con presupuesto en Nosotros: Mercado 900.000 con 640.000 de consumo (71 %).
    createBudget(pair.sara.client, { idempotencyKey: randomUUID(), context: "us", categoryId: "market", limit: moneyFromPesos(900000n) }),
    createTransaction(pair.sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(43210n), categoryId: "health", transactionDate: today(), description: "Consulta privada" }),
  ]);
  const bike = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Bicicleta secreta", goalType: "vehicle", target: moneyFromPesos(3000000n), targetMonth: null });
  await contributeToGoal(pair.sara.client, { idempotencyKey: randomUUID(), goalId: bike.id, amount: moneyFromPesos(77770n), entryDate: today(), fundingMode: "reserved" });
  const PERSONAL = ["123.400", "12340000", "98.700", "9870000", saraOwn.budget_id, tomasOwn.budget_id, "43.210", "4321000", "Consulta privada", "77.770", "7777000", "Bicicleta secreta", bike.id];
  const leaks = (text: string) => PERSONAL.filter((marker) => text.includes(marker));
  // Control positivo de Nosotros: el gasto compartido del mes, en unidades menores, viaja en el HTML y en el RSC.
  const US = "284000000";
  const path = analysisOf(today().slice(0, 7));

  for (const user of [pair.sara, pair.tomas]) {
    for (const cookie of ["us", null, "nosotros"]) {
      const { context, page } = await open(browser, baseURL!, user, "us", cookie);
      for (const rsc of [false, true]) {
        const response = await page.request.get(rsc ? `${path}&_rsc=spec5` : path, { headers: rsc ? { RSC: "1" } : {} });
        expect(response.status()).toBe(200);
        const body = await response.text();
        expect(leaks(body), `${user.displayName} ${cookie ?? "sin cookie"} ${rsc ? "RSC" : "HTML"}`).toEqual([]);
        if (cookie === "us") expect(body, `${user.displayName} ${rsc ? "RSC" : "HTML"}: control positivo`).toContain(US);
      }
      await context.close();
    }
  }

  // Revisión F71-1 del PR #71: un mes con presupuesto y sin gastos ni metas se puede ver. Un presupuesto de Nosotros que rige
  // desde el mes anterior (Transporte 150.000), escrito como historia en la base, igual que la siembra dorada: ese mes no tiene
  // ninguna métrica. Antes, `?mes=` redirigía al mes en curso. Ahora se ve con su límite real y consumo 0, sin métricas
  // inventadas (ni gasto ni PlanningNote) ni barras de lo que no tiene presupuesto.
  const before = shiftMonth(today().slice(0, 7), -1);
  const transport = randomUUID();
  runnerSql(`begin;
    insert into juntia_data.budgets(id,group_id,category_id,version,created_by,created_at,updated_by,updated_at) values('${transport}','${pair.groupId}','transport',1,'${pair.sara.id}','${before}-02T12:00:00-05:00','${pair.sara.id}','${before}-02T12:00:00-05:00');
    insert into juntia_data.budget_versions(budget_id,effective_month,limit_minor,changed_by,changed_at) values('${transport}','${before}-01',15000000,'${pair.sara.id}','${before}-02T12:00:00-05:00');
    commit;`);
  {
    const { context, page } = await open(browser, baseURL!, pair.sara, "us");
    await page.goto(analysisOf(before));
    await expect(page).toHaveURL(new RegExp(`mes=${before}$`));
    await expect(chapter(page, copy.analysis.chapters.where).getByRole("img", { name: copy.plan.bar(copy.categories.transport, "0", "150.000", 0) })).toBeVisible();
    await expect(chapter(page, copy.analysis.chapters.where).getByRole("img")).toHaveCount(1);
    await expect(chapter(page, copy.analysis.chapters.amount)).toContainText(copy.analysis.noSpending.us(monthName(before)));
    await expect(page.getByRole("main").getByRole("group", { name: copy.analysis.note.overline })).toHaveCount(0);
    await context.close();
  }

  // Prefetch (tests/support/rsc-capture.ts: cada RSC se clasifica por su propia cookie al empezar). Sara en Yo a 1440 llega a
  // Análisis desde Plan: su RSC trae lo personal (control de que la captura lo ve cuando viaja). Cambia a Nosotros en
  // Análisis y vuelve a entrar desde «En qué se fue» de Inicio: ningún RSC de Nosotros lo trae, y el de Análisis trae el gasto
  // compartido (control positivo).
  const { context, page } = await open(browser, baseURL!, pair.sara, "me", "me", 1440);
  const rsc = await captureRsc(page);
  const nav = page.getByRole("navigation", { name: copy.shell.navigation });
  await page.goto("/plan");
  await page.getByRole("main").getByRole("link", { name: copy.plan.analysis(monthName(today().slice(0, 7))) }).click();
  await expect(chapter(page, copy.analysis.chapters.setAside).getByText("$77.770. Va aparte: no es gasto.")).toBeVisible();
  const inMe = await rsc.read((item) => item.path === "/plan/analisis" && !item.underUs);
  expect(inMe.some(({ body }) => body.includes("7777000") && body.includes("4321000")), "el RSC de Análisis en Yo trae lo personal").toBe(true);
  await page.locator("[data-context-selector]:visible").getByRole("radio", { name: copy.context.us }).click();
  await expect(chapter(page, copy.analysis.chapters.amount)).toContainText(copy.analysis.spent.us);
  const atSwitch = await rsc.read((item) => item.underUs);
  for (const { path: from, body } of atSwitch) expect(leaks(body), `RSC de ${from} del cambio a Nosotros`).toEqual([]);
  expect(atSwitch.some(({ path: from, body }) => from === "/plan/analisis" && body.includes(US)), `RSC del cambio: ${atSwitch.map((item) => item.path).join(", ")}`).toBe(true);
  await nav.getByRole("link", { name: copy.nav.home }).click();
  await page.getByRole("main").getByRole("link", { name: copy.home.analysis, exact: true }).click();
  await expect(chapter(page, copy.analysis.chapters.amount)).toContainText("$2.840.000");
  await expect(chapter(page, copy.analysis.chapters.where).getByRole("img", { name: copy.plan.bar(copy.categories.market, "640.000", "900.000", 71) })).toBeVisible();
  expect(leaks(await page.locator("main").innerText())).toEqual([]);
  const inUs = await rsc.read((item) => item.underUs);
  for (const { path: from, body } of inUs) expect(leaks(body), `RSC de ${from} pedido en Nosotros`).toEqual([]);
  // ADR-020: volver a Análisis desde Inicio dentro de los 30 s de la caché de cliente reutiliza el RSC del cambio a Nosotros
  // (inspeccionado arriba); basta con que haya al menos ese, con el gasto compartido. Todos los de Nosotros se revisaron sin
  // personales en el bucle de arriba.
  const analysis = inUs.filter((item) => item.path === "/plan/analisis");
  expect(analysis.length, `RSC iniciados en Nosotros: ${inUs.map((item) => item.path).join(", ")}`).toBeGreaterThan(0);
  expect(analysis.filter(({ body }) => body.includes(US)).length).toBeGreaterThan(0);
  await context.close();
});

// 008 PR B · T065 — Un caso de la Distribución mensual en la spec 5 (sin spec nueva, FR-113). Criterio literal (tasks.md,
// T065): «Ana a 390 crea la distribución con base, día a día, una meta y «Lo de Nosotros»; lee «Sin asignar» con su nota; ve
// lo ejecutado de un gasto sembrado en el día a día; edita el mes en curso con «Solo este mes»; abre el historial». Qué
// rompería sin que ninguna capa inferior se entere: la Server Action real con la clave por intento, la vuelta a la vista
// con el aviso, lo ejecutado que llega de `distribution_screen` y el historial por su paginación real. Ana es Sara de la
// pareja sembrada; la meta y el gasto se siembran por las funciones reales.
test("spec 5 · distribución mensual: Ana crea la suya en Yo, lee «Sin asignar» y lo ejecutado, ajusta solo este mes y abre el historial", async ({ browser, baseURL }, testInfo) => {
  test.slow();
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  const d = copy.distribution;
  const name = monthName(today().slice(0, 7));
  const trip = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Viaje a Cartagena", goalType: "travel", target: moneyFromPesos(5000000n), targetMonth: shiftMonth(today().slice(0, 7), 4) + "-01" });
  await createTransaction(pair.sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(450000n), categoryId: "market", transactionDate: today(), description: "Mercado del mes" });
  const ana = await open(browser, baseURL!, pair.sara, "me");
  const main = ana.page.getByRole("main");

  // Crear desde Plan (D-2): la entrada sin cifra lleva a la vista vacía y su único llamado, a la edición.
  await ana.page.goto("/plan");
  await main.getByRole("link", { name: new RegExp(d.entry.title) }).click();
  await main.getByRole("link", { name: d.actions.create(name) }).click();
  const form = ana.page.getByRole("form", { name: d.editor.title(name) });
  await form.getByRole("textbox", { name: d.editor.base }).fill("4000000");
  await form.getByRole("group", { name: d.editor.sections.day_to_day }).getByRole("textbox", { name: d.editor.amount }).fill("1000000");
  await form.getByRole("button", { name: d.editor.chooseMe }).click();
  await ana.page.getByRole("dialog", { name: d.editor.chooseMe }).getByRole("checkbox", { name: /Viaje a Cartagena/ }).check();
  await ana.page.getByRole("dialog", { name: d.editor.chooseMe }).getByRole("button", { name: d.editor.done }).click();
  await form.getByRole("textbox", { name: d.editor.amountOf("Viaje a Cartagena") }).fill("300000");
  await form.getByRole("group", { name: d.editor.sections.shared }).getByRole("textbox", { name: d.editor.sharedLabel }).fill("1500000");
  await form.getByRole("button", { name: d.editor.save }).click();

  // La vista: el aviso, «Sin asignar» con su nota (D-9) y lo ejecutado del gasto sembrado en el día a día.
  await expect(main.getByText(d.saved.created)).toBeVisible();
  const unassigned = main.getByRole("region", { name: d.unassigned.label });
  await expect(unassigned).toContainText("$1.200.000");
  await expect(unassigned).toContainText(d.unassigned.noteMe);
  await expect(main.getByRole("listitem", { name: d.destinations.names.day_to_day }).getByRole("img", { name: d.destinations.bar("$1.000.000", "$450.000") })).toBeVisible();
  const screen = await distributionScreen(pair.sara.client, { context: "me", month: month() });
  expect(screen.provision_goal_ids).toEqual([]);
  expect(screen.allocations.find((a) => a.destination === "goal")).toMatchObject({ goal_id: trip.id, amount_minor: "30000000" });

  // Editar el mes en curso con «Solo este mes» (D-12): un ajuste de este mes, la vigente no cambia.
  await main.getByRole("link", { name: d.actions.edit(name) }).click();
  await form.getByRole("group", { name: d.editor.sections.day_to_day }).getByRole("textbox", { name: d.editor.amount }).fill("1100000");
  await form.getByRole("button", { name: d.editor.save }).click();
  const scope = ana.page.getByRole("dialog", { name: d.scope.title });
  await scope.getByRole("radio", { name: d.scope.only.title }).check();
  await scope.getByRole("button", { name: d.scope.save }).click();
  await expect(main.getByText(d.badge.adjustment(name))).toBeVisible();
  await expect(main.getByRole("region", { name: d.unassigned.label })).toContainText("$1.100.000");

  // El historial: dos operaciones con autor y versión.
  await main.getByRole("button", { name: d.actions.history }).click();
  const history = ana.page.getByRole("dialog", { name: d.history.titleMe });
  await expect(history.getByRole("listitem")).toHaveCount(2);
  await expect(history.getByRole("listitem").first()).toContainText(d.history.me.this_month_only(name));
  await expect(history.getByRole("listitem").first()).toContainText(d.history.version(2));
  await ana.context.close();
});

// 009 PR B · T033 (FR-010, FR-030, FR-041; K-1). Créditos y deudas, un solo caso: Sara registra en Yo un crédito desde el
// saldo de hoy, ve ese saldo en el detalle y registra un abono que lo baja. Qué rompería sin que ninguna capa inferior se
// entere: el alta real con su Server Action y la navegación al detalle, la hoja del abono sin modo preseleccionado y el saldo
// que el servidor vuelve a leer. El motor, las reglas y la idempotencia viven en dominio, pgTAP e integración (PR A).
test("créditos · Sara registra un crédito desde el saldo de hoy, ve el saldo y registra un abono que lo baja", async ({ browser, baseURL }, testInfo) => {
  test.slow();
  const k = copy.credits;
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  const sara = await open(browser, baseURL!, pair.sara, "me", "me", 1440);
  const main = sara.page.getByRole("main");
  await sara.page.goto("/plan/creditos");
  await expect(main.getByText(k.empty.title)).toBeVisible();
  await main.getByRole("link", { name: k.empty.action }).click();

  await expect(sara.page).toHaveURL(/\/plan\/creditos\/nuevo$/);
  await main.getByRole("textbox", { name: k.form.name }).fill("Apartamento");
  await main.getByRole("textbox", { name: k.form.balance }).fill("120000000");
  await main.getByLabel(k.form.balanceDate).fill(today());
  await main.getByRole("textbox", { name: k.form.rate }).fill("10,8");
  await main.getByRole("textbox", { name: k.form.installment }).fill("1500000");
  await main.getByLabel(k.form.nextDue).fill(`${shiftMonth(today().slice(0, 7), 1)}-05`);
  await main.getByRole("button", { name: k.form.save }).click();

  await expect(sara.page).toHaveURL(/\/plan\/creditos\/[0-9a-f-]{36}$/);
  await expect(main.getByRole("heading", { name: "Apartamento", level: 1 })).toBeVisible();
  await expect(main.getByText("$120.000.000", { exact: true })).toBeVisible();

  await main.getByRole("button", { name: k.actions.prepayment }).click();
  const sheet = sara.page.getByRole("dialog", { name: k.prepaymentSheet.title });
  await expect(sheet.getByRole("radio", { name: new RegExp(k.prepaymentSheet.termTitle) })).not.toBeChecked();
  await expect(sheet.getByRole("radio", { name: new RegExp(k.prepaymentSheet.installmentTitle) })).not.toBeChecked();
  await sheet.getByRole("textbox", { name: k.prepaymentSheet.amount }).fill("5000000");
  await sheet.getByRole("radio", { name: new RegExp(k.prepaymentSheet.termTitle) }).check();
  await sheet.getByRole("button", { name: k.prepaymentSheet.save }).click();
  await expect(sheet).toBeHidden();
  await expect(main.getByText("$115.000.000", { exact: true })).toBeVisible();
  await expect(main.getByRole("region", { name: k.prepayments.title })).toContainText("$5.000.000");
  await sara.context.close();
});

// 010 PR B · T032 (FR-010, FR-025, FR-073; R7). Patrimonio, un solo caso: Sara crea en Yo una cuenta y un bien, ve el
// patrimonio neto con la resta a la vista y actualiza un saldo con «Revisar saldos». Qué rompería sin que ninguna capa
// inferior se entere: el alta real con su Server Action, la cifra que el servidor vuelve a calcular con el dominio y la
// escritura en lote de la hoja. Las reglas, P2b y la idempotencia viven en dominio, pgTAP, integración y componentes.
test("patrimonio · Sara crea una cuenta y un bien, ve el patrimonio neto y actualiza un saldo con «Revisar saldos»", async ({ browser, baseURL }, testInfo) => {
  test.slow();
  const k = copy.netWorth;
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  const sara = await open(browser, baseURL!, pair.sara, "me", "me", 1440);
  const main = sara.page.getByRole("main");
  await sara.page.goto("/plan/patrimonio");
  await expect(main.getByText(k.empty.me.title)).toBeVisible();

  await main.getByRole("button", { name: k.empty.me.account }).click();
  let sheet = sara.page.getByRole("dialog", { name: k.form.createTitle });
  await sheet.getByRole("textbox", { name: k.form.name, exact: true }).fill("Ahorros");
  await sheet.getByRole("textbox", { name: k.form.firstAmount.account, exact: true }).fill("8000000");
  await sheet.getByRole("button", { name: k.form.save, exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(main.getByText(k.form.saved)).toBeVisible();

  await main.getByRole("button", { name: k.actions.add, exact: true }).click();
  sheet = sara.page.getByRole("dialog", { name: k.form.createTitle });
  await sheet.getByRole("radio", { name: k.classes.asset, exact: true }).click();
  await sheet.getByRole("textbox", { name: k.form.name, exact: true }).fill("Moto");
  await sheet.getByRole("textbox", { name: k.form.firstAmount.asset, exact: true }).fill("12000000");
  await sheet.getByRole("button", { name: k.form.save, exact: true }).click();
  await expect(sheet).toBeHidden();

  const hero = main.getByRole("region", { name: k.hero.net(dateLabel(today())) });
  await expect(hero.getByText("$20.000.000", { exact: true }).first()).toBeVisible();

  await main.getByRole("button", { name: k.actions.review }).first().click();
  const review = sara.page.getByRole("dialog", { name: k.review.title });
  await review.getByRole("textbox", { name: k.review.newLabel("Ahorros") }).fill("8500000");
  await review.getByRole("button", { name: k.review.save(1) }).click();
  await expect(review).toBeHidden();
  await expect(hero.getByText("$20.500.000", { exact: true }).first()).toBeVisible();
  await sara.context.close();
});

// 011 PR B · T031 (FR-001 a FR-005, FR-010, FR-020; R7). Flujo, un solo caso: Sara abre Flujo en Yo con un gasto de hoy y
// una recurrencia mensual que empieza el mes siguiente; ve «Ya pasó» y «Por confirmar» por separado, pasa al mes siguiente
// (la instancia, prevista y sin sumarse a nada de este mes) y abre «Dónde está el dinero». Qué rompería sin que ninguna capa
// inferior se entere: la lectura real del servidor con el dominio, el mes que llega por la URL y la sección que cambia en
// el cliente. Las cifras, la coherencia y la idempotencia viven en dominio, pgTAP, integración y componentes.
// 012 PR B · T032 (R9): un solo caso, en la spec del área de Plan. FR-117: ninguna spec E2E nueva.
test("proyecciones · Sara ve la base, crea el escenario «Viaje» con un gasto único, lo compara y lo borra", async ({ browser, baseURL }, testInfo) => {
  test.slow();
  const k = copy.projections;
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  const { error } = await pair.sara.client.rpc("create_recurring_rule", {
    p_idempotency_key: randomUUID(), p_kind: "income", p_context: "me", p_goal_id: null, p_unit: "month", p_interval: 1, p_start_date: today(),
    p_day: { ref_day: Number(today().slice(8)) }, p_end_date: null, p_occurrence_count: null,
    p_version: { name: "Salario", amount_kind: "fixed", amount_minor: moneyFromPesos(4_200_000n).amountMinor.toString(), income_type: "usual", certainty: "fixed" },
  });
  if (error) throw error;

  const sara = await open(browser, baseURL!, pair.sara, "me", "me", 390);
  const main = sara.page.getByRole("main");
  await sara.page.goto("/plan/proyecciones");
  await expect(main.getByRole("region", { name: k.assumptions.title, exact: true })).toBeVisible();

  await main.getByRole("tab", { name: k.sections.scenarios, exact: true }).click();
  await main.getByRole("link", { name: k.scenarios.create, exact: true }).click();
  await main.getByLabel(k.editor.name).fill("Viaje");
  await main.getByRole("button", { name: k.editor.add, exact: true }).click();
  const dialog = sara.page.getByRole("dialog", { name: k.editor.addTitle, exact: true });
  await dialog.getByRole("button", { name: new RegExp(k.kinds.expense_once) }).click();
  await dialog.getByLabel(k.editor.label).fill("Viaje");
  await dialog.getByLabel(k.editor.amount, { exact: true }).fill("1200000");
  await dialog.getByRole("button", { name: k.editor.saveAdjustment, exact: true }).click();
  await expect(dialog).toBeHidden();
  await main.getByRole("button", { name: k.editor.save, exact: true }).click();
  await expect(main.getByText(k.scenarios.saved, { exact: true })).toBeVisible();
  await expect(sara.page).toHaveURL(/escenario=[0-9a-f-]{36}/);

  await main.getByRole("link", { name: k.scenarios.compareWithBase, exact: true }).click();
  await expect(main.getByRole("region", { name: k.compare.title, exact: true })).toBeVisible();
  await expect(main.getByText(k.compare.noVerdict, { exact: true })).toBeVisible();

  await main.getByRole("link", { name: new RegExp(`^${k.scenarios.open("Viaje")} `) }).click();
  await main.getByRole("button", { name: k.scenarios.deleteAction, exact: true }).click();
  await sara.page.getByRole("dialog", { name: k.scenarios.deleteTitle, exact: true }).getByRole("button", { name: k.scenarios.deleteAction, exact: true }).click();
  await expect(main.getByText(k.scenarios.deleted, { exact: true })).toBeVisible();
  await sara.context.close();
});

test("flujo · Sara ve lo que ya pasó y lo que está por confirmar, pasa al mes siguiente y abre «Dónde está el dinero»", async ({ browser, baseURL }, testInfo) => {
  test.slow();
  const k = copy.cashFlow;
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  const rpcAs = async (name: string, args: Record<string, unknown>) => {
    const { error } = await pair.sara.client.rpc(name, { p_idempotency_key: randomUUID(), ...args });
    if (error) throw error;
  };
  await rpcAs("create_transaction", { p_type: "expense", p_amount_minor: moneyFromPesos(123_400n).amountMinor.toString(), p_category_id: "market",
    p_transaction_date: today(), p_description: "Mercado de la semana" });
  const next = shiftMonth(today().slice(0, 7), 1);
  await rpcAs("create_recurring_rule", { p_kind: "expense", p_context: "me", p_goal_id: null, p_unit: "month", p_interval: 1, p_start_date: `${next}-05`,
    p_day: { ref_day: 5 }, p_end_date: null, p_occurrence_count: null,
    p_version: { name: "Gimnasio", amount_kind: "fixed", amount_minor: moneyFromPesos(150_000n).amountMinor.toString(), category_id: "entertainment" } });

  const sara = await open(browser, baseURL!, pair.sara, "me", "me", 1440);
  const main = sara.page.getByRole("main");
  await sara.page.goto("/plan/flujo");
  const real = main.getByRole("region", { name: k.real.title, exact: true });
  await expect(real).toContainText("$123.400");
  await expect(main.getByRole("region", { name: k.forecast.title, exact: true })).toBeVisible();

  await main.getByRole("link", { name: k.month.next(`${monthName(next)} de ${next.slice(0, 4)}`), exact: true }).click();
  const forecast = main.getByRole("region", { name: k.forecast.futureTitle(monthName(next)), exact: true });
  await expect(forecast).toContainText("$150.000");
  await expect(main.getByRole("region", { name: k.real.title, exact: true })).toHaveCount(0);
  await expect(sara.page).toHaveURL(new RegExp(`mes=${next}`));

  await main.getByRole("tab", { name: k.sections.money, exact: true }).click();
  await expect(main.getByText(k.money.noAccounts.title, { exact: true })).toBeVisible();
  await expect(main.getByRole("region", { name: k.coverage.title, exact: true })).toBeVisible();
  await expect(sara.page).toHaveURL(/seccion=dinero/);
  await sara.context.close();
});
