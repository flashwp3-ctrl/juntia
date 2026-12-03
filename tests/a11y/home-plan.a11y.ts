// 006 · T068 · La tarjeta del plan en curso en Inicio (FR-040a; comp 12, aprobado el 2 dic 2026; D3). Con el plan
// «Cartagena» de seedPlans (de la pareja, en curso, $2.400.000 compartidos de $3.000.000 y un privado de Sara de $150.000):
// a 390×844 va antes de «Anotar gasto» y no lo empuja fuera de la primera pantalla; a 390×667 (menos de 740 px de alto
// útil, la [V] del comp), justo después; a 1440, en la fila del héroe. En Yo, solo el total compartido. Un solo enlace por
// pantalla, con nombre accesible igual a su texto visible; sin movimiento con movimiento reducido. Axe en claro y oscuro.
// Necesita la pareja sembrada por las funciones reales: va con A11Y_JOB=e2e, y cada título termina en «con sesión».
import { expect, test, type Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { axe, overflow, signedContext, tabTo } from "../support/a11y";
import { randomUUID } from "node:crypto";
import { createOuting, tagExpenses } from "../../src/lib/db/outings";
import { createTransaction } from "../../src/lib/db/transactions";
import { moneyFromPesos } from "../../src/domain/money";
import { createGoal } from "../../src/lib/db/goals";
import { todayInBogota } from "../../src/domain/transactions";
import { seedPlans } from "../support/outings";
import { seedCouple } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
// El bloque «Anotar gasto» de Inicio (no el botón de la barra inferior).
const annotate = (page: Page) => page.getByRole("button", { name: `${copy.nav.annotateBlock} ${copy.home.annotateHint}` }).filter({ visible: true });
// El borde de arriba de la barra inferior fija: lo que queda debajo no está en la primera pantalla.
const firstScreenBottom = (page: Page) => page.locator("[data-annotate-trigger=bar]").evaluate((node) => (node.closest("nav") ?? node).getBoundingClientRect().top);
const cards = (page: Page) => page.getByRole("link", { name: /^Cartagena / }).filter({ visible: true });

async function noHorizontalScroll(page: Page, label: string) {
  const result = await overflow(page);
  expect(result.scrollWidth, `${label}: scroll horizontal (${result.wide.join(", ")})`).toBeLessThanOrEqual(result.clientWidth);
}

if (JOB === "e2e") test.describe("Inicio · tarjeta del plan en curso (T068 de la 006)", () => {
  for (const colorScheme of THEMES) {
    test(`Inicio · tarjeta del plan en 390×844, 390×667 y 1440, en Nosotros y en Yo · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      const ids = await seedPlans(pair);
      // D-10b (F3): un plan personal de Tomás en curso, con el inicio más reciente (hoy). Nunca sale en el Inicio de Sara.
      const today = todayInBogota();
      await createOuting(pair.tomas.client, { idempotencyKey: randomUUID(), scope: "me", name: "Escapada de Tomás", startsOn: today, endsOn: today, budget: null, outingType: "outing" });
      const foreign = (page: Page) => page.getByText("Escapada de Tomás");
      const visibleName = "Cartagena En curso";

      const us = await signedContext(browser, baseURL!, pair.sara, colorScheme, "us");
      const page = us.page;
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");
      await expect(cards(page)).toHaveCount(1);
      const card = cards(page).first();
      await expect(card).toHaveAttribute("href", `/actividad/planes/${ids.cartagena}`);
      // El nombre accesible es el texto visible (sin ícono de contexto en Nosotros). La inicial gigante de la franja es
      // decorativa (aria-hidden), como en la tarjeta de 06·1: no cuenta como texto.
      const name = await card.evaluate((node) => {
        const copyOf = node.cloneNode(true) as HTMLElement;
        copyOf.querySelectorAll("[aria-hidden=true]").forEach((hidden) => hidden.remove());
        document.body.append(copyOf);
        const text = copyOf.innerText.replace(/\s+/g, " ").trim();
        copyOf.remove();
        return text;
      });
      expect(name.startsWith(visibleName)).toBe(true);
      await expect(card).toHaveAccessibleName(name);
      await expect(card).toContainText("Gastaron $2.400.000");
      await expect(card).toContainText("Quedan $600.000");
      await expect(page.locator("[data-home-plan=before]")).toBeVisible();
      await expect(page.locator("[data-home-plan=after]")).toBeHidden();
      const [cardBox, ctaBox] = await Promise.all([card.boundingBox(), annotate(page).boundingBox()]);
      expect(cardBox!.height, "146 px con presupuesto").toBeCloseTo(146, -1);
      expect(cardBox!.y + cardBox!.height, "la tarjeta va antes de «Anotar gasto»").toBeLessThanOrEqual(ctaBox!.y);
      expect(ctaBox!.y + ctaBox!.height, "«Anotar gasto» entero en la primera pantalla a 390×844, por encima de la barra").toBeLessThanOrEqual(await firstScreenBottom(page));
      // Tabulación: la tarjeta antes que «Anotar gasto».
      await page.locator("body").focus();
      await tabTo(page, /Cartagena En curso/, 40);
      await expect(card).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(annotate(page)).toBeFocused();
      // Movimiento reducido: sin la escala al tocar.
      expect(await card.evaluate((node) => getComputedStyle(node).transitionDuration)).toBe("0s");
      await expect(foreign(page)).toHaveCount(0);
      await axe(page, label("Nosotros 390×844"));
      await noHorizontalScroll(page, label("Nosotros 390×844"));

      // Menos de 740 px de alto útil: justo después de «Anotar gasto», que sigue entero en la primera pantalla.
      await page.setViewportSize({ width: 390, height: 667 });
      await expect(page.locator("[data-home-plan=after]")).toBeVisible();
      await expect(page.locator("[data-home-plan=before]")).toBeHidden();
      await expect(cards(page)).toHaveCount(1);
      const [shortCta, shortCard] = await Promise.all([annotate(page).boundingBox(), cards(page).first().boundingBox()]);
      expect(shortCta!.y + shortCta!.height, "«Anotar gasto» entero en la primera pantalla a 390×667, por encima de la barra").toBeLessThanOrEqual(await firstScreenBottom(page));
      expect(shortCta!.y + shortCta!.height, "la tarjeta va después de «Anotar gasto»").toBeLessThanOrEqual(shortCard!.y);
      // F136-5: el foco sigue al orden visual: en pantallas bajas, «Anotar gasto» y después la tarjeta.
      await annotate(page).focus();
      await page.keyboard.press("Tab");
      await expect(cards(page).first()).toBeFocused();
      await axe(page, label("Nosotros 390×667"));

      // 1440: en la fila del héroe, a la derecha (columnas 8 a 12), alineada abajo.
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(page.locator("[data-home-plan=lg]")).toBeVisible();
      await expect(cards(page)).toHaveCount(1);
      const [hero, wide] = await Promise.all([page.locator("#couple-hero").boundingBox(), cards(page).first().boundingBox()]);
      expect(wide!.x, "a la derecha del héroe").toBeGreaterThan(hero!.x + hero!.width / 2);
      expect(wide!.height, "158 px con presupuesto a 1440").toBeCloseTo(158, -1);
      await axe(page, label("Nosotros 1440"));
      await noHorizontalScroll(page, label("Nosotros 1440"));
      await us.context.close();

      // En Yo: el mismo plan de la pareja, solo con su total compartido (el privado de Sara de $150.000 no cambia nada).
      const me = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      await me.page.setViewportSize({ width: 390, height: 844 });
      await me.page.goto("/");
      await expect(cards(me.page)).toHaveCount(1);
      const mine = cards(me.page).first();
      await expect(mine).toHaveAccessibleName(/^Cartagena Plan de la pareja En curso · .+ Gastaron \$2\.400\.000 Quedan \$600\.000 de \$3\.000\.000$/);
      await expect(mine).not.toContainText("2.550.000");
      await expect(mine).not.toContainText(/Solo tú lo ves|privad/i);
      await expect(foreign(me.page)).toHaveCount(0);
      await axe(me.page, label("Yo 390×844"));
      await me.page.setViewportSize({ width: 1440, height: 900 });
      await expect(me.page.locator("[data-home-plan=lg]")).toBeVisible();
      await axe(me.page, label("Yo 1440"));
      await noHorizontalScroll(me.page, label("Yo 1440"));
      await me.context.close();
    });
  }
});

// D-10c (contracts/dataset.md; F136-7): con el plan de la pareja como ganador para los dos (los personales de cada uno
// empiezan antes), Sara y Tomás ven la misma tarjeta en Yo y en Nosotros: $2.400.000, 80 % del presupuesto y «Quedan
// $600.000», sin los privados de ninguno. Y la respuesta del servidor de Inicio (HTML con la carga RSC, y la carga RSC de una
// navegación) no trae el plan personal ni el gasto privado del otro, en ninguna de las dos direcciones.
if (JOB === "e2e") test.describe("Inicio · la misma tarjeta de la pareja para los dos (D-10c)", () => {
  test("Sara y Tomás, en Yo y en Nosotros, sin datos privados del otro en la respuesta · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedPlans(pair);
    const day = (offset: number) => { const d = new Date(`${todayInBogota()}T12:00:00-05:00`); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10); };
    // G1 y G3: personales en curso que empiezan antes que Cartagena (day(-2)), así que Cartagena gana para los dos.
    const g1 = await createOuting(pair.sara.client, { idempotencyKey: randomUUID(), scope: "me", name: "Finca de Sara", startsOn: day(-3), endsOn: day(1), budget: null, outingType: "outing" });
    const g3 = await createOuting(pair.tomas.client, { idempotencyKey: randomUUID(), scope: "me", name: "Pesca de Tomás", startsOn: day(-4), endsOn: day(1), budget: null, outingType: "outing" });
    // El privado de Tomás en Cartagena (Q6); el de Sara ($150.000, «Vestido de baño») ya lo siembra seedPlans.
    const gafas = await createTransaction(pair.tomas.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(90_000n), categoryId: "clothing", transactionDate: day(-1), description: "Gafas de sol" });
    await tagExpenses(pair.tomas.client, { idempotencyKey: randomUUID(), outingId: ids.cartagena, transactionIds: [gafas.id] });
    const others = {
      sara: { label: "de Tomás", needles: ["Pesca de Tomás", g3.id, "Gafas de sol", gafas.id] },
      tomas: { label: "de Sara", needles: ["Finca de Sara", g1.id, "Vestido de baño"] },
    };
    for (const who of ["sara", "tomas"] as const) {
      for (const context of ["me", "us"] as const) {
        const signed = await signedContext(browser, baseURL!, pair[who], "light", context);
        const page = signed.page;
        const bodies: string[] = [];
        page.on("response", async (response) => {
          const url = new URL(response.url());
          if (url.origin === new URL(baseURL!).origin && ["document", "fetch"].includes(response.request().resourceType())) bodies.push(await response.text().catch(() => ""));
        });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/");
        const card = cards(page).first();
        await expect(cards(page)).toHaveCount(1);
        await expect(card).toHaveAttribute("href", `/actividad/planes/${ids.cartagena}`);
        await expect(card).toContainText("Gastaron $2.400.000");
        await expect(card).toContainText("Quedan $600.000");
        expect(await card.locator("[data-budget-state] [aria-hidden=true] span[style]").first().evaluate((node) => (node as HTMLElement).style.width), `${who} · ${context}: 80 % del presupuesto`).toBe("80%");
        await expect(card).not.toContainText(/2\.550\.000|2\.490\.000|2\.640\.000/);
        // La carga RSC de una navegación cliente a Inicio (desde Actividad y de vuelta).
        await page.goto("/actividad/planes");
        await page.getByRole("link", { name: copy.nav.home }).filter({ visible: true }).first().click();
        await expect(cards(page)).toHaveCount(1);
        const raw = await page.request.get("/", { headers: { RSC: "1" } });
        bodies.push(await raw.text(), await page.content());
        const all = bodies.join("\n");
        for (const needle of others[who].needles) expect(all.includes(needle), `${who} · ${context}: la respuesta no trae «${needle}» (${others[who].label})`).toBe(false);
        await signed.context.close();
      }
    }
  });
});

// D4 («Hacerla ya aquí»): la franja `plan-photo-{id}` continúa hasta el héroe del detalle desde Inicio y desde la lista, y
// vuelve al volver. Se registra lo que el navegador anima: los nombres de transición presentes al empezar y la duración de
// las animaciones de esa franja (spring `card` de 580 ms; con movimiento reducido, un fundido de 120 ms).
const RECORDER = () => {
  const w = window as unknown as { __vt: { names: string[]; timings: [string, number][] }[] };
  w.__vt = [];
  const original = document.startViewTransition?.bind(document);
  if (!original) return;
  document.startViewTransition = ((arg: Parameters<typeof original>[0]) => {
    const transition = original(arg);
    const entry = { names: [] as string[], timings: [] as [string, number][] };
    w.__vt.push(entry);
    transition.ready.then(() => {
      for (const animation of document.getAnimations()) {
        const effect = animation.effect as KeyframeEffect | null;
        // `plan-photo-{id}` y, para la comprobación de la meta desde Inicio (D6 ampliada), `goal-photo-{id}`.
        if (effect?.pseudoElement && /(plan|goal)-photo-/.test(effect.pseudoElement)) entry.timings.push([effect.pseudoElement, Number(effect.getComputedTiming().duration)]);
      }
      entry.names = [...new Set(entry.timings.map(([pseudo]) => pseudo.replace(/^.*\((.*)\)$/, "$1")))];
    }).catch(() => {});
    return transition;
  }) as typeof document.startViewTransition;
};
type Recorded = { names: string[]; timings: [string, number][] }[];
const recorded = (page: Page) => page.evaluate(() => (window as unknown as { __vt: Recorded }).__vt);

if (JOB === "e2e") test.describe("Planes · continuidad plan-photo hasta el detalle (D4)", () => {
  for (const motion of ["no-preference", "reduce"] as const) {
    test(`continuidad desde Inicio y desde la lista, ida y vuelta · movimiento ${motion} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      const ids = await seedPlans(pair);
      const name = `plan-photo-${ids.cartagena}`;
      const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
      await us.context.addInitScript(RECORDER);
      const page = us.page;
      await page.emulateMedia({ reducedMotion: motion });
      const expectMorph = async (step: string) => {
        await expect.poll(async () => (await recorded(page)).some((entry) => entry.names.includes(name)), `${step}: anima ${name}`).toBe(true);
        const timings = (await recorded(page)).flatMap((entry) => entry.timings).filter(([pseudo]) => pseudo.includes(name));
        const longest = Math.max(...timings.map(([, duration]) => duration));
        if (motion === "reduce") expect(longest, `${step}: con movimiento reducido, solo un fundido de 120 ms`).toBe(120);
        else expect(longest, `${step}: spring card`).toBe(580);
        await page.evaluate(() => { (window as unknown as { __vt: unknown[] }).__vt = []; });
      };
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/actividad/planes");
      await page.locator(`a[href="/actividad/planes/${ids.cartagena}"]`).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      await expectMorph("lista → detalle");
      await page.getByRole("link", { name: copy.outings.detail.back }).filter({ visible: true }).click();
      await expect(page.getByRole("heading", { name: copy.outings.list.active })).toBeVisible();
      await expectMorph("detalle → lista con «Volver»");
      await page.locator(`a[href="/actividad/planes/${ids.cartagena}"]`).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      await expectMorph("lista → detalle, otra vez");
      // D7 («Aceptarlo»): el atrás del navegador no anima en Next 16 (limitación aceptada). Solo se comprueba que vuelve.
      await page.goBack();
      await expect(page.getByRole("heading", { name: copy.outings.list.active })).toBeVisible();
      // D6 («A: reorganizar la ruta»): sin el esqueleto de Movimientos de por medio, la franja crece también desde Inicio.
      for (const size of [{ width: 390, height: 844 }, { width: 390, height: 667 }, { width: 1440, height: 900 }]) {
        await page.setViewportSize(size);
        await page.goto("/");
        await page.evaluate(() => { (window as unknown as { __vt: unknown[] }).__vt = []; });
        await page.getByRole("link", { name: /^Cartagena / }).filter({ visible: true }).click();
        await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
        await expectMorph(`Inicio → detalle a ${size.width}×${size.height}`);
        await page.goBack();
        await expect(page.getByRole("link", { name: /^Cartagena / }).filter({ visible: true })).toBeVisible();
      }
      await us.context.close();
    });
  }
});

// T068, condiciones de cierre (F136-9): INP y CLS de D4 y D6 en Inicio, la lista y el detalle. Umbrales existentes: CLS = 0
// (maestro §15.7; SC-007) e INP ≤ 200 ms (DEC-V04). Laboratorio en `juntia-dev`, no p75: CLS con `layout-shift` (sin las de
// entrada reciente, como la métrica) desde la carga hasta 1,5 s después; INP como la mayor duración de evento con
// `interactionId` del toque que navega, con la transición incluida.
const PERF = () => {
  const w = window as unknown as { __perf: { cls: number; inp: number } };
  w.__perf = { cls: 0, inp: 0 };
  new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) w.__perf.cls += entry.value; }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { interactionId?: number })[]) if (entry.interactionId) w.__perf.inp = Math.max(w.__perf.inp, entry.duration); }).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
};
const takePerf = async (page: Page) => {
  // Ventana de medición en la página (no una espera de sincronización): las fuentes cargadas y 1,5 s de observación.
  return page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
    const w = window as unknown as { __perf: { cls: number; inp: number } }; const value = { ...w.__perf }; w.__perf = { cls: 0, inp: 0 }; return value; });
};

if (JOB === "e2e") test.describe("Rendimiento de D4 y D6: INP y CLS en Inicio, la lista y el detalle (F136-9)", () => {
  test("CLS = 0 en las cargas y en las navegaciones; INP ≤ 200 ms al tocar las tarjetas · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedPlans(pair);
    const detail = `/actividad/planes/${ids.cartagena}`;
    const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    await us.context.addInitScript(PERF);
    const page = us.page;
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const results: { paso: string; cls: number; inp: number | null }[] = [];
    for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(size);
      const at = `${size.width}×${size.height}`;
      await page.goto("/");
      await expect(cards(page)).toHaveCount(1);
      results.push({ paso: `Inicio · carga · ${at}`, ...(await takePerf(page)), inp: null });
      await cards(page).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      results.push({ paso: `Inicio → detalle · ${at}`, ...(await takePerf(page)) });
      await page.goto("/actividad/planes");
      await expect(page.locator(`a[href="${detail}"]`).first()).toBeVisible();
      results.push({ paso: `lista · carga · ${at}`, ...(await takePerf(page)), inp: null });
      await page.locator(`a[href="${detail}"]`).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      results.push({ paso: `lista → detalle · ${at}`, ...(await takePerf(page)) });
      await page.goto(detail);
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      results.push({ paso: `detalle · carga · ${at}`, ...(await takePerf(page)), inp: null });
    }
    console.table(results);
    await testInfo.attach("d4-perf.json", { body: JSON.stringify(results, null, 2), contentType: "application/json" });
    for (const { paso, cls, inp } of results) {
      expect(cls, `${paso}: CLS = 0`).toBe(0);
      if (inp !== null) expect(inp, `${paso}: INP ≤ 200 ms`).toBeLessThanOrEqual(200);
    }
    await us.context.close();
  });
});

// D6 ampliada («Sí, ampliar D6»): Inicio y su esqueleto en `(app)/(inicio)/`, y la lista de Actividad con el suyo en
// `actividad/(movimientos)/`. Cada carga de documento trae solo el esqueleto de su ruta (o ninguno): recargar Inicio sigue
// mostrando el suyo, las rutas con esqueleto propio no cambian, y los detalles y Cuenta no pintan uno ajeno. Al salir de
// Inicio hacia el detalle de un plan no aparece ningún esqueleto: la navegación espera al servidor y anima la franja.
const skeletonLabel = (label: string) => `<span class="sr-only">${label}</span>`;
// Hoy los dos esqueletos se anuncian igual («Cargando movimientos»): la prueba no los distingue entre sí, pero sí que no
// aparezca ninguno donde no le toca.
const MOVED = [copy.home.loading, copy.activity.loading];
const BUSY_RECORDER = () => {
  const w = window as unknown as { __busy: string[] };
  w.__busy = [];
  new MutationObserver((records) => {
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof HTMLElement)) continue;
      for (const busy of [node, ...node.querySelectorAll("[aria-busy=true]")]) if (busy.matches?.("[aria-busy=true]")) w.__busy.push(busy.querySelector(".sr-only")?.textContent ?? "");
    }
  }).observe(document, { childList: true, subtree: true });
};

if (JOB === "e2e") test.describe("Rutas y esqueletos tras D6 (Inicio y Actividad en sus grupos)", () => {
  test("cada ruta con su esqueleto o ninguno; de Inicio al plan sin esqueleto; la meta desde la pila de Inicio · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedPlans(pair);
    const japan = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "us", name: "Japón", goalType: "travel", target: moneyFromPesos(18_000_000n), targetMonth: null });
    const movement = await createTransaction(pair.sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(42_000n), categoryId: "restaurants", transactionDate: todayInBogota(), description: "Almuerzo" });
    const me = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    // `/actividad/[id]` pinta la lista de Actividad detrás del detalle (`ActivityScreen`), y su `ContextView` trae el esqueleto de
    // Movimientos como estado propio mientras resuelve el contexto: es el de su pantalla, no el límite de carga de la ruta.
    const routes: [string, string | null][] = [
      ["/", copy.home.loading], ["/actividad", copy.activity.loading], ["/balance", copy.balance.loading], ["/metas", copy.goals.loading],
      ["/plan", copy.plan.loading], ["/plan/analisis", copy.analysis.loading], ["/actividad/planes", null], [`/actividad/planes/${ids.cartagena}`, null],
      [`/actividad/${movement.id}`, copy.activity.loading], [`/metas/${japan.id}`, null], ["/cuenta", null],
    ];
    for (const [path, own] of routes) {
      const response = await me.page.request.get(path);
      expect(response.status(), `${path} responde`).toBe(200);
      const html = await response.text();
      if (own) expect(html.includes(skeletonLabel(own)), `${path}: trae su esqueleto`).toBe(true);
      // Los dos que movió D6: el de Inicio y el de Movimientos, solo en sus rutas.
      for (const label of MOVED) if (label !== own) expect(html.includes(skeletonLabel(label)), `${path}: no trae «${label}»`).toBe(false);
    }
    await me.context.close();

    // Navegación cliente: de Inicio al detalle del plan, sin esqueleto de por medio (ni el de Inicio ni el de Movimientos).
    const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    await us.context.addInitScript(BUSY_RECORDER);
    await us.context.addInitScript(RECORDER);
    const page = us.page;
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(cards(page)).toHaveCount(1);
    await page.evaluate(() => { (window as unknown as { __busy: string[] }).__busy = []; });
    await cards(page).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __busy: string[] }).__busy), "de Inicio al plan, ningún esqueleto").toEqual([]);

    // La meta que crece desde la pila de Inicio (`goal-photo-{id}`): se comprueba, sin darla por hecha.
    await page.goto("/");
    await page.evaluate(() => { (window as unknown as { __vt: unknown[] }).__vt = []; });
    await page.locator(`a[href="/metas/${japan.id}"]`).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(new RegExp(`/metas/${japan.id}$`));
    await expect.poll(async () => (await recorded(page)).some((entry) => entry.names.includes(`goal-photo-${japan.id}`)), "la meta crece desde la pila de Inicio").toBe(true);
    await us.context.close();
  });
});

// D6 ampliada: durante la espera de la navegación desde Inicio la tarjeta responde (sigue presionada, indicador y «Abriendo
// {plan}…»), y un segundo toque no lanza otra navegación (una sola entrada de historial). Además, sin regresiones al salir de
// Inicio hacia un movimiento, la lista de Planes, una meta y Cuenta: cada uno llega a su pantalla, sin la de error.
if (JOB === "e2e") test.describe("Inicio · la espera al navegar y las salidas de Inicio (D6 ampliada)", () => {
  test("respuesta durante la espera, doble toque sin navegación duplicada, y salidas de Inicio sin regresiones · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedPlans(pair);
    const japan = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Japón", goalType: "travel", target: moneyFromPesos(18_000_000n), targetMonth: null });
    const movement = await createTransaction(pair.sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(42_000n), categoryId: "restaurants", transactionDate: todayInBogota(), description: "Almuerzo de prueba" });
    const me = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    const page = me.page;
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(cards(page)).toHaveCount(1);
    // El servidor tarda: la respuesta del detalle se retiene hasta que se comprueba la espera.
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route(`**/actividad/planes/${ids.cartagena}*`, async (route) => { await held; await route.continue(); });
    const before = await page.evaluate(() => history.length);
    const card = cards(page).first();
    await card.click();
    await expect(card.locator("[data-plan-opening]")).toBeVisible();
    await expect(card.getByRole("status")).toHaveText(copy.outings.home.opening("Cartagena"));
    await expect.poll(() => card.evaluate((node) => getComputedStyle(node).scale), "la tarjeta sigue presionada").toBe("0.98");
    await card.click({ force: true });
    await card.click({ force: true });
    release();
    await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
    expect(await page.evaluate(() => history.length), "una sola entrada de historial pese a los tres toques").toBe(before + 1);
    await page.unroute(`**/actividad/planes/${ids.cartagena}*`);
    await page.goBack();
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first().locator("[data-plan-opening]")).toHaveCount(0);

    // Salidas de Inicio (navegación cliente), cada una a su pantalla y sin la de error.
    const exits: [string, () => Promise<void>, () => Promise<void>][] = [
      ["un movimiento", () => page.locator(`a[href^="/actividad/${movement.id}"]`).filter({ visible: true }).first().click(), () => expect(page).toHaveURL(new RegExp(`/actividad/${movement.id}`))],
      ["un plan", () => cards(page).first().click(), () => expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible()],
      ["una meta", () => page.locator(`a[href="/metas/${japan.id}"]`).filter({ visible: true }).first().click(), () => expect(page).toHaveURL(new RegExp(`/metas/${japan.id}$`))],
      ["Cuenta", () => page.getByRole("link", { name: copy.nav.account }).filter({ visible: true }).first().click(), () => expect(page).toHaveURL(/\/cuenta$/)],
    ];
    for (const [label, go, arrived] of exits) {
      await page.goto("/");
      await expect(cards(page)).toHaveCount(1);
      await go();
      await arrived();
      await expect(page.getByRole("heading", { level: 1 }).first(), `Inicio → ${label}: con título`).toBeVisible();
      await expect(page.getByText(copy.states.errorDescription), `Inicio → ${label}: sin pantalla de error`).toHaveCount(0);
    }
    await me.context.close();
  });
});
