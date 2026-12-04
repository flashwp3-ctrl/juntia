import type { NextConfig } from "next";
// Conserva el contrato del repositorio: next dev no reescribe AGENTS.md.
// ADR-020: volver a una pantalla ya vista en los 30 s siguientes la reutiliza desde la caché de cliente del router, sin
// pedirla al servidor. Las escrituras propias (revalidatePath), la sesión y el cambio de contexto la vacían. No es
// sincronización: lo que anote la pareja aparece al volver a pedir la pantalla.
const nextConfig: NextConfig = { agentRules: false, experimental: { staleTimes: { dynamic: 30 } } };
export default nextConfig;
