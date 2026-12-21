// PR B de la 003 (T031d, T038) y PR C (T044b, T055): comprobaciones de accesibilidad compartidas por los archivos a11y de
// pareja. Barrido de siete anchos sin scroll horizontal, texto al 200 %, objetivos de 44 px con boundingBox, teclado hasta
// un control por su nombre y axe sin violaciones serias ni críticas. Ninguna espera fija (ADR-011 §6).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import type { SeededUser } from "./seed";
import { dialogsAtRest } from "./dialogs-at-rest";

export const WIDTHS = [360, 390, 430, 768, 1024, 1280, 1440] as const;
const THEMES = ["light", "dark"] as const;

/** Sin scroll horizontal y sin texto cortado en el `main` (o en el diálogo abierto). */
export async function overflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')];
    const scope = dialogs[dialogs.length - 1] ?? document.querySelector("main") ?? document.body;
    const clipped = [...scope.querySelectorAll<HTMLElement>("h1, h2, h3, p, a, button, label, span")]
      // Fuera lo oculto a propósito para lectores de pantalla (sr-only: 1 px recortado), que no es texto perdido.
      .filter((node) => node.getClientRects().length > 0 && node.children.length === 0 && node.getBoundingClientRect().width > 1 && node.scrollWidth > node.clientWidth + 1
        && !["ellipsis"].includes(getComputedStyle(node).textOverflow) && getComputedStyle(node).overflow !== "visible")
      .map((node) => `${node.tagName.toLowerCase()} «${(node.textContent ?? "").trim().slice(0, 40)}»`);
    // Lo que se sale por la derecha, para saber qué arreglar cuando hay scroll horizontal (los cinco más anchos).
    const wide = root.scrollWidth > root.clientWidth
      ? [...document.querySelectorAll<HTMLElement>("main *")].filter((node) => node.getClientRects().length > 0 && node.getBoundingClientRect().right > root.clientWidth + 1)
        .sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right).slice(0, 5)
        .map((node) => `${node.tagName.toLowerCase()}.${String(node.className).split(" ").slice(0, 3).join(".")} «${(node.textContent ?? "").trim().slice(0, 30)}» → ${Math.round(node.getBoundingClientRect().right)}`)
      : [];
    return { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth, clipped, wide };
  });
}

/** Barrido de los siete anchos en los dos temas sobre la página ya en su estado. */
export async function sweep(page: Page, label: string) {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const result = await overflow(page);
      console.log(`${label} · ${colorScheme} · ${width}px: scrollWidth ${result.scrollWidth} / clientWidth ${result.clientWidth}${result.clipped.length ? `, cortado: ${result.clipped.join(", ")}` : ""}`);
      expect.soft(result.scrollWidth, `${label} · ${colorScheme} · ${width}px: sin scroll horizontal`).toBeLessThanOrEqual(result.clientWidth);
    }
  }
}

/** Texto al 200 % a 390: sin scroll horizontal ni texto cortado. */
export async function largeText(page: Page, label: string) {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  const result = await overflow(page);
  console.log(`${label} · 200 %: scrollWidth ${result.scrollWidth} / ${result.clientWidth}; cortado: ${result.clipped.length}${result.wide.length ? `; se sale: ${result.wide.join(" | ")}` : ""}`);
  expect.soft(result.scrollWidth, `${label} · 200 %: sin scroll horizontal`).toBeLessThanOrEqual(result.clientWidth);
  expect.soft(result.clipped, `${label} · 200 %: sin texto cortado`).toEqual([]);
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
}

/**
 * Objetivo táctil de 44 × 44: la caja del control y, si la extiende, su ::after posicionado (F17-2: así llega Segmented a
 * 44 de alto, como mide touchArea en routes.a11y.ts). Una casilla o un campo mide la de su <label>, que es lo que se toca.
 */
export async function target44(page: Page, name: string | RegExp, role: "button" | "link" | "radio" | "checkbox" | "textbox" = "button") {
  const box = await page.getByRole(role, { name, exact: typeof name === "string" }).first().evaluate((element) => {
    const target = (element.tagName === "INPUT" && (element as HTMLInputElement).labels?.[0]) || element;
    const rect = target.getBoundingClientRect();
    const after = getComputedStyle(target, "::after");
    const extended = after.content !== "none" && after.position === "absolute";
    const px = (value: string) => (extended && value.endsWith("px") ? parseFloat(value) : 0);
    return { width: Math.max(rect.width, rect.width - px(after.left) - px(after.right)), height: Math.max(rect.height, rect.height - px(after.top) - px(after.bottom)) };
  });
  console.log(`objetivo «${name}»: ${box?.width.toFixed(1)}×${box?.height.toFixed(1)}`);
  expect.soft(box?.width ?? 0, `«${name}»: ancho`).toBeGreaterThanOrEqual(44);
  expect.soft(box?.height ?? 0, `«${name}»: alto`).toBeGreaterThanOrEqual(44);
}

/** Tab hasta el control con ese nombre accesible (sin ratón). */
export async function tabTo(page: Page, name: string | RegExp, limit = 40) {
  const seen: string[] = [];
  for (let step = 0; step < limit; step++) {
    await page.keyboard.press("Tab");
    const label = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element) return "";
      const labelledBy = element.getAttribute("aria-labelledby");
      const byId = labelledBy ? labelledBy.split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ") : null;
      return (element.getAttribute("aria-label") ?? byId ?? (element as HTMLInputElement).labels?.[0]?.textContent ?? element.innerText ?? "").replace(/\s+/g, " ").trim();
    });
    seen.push(label);
    if (typeof name === "string" ? label === name : name.test(label)) return;
  }
  throw new Error(`El teclado no llega a «${name}»; recorrió: ${seen.slice(0, 15).map((item) => `«${item}»`).join(", ")}`);
}

/**
 * Decisión 52.3 (PR 211): cerrar una hoja con cambios sin guardar (Escape, la × o el fondo) pregunta antes, con el texto de
 * Anotar. Espera esa confirmación con su descripción y el foco en «Seguir editando», le pasa axe (es una pantalla más, en el
 * tema de la página) y pulsa «Descartar», con el ratón o con el teclado. Quien llama comprueba después que la hoja se cerró.
 */
export async function discardChanges(page: Page, label: string, { keyboard = false }: { keyboard?: boolean } = {}) {
  const confirm = page.getByRole("alertdialog", { name: copy.annotate.discard.edit });
  await expect(confirm).toBeVisible();
  await expect(confirm.getByText(copy.annotate.discard.description)).toBeVisible();
  await expect(confirm.getByRole("button", { name: copy.annotate.discard.keep, exact: true })).toBeFocused();
  await axe(page, label);
  if (keyboard) {
    await tabTo(page, copy.annotate.discard.confirm, 4);
    await page.keyboard.press("Enter");
  } else {
    await confirm.getByRole("button", { name: copy.annotate.discard.confirm, exact: true }).click();
  }
  await expect(confirm).toBeHidden();
}

export async function signedContext(browser: Browser, baseURL: string, user: SeededUser, colorScheme: "light" | "dark" = "light", context?: "me" | "us"): Promise<{ context: BrowserContext; page: Page }> {
  const browserContext = await browser.newContext({ baseURL, serviceWorkers: "block", reducedMotion: "reduce", colorScheme, viewport: { width: 390, height: 900 } });
  await browserContext.addCookies(user.cookies);
  if (context) {
    await browserContext.addCookies([{ name: "juntia_context", value: context, domain: new URL(baseURL).hostname, path: "/" }]);
    await browserContext.addInitScript((value) => window.localStorage.setItem("juntia:context", value), context);
  }
  return { context: browserContext, page: await browserContext.newPage() };
}

/**
 * axe con el `<title>` ya puesto. Flake del gate del PR #66 (run 42543237243, «/cuenta/pareja · M3b enlace listo · light ·
 * 390px», regla `document-title`): tras una Server Action con `revalidatePath`, el `router.refresh()` que la sigue vuelve
 * a transmitir los metadatos y React quita y pone el `<title>`. Esperarlo antes de `analyze()` no bastaba: el refresco
 * podía llegar a mitad del escaneo, que es asíncrono y dura segundos. Ahora el escaneo de todas las reglas salvo
 * `document-title` va primero; después se espera a que `document.title` no esté vacío (la espera de Playwright, sin
 * tiempos fijos) y solo entonces corre `document-title`, con sus violaciones en el mismo resultado. Si el título faltara
 * de verdad, la espera falla igual. No cambia qué se audita.
 */
export async function analyzeAtRest(page: Page) {
  // Con los diálogos ya visibles del todo: a mitad de su aparición, axe mide colores con opacidad parcial. Gate de CI de
  // 6d13953 (PR #147): /plan/recurrentes/nueva abre su hoja al entrar, y el registro de rutas (routes.a11y.ts) llamaba aquí
  // directamente, sin esta espera: color-contrast de 1,36 sobre la hoja a medio fundido.
  // Qué cuenta como quieto, y por qué: tests/support/dialogs-at-rest.ts.
  await expect.poll(() => page.evaluate(dialogsAtRest)).toBe(true);
  const rest = await new AxeBuilder({ page }).disableRules(["document-title"]).analyze();
  await expect(page).toHaveTitle(/\S/);
  // La segunda pasada usa el axe que la primera ya inyectó en la página: sin volver a inyectarlo, cuesta milisegundos (los
  // archivos con muchos estados, como couple-shared.a11y.ts, van cerca de su límite de 30 s). La comprobación del título y
  // `axe.run` van en el mismo `page.evaluate` (revisión del gestor del PR #67, 6): si el título se quitó entre la espera de
  // arriba y este momento, se espera dentro de la página a que vuelva, y axe corre en seguida, sin ida y vuelta al runner.
  const title = await page.evaluate(async () => {
    if (!document.title.trim()) {
      await new Promise<void>((resolve) => {
        const observer = new MutationObserver(() => { if (document.title.trim()) { observer.disconnect(); resolve(); } });
        observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
      });
    }
    return (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: unknown[] }> } })
      .axe.run(document, { runOnly: { type: "rule", values: ["document-title"] } });
  });
  return { ...rest, violations: [...rest.violations, ...(title.violations as typeof rest.violations)] };
}

export async function axe(page: Page, label: string) {
  // Axe audita el estado en reposo: el puntero no deja un botón en hover (como reach() en tests/support/states.ts).
  await page.mouse.move(0, 0);
  const result = await analyzeAtRest(page);
  const blocking = result.violations.filter(({ impact }) => impact === "serious" || impact === "critical");
  // F147-8 (revisión del PR #147): también las no bloqueantes, con su regla e impacto, para poder nombrarlas.
  const ids = result.violations.map(({ id, impact }) => `${id}:${impact}`).join(", ");
  console.log(`${label}: ${result.violations.length} violaciones, ${blocking.length} serias o críticas${ids ? ` (${ids})` : ""}`);
  expect.soft(blocking, label).toEqual([]);
}
