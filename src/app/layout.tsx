import { Brygada_1918, Onest, Spline_Sans_Mono } from "next/font/google";
import { MotionProvider } from "@/components/motion-provider";
import { PwaClient } from "@/components/pwa/pwa-client";
import { SHELL_END_ID } from "@/components/shell/shell-end";
import colors from "@/lib/brand/pwa-colors.json";
import { startupImages } from "@/lib/brand/splash";
import { themeScript } from "@/lib/theme-script";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { copy } from "@/lib/copy/es";

// Marca 1c (comp 09b, fundadores 23 nov 2026). Los iconos y la imagen para compartir son archivos estáticos de src/app
// (favicon.ico, icon.svg, apple-icon.png, opengraph-image.png y twitter-image.png): Next añade sus etiquetas. La tarjeta es
// la misma para todos los enlaces, también /invitacion: ninguna página define openGraph ni twitter, así que ninguna puede
// llevar datos a la tarjeta. metadataBase sale de SITE_URL, la variable de los enlaces de Auth; sin ella, Next usa la URL de
// producción o de preview de Vercel.
const siteUrl = process.env.SITE_URL?.trim();
export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: { default: copy.shell.brand, template: `%s · ${copy.shell.brand}` },
  description: copy.share.description,
  applicationName: copy.shell.brand,
  openGraph: { type: "website", locale: "es_CO", siteName: copy.shell.brand, title: copy.shell.brand, description: copy.share.description },
  twitter: { card: "summary_large_image", title: copy.shell.brand, description: copy.share.description },
  // Decisión 50 (ADR-026 §2.1 y §2.6): app de pantalla de inicio en iOS con su nombre, la barra de estado por defecto y sin
  // convertir cifras en enlaces de teléfono. El apple-touch-icon ya lo emite src/app/apple-icon.png.
  // Enmienda 2 de ADR-026: las pantallas de arranque de iOS, una por tamaño de iPhone (src/lib/brand/splash.ts). Sin ellas,
  // al abrir la PWA instalada en frío la pantalla quedaba negra hasta la primera pintura.
  appleWebApp: { capable: true, title: copy.shell.brand, statusBarStyle: "default", startupImage: startupImages },
  formatDetection: { telephone: false },
  // Revisión del gestor del PR 215 (MAYOR 1): Next 16.4.6 traduce `capable` a `mobile-web-app-capable`, no a
  // `apple-mobile-web-app-capable`, e iOS puede ignorar las pantallas de arranque sin esta última [V, en el iPhone].
  // Solo se añade la meta de Apple: título, barra de estado y standalone siguen como estaban.
  other: { "apple-mobile-web-app-capable": "yes" },
};

// Decisión 50.6: antes de hidratar, theme-color sigue al sistema (una etiqueta por esquema); después, PwaClient la ajusta al
// tema elegido en Mi cuenta. viewportFit "cover" (enmienda 1 de ADR-026, hallazgo de V3 en iPhone 17 Pro Max, aprobada por
// los fundadores el 15 dic 2026): sin él, iOS instalado extiende la página hasta el borde inferior pero env(safe-area-inset-*) vale 0, y la
// barra inferior quedaba sobre el indicador de inicio y cortada por las esquinas. Con él, las áreas seguras valen lo que
// miden; el body descuenta la superior y las laterales (globals.css) y la barra, las hojas y los diálogos, la inferior.
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: colors.canvasLight },
    { media: "(prefers-color-scheme: dark)", color: colors.canvasDark },
  ],
};

// Decisión 14 (maestro §15.10): Brygada 1918 en titulares, Onest en interfaz y cifras, Spline Sans Mono en metadatos.
// D-01 (T077): el respaldo automático de next/font usa un solo size-adjust para todos los pesos. En los textos centrados,
// cualquier diferencia de ancho mueve el inicio de la línea al llegar la fuente (CLS > 0). «Onest Fallback» y
// «Brygada Fallback» (sin «1918»: next/font no entrecomilla el respaldo y un nombre con un token que empieza por cifra
// invalida todo el font-family) se definen en globals.css con un size-adjust por peso. font-display sigue siendo swap.
const serif = Brygada_1918({ subsets: ["latin"], weight: ["400", "500", "600", "700"], style: "normal", variable: "--font-brygada", adjustFontFallback: false, fallback: ["Brygada Fallback"] });
// La itálica es la misma familia («Brygada 1918»), en una llamada aparte para no precargarla: ninguna pantalla de la 001 la
// usa y su archivo (24 KB) competiría con el de los titulares en la carga lenta. Se descarga solo si algún texto la pide.
const serifItalic = Brygada_1918({ subsets: ["latin"], weight: ["400", "500", "600", "700"], style: "italic", preload: false, variable: "--font-brygada-italic", adjustFontFallback: false, fallback: ["Brygada Fallback"] });
const sans = Onest({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-onest", adjustFontFallback: false, fallback: ["Onest Fallback"] });
const mono = Spline_Sans_Mono({ subsets: ["latin"], weight: "500", variable: "--font-spline-mono" });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-CO" suppressHydrationWarning className={`${serif.variable} ${serifItalic.variable} ${sans.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* D21-1 (T077): con la CPU lenta, Chrome pintaba el shell a medio parsear y la barra, el selector y sus íconos se
            desplazaban al llegar el resto del HTML. Esto retiene el primer pintado hasta parsear el final del shell
            (o el final del documento, si la página no lo tiene). Los navegadores sin soporte lo ignoran. */}
        <link rel="expect" href={`#${SHELL_END_ID}`} blocking="render" />
      </head>
      <body className="bg-canvas text-ink font-sans">
        <MotionProvider>{children}</MotionProvider>
        <PwaClient />
      </body>
    </html>
  );
}
