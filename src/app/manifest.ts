// Decisión 50.1 y ADR-026 §2.1: Juntia instalable con lo nativo de Next (servido como /manifest.webmanifest, con su
// <link rel="manifest">). Splash lino (fondo = canvas claro) e icono bosque, con una variante maskable. Sin `orientation`
// (la app gira), sin `shortcuts` ni `screenshots` (PWA de MVP-3). Los iconos viven en public/pwa y no en src/app: un
// icon1.png en src/app añadiría <link rel="icon"> a todas las páginas. Los colores salen de tokens.css por el JSON que
// genera scripts/brand/generate-assets.mjs (tests/pwa.test.ts lo comprueba).
import type { MetadataRoute } from "next";
import colors from "@/lib/brand/pwa-colors.json";
import { copy } from "@/lib/copy/es";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: copy.shell.brand,
    short_name: copy.shell.brand,
    description: copy.share.description,
    lang: "es-CO",
    dir: "ltr",
    // Sin sesión, el proxy lleva a /entrar y vuelve aquí al entrar.
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: colors.canvasLight,
    theme_color: colors.canvasLight,
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
