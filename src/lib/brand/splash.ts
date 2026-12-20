// Pantallas de arranque de iOS (apple-touch-startup-image; enmienda 2 de ADR-026). Al abrir la PWA instalada en frío, iOS
// pinta esta imagen hasta la primera pintura de la página; sin ella, la pantalla quedaba negra unos segundos (V3 en el iPhone,
// 20 dic 2026). Lino (`canvasLight`, el splash de la decisión 50.1, como el `background_color` del manifest) con el isotipo
// centrado. Una por tamaño de iPhone vigente, en vertical: iOS solo usa la imagen cuyo media query coincide exactamente con el
// dispositivo (ancho y alto en puntos CSS y densidad). La generan scripts/brand/generate-assets.mjs (`splash`) y la prueban
// tests/pwa.test.ts (que exista, que mida lo que declara y que el fondo sea lino).

/** Ancho y alto en puntos CSS (vertical) y densidad. */
export type SplashDevice = { width: number; height: number; ratio: 2 | 3; devices: string };

export const SPLASH_DEVICES: readonly SplashDevice[] = [
  { width: 375, height: 667, ratio: 2, devices: "iPhone SE (2.ª y 3.ª), 8, 7, 6s" },
  { width: 414, height: 736, ratio: 3, devices: "iPhone 8 Plus, 7 Plus" },
  { width: 375, height: 812, ratio: 3, devices: "iPhone X, XS, 11 Pro, 12 mini, 13 mini" },
  { width: 414, height: 896, ratio: 2, devices: "iPhone XR, 11" },
  { width: 414, height: 896, ratio: 3, devices: "iPhone XS Max, 11 Pro Max" },
  { width: 390, height: 844, ratio: 3, devices: "iPhone 12, 12 Pro, 13, 13 Pro, 14, 16e" },
  { width: 428, height: 926, ratio: 3, devices: "iPhone 12 Pro Max, 13 Pro Max, 14 Plus" },
  { width: 393, height: 852, ratio: 3, devices: "iPhone 14 Pro, 15, 15 Pro, 16" },
  { width: 430, height: 932, ratio: 3, devices: "iPhone 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus" },
  { width: 402, height: 874, ratio: 3, devices: "iPhone 16 Pro, 17, 17 Pro" },
  { width: 420, height: 912, ratio: 3, devices: "iPhone Air" },
  { width: 440, height: 956, ratio: 3, devices: "iPhone 16 Pro Max, 17 Pro Max" },
];

/** El isotipo mide esto en puntos CSS en todas las pantallas (alrededor de un cuarto del ancho). */
export const SPLASH_ISOTYPE_PT = 96;

export const splashPixels = (d: SplashDevice) => ({ width: d.width * d.ratio, height: d.height * d.ratio });
export const splashUrl = (d: SplashDevice) => {
  const { width, height } = splashPixels(d);
  return `/pwa/splash/splash-${width}x${height}.png`;
};
export const splashMedia = (d: SplashDevice) =>
  `screen and (device-width: ${d.width}px) and (device-height: ${d.height}px) and (-webkit-device-pixel-ratio: ${d.ratio}) and (orientation: portrait)`;

/** Para `metadata.appleWebApp.startupImage` del layout raíz. */
export const startupImages = SPLASH_DEVICES.map((d) => ({ url: splashUrl(d), media: splashMedia(d) }));
