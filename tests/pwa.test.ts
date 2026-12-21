// @vitest-environment node
// Decisión 50 y ADR-026 §5.1: el manifest (criterio 1), los colores sacados de tokens.css, las cabeceras de /sw.js y
// /offline.html y el matcher del proxy (criterio 5), la página «Sin conexión» (decisión 50.2) y la versión de la caché
// atada a su contenido (§8). Los iconos, en tests/brand-assets.test.ts; el ciclo de vida de sw.js, en tests/sw.test.ts.
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createMetadataElements } from "next/dist/lib/metadata/metadata-elements";
import * as pageStaticInfo from "next/dist/build/analysis/get-page-static-info";
import nextConfig from "../next.config";
import manifest from "../src/app/manifest";
import colors from "../src/lib/brand/pwa-colors.json";
import { SPLASH_DEVICES, splashMedia, startupImages } from "../src/lib/brand/splash";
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

  // Gate del PR 215 (a11y-session, «cada ruta con su esqueleto o ninguno…»): `use` de playwright.config.ts solo llega al
  // contexto del fixture `page`/`context`. Un `browser.newContext()` hecho a mano no lo hereda (Playwright solo le pasa los
  // timeouts) y el service worker se registraba en esas pruebas. Con la precarga de navegación (R5), `page.route` sobre una
  // navegación terminó en ERR_ABORTED: Playwright no garantiza interceptar con un service worker activo (docs, «Service
  // Workers»). Cada contexto hecho a mano declara el suyo; solo el caso de la PWA de access-account lo permite.
  it("cada browser.newContext() de las pruebas de Playwright declara serviceWorkers: «block» (o el «allow» de la PWA)", () => {
    const files = execSync("git ls-files tests", { encoding: "utf8" }).split("\n").filter((file) => /\.(a11y|e2e|capture)\.ts$|^tests\/(support|evidence)\/.*\.ts$/.test(file));
    const calls = files.flatMap((file) => [...readFileSync(file, "utf8").matchAll(/browser\.newContext\(([^)]*)\)/g)].map((match) => ({ file, options: match[1] })));
    expect(calls.length).toBeGreaterThan(40);
    const unblocked = calls.filter(({ options }) => !options.includes('serviceWorkers: "block"'));
    expect(unblocked).toEqual([{ file: "tests/e2e/access-account.e2e.ts", options: expect.stringContaining('serviceWorkers: "allow"') }]);
  });
});

// Enmienda 2 de ADR-026 (Alejandro, 20 dic 2026: «y porq no de una vez?»): las pantallas de arranque de iOS. Al abrir la PWA
// instalada en frío, iOS pinta la imagen cuyo media query coincide con el dispositivo hasta la primera pintura de la página.
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font", className: "font", style: {} });
  return { Brygada_1918: font, Onest: font, Spline_Sans_Mono: font };
});

describe("pantallas de arranque de iOS (enmienda 2 de ADR-026)", () => {
  /** Ancho, alto y el primer píxel (la esquina superior izquierda) de un PNG de 8 bits RGB o RGBA. El primer píxel de la
   *  primera fila es el valor crudo con cualquier filtro (no tiene vecinos a la izquierda ni arriba). */
  const pngInfo = (file: string) => {
    const data = readFileSync(file);
    expect(data.subarray(1, 4).toString("latin1"), file).toBe("PNG");
    const width = data.readUInt32BE(16), height = data.readUInt32BE(20), depth = data[24], colorType = data[25];
    expect(depth, file).toBe(8);
    expect([2, 6], file).toContain(colorType);
    const idat: Buffer[] = [];
    for (let at = 8; at < data.length;) {
      const length = data.readUInt32BE(at), type = data.subarray(at + 4, at + 8).toString("latin1");
      if (type === "IDAT") idat.push(data.subarray(at + 8, at + 8 + length));
      at += 12 + length;
    }
    const raw = inflateSync(Buffer.concat(idat));
    const hex = `#${[raw[1], raw[2], raw[3]].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
    return { width, height, corner: hex };
  };

  it("el layout enlaza las imágenes de splash.ts en metadata.appleWebApp.startupImage", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toMatch(/appleWebApp:\s*\{[^}]*startupImage:\s*startupImages/);
    expect(startupImages).toHaveLength(SPLASH_DEVICES.length);
  });

  it("el head lleva apple-mobile-web-app-capable una sola vez, sin cambiar las demás etiquetas de appleWebApp (revisión del PR 215, MAYOR 1)", async () => {
    const { metadata } = await import("../src/app/layout");
    // El mismo generador de etiquetas que usa Next 16.4.6 para el <head> (no está en sus tipos públicos).
    const render = createMetadataElements as unknown as (metadata: object) => never[];
    const html = renderToStaticMarkup(createElement(Fragment, null, ...render({ appleWebApp: metadata.appleWebApp, other: metadata.other })));
    const count = (needle: string) => html.split(needle).length - 1;
    expect(count('<meta name="apple-mobile-web-app-capable" content="yes"/>')).toBe(1);
    expect(count('name="apple-mobile-web-app-capable"')).toBe(1);
    expect(count('<meta name="mobile-web-app-capable" content="yes"/>')).toBe(1);
    expect(count(`<meta name="apple-mobile-web-app-title" content="${copy.shell.brand}"/>`)).toBe(1);
    expect(count('<meta name="apple-mobile-web-app-status-bar-style" content="default"/>')).toBe(1);
    expect(count('rel="apple-touch-startup-image"')).toBe(SPLASH_DEVICES.length);
    expect(metadata.other).toEqual({ "apple-mobile-web-app-capable": "yes" });
  });

  it("cubre los iPhone vigentes, del SE (375 × 667) a los Pro Max (440 × 956), sin repetir un media query", () => {
    const sizes = SPLASH_DEVICES.map((d) => `${d.width}x${d.height}@${d.ratio}`);
    expect(new Set(sizes).size).toBe(sizes.length);
    for (const size of ["375x667@2", "390x844@3", "393x852@3", "402x874@3", "430x932@3", "440x956@3"]) expect(sizes).toContain(size);
    expect(new Set(startupImages.map((image) => image.media)).size).toBe(startupImages.length);
  });

  it.each(SPLASH_DEVICES.map((d) => [`${d.width}×${d.height} @${d.ratio}x`, d] as const))("%s: existe, mide lo que declara su media query y la esquina es lino", (_, d) => {
    const image = startupImages.find((i) => i.media === splashMedia(d))!;
    expect(image.media).toContain(`(device-width: ${d.width}px)`);
    expect(image.media).toContain(`(device-height: ${d.height}px)`);
    expect(image.media).toContain(`(-webkit-device-pixel-ratio: ${d.ratio})`);
    expect(image.media).toContain("(orientation: portrait)");
    const file = `public${image.url}`;
    expect(existsSync(file), file).toBe(true);
    const info = pngInfo(file);
    expect({ width: info.width, height: info.height }).toEqual({ width: d.width * d.ratio, height: d.height * d.ratio });
    // Decisión 50.1: el splash es lino, el `background_color` del manifest, en los dos temas.
    expect(info.corner).toBe(colors.canvasLight.toUpperCase());
    expect(manifest().background_color).toBe(colors.canvasLight);
  });

  it("fuera de la sesión: el proxy no pasa por las imágenes de arranque", () => {
    const { getMiddlewareMatchers } = pageStaticInfo as unknown as { getMiddlewareMatchers: (matcher: string[], config: { basePath: string }) => { regexp: string }[] };
    const [compiled] = getMiddlewareMatchers(proxyConfig.matcher, { basePath: "" });
    for (const image of startupImages) expect(new RegExp(compiled.regexp).test(image.url), image.url).toBe(false);
  });
});
