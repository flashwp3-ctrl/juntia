// T043 / FR-026, FR-027: renovación de sesión y protección de las rutas de producto y de Mi cuenta (research R8.7).
import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Todo menos los recursos estáticos de Next, los íconos y las imágenes. ADR-026 §2.4: tampoco el service worker, el
  // manifest ni la página «Sin conexión», que no llevan sesión (sin getClaims ni cookies renovadas; tests/pwa.test.ts).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw\\.js$|manifest\\.webmanifest$|offline\\.html$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)"],
};
