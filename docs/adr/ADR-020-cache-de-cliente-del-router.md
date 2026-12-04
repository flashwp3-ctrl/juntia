# ADR-020 — Caché de cliente del router: 30 s para volver a una pantalla ya vista

**Estado:** **Propuesto** (4 de diciembre de 2026). **Decisión de producto de los fundadores, 4 de diciembre de 2026**: aprueban la opción A como solución inicial. Aceptan que volver a una pantalla ya visitada pueda enseñar, durante 30 s, lo que se vio en ella, y aceptan `experimental.staleTimes` por ser un cambio pequeño y reversible. Pasa a **Aceptado** cuando el PR de navegación fluida se fusione tras la revisión adversarial · **Origen:** queja de los fundadores, «el Skeleton aparece siempre al cambiar de pestaña o de contexto»; diagnóstico medido del 4 de diciembre de 2026 · **Alcance:** transversal (todas las pantallas del grupo `(app)`). No toca reglas de dinero ni de privacidad.

## Contexto

Las pantallas de producto son Server Components dinámicos: leen la sesión, la cookie de contexto `juntia_context` (F44-1) y Supabase en cada petición. En Next 16, la caché de cliente del router guarda las páginas dinámicas **0 s** por defecto (`staleTimes.dynamic = 0`). Cada navegación, también la vuelta a una pestaña recién vista, va al servidor y pinta el `loading.tsx` de la ruta. El Skeleton aparece cuando la carga pasa de 300 ms (`SkeletonGroup`, MOTION_SYSTEM §6).

Medido el 4 de diciembre de 2026, sin datos reales:

- **La región no es la causa.** La función de producción ya corre en `gru1` (`x-vercel-id: iad1::gru1::…`), junto a Supabase (São Paulo). El proxy verifica el JWT en local (JWKS ES256), sin red por petición. El piso de red desde Colombia, con conexión caliente, es de ~300 ms por respuesta del servidor: una primera visita va a enseñar Skeleton se haga lo que se haga en el servidor.
- **Lo que falla es la ausencia de caché.** Local (`next start` contra juntia-dev, 1440 px, pareja ficticia), volver a Actividad, Metas o Inicio tarda lo mismo que la primera vez (0,7–1,2 s, con Skeleton).
- **Las lecturas encadenadas pesan poco en producción.** En producción cada consulta es intra-región (estimado 5–15 ms; en local, 160–250 ms). Paralelizarlas o partir las páginas con `Suspense` ahorraría ~10–60 ms frente a ese piso de red.

## Decisión

1. `next.config.ts` fija `experimental: { staleTimes: { dynamic: 30 } }`. Una pantalla dinámica ya visitada se reutiliza desde la caché del cliente durante 30 s, sin pedirla al servidor y sin Skeleton. `static` conserva su valor por defecto.
2. **Qué son los 30 s.** Es la reutilización de la caché **durante la navegación**: el tiempo máximo que una pantalla ya vista puede enseñar lo que se vio en ella si nada la invalidó. **No es una sincronización automática ni en tiempo real.** Lo que anota la pareja desde otro dispositivo aparece al volver a pedir la pantalla: pasados los 30 s, al recargar, al cambiar de contexto o tras cualquier escritura propia. Si uno sigue en la misma pantalla, no aparece solo; eso ya pasaba antes de este ADR.
3. No se agrega ninguna dependencia, ni caché de datos de cliente (TanStack Query, SWR), ni Realtime, ni polling, ni `Suspense` por secciones.

## Garantías

Cada una está en `tests/e2e/navigation-cache.e2e.ts`, salvo donde se indica.

### G1. Invalidación inmediata tras las escrituras propias

Todas las escrituras de la app son Server Actions que, con resultado `ok`, llaman a `revalidatePath("/", "layout")`: gastos privados y compartidos, liquidaciones, metas y aportes, presupuestos, planes, pareja y cuenta. En una Server Action, `revalidatePath` **purga toda la caché de cliente** (documentación de Next 16, `revalidatePath`; glosario, «Client Cache»). Ninguna pantalla afectada conserva una versión anterior a la escritura. Los route handlers de la app (`/api/export`, `/api/planes/*`) solo leen (GET). *E2E: escritura propia → volver a la pestaña cacheada → se ve el gasto.*

**Regla para el código nuevo:** toda escritura nueva debe ser una Server Action que termine en `revalidatePath`, `updateTag` o `refresh` con resultado `ok`, o un route handler de solo lectura. Una escritura por `fetch` a un route handler no purgaría la caché y requiere revisar este ADR.

### G2. Privacidad ante cambios de sesión, cuenta, pareja o contexto

- **Cerrar sesión, entrar con otra cuenta.** Son Server Actions que escriben o borran cookies; en Next eso purga la caché de cliente. Entrar desde un enlace o tras una recarga es una carga de documento nueva, con caché vacía. *E2E: la cuenta B no ve ningún privado de la cuenta A en ningún cuadro.*
- **Cambiar Yo/Nosotros.** `ContextView` escribe la cookie y llama a `router.refresh()`. En Next 16.4.6, `router.refresh()` invalida **toda** la caché de segmentos y la BFCache (`invalidateSegmentCacheEntries` e `invalidateBfCache` suben un contador global en `refresh-reducer.js`), no solo la ruta actual. Además, `ContextView` ya enseña Skeleton y pide la página cuando lo que trae el servidor no es del contexto elegido (F44-1). Nada construido para Yo se muestra bajo Nosotros. *E2E: la pestaña vista en Yo se pide otra vez en Nosotros y ningún privado aparece en ningún cuadro.*
- **Unirse a una pareja.** Aceptar es una Server Action con `revalidatePath`, y el enlace de invitación abre un documento nuevo. *E2E: tras aceptar, Inicio y Metas en Nosotros enseñan la pareja, no el «todavía no disponible» de antes.*
- **Salir de una pareja.** La app no tiene hoy un flujo para salir. Cuando exista, deberá ser una Server Action con `revalidatePath`, como las demás (G1).
- **Cambios hechos por la otra persona en su dispositivo** (aceptar la invitación, anotar, liquidar). Hasta 30 s, una pantalla ya vista puede enseñar lo que esta persona ya había visto antes. Nunca enseña algo que no tuviera permiso de ver: la caché solo guarda lo que el servidor ya le entregó a ella. La siguiente lectura pasa otra vez por RLS.

### G3. Las operaciones financieras se validan contra el servidor

La caché solo afecta a lo que se **muestra**. Toda operación de dinero sigue siendo una Server Action que llama a funciones SQL con RLS, idempotencia y control de versión (`versionConflict`, «Comprobar estado»). Una pantalla cacheada con una versión anterior no puede escribir sobre datos viejos: el servidor rechaza la versión vencida y la interfaz ofrece recargar, como ya ocurre entre dos dispositivos. Este ADR no cambia ninguna función SQL ni ninguna acción; las pruebas existentes de conflicto de versión siguen cubriendo ese camino.

### G4. Los 30 s no son sincronización

Lo dice §2 de la Decisión. Ningún texto de la interfaz ni de la documentación debe presentar esta caché como «actualización automática» ni «en tiempo real».

## Alternativas evaluadas

| Alternativa | Resultado | Por qué no ahora |
| --- | --- | --- |
| Mover la región de funciones a `gru1` | Ya está en `gru1` | No aplica |
| *Stale-while-revalidate* nativo: enseñar lo cacheado y llamar a `router.refresh()` en una transición al volver | Prototipo medido: el primer acierto se enseña al instante, pero ese `router.refresh()` vacía la caché de **todas** las rutas (ver G2), y la pestaña siguiente vuelve al servidor y enseña Skeleton | Anula el beneficio. Next 16 sin Cache Components no ofrece revalidación de fondo de una sola ruta dinámica. Haría falta una capa de datos de cliente (dependencia nueva) o adoptar Cache Components (cambio de arquitectura) |
| `Suspense` por secciones (resumen primero, lista y metas después) | ~10–40 ms en producción (estimado) | No elimina la visita al servidor. Exige partir los Skeletons, volver a pasar las pruebas de CLS y revisar S1, `HeroMemory`, E5 y F44-1 |
| Paralelizar lecturas encadenadas (sobre todo Actividad en Nosotros) | ~20–60 ms en producción (estimado) | Útil y sin contrato que cambiar; queda como mejora aparte |
| Precarga completa de los 5 destinos del menú (`prefetch` completo) | Haría instantánea también la primera visita | Hasta 5 renders extra por carga de página (Vercel y Supabase). Es un segundo paso medido, con su propio gate |
| Conservar la vista ya cargada de cada contexto en `ContextView` | Ir y volver Yo ⇄ Nosotros sin Skeleton desde el segundo cambio | Cambia la letra de F44-1; necesita gate de privacidad |

## Evolución: lo que anota la pareja desde otro dispositivo

Queda fuera de este ADR. La comparación, para decidirla aparte:

| Opción | Complejidad y mantenimiento | Seguridad | Recursos | Experiencia |
| --- | --- | --- | --- | --- |
| **Refrescar al recuperar el foco o la visibilidad** (`visibilitychange` → `router.refresh()` en una transición, con un mínimo de tiempo entre refrescos) | Muy baja: un componente en el shell, sin dependencias | Igual que hoy: la misma ruta del servidor, con RLS | Una petición por vuelta a la app, solo si pasó el mínimo | Cubre el caso común en el teléfono (abrir la app y ver lo nuevo). No actualiza si los dos miran la misma pantalla a la vez. El refresco vacía la caché de las demás rutas, lo cual está bien en ese momento |
| Revalidación periódica (polling) | Baja | Igual que hoy | Invocaciones continuas de Vercel y lecturas de Supabase con la app abierta | Actualiza sola, pero gasta aunque nada cambie. Excluida por los fundadores |
| Supabase Realtime | Alta: cliente de navegador con sesión, suscripciones por contexto, reconexión e invalidación selectiva. Hoy la app no usa Supabase en el navegador | Hay que diseñar qué se emite. `postgres_changes` sobre tablas con privados exige revisar RLS y lo que viaja en los eventos (los borrados no se filtran por RLS). Canales privados con `broadcast` desde triggers son más seguros, pero son esquema nuevo | Conexiones persistentes (cuota del plan) y una función por evento | La mejor inmediatez. Las cifras cambian solas bajo la vista, lo que choca con E5 y con el contador héroe |

Recomendación para cuando se decida: empezar por **refrescar al recuperar el foco o la visibilidad**. Realtime, solo si los fundadores necesitan ver los cambios del otro sin salir de la pantalla. Ambas necesitan su propio gate.

## Consecuencias

- Volver a una pantalla vista: 0,7–1,2 s con Skeleton → **57–110 ms sin Skeleton y sin petición** (local, mismo script antes y después). Menos carga en Vercel y Supabase, no más.
- Primera visita y cambio Yo/Nosotros: sin cambio (0,8–1,5 s en local, Skeleton). En producción, estimado 0,4–0,7 s.
- `experimental.staleTimes` es una API experimental de Next. Si cambia en una versión futura, quitarla devuelve el comportamiento anterior sin otro efecto. Revisar este ADR en cada subida de versión mayor de Next.
- Reversión: borrar la línea de `next.config.ts`.
