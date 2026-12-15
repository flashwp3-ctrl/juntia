// @vitest-environment node
// Decisión 50 y ADR-026 §5.1: el manifest (criterio 1), los colores sacados de tokens.css, las cabeceras de /sw.js y
// /offline.html y el matcher del proxy (criterio 5), la página «Sin conexión» (decisión 50.2) y la versión de la caché
// atada a su contenido (§8). Los iconos, en tests/brand-assets.test.ts; el ciclo de vida de sw.js, en tests/sw.test.ts.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as pageStaticInfo from "next/dist/build/analysis/get-page-static-info";
import nextConfig from "../next.config";
import manifest from "../src/app/manifest";
import colors from "../src/lib/brand/pwa-colors.json";
import { copy } from "../src/lib/copy/es";
import { config as proxyConfig } from "../src/proxy";

const tokens = readFileSync("src/styles/tokens.css", "utf8");
/** `--color-surface-canvas` de un bloque de tema de tokens.css. */
function canvasOf(selector: string) {
  const start = tokens.indexOf(selector);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return tokens.slice(start, tokens.indexOf("}", start)).match(/--color-surface-canvas:\s*(#[0-9A-Fa-f]{6})/)![1];
}

describe("manifest (ADR-026 §5.1, criterio 1)", () => {
  const m = manifest();

  it("Juntia, standalone, con inicio y alcance en / y en español", () => {
    expect(JSON.parse(JSON.stringify(m))).toEqual(m);
    expect(m).toMatchObject({ id: "/", name: copy.shell.brand, short_name: "Juntia", start_url: "/", scope: "/", display: "standalone", lang: "es-CO" });
    expect(m.name).toBe("Juntia");
    // Fuera de alcance (ADR-026 §3 y §6): sin orientación fija, atajos, capturas ni apps relacionadas.
    for (const key of ["orientation", "shortcuts", "screenshots", "related_applications"]) expect(m).not.toHaveProperty(key);
  });

  it("splash lino: fondo y theme_color son el canvas claro de tokens.css", () => {
    expect(colors.canvasLight).toBe(canvasOf(':root, [data-theme="light"] {'));
    expect(colors.canvasDark).toBe(canvasOf('[data-theme="dark"] {'));
    expect(m.background_color).toBe(colors.canvasLight);
    expect(m.theme_color).toBe(colors.canvasLight);
  });

  it("192, 512 y 512 maskable, en public/ y servidos fuera de src/app", () => {
    expect(m.icons).toEqual([
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ]);
    for (const icon of m.icons!) expect(existsSync(`public${icon.src}`), icon.src).toBe(true);
  });
});

describe("cabeceras (next.config.ts, ADR-026 §2.4)", () => {
  it("/sw.js: JavaScript, sin caché y con su CSP; /offline.html: sin caché intermedia y sin indexar", async () => {
    const rules = await nextConfig.headers!();
    const of = (source: string) => Object.fromEntries(rules.find((rule) => rule.source === source)!.headers.map((h) => [h.key, h.value]));
    expect(of("/sw.js")).toEqual({
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'",
    });
    expect(of("/offline.html")).toEqual({ "Cache-Control": "no-cache", "X-Robots-Tag": "noindex" });
    // Sin Service-Worker-Allowed: el script está en la raíz de su alcance.
    expect(JSON.stringify(rules)).not.toContain("Service-Worker-Allowed");
  });
});

describe("matcher del proxy (ADR-026 §2.4)", () => {
  // El mismo compilador que usa Next 16.4.6 para el matcher de src/proxy.ts (no está en sus tipos públicos).
  const { getMiddlewareMatchers } = pageStaticInfo as unknown as { getMiddlewareMatchers: (matcher: string[], config: { basePath: string }) => { regexp: string }[] };
  const [compiled] = getMiddlewareMatchers(proxyConfig.matcher, { basePath: "" });
  const passes = (path: string) => new RegExp(compiled.regexp).test(path);

  it("el service worker, el manifest y la página offline no pasan por la sesión", () => {
    for (const path of ["/sw.js", "/manifest.webmanifest", "/offline.html", "/pwa/icon-192.png", "/pwa/icon-maskable-512.png"]) expect(passes(path), path).toBe(false);
  });

  it("las rutas de la app, Auth y la API siguen pasando, también las que solo se parecen", () => {
    for (const path of ["/", "/cuenta", "/entrar", "/auth/confirm", "/api/export", "/invitacion", "/sw.jsx", "/offline.html.bak", "/cuenta/sw.js"]) expect(passes(path), path).toBe(true);
  });
});

describe("página «Sin conexión» (decisión 50.2)", () => {
  const html = readFileSync("public/offline.html", "utf8");

  it("el texto literal de la decisión 50.2, el título y «Reintentar», en español", () => {
    expect(copy.offline.body).toBe("Juntia necesita internet para mostrar y guardar tus datos. Vuelve a conectarte para continuar");
    expect(html).toContain(`<html lang="es-CO">`);
    expect(html).toContain(`<h1>${copy.offline.title}</h1>`);
    expect(html).toContain(`<p>${copy.offline.body}</p>`);
    expect(html).toContain(`<button type="button" id="retry">${copy.offline.retry}</button>`);
    expect(html).toContain(`<title>${copy.offline.title} · ${copy.shell.brand}</title>`);
  });

  it("autónoma: sin otros orígenes, sin chunks de Next, sin fuentes ni recursos externos", () => {
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toContain("/_next/");
    expect(html).not.toMatch(/@font-face|url\(|<link\b|\bsrc=/i);
  });

  it("no promete que algo se guardó ni que se guardará después (R10)", () => {
    expect(html.toLowerCase()).not.toMatch(/se guard[óo]|se guardar[áa]|guardado|pendiente|sincroniz|más tarde|despu[ée]s/);
  });

  it("los colores salen de tokens.css (canvas de los dos temas)", () => {
    expect(html).toContain(`--canvas:${colors.canvasLight}`);
    expect(html).toContain(`--canvas:${colors.canvasDark}`);
  });

  it("la versión de la caché de sw.js es el hash de offline.html: cambiar la página obliga a cambiarla (ADR-026 §8)", () => {
    const version = readFileSync("public/sw.js", "utf8").match(/const VERSION = "([0-9a-f]+)";/)![1];
    expect(version).toBe(createHash("sha256").update(html).digest("hex").slice(0, 12));
  });
});

describe("Playwright (R7)", () => {
  it("los proyectos bloquean el service worker; solo los casos de la PWA lo permiten en su contexto", () => {
    expect(readFileSync("playwright.config.ts", "utf8")).toMatch(/use: \{[^}]*serviceWorkers: "block"/);
    expect(readFileSync("tests/a11y/routes.a11y.ts", "utf8")).toContain('test.use({ serviceWorkers: "allow" })');
    expect(readFileSync("tests/e2e/access-account.e2e.ts", "utf8").match(/serviceWorkers: "allow"/g)).toHaveLength(1);
  });
});
