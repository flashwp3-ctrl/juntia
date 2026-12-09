// 006 · T068 · La tarjeta del plan en curso en Inicio (FR-040a; comp 12, aprobado el 2 dic 2026; D3). Con el plan
// «Cartagena» de seedPlans (de la pareja, en curso, $2.400.000 compartidos de $3.000.000 y un privado de Sara de $150.000):
// a 390×844 va antes de «Anotar gasto» y no lo empuja fuera de la primera pantalla; a 390×667 (menos de 784 px de alto
// útil, la [V] del comp, con el umbral subido de 740 a 784 en el lote de UX de diciembre), justo después; a 1440, en la fila del héroe. En Yo, solo el total compartido. La tarjeta es un solo
// enlace, con nombre accesible igual a su texto visible, y debajo, fuera de ella, «Ver todos los planes» (lote de UX de
// diciembre, aprobado por el fundador el 9 dic 2026); sin movimiento con movimiento reducido. Axe en claro y oscuro.
// Necesita la pareja sembrada por las funciones reales: va con A11Y_JOB=e2e, y cada título termina en «con sesión».
import { expect, test, type Locator, type Page } from "@playwright/test";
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
// Las ranuras de la tarjeta (antes o después de «Anotar gasto», o en la fila del héroe a 1440). Gate del PR #152 (run
// 47548581645, dark): `[data-home-plan=before]` resolvió a dos nodos, el segundo dentro de la copia oculta del streaming de
// React (`<div hidden id="S:0">`) aún sin intercambiar. Como la nota de Recurrentes del PR #147: la ranura que se ve, una sola
// vez entre todas las copias; la que no toca, ninguna copia visible. No se debilita: la oculta sigue sin verse.
const slot = (page: Page, where: "before" | "after" | "lg") => page.locator(`[data-home-plan=${where}]`);
async function onlySlot(page: Page, shown: "before" | "after" | "lg", hidden?: "before" | "after") {
  await expect(slot(page, shown).filter({ visible: true }), `ranura ${shown}: visible una sola vez`).toHaveCount(1);
  if (hidden) await expect(slot(page, hidden).filter({ visible: true }), `ranura ${hidden}: ninguna copia visible`).toHaveCount(0);
}

// I1 y I-a (revisión del gestor del #165): el umbral de pantallas bajas, con los 44 px de «Ver todos los planes». A 784 px de
// alto útil la tarjeta va antes y «Anotar gasto» sigue entero por encima de la barra; a 783, ya va después y también. Se
// comprueba en Nosotros y en Yo (medición con el código en specs/006-planes/evidence.md §6).
async function atThreshold(page: Page, label: string) {
  for (const [height, shown, hidden] of [[784, "before", "after"], [783, "after", "before"]] as const) {
    await page.setViewportSize({ width: 390, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await onlySlot(page, shown, hidden);
    const edge = await annotate(page).boundingBox();
    expect(edge!.y + edge!.height, `${label}: «Anotar gasto» entero en la primera pantalla a 390×${height}, por encima de la barra`).toBeLessThanOrEqual(await firstScreenBottom(page));
  }
}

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
      await expect(card).toHaveAttribute("href", `/actividad/planes/${ids.cartagena}?desde=inicio`);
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
      await onlySlot(page, "before", "after");
      const [cardBox, ctaBox] = await Promise.all([card.boundingBox(), annotate(page).boundingBox()]);
      expect(cardBox!.height, "146 px con presupuesto").toBeCloseTo(146, -1);
      expect(cardBox!.y + cardBox!.height, "la tarjeta va antes de «Anotar gasto»").toBeLessThanOrEqual(ctaBox!.y);
      expect(ctaBox!.y + ctaBox!.height, "«Anotar gasto» entero en la primera pantalla a 390×844, por encima de la barra").toBeLessThanOrEqual(await firstScreenBottom(page));
      // Tabulación: la tarjeta, «Ver todos los planes» (debajo de la tarjeta, fuera de ella; aprobado por el fundador el 9 dic
      // 2026) y después «Anotar gasto». El foco sigue al orden visual.
      await page.locator("body").focus();
      await tabTo(page, /Cartagena En curso/, 40);
      await expect(card).toBeFocused();
      await page.keyboard.press("Tab");
      const allPlans = page.getByRole("link", { name: copy.outings.home.seeAll, exact: true }).filter({ visible: true });
      await expect(allPlans).toBeFocused();
      await expect(allPlans).toHaveAttribute("href", "/actividad/planes");
      await page.keyboard.press("Tab");
      await expect(annotate(page)).toBeFocused();
      // Movimiento reducido: sin la escala al tocar.
      expect(await card.evaluate((node) => getComputedStyle(node).transitionDuration)).toBe("0s");
      await expect(foreign(page)).toHaveCount(0);
      await axe(page, label("Nosotros 390×844"));
      await noHorizontalScroll(page, label("Nosotros 390×844"));

      await atThreshold(page, label("Nosotros"));

      // Menos de 784 px de alto útil: justo después de «Anotar gasto», que sigue entero en la primera pantalla.
      await page.setViewportSize({ width: 390, height: 667 });
      await onlySlot(page, "after", "before");
      await expect(cards(page)).toHaveCount(1);
      const [shortCta, shortCard] = await Promise.all([annotate(page).boundingBox(), cards(page).first().boundingBox()]);
      expect(shortCta!.y + shortCta!.height, "«Anotar gasto» entero en la primera pantalla a 390×667, por encima de la barra").toBeLessThanOrEqual(await firstScreenBottom(page));
      expect(shortCta!.y + shortCta!.height, "la tarjeta va después de «Anotar gasto»").toBeLessThanOrEqual(shortCard!.y);
      // F136-5: el foco sigue al orden visual: en pantallas bajas, «Anotar gasto» y después la tarjeta.
      await annotate(page).focus();
      await page.keyboard.press("Tab");
      await expect(cards(page).first()).toBeFocused();
      // M-b (revisión del gestor del #165): después de la tarjeta, «Ver todos los planes».
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: copy.outings.home.seeAll, exact: true }).filter({ visible: true })).toBeFocused();
      await axe(page, label("Nosotros 390×667"));

      // 1440: en la fila del héroe, a la derecha (columnas 8 a 12), alineada abajo.
      await page.setViewportSize({ width: 1440, height: 900 });
      await onlySlot(page, "lg");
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
      // En Yo, sin metas ni «Por confirmar» sembrados en esta prueba (no hay recurrentes ni metas de Sara aquí).
      await atThreshold(me.page, label("Yo"));
      await me.page.setViewportSize({ width: 1440, height: 900 });
      await onlySlot(me.page, "lg");
      await axe(me.page, label("Yo 1440"));
      await noHorizontalScroll(me.page, label("Yo 1440"));
      await me.context.close();
    });
  }
});

// F137-5 (T068; comp 12): con el texto al 200 % la tarjeta crece en alto (tiene `min-height`, no un alto fijo), el nombre pasa
// a dos líneas y las cifras salen completas, sin recortes y sin scroll horizontal. A 390 la columna del texto mide unos 142 px
// con la letra de 40 px: ni «Cartagena» cabe en una línea, así que el nombre puede partirse dentro de la palabra (solo en esa
// columna estrecha) y sigue limitado a dos líneas. Un plan de la pareja que empieza hoy (gana la sugerencia), con presupuesto.
if (JOB === "e2e") test.describe("Inicio · la tarjeta del plan con el texto al 200 % (F137-5)", () => {
  // Decisión 21: el texto al 200 % es del barrido completo (@sweep), fuera de la pasada del PR; corre con A11Y_LEVEL=sweep.
  test("crece en alto, el nombre en dos líneas y las cifras completas · con sesión", { tag: "@sweep" }, async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const today = todayInBogota();
    await createOuting(pair.sara.client, { idempotencyKey: randomUUID(), scope: "couple", name: "Cartagena", startsOn: today, endsOn: today, budget: moneyFromPesos(3_000_000n), outingType: "trip" });
    const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    const page = us.page;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(cards(page)).toHaveCount(1);
    const card = cards(page).first();
    // El nombre (la serif fuera de la franja decorativa): sus líneas y si se recorta.
    const nameBox = () => card.evaluate((node) => {
      const name = [...node.querySelectorAll<HTMLElement>(".font-serif")].find((el) => !el.closest("[aria-hidden=true]"))!;
      const style = getComputedStyle(name);
      return { lines: Math.round(name.getBoundingClientRect().height / parseFloat(style.lineHeight)), clipped: name.scrollHeight > name.clientHeight + 1 || name.scrollWidth > name.clientWidth + 1 };
    });
    const base = (await card.boundingBox())!.height;
    expect(base, "146 px con presupuesto al 100 %").toBeCloseTo(146, -1);
    expect((await nameBox()).lines, "una línea al 100 %").toBe(1);

    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await expect.poll(async () => (await card.boundingBox())!.height, "la tarjeta crece en alto al 200 %").toBeGreaterThan(base);
    expect(await nameBox(), "al 200 %: el nombre en dos líneas, sin recortar").toEqual({ lines: 2, clipped: false });
    await expect(card).toContainText("Gastaron $0");
    await expect(card).toContainText("Quedan $3.000.000");
    await expect(card).toContainText("de $3.000.000");
    // Ningún texto de la tarjeta recortado (fuera la franja decorativa), y la tarjeta entera, sin contenido escondido.
    const cut = await card.evaluate((node) => [...node.querySelectorAll<HTMLElement>("span")]
      .filter((el) => !el.closest("[aria-hidden=true]") && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 1 && (el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > node.getBoundingClientRect().right + 1))
      .map((el) => (el.textContent ?? "").trim().slice(0, 40)));
    expect(cut, "al 200 %: ningún texto recortado ni fuera de la tarjeta").toEqual([]);
    expect(await card.evaluate((node) => node.scrollHeight <= node.clientHeight + 1 && node.scrollWidth <= node.clientWidth + 1), "al 200 %: la tarjeta no esconde contenido").toBe(true);
    await noHorizontalScroll(page, "al 200 %");
    await us.context.close();
  });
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
    // F137-4: el plan personal (nombre e id), el gasto privado (descripción e id) y su importe ($150.000 de Sara, $90.000 de
    // Tomás), formateado. En unidades menores no sirve: la parte de Sara de «Lancha a Barú» (compartido, legítimo) también es
    // 9000000, así que esa aguja daría un falso positivo.
    const others = {
      sara: { label: "de Tomás", needles: ["Pesca de Tomás", g3.id, "Gafas de sol", gafas.id, "$90.000"] },
      tomas: { label: "de Sara", needles: ["Finca de Sara", g1.id, "Vestido de baño", ids.vestido, "$150.000"] },
    };
    for (const who of ["sara", "tomas"] as const) {
      for (const context of ["me", "us"] as const) {
        const signed = await signedContext(browser, baseURL!, pair[who], "light", context);
        const page = signed.page;
        // Las respuestas de Inicio («/»): el documento HTML (con la carga RSC) y la carga RSC de una navegación cliente.
        // F137-9: se revisa el cuerpo **original**, el mismo que recibe el navegador. Cada petición de «/» pasa por `page.route`:
        // `route.fetch()` la hace al servidor y `route.fulfill()` entrega al navegador esa misma respuesta, sin tocarla, así
        // que el cuerpo guardado es exactamente el servido (con `planIfReady`, dos peticiones a «/» pueden traer cosas
        // distintas). Sin un HTML y una carga RSC originales capturados, la prueba falla. Las peticiones repetidas quedan solo
        // como comprobación complementaria.
        type Original = { kind: "html" | "rsc"; status: number; contentType: string; url: string; headers: Record<string, string>; body: string };
        const originals: Original[] = [];
        const isHome = (url: URL) => url.origin === new URL(baseURL!).origin && url.pathname === "/";
        await page.route(isHome, async (route) => {
          const type = route.request().resourceType();
          if (!["document", "fetch"].includes(type)) return route.continue();
          const response = await route.fetch();
          const body = await response.text();
          const original: Original = { kind: type === "document" ? "html" : "rsc", status: response.status(), contentType: response.headers()["content-type"] ?? "", url: route.request().url(), headers: await route.request().allHeaders(), body };
          // Solo cuenta lo que el navegador recibió: si canceló la petición mientras tanto (una precarga abandonada), la
          // respuesta no llegó a la página y no es evidencia. Cualquier otro error sí hace fallar la prueba.
          try {
            await route.fulfill({ response, body });
          } catch (error) {
            if (error instanceof Error && error.message.includes("Route is already handled")) return;
            throw error;
          }
          originals.push(original);
        });
        const contentTypeOf = (kind: Original["kind"]) => (kind === "html" ? "text/html" : "text/x-component");
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/");
        const card = cards(page).first();
        await expect(cards(page)).toHaveCount(1);
        await expect(card).toHaveAttribute("href", `/actividad/planes/${ids.cartagena}?desde=inicio`);
        await expect(card).toContainText("Gastaron $2.400.000");
        await expect(card).toContainText("Quedan $600.000");
        expect(await card.locator("[data-budget-state] [aria-hidden=true] span[style]").first().evaluate((node) => (node as HTMLElement).style.width), `${who} · ${context}: 80 % del presupuesto`).toBe("80%");
        await expect(card).not.toContainText(/2\.550\.000|2\.490\.000|2\.640\.000/);
        // La carga RSC de una navegación cliente a Inicio (desde la lista de Planes y de vuelta).
        await page.goto("/actividad/planes");
        const fromList = originals.length;
        await page.getByRole("link", { name: copy.nav.home }).filter({ visible: true }).first().click();
        await expect(cards(page)).toHaveCount(1);
        await expect.poll(() => originals.slice(fromList).some((entry) => entry.kind === "rsc"), `${who} · ${context}: la navegación a Inicio trajo su carga RSC original`).toBe(true);
        expect(originals.some((entry) => entry.kind === "html"), `${who} · ${context}: el HTML original de Inicio`).toBe(true);
        for (const entry of originals) {
          const label = `${who} · ${context}: ${entry.kind} original de Inicio (${entry.url})`;
          expect(entry.status, `${label} con 200`).toBe(200);
          expect(entry.contentType, `${label}: content-type`).toContain(contentTypeOf(entry.kind));
          expect(entry.body.length, `${label}: con cuerpo`).toBeGreaterThan(0);
        }
        // Complementario: la misma petición repetida (URL y cabeceras, con la sesión) y una carga RSC directa.
        const replays: string[] = [];
        for (const entry of originals) {
          const headers = Object.fromEntries(Object.entries(entry.headers).filter(([key]) => !key.startsWith(":") && key !== "cookie"));
          const replay = await page.request.get(entry.url, { headers });
          expect(replay.status(), `${who} · ${context}: repetida, con 200`).toBe(200);
          replays.push(await replay.text());
        }
        const raw = await page.request.get("/", { headers: { RSC: "1" } });
        expect(raw.status(), `${who} · ${context}: RSC directo con 200`).toBe(200);
        expect(raw.headers()["content-type"]).toContain("text/x-component");
        const rawBody = await raw.text();
        expect(rawBody.length).toBeGreaterThan(0);
        // Primero los originales, cada uno por separado (la evidencia); después lo complementario y la página pintada.
        for (const entry of originals) for (const needle of others[who].needles) expect(entry.body.includes(needle), `${who} · ${context}: el ${entry.kind} original no trae «${needle}» (${others[who].label})`).toBe(false);
        const all = [...replays, rawBody, await page.content()].join("\n");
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
        // D9 («Atrás instantáneo»): desde la tarjeta, «Volver» es el atrás del historial, que vuelve a Inicio sin animación (como
        // D7, limitación aceptada). Aquí se comprueba el destino y se anota si animó; el resto de D9, en su propia prueba.
        await page.evaluate(() => { (window as unknown as { __vt: unknown[] }).__vt = []; });
        await page.getByRole("link", { name: copy.outings.detail.back }).filter({ visible: true }).first().click();
        await expect(page).toHaveURL(/\/$/);
        await expect(page.getByRole("link", { name: /^Cartagena / }).filter({ visible: true })).toBeVisible();
        testInfo.annotations.push({ type: "D9", description: `detalle → Inicio con «Volver» a ${size.width}×${size.height}: ${(await recorded(page)).some((entry) => entry.names.includes(name)) ? "animó" : "sin animación"}` });
      }
      await us.context.close();
    });
  }
});

// T068, condiciones de cierre (F136-9): INP y CLS de D4 y D6 en Inicio, la lista y el detalle. Umbrales existentes: CLS = 0
// (maestro §15.7; SC-007) e INP ≤ 200 ms (DEC-V04). Laboratorio en `juntia-dev`, no p75: CLS con `layout-shift` (sin las de
// entrada reciente, como la métrica) desde la carga hasta 1,5 s después; INP como la mayor duración de evento con
// `interactionId` del toque que navega, con la transición incluida.
// F137-6: el INP no parte de 0 ms. Cada toque tiene que dejar al menos una entrada `event` válida (`interactionId` > 0) o,
// si no deja ninguna, constar como interacción (`performance.interactionCount` sube) por debajo de `durationThreshold`
// (16 ms, el mínimo que admite el navegador): entonces se anota «< 16 ms» y no un 0 inventado.
type Perf = { cls: number; inp: number | null; events: number; interactions: number };
const PERF = () => {
  const w = window as unknown as { __perf: Perf; __base: number };
  const count = () => (performance as Performance & { interactionCount?: number }).interactionCount ?? 0;
  w.__perf = { cls: 0, inp: null, events: 0, interactions: 0 };
  w.__base = count();
  new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) w.__perf.cls += entry.value; }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & { interactionId?: number })[]) {
      if (!entry.interactionId) continue;
      w.__perf.events += 1;
      w.__perf.inp = Math.max(w.__perf.inp ?? 0, entry.duration);
    }
  }).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
};
const takePerf = async (page: Page) => {
  // Ventana de medición en la página (no una espera de sincronización): las fuentes cargadas y 1,5 s de observación.
  return page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
    const w = window as unknown as { __perf: Perf; __base: number };
    const count = (performance as Performance & { interactionCount?: number }).interactionCount ?? 0;
    const value = { ...w.__perf, interactions: count - w.__base };
    w.__perf = { cls: 0, inp: null, events: 0, interactions: 0 };
    w.__base = count;
    return value;
  });
};
// Una fila de la tabla: en las cargas no hay toque; en las navegaciones, el INP medido o «< 16 ms» si quedó bajo el umbral.
type Row = { paso: string; cls: number; inp: string; events: number; interactions: number; tap: boolean; raw: number | null };
const row = (paso: string, perf: Perf, tap: boolean): Row => ({ paso, cls: perf.cls, events: perf.events, interactions: perf.interactions, tap, raw: perf.inp,
  inp: !tap ? "—" : perf.inp !== null ? `${perf.inp} ms` : perf.interactions > 0 ? "< 16 ms (bajo durationThreshold)" : "sin medir" });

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
    const results: Row[] = [];
    for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(size);
      const at = `${size.width}×${size.height}`;
      await page.goto("/");
      await expect(cards(page)).toHaveCount(1);
      results.push(row(`Inicio · carga · ${at}`, await takePerf(page), false));
      await cards(page).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      results.push(row(`Inicio → detalle · ${at}`, await takePerf(page), true));
      await page.goto("/actividad/planes");
      await expect(page.locator(`a[href="${detail}"]`).first()).toBeVisible();
      results.push(row(`lista · carga · ${at}`, await takePerf(page), false));
      await page.locator(`a[href="${detail}"]`).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      results.push(row(`lista → detalle · ${at}`, await takePerf(page), true));
      await page.goto(detail);
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      results.push(row(`detalle · carga · ${at}`, await takePerf(page), false));
    }
    console.table(results);
    await testInfo.attach("d4-perf.json", { body: JSON.stringify(results, null, 2), contentType: "application/json" });
    for (const { paso, cls, raw, events, interactions, tap } of results) {
      expect(cls, `${paso}: CLS = 0`).toBe(0);
      if (!tap) continue;
      // El toque se midió: con una entrada válida, o como interacción por debajo del umbral de 16 ms.
      expect(events > 0 || interactions > 0, `${paso}: el toque dejó una entrada event o una interacción`).toBe(true);
      if (events > 0) expect(raw!, `${paso}: INP ≤ 200 ms`).toBeLessThanOrEqual(200);
    }
    await us.context.close();
  });
});

// D6 ampliada («Sí, ampliar D6»): Inicio y su esqueleto en `(app)/(inicio)/`, y la lista de Actividad con el suyo en
// `actividad/(movimientos)/`. Cada carga de documento trae solo el esqueleto de su ruta (o ninguno): recargar Inicio sigue
// mostrando el suyo, las rutas con esqueleto propio no cambian, y los detalles y Cuenta no pintan uno ajeno. Al salir de
// Inicio hacia el detalle de un plan no aparece ningún esqueleto: la navegación espera al servidor y anima la franja.
const skeletonLabel = (label: string) => `<span class="sr-only">${label}</span>`;
// Los dos esqueletos que movió D6 se anuncian igual («Cargando movimientos»); F137-7: cada uno lleva su identificador
// (`data-skeleton-of`), así que la prueba los distingue sin cambiar la copia.
const MOVED = ["inicio", "movimientos"] as const;
const skeletonOf = (of: string) => `data-skeleton-of="${of}"`;
const BUSY_RECORDER = () => {
  const w = window as unknown as { __busy: string[] };
  w.__busy = [];
  new MutationObserver((records) => {
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof HTMLElement)) continue;
      for (const busy of [node, ...node.querySelectorAll("[aria-busy=true]")]) if (busy.matches?.("[aria-busy=true]")) w.__busy.push(busy.getAttribute("data-skeleton-of") ?? busy.querySelector(".sr-only")?.textContent ?? "");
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
    // Cada ruta: el esqueleto propio (por su identificador si es uno de los movidos; si no, por su etiqueta) o ninguno.
    const routes: [string, string | null][] = [
      ["/", "inicio"], ["/actividad", "movimientos"], ["/balance", copy.balance.loading], ["/metas", copy.goals.loading],
      ["/plan", copy.plan.loading], ["/plan/analisis", copy.analysis.loading], ["/actividad/planes", null], [`/actividad/planes/${ids.cartagena}`, null],
      [`/actividad/${movement.id}`, "movimientos"], [`/metas/${japan.id}`, null], ["/cuenta", null],
    ];
    for (const [path, own] of routes) {
      const response = await me.page.request.get(path);
      expect(response.status(), `${path} responde`).toBe(200);
      const html = await response.text();
      if (own) expect(html.includes((MOVED as readonly string[]).includes(own) ? skeletonOf(own) : skeletonLabel(own)), `${path}: trae su esqueleto`).toBe(true);
      // Los dos que movió D6: el de Inicio y el de Movimientos, cada uno solo en sus rutas.
      for (const of of MOVED) if (of !== own) expect(html.includes(skeletonOf(of)), `${path}: no trae el esqueleto «${of}»`).toBe(false);
    }

    // F137-7: una lectura que falla en el navegador (la carga RSC de una navegación, con 500) en las rutas que tocó D6. Next no
    // pinta un estado roto ni un esqueleto ajeno: hace la navegación completa del navegador y la ruta llega con su pantalla.
    // `page.route` solo alcanza las peticiones del navegador; un error de render del servidor cae en `(app)/error.tsx`
    // (error-boundary.test.ts y error.test.tsx).
    const failing = me.page;
    for (const [from, link, arrived] of [
      ["/actividad/planes", () => failing.getByRole("link", { name: copy.nav.home }).filter({ visible: true }).first(), () => expect(cards(failing)).toHaveCount(1)],
      ["/", () => failing.getByRole("link", { name: copy.nav.activity }).filter({ visible: true }).first(), () => expect(failing).toHaveURL(/\/actividad$/)],
      ["/", () => cards(failing).first(), () => expect(failing.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible()],
    ] as const) {
      await failing.goto(from);
      const target = new URL((await link().getAttribute("href"))!, baseURL).pathname;
      let failed = 0;
      await failing.route((url) => url.pathname === target, async (route) => {
        if (route.request().headers()["rsc"]) { failed += 1; await route.fulfill({ status: 500, contentType: "text/x-component", body: "" }); }
        else await route.continue();
      });
      await link().click();
      await arrived();
      expect(failed, `${from} → ${target}: la carga RSC falló`).toBeGreaterThan(0);
      await expect(failing.getByText(copy.states.errorDescription), `${from} → ${target}: sin pantalla de error`).toHaveCount(0);
      await failing.unrouteAll({ behavior: "ignoreErrors" });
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
    await page.setViewportSize({ width: 390, height: 844 });
    // Lo que se ve de la tarjeta durante la espera: su `scale`, su `transform` y su ancho real en pantalla.
    const pressed = (card: Locator) => card.evaluate((node) => {
      const style = getComputedStyle(node);
      return { scale: style.scale, transform: style.transform, ratio: Math.round((node.getBoundingClientRect().width / (node as HTMLElement).offsetWidth) * 100) / 100 };
    });

    // F137-2: con movimiento reducido, la espera es solo el indicador y el anuncio; la tarjeta no se encoge.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(cards(page)).toHaveCount(1);
    let releaseReduced!: () => void;
    const heldReduced = new Promise<void>((resolve) => { releaseReduced = resolve; });
    await page.route(`**/actividad/planes/${ids.cartagena}*`, async (route) => { await heldReduced; await route.continue(); });
    const still = cards(page).first();
    await still.click();
    await expect(still.locator("[data-plan-opening]")).toBeVisible();
    await expect(still.getByRole("status")).toHaveText(copy.outings.home.opening("Cartagena"));
    expect(await pressed(still), "movimiento reducido: sin escala durante la espera").toEqual({ scale: "none", transform: "none", ratio: 1 });
    releaseReduced();
    await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
    await page.unroute(`**/actividad/planes/${ids.cartagena}*`);

    await page.emulateMedia({ reducedMotion: "no-preference" });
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
    await expect.poll(() => pressed(card), "la tarjeta sigue presionada").toEqual({ scale: "0.98", transform: "none", ratio: 0.98 });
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

// D9 («Atrás instantáneo», fundadores, 2 dic 2026): desde la tarjeta de Inicio, «Volver» es el atrás del historial: Inicio
// vuelve al instante, con el mismo scroll, sin esqueleto, sin una entrada nueva y sin salir del sitio. Sin animación, como
// D7 (limitación aceptada). Sin origen recordado, el enlace de respaldo: un enlace directo al detalle vuelve a la lista;
// `?desde=inicio` (por ejemplo, al recargar el detalle) vuelve a Inicio; un valor inválido, a la lista.
if (JOB === "e2e") test.describe("Planes · «Volver» del detalle a su origen (D9)", () => {
  test("desde la tarjeta, atrás instantáneo; sin origen, el respaldo validado · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedPlans(pair);
    const detail = `/actividad/planes/${ids.cartagena}`;
    const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    await us.context.addInitScript(BUSY_RECORDER);
    await us.context.addInitScript(RECORDER);
    const page = us.page;
    const back = () => page.getByRole("link", { name: copy.outings.detail.back }).filter({ visible: true }).first();
    const busy = () => page.evaluate(() => (window as unknown as { __busy: string[] }).__busy);

    for (const size of [{ width: 390, height: 667 }, { width: 1440, height: 900 }]) {
      const at = `${size.width}×${size.height}`;
      await page.setViewportSize(size);
      await page.goto("/");
      await expect(cards(page)).toHaveCount(1);
      // Inicio con scroll: la tarjeta sigue a la vista.
      await page.evaluate(() => window.scrollTo(0, 80));
      await expect.poll(() => page.evaluate(() => Math.round(window.scrollY)), `${at}: Inicio con scroll`).toBeGreaterThan(0);
      const scrolled = await page.evaluate(() => Math.round(window.scrollY));
      const before = await page.evaluate(() => history.length);
      await cards(page).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      await page.evaluate(() => { (window as unknown as { __busy: string[] }).__busy = []; });
      await back().click();
      await expect(page, `${at}: «Volver» da Inicio`).toHaveURL(new RegExp(`^${new URL(baseURL!).origin}/$`));
      await expect(cards(page)).toHaveCount(1);
      expect(await busy(), `${at}: sin esqueleto al volver`).toEqual([]);
      expect(await page.evaluate(() => Math.round(window.scrollY)), `${at}: el mismo scroll`).toBe(scrolled);
      expect(await page.evaluate(() => history.length), `${at}: sin entradas nuevas en el historial`).toBe(before + 1);
      // El detalle sigue adelante en el historial (fue un atrás, no una navegación nueva).
      await page.goForward();
      await expect.poll(() => new URL(page.url()).pathname + new URL(page.url()).search, `${at}: adelante, el detalle`).toBe(`${detail}?desde=inicio`);
    }

    // F137-8: un origen viejo no sobrevive a una salida por el historial. Inicio → detalle → atrás del navegador → lista
    // (navegación cliente, sin recargar: la memoria del módulo sigue viva) → el mismo detalle → «Volver» va a la lista, con su
    // animación (D4), no al atrás del historial.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(cards(page)).toHaveCount(1);
    await page.evaluate(() => { (window as unknown as { __sameDocument: boolean }).__sameDocument = true; });
    await cards(page).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
    await page.goBack();
    await expect(cards(page)).toHaveCount(1);
    await page.getByRole("link", { name: copy.nav.activity }).filter({ visible: true }).first().click();
    await page.getByRole("tab", { name: copy.outings.segment.outings }).click();
    await expect(page).toHaveURL(/\/actividad\/planes$/);
    await page.locator(`a[href="${detail}"]`).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument), "sin recargar: el origen viejo seguiría en memoria").toBe(true);
    await page.evaluate(() => { (window as unknown as { __vt: unknown[] }).__vt = []; });
    await back().click();
    await expect(page, "lista → detalle → «Volver»: la lista").toHaveURL(/\/actividad\/planes$/);
    await expect(page.getByRole("heading", { name: copy.outings.list.active })).toBeVisible();
    await expect.poll(async () => (await recorded(page)).some((entry) => entry.names.includes(`plan-photo-${ids.cartagena}`)), "la vuelta a la lista anima (D4)").toBe(true);

    // F137-8: tras editar el plan, el atrás instantáneo a Inicio no deja cifras viejas de la caché del historial.
    await page.goto("/");
    await expect(cards(page).first()).toContainText("de $3.000.000");
    await cards(page).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
    await page.getByRole("button", { name: copy.outings.actions.edit }).filter({ visible: true }).first().click();
    const sheet = page.getByRole("dialog", { name: copy.outings.form.editTitle });
    await sheet.getByLabel(copy.outings.form.budget).fill("4000000");
    await sheet.getByRole("button", { name: copy.outings.form.submitEdit }).click();
    await expect(sheet).toHaveCount(0);
    await back().click();
    await expect(page).toHaveURL(new RegExp(`^${new URL(baseURL!).origin}/$`));
    await expect(cards(page).first(), "Inicio, tras editar: el presupuesto nuevo").toContainText("de $4.000.000");
    await expect(cards(page).first(), "Inicio, tras editar: lo que queda, recalculado").toContainText("Quedan $1.600.000");

    // Sin origen recordado: el enlace de respaldo, validado contra una lista cerrada.
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [label, url, expected] of [
      ["enlace directo", detail, /\/actividad\/planes$/],
      ["?desde=inicio sin origen (recarga)", `${detail}?desde=inicio`, new RegExp(`^${new URL(baseURL!).origin}/$`)],
      ["valor inválido", `${detail}?desde=https%3A%2F%2Fejemplo.com`, /\/actividad\/planes$/],
    ] as const) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1, name: "Cartagena" })).toBeVisible();
      await back().click();
      await expect(page, `${label}: «Volver»`).toHaveURL(expected);
      expect(new URL(page.url()).origin, `${label}: sin salir del sitio`).toBe(new URL(baseURL!).origin);
    }
    await us.context.close();
  });
});
