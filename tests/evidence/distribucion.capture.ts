// 008 PR B · T066 · Capturas de la Distribución mensual para compararlas, sección por sección, con los comps aprobados
// (specs/008-presupuesto-integral/comps, por sus hashes; nunca el artifact vivo, R19.2), a 390 y 1440, en claro y oscuro.
// Laboratorio, no gate: en juntia-dev corre como iteración (`npm run e2e:dev -- tests/evidence/distribucion.capture.ts`). Siembra
// por las funciones reales (tests/support/distribution.ts) con cifras ficticias. Salida:
// test-results/evidence/distribucion/{pantalla}--{ancho}--{claro|oscuro}.png, que el PR copia a evidence/captures/.
import { appendFile, mkdir } from "node:fs/promises";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { addMonths } from "../../src/domain/distribution";
import { distributionScreen, saveDistributionStanding } from "../../src/lib/db/distribution";
import { copy } from "../../src/lib/copy/es";
import { monthName } from "../../src/lib/format";
import { WIDTHS as WIDE_SWEEP, overflow } from "../support/a11y";
import { backdateBase, seedDistribution } from "../support/distribution";
import { seedCouple, seedUser, type SeededUser } from "../support/seed";

const OUT = "test-results/evidence/distribucion";
const WIDTHS = [390, 1440] as const;
const THEMES = ["light", "dark"] as const;
const c = copy.distribution;
const param = (month: string) => month.slice(0, 7);

async function contextFor(browser: Browser, baseURL: string, user: SeededUser, theme: "light" | "dark", width: number, view: "me" | "us") {
  await user.client.rpc("set_theme", { p_theme: theme });
  const context = await browser.newContext({ baseURL, serviceWorkers: "block", viewport: { width, height: width === 390 ? 844 : 960 }, colorScheme: theme, reducedMotion: "reduce" });
  const host = new URL(baseURL).hostname;
  const cookie = (name: string, value: string) => ({ name, value, domain: host, path: "/", sameSite: "Lax" as const });
  await context.addCookies([...user.cookies.map((x) => ({ ...x, domain: host })), cookie("juntia_theme", theme), cookie("juntia_context", view)]);
  await context.addInitScript((value) => window.localStorage.setItem("juntia:context", value), view);
  return context;
}
const shot = (page: Page, name: string, width: number, theme: string) =>
  page.screenshot({ path: `${OUT}/${name}--${width}--${theme === "light" ? "claro" : "oscuro"}.png`, fullPage: true, animations: "disabled" });
const main = (page: Page) => page.locator("main");
/** Retiene las Server Actions de la página (POST) mientras se captura «Guardando…», o las corta para el error de guardado. */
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
async function saveCurrent(page: Page, choice: "only" | "from" | null) {
  await main(page).getByRole("button", { name: c.editor.save }).click();
  if (!choice) return;
  const dialog = page.getByRole("dialog", { name: c.scope.title });
  await dialog.getByRole("radio", { name: choice === "only" ? c.scope.only.title : c.scope.from.title }).check();
}

type Screen = { name: string; path: string; view: "me" | "us"; who: "sara" | "tomas" | "empty" | "single"; widths?: readonly number[]; act: (page: Page) => Promise<void> };

test("Distribución mensual · capturas a 390 y 1440, claro y oscuro (08·1–08·12)", async ({ browser, baseURL }) => {
  test.setTimeout(1_800_000);
  await mkdir(OUT, { recursive: true });
  const index = test.info().parallelIndex;
  const pair = await seedCouple({ index });
  const empty = await seedCouple({ index: index + 40 });
  const single = await seedUser({ role: "solo", index, displayName: "Lucía" });
  const seed = await seedDistribution(pair);
  backdateBase(pair.tomas);
  const m = seed.month;
  const lower = (month: string) => monthName(month);
  const edit = (ctx: "me" | "us", month = m) => `/plan/distribucion/editar?contexto=${ctx}&mes=${param(month)}`;
  const view = (month = m) => `/plan/distribucion?mes=${param(month)}`;
  const heading = (page: Page, name: string) => main(page).getByRole("heading", { name }).first().waitFor();
  const form = (page: Page, name: string) => page.getByRole("form", { name }).waitFor();

  const screens: Screen[] = [
    { name: "08-1-entrada-plan-yo", path: "/plan", view: "me", who: "sara", act: (p) => main(p).getByRole("link", { name: /Distribución mensual/ }).waitFor() },
    { name: "08-1-entrada-plan-nosotros", path: "/plan", view: "us", who: "sara", act: (p) => main(p).getByRole("link", { name: /Distribución mensual/ }).waitFor() },
    { name: "08-1-entrada-plan-sin-crear", path: "/plan", view: "me", who: "empty", act: (p) => main(p).getByText(c.entry.none).first().waitFor() },
    { name: "08-2-vacio-yo", path: "/plan/distribucion", view: "me", who: "empty", act: (p) => heading(p, c.empty.me.title) },
    { name: "08-2-vacio-nosotros", path: "/plan/distribucion", view: "us", who: "empty", act: (p) => heading(p, c.empty.us.title(lower(m))) },
    { name: "08-3-crear-yo", path: edit("me"), view: "me", who: "empty", act: (p) => form(p, c.editor.title(lower(m))) },
    { name: "08-3-editar-yo", path: edit("me"), view: "me", who: "sara", act: (p) => form(p, c.editor.title(lower(m))) },
    { name: "08-3-editar-en-linea", path: view(), view: "me", who: "sara", widths: [1440], act: async (p) => {
      await main(p).getByRole("button", { name: c.actions.edit(lower(m)) }).click(); await form(p, c.editor.title(lower(m)));
    } },
    { name: "08-3-elegir-metas", path: edit("me"), view: "me", who: "sara", act: async (p) => {
      await form(p, c.editor.title(lower(m))); await main(p).getByRole("button", { name: c.editor.chooseMe }).click(); await p.getByRole("dialog", { name: c.editor.chooseMe }).waitFor();
    } },
    { name: "08-3-guardando", path: edit("me"), view: "me", who: "sara", act: async (p) => {
      await form(p, c.editor.title(lower(m))); await holdActions(p, "hold"); await saveCurrent(p, "from");
      await p.getByRole("dialog").getByRole("button", { name: c.scope.save }).click(); await main(p).getByText(c.editor.savingNote).first().waitFor();
    } },
    { name: "08-3-error-de-guardado", path: edit("me"), view: "me", who: "sara", act: async (p) => {
      await form(p, c.editor.title(lower(m))); await holdActions(p, "abort"); await saveCurrent(p, "from");
      await p.getByRole("dialog").getByRole("button", { name: c.scope.save }).click(); await main(p).getByRole("alert").waitFor();
    } },
    { name: "08-4-mes-yo", path: view(), view: "me", who: "sara", act: (p) => main(p).getByRole("region", { name: c.unassigned.label }).waitFor() },
    { name: "08-4-notas-abiertas", path: view(), view: "me", who: "sara", act: async (p) => { await main(p).getByText(c.notes.title).click(); await main(p).getByText(c.notes.items[0]).first().waitFor(); } },
    { name: "08-5-nosotros", path: view(), view: "us", who: "sara", act: (p) => main(p).getByRole("region", { name: c.intention.tag }).waitFor() },
    { name: "08-5-editar-nosotros", path: edit("us"), view: "us", who: "sara", act: (p) => form(p, c.editor.title(lower(m))) },
    { name: "08-6-futuro-vigente", path: view(addMonths(m, 1)), view: "me", who: "sara", act: (p) => main(p).getByText(c.badge.standing).first().waitFor() },
    { name: "08-6-futuro-ajuste", path: view(addMonths(m, 2)), view: "me", who: "sara", act: (p) => main(p).getByText(c.badge.adjustment(lower(addMonths(m, 2)))).first().waitFor() },
    { name: "08-6-editar-ajuste", path: edit("me", addMonths(m, 2)), view: "me", who: "sara", act: (p) => form(p, c.editor.adjustmentTitle(lower(addMonths(m, 2)))) },
    { name: "08-6-quitar-ajuste", path: view(addMonths(m, 2)), view: "me", who: "sara", act: async (p) => {
      await main(p).getByRole("button", { name: c.actions.clearAdjustment(lower(addMonths(m, 2))) }).click(); await p.getByRole("alertdialog").waitFor();
    } },
    { name: "08-6-ultimo-mes", path: view(addMonths(m, 12)), view: "me", who: "sara", act: (p) => main(p).getByText(c.badge.last).first().waitFor() },
    { name: "08-6-fuera-del-horizonte", path: view(addMonths(m, 13)), view: "me", who: "sara", act: (p) => heading(p, c.empty.beyond.title) },
    { name: "08-6-pasado-sin-distribucion", path: view(addMonths(m, -1)), view: "me", who: "sara", act: (p) => heading(p, c.empty.past.title(lower(addMonths(m, -1)).replace(/^./, (x) => x.toUpperCase()))) },
    { name: "08-7-solo-este-mes", path: edit("me"), view: "me", who: "sara", act: async (p) => { await form(p, c.editor.title(lower(m))); await saveCurrent(p, "only"); } },
    { name: "08-7-desde-este-mes", path: edit("me"), view: "me", who: "sara", act: async (p) => { await form(p, c.editor.title(lower(m))); await saveCurrent(p, "from"); } },
    { name: "08-8-base-desactualizada", path: view(), view: "me", who: "tomas", act: (p) => main(p).getByRole("button", { name: c.stale.keep }).waitFor() },
    { name: "08-9-conflicto-nosotros", path: edit("us"), view: "us", who: "sara", act: async (p) => {
      await form(p, c.editor.title(lower(m)));
      const fresh = await distributionScreen(pair.tomas.client, { context: "us", month: m });
      const day = fresh.allocations.find((a) => a.destination === "day_to_day")!;
      await saveDistributionStanding(pair.tomas.client, {
        idempotencyKey: crypto.randomUUID(), context: "us", expectedVersion: fresh.version, seenMonth: m,
        payload: { base: { mode: "none" }, allocations: fresh.allocations.map((a) => (a === day ? { ...a, amount_minor: String(BigInt(a.amount_minor) + 10_000_000n) } : a)), provision_goal_ids: fresh.provision_goal_ids },
      });
      await saveCurrent(p, "from");
      await p.getByRole("dialog").getByRole("button", { name: c.scope.save }).click();
      await main(p).getByRole("button", { name: /Aplicar lo mío/ }).waitFor();
    } },
    { name: "08-10-historial-nosotros", path: view(), view: "us", who: "sara", act: async (p) => {
      await main(p).getByRole("button", { name: c.actions.history }).click(); await p.getByText(c.history.titleUs).first().waitFor(); await p.getByText(c.history.version(1)).first().waitFor();
    } },
    { name: "08-10-historial-yo", path: view(), view: "me", who: "sara", act: async (p) => {
      await main(p).getByRole("button", { name: c.actions.history }).click(); await p.getByText(c.history.titleMe).first().waitFor(); await p.getByText(c.history.version(1)).first().waitFor();
    } },
    { name: "08-12-nosotros-sin-pareja", path: "/plan/distribucion", view: "us", who: "single", act: (p) => main(p).getByText(copy.us.title).first().waitFor() },
  ];
  const userOf = { sara: pair.sara, tomas: pair.tomas, empty: empty.sara, single } as const;
  for (const theme of THEMES) for (const width of WIDTHS) for (const screen of screens) {
    if (screen.widths && !screen.widths.includes(width)) continue;
    const context = await contextFor(browser, baseURL!, userOf[screen.who], theme, width, screen.view);
    const page = await context.newPage();
    await page.goto(screen.path);
    await screen.act(page);
    await shot(page, screen.name, width, theme);
    await context.close();
  }
});

// 008 PR B · T062 · INP < 200 ms al guardar, en Yo y en Nosotros (evidencia local exigida, con el HEAD). El mismo método
// que tests/evidence/inp.capture.ts (T085): Chromium con la CPU a 4×, a 390 y 1440, la duración más larga de las entradas
// `event` de la interacción. La interacción medida es el clic en «Guardar» del diálogo del mes en curso, que envía la
// escritura; la respuesta del servidor no cuenta para INP. Escribe test-results/evidence/distribucion-inp.jsonl.
type Interaction = { id: number; name: string; duration: number };
async function observe(page: Page) {
  await page.evaluate(() => {
    const seen: Interaction[] = [];
    Object.assign(window, { __inp: seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as PerformanceEventTiming[]) if (entry.interactionId) seen.push({ id: entry.interactionId, name: entry.name, duration: entry.duration });
    }).observe({ type: "event", durationThreshold: 16, buffered: true } as PerformanceObserverInit);
  });
}
const lastId = (page: Page) => page.evaluate(() => Math.max(0, ...(window as unknown as { __inp: { id: number }[] }).__inp.map((entry) => entry.id)));
async function nextInteraction(page: Page, after: number): Promise<Interaction> {
  const read = () => page.evaluate((previous) => {
    const seen = (window as unknown as { __inp: Interaction[] }).__inp.filter((entry) => entry.id > previous);
    if (seen.length === 0) return null;
    const id = Math.min(...seen.map((entry) => entry.id));
    return seen.filter((entry) => entry.id === id).reduce((a, b) => (b.duration > a.duration ? b : a));
  }, after);
  await expect.poll(read, { message: "entrada de Event Timing" }).not.toBeNull();
  return (await read())!;
}

for (const width of [390, 1440] as const) {
  test(`@serial @inp INP de guardar la distribución en Yo y en Nosotros · ${width}px · CPU 4×`, async ({ browser, baseURL }) => {
    test.setTimeout(300_000);
    await mkdir("test-results/evidence", { recursive: true });
    const pair = await seedCouple({ index: test.info().parallelIndex + (width === 390 ? 60 : 70) });
    const seed = await seedDistribution(pair);
    for (const ctx of ["me", "us"] as const) {
      const context = await contextFor(browser, baseURL!, pair.sara, "light", width, ctx);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const saves: number[] = [];
      for (let run = 0; run < 5; run++) {
        // Se mide con la página ya cargada (evento load), como T085 espera su elemento: la hidratación no es el guardado.
        await page.goto(`/plan/distribucion/editar?contexto=${ctx}&mes=${param(seed.month)}`, { waitUntil: "load" });
        const form = page.getByRole("form", { name: c.editor.title(monthName(seed.month)) });
        await form.getByRole("group", { name: c.editor.sections.day_to_day }).getByRole("textbox", { name: c.editor.amount }).fill(String(700_000 + run * 1_000));
        await form.getByRole("button", { name: c.editor.save }).click();
        const dialog = page.getByRole("dialog", { name: c.scope.title });
        await dialog.getByRole("radio", { name: c.scope.from.title }).check();
        await observe(page);
        const before = await lastId(page);
        await dialog.getByRole("button", { name: c.scope.save }).click();
        const save = await nextInteraction(page, before);
        saves.push(save.duration);
        await expect(page).toHaveURL(/listo=from/, { timeout: 30_000 });
      }
      const worst = Math.max(...saves);
      const row = { medida: "INP al guardar la distribución (laboratorio, CPU 4×)", contexto: ctx === "me" ? "Yo" : "Nosotros", ancho: width, cargas: saves, peor: worst, pasa: worst < 200 };
      await appendFile("test-results/evidence/distribucion-inp.jsonl", `${JSON.stringify(row)}\n`);
      console.log(JSON.stringify(row));
      expect.soft(worst, `INP al guardar en ${ctx} a ${width}`).toBeLessThan(200);
      await context.close();
    }
  });
}

// 008 PR B · T066 · Los límites de 08·12: «Otro» con 40 caracteres anchos (W y M) se parte dentro de la fila, la edición y
// el historial; sin scroll horizontal de 360 a 1440 (los siete anchos de tests/support/a11y.ts) y sin cortar importes con el
// texto al 200 %. Escribe test-results/evidence/distribucion-limites.jsonl y las capturas 08-12-otro-largo-*.
test("Distribución mensual · límites de 08·12: «Otro» de 40 caracteres anchos, 360–1440 y 200 %", async ({ browser, baseURL }) => {
  test.setTimeout(600_000);
  await mkdir(OUT, { recursive: true });
  const pair = await seedCouple({ index: test.info().parallelIndex + 80 });
  const seed = await seedDistribution(pair);
  const wide = "WM".repeat(20);
  const fresh = await distributionScreen(pair.sara.client, { context: "me", month: seed.month });
  await saveDistributionStanding(pair.sara.client, {
    idempotencyKey: crypto.randomUUID(), context: "me", expectedVersion: fresh.version, seenMonth: seed.month,
    payload: {
      base: { mode: "own", amount_minor: "400000000" },
      allocations: [...fresh.allocations.filter((a) => a.destination !== "other"), { destination: "other", label: wide, amount_minor: "99999999900" }],
      provision_goal_ids: fresh.provision_goal_ids, shared_figure_minor: "150000000",
    },
  });
  const states: { name: string; path: string; act: (page: Page) => Promise<void> }[] = [
    { name: "vista", path: `/plan/distribucion?mes=${param(seed.month)}`, act: (p) => main(p).getByText(wide).first().waitFor() },
    { name: "edicion", path: `/plan/distribucion/editar?contexto=me&mes=${param(seed.month)}`, act: (p) => p.getByRole("form").waitFor() },
    { name: "historial", path: `/plan/distribucion?mes=${param(seed.month)}`, act: async (p) => {
      await main(p).getByRole("button", { name: c.actions.history }).click(); await p.getByText(c.history.version(2)).first().waitFor();
    } },
  ];
  for (const state of states) for (const theme of THEMES) {
    const context = await contextFor(browser, baseURL!, pair.sara, theme, 390, "me");
    const page = await context.newPage();
    await page.goto(state.path);
    await state.act(page);
    for (const width of WIDE_SWEEP) {
      await page.setViewportSize({ width, height: 900 });
      const result = await overflow(page);
      const row = { estado: state.name, tema: theme, ancho: width, scrollWidth: result.scrollWidth, clientWidth: result.clientWidth, cortado: result.clipped, seSale: result.wide, pasa: result.scrollWidth <= result.clientWidth };
      await appendFile(`${OUT}/../distribucion-limites.jsonl`, `${JSON.stringify(row)}\n`);
      expect.soft(row.pasa, `${state.name} · ${theme} · ${width}: sin scroll horizontal`).toBe(true);
      if (width === 390 || width === 1440) await shot(page, `08-12-otro-largo-${state.name}`, width, theme);
    }
    await page.setViewportSize({ width: 390, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    const large = await overflow(page);
    const row = { estado: state.name, tema: theme, ancho: "390 · 200 %", scrollWidth: large.scrollWidth, clientWidth: large.clientWidth, cortado: large.clipped, seSale: large.wide, pasa: large.scrollWidth <= large.clientWidth && large.clipped.length === 0 };
    await appendFile(`${OUT}/../distribucion-limites.jsonl`, `${JSON.stringify(row)}\n`);
    expect.soft(row.pasa, `${state.name} · ${theme} · 200 %: sin scroll ni texto cortado`).toBe(true);
    if (theme === "light") await shot(page, `08-12-otro-largo-${state.name}-200`, 390, theme);
    await context.close();
  }
});
