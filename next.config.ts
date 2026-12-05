import type { NextConfig } from "next";
import { ROUTER_CACHE_SECONDS } from "./src/lib/router-cache";
// Conserva el contrato del repositorio: next dev no reescribe AGENTS.md.
// ADR-020: volver a una pantalla ya vista en los 30 s siguientes la reutiliza desde la caché de cliente del router, sin
// pedirla al servidor. Los 30 s salen de ROUTER_CACHE_SECONDS, la misma constante que usa el refresco al volver a la app.
// Las escrituras propias (revalidatePath), la sesión y el cambio de contexto la vacían. No es sincronización: lo que anote
// la pareja aparece al volver a pedir la pantalla.
const nextConfig: NextConfig = { agentRules: false, experimental: { staleTimes: { dynamic: ROUTER_CACHE_SECONDS } } };
export default nextConfig;
