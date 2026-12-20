// Genera los iconos y la imagen para compartir de la marca 1c en src/app (comp 09b, aprobado el 23 nov 2026) y, desde la
// PWA (decisión 50, ADR-026), los iconos del manifest, la página «Sin conexión» y los colores de la PWA.
// No corre en el build ni en CI: los archivos resultantes se versionan y son estáticos. Se vuelve a ejecutar solo si cambia
// la marca:  node scripts/brand/generate-assets.mjs
// Necesita red (Brygada 1918 y Onest desde Google Fonts, las mismas que carga next/font) y Chromium de Playwright.
// Solo la PWA, sin red y sin tocar los archivos de src/app:  node scripts/brand/generate-assets.mjs pwa
// Solo los iconos de la app (apple-icon.png y los tres del manifest), sin tocar nada más:  node scripts/brand/generate-assets.mjs icons
// Solo las pantallas de arranque de iOS (enmienda 2 de ADR-026), sin red:  node scripts/brand/generate-assets.mjs splash
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { BRAND_PRIMITIVES, LOCKUP, MASTER, SMALL, TILE_16, TILE_32 } from "../../src/components/brand/logo-geometry.ts";
import { copy } from "../../src/lib/copy/es.ts";
import { SPLASH_DEVICES, SPLASH_ISOTYPE_PT, splashPixels, splashUrl } from "../../src/lib/brand/splash.ts";

const app = fileURLToPath(new URL("../../src/app/", import.meta.url));
// Los colores salen de los primitivos de tokens.css: los hex solo viven allí (ADR-011 §6, regla 7).
const tokens = await readFile(new URL("../../src/styles/tokens.css", import.meta.url), "utf8");
const C = Object.fromEntries(Object.entries(BRAND_PRIMITIVES).map(([key, name]) => {
  const hex = tokens.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1];
  if (!hex) throw new Error(`tokens.css no define --${name}`);
  return [key, hex];
}));
// Tokens semánticos de un tema (los bloques `:root, [data-theme="light"]` y `[data-theme="dark"]` de tokens.css).
const BLOCKS = { light: ':root, [data-theme="light"] {', dark: '[data-theme="dark"] {' };
const semantic =(theme, name) => {
  const start = tokens.indexOf(BLOCKS[theme]);
  const block = start >= 0 ? tokens.slice(start, tokens.indexOf("}", start)) : "";
  const hex = block.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1];
  if (!hex) throw new Error(`tokens.css no define --${name} en el tema ${theme}`);
  return hex;
};
const FONTS = "https://fonts.googleapis.com/css2?family=Brygada+1918:ital,wght@0,400;1,400;1,500&family=Onest:wght@600&display=block";

const paths = (g, stem, curve) => `<path d="${g.stem}" fill="${stem}"/><path d="${g.curve}" fill="${curve}"/>`;
const svg = (g, size, stem, curve, extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${g.viewBox} ${g.viewBox}">${extra}${paths(g, stem, curve)}</svg>`;
const tile = (g, size) => svg(g, size, C.linen, C.sand, `<rect width="${g.viewBox}" height="${g.viewBox}" rx="${g.radius}" fill="${C.forest}"/>`);

// icon.svg: versión pequeña, con colores por tema dentro del propio SVG (el arena 600 llega a 4,3:1 en la pestaña blanca).
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 ${SMALL.viewBox} ${SMALL.viewBox}">
<style>.s{fill:${C.forest}}.c{fill:${C.sand600}}@media (prefers-color-scheme:dark){.s{fill:${C.forestDark}}.c{fill:${C.sandDark}}}</style>
<path class="s" d="${SMALL.stem}"/><path class="c" d="${SMALL.curve}"/>
</svg>
`;

const page = (w, h, body) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}">
<style>*{margin:0;box-sizing:border-box}html,body{width:${w}px;height:${h}px;background:transparent;-webkit-font-smoothing:antialiased}</style></head><body>${body}</body></html>`;

// Frase A, elegida por los fundadores el 23 nov 2026. Sin nombres, montos ni datos: la misma imagen para todos los enlaces.
const og = page(1200, 630, `<div style="width:1200px;height:630px;background:${C.forest};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:46px">
<div style="display:flex;align-items:center;gap:32px">${svg(MASTER, 116, C.linen, C.sand)}<span style="font:italic 500 126px/1 'Brygada 1918',serif;letter-spacing:-0.005em;color:${C.linen}">Juntia</span></div>
<div style="display:flex;flex-direction:column;align-items:center;gap:22px"><span style="font:400 58px/1.08 'Brygada 1918',serif;letter-spacing:-0.01em;color:${C.linen}">Lo tuyo, lo mío y <i>lo nuestro.</i></span>
<span style="font:600 20px 'Onest',sans-serif;letter-spacing:.12em;color:${C.sandLight}">FINANZAS EN PAREJA</span></div></div>`);

// Icono B (decisión de los fundadores del 15 dic 2026, literal: «La B»): el isotipo al 76 % de la baldosa (antes, 60 %),
// centrado por su caja real y no por el viewBox (centeredSvg). Lo comparten apple-icon.png y los iconos `any` del manifest.
const ICON_SHARE = 0.76;
// Caja real del isotipo MASTER en su viewBox de 32: x de 5 a 26 (la curva y el fuste) e y de 1 a 30,5 (la curva baja a
// 20 + 10,5). Su centro, (15,5; 15,75), queda 0,5 a la izquierda y 0,25 arriba del centro del viewBox: se corrige moviendo
// el viewBox, así el margen superior y el inferior (y los laterales) quedan iguales.
const MASTER_BOX = { x0: 5, x1: 26, y0: 1, y1: 30.5 };
const centeredSvg = (g, size, stem, curve) => {
  const dx = g.viewBox / 2 - (MASTER_BOX.x0 + MASTER_BOX.x1) / 2;
  const dy = g.viewBox / 2 - (MASTER_BOX.y0 + MASTER_BOX.y1) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-dx} ${-dy} ${g.viewBox} ${g.viewBox}">${paths(g, stem, curve)}</svg>`;
};
const iconTile = (size, share) => `<div style="width:${size}px;height:${size}px;background:${C.forest};display:grid;place-items:center">${centeredSvg(MASTER, Math.round(size * share), C.linen, C.sand)}</div>`;
const apple = page(180, 180, iconTile(180, ICON_SHARE));

/** ICO con entradas PNG (soportado por todos los navegadores actuales). */
function ico(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size, e);
    header.writeUInt8(size, e + 1);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

// ── PWA (decisión 50, ADR-026) ──────────────────────────────────────────────────────────────────────────────────────
const pub = fileURLToPath(new URL("../../public/", import.meta.url));
const brandLib = fileURLToPath(new URL("../../src/lib/brand/", import.meta.url));
// Los colores del manifest y de theme-color: el canvas de cada tema (splash lino, decisión 50.1). manifest.ts y el
// layout los importan de este JSON porque los hex solo viven en tokens.css (ADR-011 §6, regla 7); tests/pwa.test.ts
// comprueba que coinciden.
const pwaColors = { canvasLight: semantic("light", "color-surface-canvas"), canvasDark: semantic("dark", "color-surface-canvas") };

// Icono bosque (decisión 50.1): la baldosa del icono de iPhone a sangre, sin transparencia ni esquinas (las pone el
// sistema). `any` con el isotipo al 76 % (ICON_SHARE), como apple-icon.png. `maskable` al 66 %, dentro del círculo seguro
// (radio = 40 % del lado): centrado por su caja, el punto del isotipo más lejos del centro es la esquina superior derecha del
// fuste, a √(10,5² + 14,75²) ≈ 18,1 de 32 unidades; al 66 % son 0,66 × 18,1 / 32 ≈ 0,373 del lado, dentro del 0,40 con
// margen. El límite teórico es 0,40 × 32 / 18,1 ≈ 0,707; 0,66 deja 2,7 puntos de lado para el antialiasing y las máscaras
// que recortan un poco más que el círculo.
const MASKABLE_SHARE = 0.66;
const pwaIcon = (size, share) => page(size, size, iconTile(size, share));

// Pantallas de arranque de iOS (enmienda 2 de ADR-026; src/lib/brand/splash.ts): lino (`canvasLight`, decisión 50.1) a
// sangre con el isotipo centrado por su caja real, en los colores de la marca sobre claro (fuste bosque, curva arena 600, como
// icon.svg), a 96 pt en todas (SPLASH_ISOTYPE_PT). Sin texto ni fuentes, y sin la hoja de Google Fonts de `page`: no
// necesita red.
const splashPage = (d) => {
  const { width, height } = splashPixels(d);
  return `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0}html,body{width:${width}px;height:${height}px}</style></head><body><div style="width:${width}px;height:${height}px;background:${pwaColors.canvasLight};display:grid;place-items:center">${centeredSvg(MASTER, SPLASH_ISOTYPE_PT * d.ratio, C.forest, C.sand600)}</div></body></html>`;
};
async function writeSplash(shot) {
  await mkdir(`${pub}pwa/splash`, { recursive: true });
  for (const d of SPLASH_DEVICES) {
    const { width, height } = splashPixels(d);
    await writeFile(`${pub}${splashUrl(d).slice(1)}`, await shot(width, height, splashPage(d)));
  }
  console.log(`${SPLASH_DEVICES.length} pantallas de arranque en public/pwa/splash/`);
}

const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Variables de cada tema para la página offline: las mismas que usa la app (texto, acción, foco y la J de la marca).
const offlineVars = (theme) => [
  ["canvas", semantic(theme, "color-surface-canvas")], ["ink", semantic(theme, "color-text-primary")],
  ["ink-2", semantic(theme, "color-text-secondary")], ["action", semantic(theme, "color-action-primary")],
  ["on-action", semantic(theme, "color-text-onAction")], ["focus", semantic(theme, "color-focus-ring")],
  ["stem", theme === "dark" ? C.forestDark : C.forest], ["curve", theme === "dark" ? C.sandDark : C.sand600],
].map(([key, value]) => `--${key}:${value}`).join(";");

// «Sin conexión» (decisión 50.2, ADR-026 §2.3): HTML autónomo, sin datos, sin chunks de Next y sin fuentes externas (usa la
// del sistema). El tema sigue la cookie `juntia_theme` como el script bloqueante de la app y, sin ella, prefers-color-scheme.
// «Reintentar» vuelve a pedir la URL que falló (el service worker sirve esta página en su lugar); abierta directamente,
// lleva a la app. Ningún texto promete que algo se guardó (R10).
const offlineHtml = `<!doctype html>
<html lang="es-CO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(`${copy.offline.title} · ${copy.shell.brand}`)}</title>
<style>
:root{${offlineVars("light")};color-scheme:light}
:root[data-theme="dark"]{${offlineVars("dark")};color-scheme:dark}
@media (prefers-color-scheme:dark){:root:not([data-theme]){${offlineVars("dark")};color-scheme:dark}}
*{box-sizing:border-box;margin:0}
body{min-height:100vh;background:var(--canvas);color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{min-height:100vh;min-height:100dvh;max-width:28rem;margin:0 auto;padding:32px 24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center}
svg{width:56px;height:56px}.s{fill:var(--stem)}.c{fill:var(--curve)}
h1{font-size:1.5rem;line-height:1.25;font-weight:600}
p{font-size:1rem;line-height:1.5;color:var(--ink-2);text-wrap:pretty}
button{min-height:48px;min-width:44px;padding:0 28px;border:0;border-radius:999px;background:var(--action);color:var(--on-action);font:inherit;font-size:1rem;font-weight:600;cursor:pointer}
button:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
</style>
<script>(function(){try{var k=document.cookie.match(/(?:^|;\\s*)juntia_theme=(light|dark)(?:;|$)/);if(k){document.documentElement.setAttribute("data-theme",k[1])}}catch(e){}})();</script>
</head>
<body>
<main>
<svg aria-hidden="true" focusable="false" viewBox="0 0 ${MASTER.viewBox} ${MASTER.viewBox}"><path class="s" d="${MASTER.stem}"/><path class="c" d="${MASTER.curve}"/></svg>
<h1>${escapeHtml(copy.offline.title)}</h1>
<p>${escapeHtml(copy.offline.body)}</p>
<button type="button" id="retry">${escapeHtml(copy.offline.retry)}</button>
</main>
<script>document.getElementById("retry").addEventListener("click",function(){if(location.pathname==="/offline.html"){location.replace("/")}else{location.reload()}});</script>
</body>
</html>
`;

/** La versión de la caché de sw.js sale del contenido de offline.html: cambiar la página cambia la caché (ADR-026 §8). */
async function writeOfflineAndVersion() {
  await writeFile(`${pub}offline.html`, offlineHtml);
  const version = createHash("sha256").update(offlineHtml).digest("hex").slice(0, 12);
  const sw = await readFile(`${pub}sw.js`, "utf8");
  if (!/const VERSION = "[0-9a-f]+";/.test(sw)) throw new Error("public/sw.js no declara const VERSION");
  await writeFile(`${pub}sw.js`, sw.replace(/const VERSION = "[0-9a-f]+";/, `const VERSION = "${version}";`));
  console.log(`offline.html → caché juntia-offline-${version}`);
}

const args = process.argv.slice(2);
const onlyPwa = args.includes("pwa");
const onlyIcons = args.includes("icons");
const onlySplash = args.includes("splash");
const browser = await chromium.launch();
try {
  const shot = async (w, h, html, transparent = false) => {
    const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.setContent(html, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    const data = await p.screenshot({ omitBackground: transparent, type: "png" });
    await p.close();
    return data;
  };
  await mkdir(`${pub}pwa`, { recursive: true });
  if (!onlyIcons) await writeSplash(shot);
  if (!onlySplash) {
    await writeFile(`${pub}pwa/icon-192.png`, await shot(192, 192, pwaIcon(192, ICON_SHARE)));
    await writeFile(`${pub}pwa/icon-512.png`, await shot(512, 512, pwaIcon(512, ICON_SHARE)));
    await writeFile(`${pub}pwa/icon-maskable-512.png`, await shot(512, 512, pwaIcon(512, MASKABLE_SHARE)));
    if (onlyIcons) {
      await writeFile(`${app}apple-icon.png`, await shot(180, 180, apple));
    } else {
      await mkdir(brandLib, { recursive: true });
      await writeFile(`${brandLib}pwa-colors.json`, `${JSON.stringify(pwaColors, null, 2)}\n`);
      await writeOfflineAndVersion();
      if (!onlyPwa) await brandAssets(shot);
    }
  }
} finally {
  await browser.close();
}

/** Los archivos de la marca 1c en src/app y la medida del logotipo (necesitan las fuentes de Google). */
async function brandAssets(shot) {
  await writeFile(`${app}icon.svg`, iconSvg);
  await writeFile(`${app}apple-icon.png`, await shot(180, 180, apple));
  const ogPng = await shot(1200, 630, og);
  await writeFile(`${app}opengraph-image.png`, ogPng);
  await writeFile(`${app}twitter-image.png`, ogPng);
  const t16 = await shot(16, 16, page(16, 16, tile(TILE_16, 16)), true);
  const t32 = await shot(32, 32, page(32, 32, tile(TILE_32, 32)), true);
  await writeFile(`${app}favicon.ico`, ico([{ size: 16, data: t16 }, { size: 32, data: t32 }]));

  // Ancho de «Juntia» en Brygada 1918 Medium Itálica, en em: lo usa <Logo> como textLength para que el ancho no cambie al
  // llegar la fuente (CLS). Se imprime para comprobar la constante del componente.
  const p = await browser.newPage();
  await p.setContent(page(800, 200, `<span id="w" style="font:italic 500 100px/1 'Brygada 1918',serif;letter-spacing:-0.005em">Juntia</span>`), { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  const width = await p.evaluate(() => document.getElementById("w").getBoundingClientRect().width / 100);
  console.log(`«Juntia» mide ${width.toFixed(4)} em (lockup: isotipo ${LOCKUP.isotype} em, separación ${LOCKUP.gap} em)`);
  await p.close();
}
