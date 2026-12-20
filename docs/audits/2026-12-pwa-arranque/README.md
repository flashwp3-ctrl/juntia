# La pantalla negra al abrir la PWA en iOS (20 de diciembre de 2026)

Alejandro abrió Juntia instalada en el iPhone, en frío, y vio una pantalla negra unos 3 s. El gestor le propuso dejarlo para después de T092. Respondió: «y porq no de una vez?».

## Parte 1 · Pantallas de arranque de iOS (enmienda 2 de ADR-026)

Sin `apple-touch-startup-image`, iOS no tiene nada que pintar hasta la primera pintura de la página: la pantalla queda negra. Ahora pinta lino con el isotipo centrado.

- **Una imagen por iPhone vigente, en vertical:** 12 tamaños, del SE (375 × 667 @2x) al 17 Pro Max (440 × 956 @3x). La lista y los modelos de cada tamaño están en `src/lib/brand/splash.ts`.
- **Diseño:**
  - lino (`canvasLight`, el `background_color` del manifest; decisión 50.1, sin versión oscura);
  - el isotipo a 96 pt, centrado por su caja real, en los colores de la marca sobre claro (fuste bosque, curva arena 600, como `icon.svg`);
  - sin texto.
- **Generación:** `node scripts/brand/generate-assets.mjs splash`, sin red ni dependencias nuevas. Pesan de 8 a 20 KB cada una.
- **Enlace:** `metadata.appleWebApp.startupImage` del layout raíz. Next emite un `<link rel="apple-touch-startup-image" media="…">` por imagen (`device-width`, `device-height`, `-webkit-device-pixel-ratio` y `orientation: portrait`).
- **Pruebas** (`tests/pwa.test.ts`): cada imagen enlazada existe, mide en px lo que declara su media query y tiene la esquina en lino; el proxy no pasa por ellas. Con el código de `b192acd5` fallan 13.
- **Muestras** (las mismas que sirve la app, sin copiarlas aquí): [SE](../../../public/pwa/splash/splash-750x1334.png), [15](../../../public/pwa/splash/splash-1179x2556.png) y [17 Pro Max](../../../public/pwa/splash/splash-1320x2868.png).
- **`apple-mobile-web-app-capable`.** Next 16.4.6 solo emite `mobile-web-app-capable`, y iOS puede ignorar las pantallas de arranque sin la meta de Apple. El layout la añade con `metadata.other`, una sola vez.
- **Límite conocido:** solo en vertical y en iPhone. Girado o en iPad, el arranque sigue en negro.
- **iPad:** no se incluye. Necesitaría el doble de tamaños, en los dos sentidos, para un uso que hoy no existe.

## Parte 2 · El arranque con sesión (diagnóstico por lectura de código; precarga en el service worker)

Sin `juntia-dev` y sin producción con sesión. Qué pasa entre tocar el ícono y la primera pintura, en `start_url` (`/`) con sesión:

1. **iOS arranca la vista web.** Hasta la primera pintura muestra la pantalla de arranque; antes de este PR, negro.
2. **El service worker** (`public/sw.js`) intercepta la navegación y hace `fetch(request)`, sin `navigationPreload`. En frío, iOS despierta el SW antes de que salga la petición, en serie.
3. **Proxy** (`src/proxy.ts` → `lib/supabase/proxy.ts`): `getClaims()`.
   - La verificación del JWT es local (JWKS ES256, según ADR-020).
   - Si el access token caducó (1 h: lo normal al abrir en frío), `@supabase/ssr` lo renueva contra Auth en un viaje intra-región.
4. **La función fría de Vercel:** ~1,1 s, según la medida del gestor sin sesión.
5. **Layout `(app)`:**
   - espera `loadAccount` (otro `getClaims`, cacheado por petición, más el perfil) y, en paralelo, `loadCoupleForShell`;
   - después espera los atajos (`loadPresetsForSheet`).
   - El `loading.tsx` de Inicio está dentro de ese layout, así que el shell y el esqueleto no salen hasta que el layout resuelve.
   - En `gru1`, junto a Supabase, cada lectura tarda 5–15 ms (ADR-020).
6. **La página de Inicio** (contexto, pareja, cinco lecturas en paralelo y el plan) va detrás del esqueleto y no bloquea la primera pintura.

**Conclusión.** El tiempo del servidor con sesión es la función fría más la posible renovación del token; las lecturas pesan poco. No hay un arreglo pequeño y seguro en el servidor que valga la pena sin tocar la autenticación o el orden de verificación:
- paralelizar los atajos ahorraría ~10 ms, y ADR-020 ya lo descartó por eso;
- no se cambió nada en el servidor; el cambio va en el service worker, (a) abajo.

**Propuestas para los fundadores y decisión.** El gestor le preguntó a Alejandro si agregaba algo más en este PR para acortar la espera. Respondió, literal: «Precarga en el SW (Recomendado)».
- **(a) `navigationPreload` en `sw.js`: incluida en este PR** (enmienda 2 de ADR-026, R5). La petición sale mientras arranca el SW. Las rutas excluidas también responden con la precarga, sin página offline: si no, el navegador repetiría la petición y `/auth/confirm` canjearía dos veces su código.
- **(b) Un `loading.tsx` en la raíz, descartado por ahora**, por encima del layout `(app)`, que pinte lino con el isotipo mientras el layout lee, sin nada privado (FR-039). Cambia lo que se ve en cada carga completa: es una decisión de diseño, y gana poco sobre la parte 1.
- **(c) Mantener caliente la función, para después.** Con Vercel Schedules cada pocos minutos, quitaría la mayor parte del arranque en frío. Es una decisión de infraestructura y costo, y Alejandro eligió solo la precarga.
- **Clave de firma, comprobada.** El gestor consultó el JWKS público de producción (`/auth/v1/.well-known/jwks.json`), solo lectura, el 20 de diciembre de 2026: hay una clave, `EC ES256 use=sig`. `getClaims` verifica en local, como dice ADR-020.

## Para comprobar en el iPhone

1. **Borrar la PWA de la pantalla de inicio y volver a añadirla** desde Safari («Compartir» → «Agregar a inicio»). iOS guarda la pantalla de arranque al instalar: sin reinstalar, sigue el negro.
2. Cerrar la app del todo (deslizar hacia arriba en el selector de apps) y abrirla desde el ícono. Debe verse lino con la J centrada en lugar de negro, sin bandas ni recortes.
3. Con el teléfono en oscuro, lo mismo: el splash es lino en los dos temas (decisión 50.1).
4. Si se ve negro o blanco en lugar de lino, anotar el modelo exacto: puede faltar su tamaño en `src/lib/brand/splash.ts`. **[V]** Si sigue negro en todos los modelos, revisar primero que el `<head>` lleve `<meta name="apple-mobile-web-app-capable" content="yes">`.
5. **Precarga:** abrir la app en frío varias veces, con sesión. Del splash debe pasar a Inicio sin negro intermedio ni pantallas de error.
6. **Precarga sin red:** con el modo avión, abrir la app en frío. Debe salir el splash y después «Sin conexión»; «Reintentar», ya con red, lleva a la app.
7. **Rutas excluidas:** abrir un enlace de recuperación de contraseña o de invitación desde el correo. Tiene que funcionar a la primera, sin «enlace caducado».
8. **Ruta excluida sin red [V]:** en modo avión, abrir uno de esos enlaces. Debe salir la página de error genérica de Safari, no «Sin conexión». En iOS puede verse distinto que en Chromium.
