import type { NextConfig } from "next";
import { ROUTER_CACHE_SECONDS } from "./src/lib/router-cache";
// Conserva el contrato del repositorio: next dev no reescribe AGENTS.md.
// ADR-020: volver a una pantalla ya vista en los 30 s siguientes la reutiliza desde la caché de cliente del router, sin
// pedirla al servidor. Los 30 s salen de ROUTER_CACHE_SECONDS, la misma constante que usa el refresco al volver a la app.
// Las escrituras propias (revalidatePath), la sesión y el cambio de contexto la vacían. No es sincronización: lo que anote
// la pareja aparece al volver a pedir la pantalla.
// ADR-026 §2.4 (decisión 50): /sw.js se sirve sin caché y con un tipo JavaScript (el navegador lo compara byte a byte al
// buscar actualizaciones; updateViaCache: "none" en el registro) y con una CSP propia, la de la guía de PWA de Next.
// /offline.html es pública y sin datos: sin caché intermedia y sin indexar. Ninguno de los dos pasa por el proxy
// (src/proxy.ts). Sin Service-Worker-Allowed: el script ya está en la raíz de su alcance.
const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { staleTimes: { dynamic: ROUTER_CACHE_SECONDS } },
  async headers() {
    return [
      { source: "/sw.js", headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
      ] },
      { source: "/offline.html", headers: [
        { key: "Cache-Control", value: "no-cache" },
        { key: "X-Robots-Tag", value: "noindex" },
      ] },
    ];
  },
};
export default nextConfig;
