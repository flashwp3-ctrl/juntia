# ADR-020 — Caché de cliente del router: 30 s para volver a una pantalla ya vista

**Estado:** **Aceptado** (5 de diciembre de 2026): PR #144 fusionado (`051d652`) tras cuatro rondas de revisión adversarial, con GO definitivo sobre `e4985f6` y gate en verde sobre ese HEAD (run 47471212889). Registrado en el maestro §15.10, decisión 33. Propuesto el 4 de diciembre de 2026. **Decisión de producto de los fundadores, 4 de diciembre de 2026**: aprueban la opción A como solución inicial. Aceptan que volver a una pantalla ya visitada pueda enseñar, durante 30 s, lo que se vio en ella, y aceptan `experimental.staleTimes` por ser un cambio pequeño y reversible · **Origen:** queja de los fundadores, «el Skeleton aparece siempre al cambiar de pestaña o de contexto»; diagnóstico medido del 4 de diciembre de 2026 · **Alcance:** transversal (todas las pantallas del grupo `(app)`). No toca reglas de dinero ni de privacidad.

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

Cada una tiene su prueba en las specs E2E que corren siempre (`annotate`, `access-account`, `couple-settle`; selector de CI, specs 1–3) o en una prueba unitaria; se indica en cada caso.

### G1. Invalidación inmediata tras las escrituras propias

Todas las escrituras de la app son Server Actions que, con resultado `ok`, llaman a `revalidatePath("/", "layout")`: gastos privados y compartidos, liquidaciones, metas y aportes, presupuestos, planes, pareja y cuenta. En una Server Action, `revalidatePath` **purga toda la caché de cliente** (documentación de Next 16, `revalidatePath`; glosario, «Client Cache»). Ninguna pantalla afectada conserva una versión anterior a la escritura. Los route handlers de la app (`/api/export`, `/api/planes/*`) solo leen (GET). *E2E (`annotate`): volver a la pestaña ya vista no pide la página ni enseña Skeleton; tras Anotar, la vuelta ocurre dentro de los 30 s de su caché, pide la página y trae el gasto.*

**Escrituras recuperadas con «Comprobar estado».** Cuando la respuesta de una escritura se pierde, la interfaz consulta `write_status`, que no reejecuta nada. Si la escritura consta como completada (la consulta va con la sesión de quien escribe y con RLS), la acción de estado invalida igual que la respuesta directa: `revalidatePath("/", "layout")`. Así lo hacen las siete acciones de estado: privados; compartidos y liquidaciones; metas; uso de metas; planes; presupuestos; pareja. Con `not_found` no se invalida nada. *Unidad (`write-status-invalidation.test.ts`): en las siete, `completed` invalida y `not_found` no. E2E (`annotate`): eliminar con la respuesta perdida → «Comprobar estado» → Inicio, visto hace menos de 30 s, trae el total sin el gasto, con una sola anulación en la base.*

**Regla para el código nuevo:** toda escritura nueva debe ser una Server Action que termine en `revalidatePath`, `updateTag` o `refresh` con resultado `ok` (y lo mismo su acción de «Comprobar estado» al recuperar `completed`), o un route handler de solo lectura. Una escritura por `fetch` a un route handler no purgaría la caché y requiere revisar este ADR.

### G2. Privacidad ante cambios de sesión, cuenta, pareja o contexto

La caché guarda lo que el servidor entregó con los permisos **de cuando se pidió**, no con los de cuando se reutiliza. RLS protege cada lectura nueva, pero no retira lo que ya llegó al navegador. Por eso la garantía distingue lo que pasa en este dispositivo de lo que pasa en otro.

**Lo local: se invalida en el acto.**

- **Cerrar sesión.** Es una Server Action que cierra la sesión, borra una cookie y redirige; en Next eso vacía la caché de cliente. «Atrás» después de cerrar sesión no recupera ninguna pantalla de la cuenta: el servidor manda a Entrar. *E2E (`access-account`): tras cerrar sesión, tres pasos de «Atrás» acaban en Entrar y ningún privado ni el correo de la cuenta aparecen visibles en `<main>`. El registro vive en el proceso de Playwright (`exposeBinding`): empieza antes del clic en «Cerrar sesión», sigue a través de todos los documentos (cargas completas, «Atrás», restauraciones desde el historial) y se comprueba después de cada navegación. Control positivo: el registro ve la cuenta antes de salir, también en un segundo documento. Control negativo: un correo inyectado en Entrar hace fallar la prueba.*
- **Entrar con otra cuenta.** Entrar es una carga completa del documento (`window.location.assign`): caché vacía. *E2E (`access-account`): con el mismo registro, la cuenta B no ve ningún privado de la cuenta A en ningún documento, comprobado al entrar y tras cada pestaña.*
- **Cambiar Yo/Nosotros.** `ContextView` escribe la cookie y llama a `router.refresh()`. En Next 16.4.6, `router.refresh()` invalida **toda** la caché de segmentos y la BFCache (`invalidateSegmentCacheEntries` e `invalidateBfCache` suben un contador global en `refresh-reducer.js`), no solo la ruta actual. Además, `ContextView` enseña Skeleton y pide la página cuando lo que trae el servidor no es del contexto elegido (F44-1). *E2E (`couple-settle`): un `MutationObserver` revisa `<main>` en cada cambio del DOM desde antes del clic en Nosotros, y el registro no se borra; lo visto en Yo es legítimo (y prueba que el registro funciona), y ningún privado aparece visible tras ningún cambio del DOM mientras la interfaz dice Nosotros, tampoco durante la transición. Control positivo: el gasto compartido sembrado aparece en Nosotros.*
- **Unirse a una pareja.** Aceptar es una Server Action que termina en `refresh()` de `next/cache` cuando sale bien (`written`, `couple/actions.ts`); eso también vacía la caché de cliente. Abrir el enlace `/invitacion#t=…` es una carga completa; el único camino interno que conserva el router es `InvitationReturn` (`router.replace("/invitacion")` al montar la app con una invitación guardada en el dispositivo). *E2E (`access-account`): por ese camino, sin recargar, Inicio y Metas enseñan los datos de la pareja activa (un gasto y una meta de los dos). La vuelta a Metas ocurre antes de los 30 s y pide la página al servidor. Control rojo: sin la invalidación de aceptar, la prueba falla porque Metas sale de la caché sin pedirse; así consta que Metas estaba en la caché antes de aceptar.*

**Lo remoto: la caché no lo detecta.** Una sesión revocada desde otro dispositivo, perder la pertenencia a la pareja o un gasto anotado desde otro teléfono no avisan a este navegador. Hay tres límites distintos, y conviene no mezclarlos:

1. **Lo que añade este ADR: la reutilización al navegar.** Durante como máximo 30 s desde que se pidió, volver a una pantalla ya vista puede enseñar lo que esta persona ya había recibido cuando tenía permiso, sin ir al servidor.
2. **Lo que ya existía: la validez del JWT.** El proxy usa `supabase.auth.getClaims()`, que comprueba la firma y la vigencia del token en local, sin consultar a Supabase Auth. Una sesión revocada en otro dispositivo sigue siendo aceptada mientras el token no venza. RLS decide qué filas puede leer cada usuario; no revoca tokens. Este límite no depende de la caché y este ADR no lo cambia.
3. **Lo que tampoco existía antes: una pantalla abierta no se actualiza sola.** Los 30 s no son un intervalo de refresco. Una pantalla abierta conserva lo que pintó hasta que alguien navega, vuelve a la pestaña (ver «Evolución») o escribe.

Una lectura nueva, al vencer la caché o en una pantalla no vista, sí pasa por el servidor, con RLS, y no trae lo que ya no corresponde según la sesión que el proxy acepta. *E2E (`couple-settle`): Sara ve Actividad en Nosotros y Tomás anota un gasto compartido; dentro de los 30 s la vuelta sale de la caché, sin él, y vencida la caché la navegación siguiente lo trae.*

**Disolver o salir de una pareja.** La app no tiene hoy ese flujo. Antes de implementarlo hay que **revisar este ADR**: además de la Server Action con `revalidatePath` (que cubre el dispositivo de quien sale), hay que decidir qué pasa con lo que la otra persona tiene en su caché durante esos 30 s.

### G3. Las operaciones financieras se validan contra el servidor

La caché solo afecta a lo que se **muestra**. Toda operación de dinero sigue siendo una Server Action que llama a funciones SQL con RLS e idempotencia, y el servidor no confía en lo que enseñaba la pantalla:

- **Editar o eliminar** un movimiento, una meta o un presupuesto lleva la versión que se vio (`expectedVersion`). Si cambió, el servidor responde `versionConflict` y la interfaz ofrece recargar, como ya ocurre entre dos dispositivos.
- **Las operaciones que dependen de un saldo** lo calculan en SQL, bajo el bloqueo del servidor, no con la cifra de la pantalla. La liquidación bloquea la pareja (`lock_active_couple`) y calcula en SQL la dirección (quién le debe a quién) y el pendiente máximo. Los aportes y retiros de una meta bloquean la meta (`lock_planning_goal`) y comprueban en SQL el disponible de cada persona.

No se agrega control de versión de forma indiscriminada: cada operación conserva la protección que ya tiene. Este ADR no cambia ninguna función SQL ni ninguna regla de dinero; las pruebas existentes de conflicto de versión y de límites siguen cubriendo esos caminos.

**Fecha de los formularios.** Anotar, aportar y retirar de una meta, y registrar un pago, tomaban la fecha predeterminada y el máximo de una pantalla pintada en el servidor (el layout, la meta o Balance), que puede venir de la caché. Una pantalla pintada a las 23:59:50 y reutilizada a las 00:00:20 abría el formulario con la fecha de ayer. Cada hoja fija ahora su fecha **al abrirse** (`openedToday`: entre la del servidor y la del dispositivo en Bogotá, la más reciente; nunca retrocede). El servidor sigue rechazando una fecha futura. *Unidad: `openedToday`, y las cuatro hojas (Anotar, aportar, retirar y liquidar) abiertas a las 00:00:20 sobre una pantalla de las 23:59:50, con la fecha predeterminada (y el máximo, donde lo hay) del día nuevo. Con las hojas de antes del arreglo, las cuatro fallan.*

### G4. Los 30 s no son sincronización

Lo dice §2 de la Decisión, y el tercer límite de G2. Ningún texto de la interfaz ni de la documentación debe presentar esta caché como «actualización automática» ni «en tiempo real». El caso remoto de G2 lo prueba: lo que anota la pareja no llega dentro de los 30 s. Tampoco el refresco al volver a la app es sincronización: desde el 5 de diciembre de 2026 solo ocurre si la pantalla actual se mostró hace 30 s o más o si la app estuvo oculta ese tiempo, y es una heurística (ver «Evolución»).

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

**Lo que ya existe.** `AnnotateProvider`, montado en el layout de la app, escucha `visibilitychange` y llama a `router.refresh()` cuando el documento vuelve a ser visible (Q16: «sin tiempo real; al volver a la pestaña se pide la página otra vez»). Al volver a la app, la pantalla actual se pide otra vez y el refresco vacía la caché de las demás rutas, así que lo que anotó la pareja aparece. No hay que duplicarlo.

**Mínimo de 30 s de antigüedad de la pantalla (5 de diciembre de 2026).** Con la caché ya en producción, los fundadores seguían viendo Skeleton, sobre todo en el iPhone: cada vuelta a la app, aunque fuera de 2 s, llamaba a `router.refresh()` y vaciaba **toda** la caché de cliente. Decisión de los fundadores del 5 de diciembre de 2026, literal: «Sí, prepáralo». El listener existente ahora refresca al volver solo si la pantalla actual se mostró hace **30 s o más** (desde la última navegación por ruta o búsqueda, el último cambio Yo/Nosotros, que `ContextView` refresca sin cambiar la ruta, o el último refresco propio), **o** si la app estuvo oculta 30 s o más. Una pantalla que llevaba una hora visible se refresca aunque se oculte 10 s (Q16), y una pantalla recién abierta no se refresca aunque se oculte y vuelva enseguida (el caso del iPhone).

**Es una heurística, no una garantía de frescura ni de costo nulo.**

- La hora de «mostrada» no es la hora de los datos. Una pantalla tomada de la caché puede traer datos de hasta 30 s, y su reloj empieza en cero al mostrarse. Lo visible puede tener entonces hasta cerca de 60 s sin que el refresco al volver lo pida otra vez; aparece en la siguiente navegación o en la siguiente vuelta.
- El refresco vacía toda la caché de cliente, incluidas entradas que pueden seguir vigentes: prefetch, entradas del historial o pantallas pedidas después de la actual. Cuando ocurre, esas pantallas se piden otra vez.
- Lo que sí garantiza: una vuelta corta justo después de navegar no vacía la caché, y una pantalla vieja o una ausencia de 30 s o más siempre se refrescan al volver.

Las reglas:

- La hora de «mostrada» se guarda solo con un cambio de ruta o de búsqueda, con Yo/Nosotros y con cada refresco propio. Un render cualquiera o una identidad nueva del router no la reinician. Las escrituras propias tampoco: ya invalidan por su cuenta.
- Cada ocultación (`hidden` o `pagehide`) abre un ciclo de vuelta, y la primera vuelta que llega (`visible` o `pageshow` persistido) lo cierra con una sola decisión. Si la pantalla cambia durante una ocultación de 30 s o más, igual se refresca.
- Sin ocultación registrada, `visible` no refresca (el montaje inicial).
- Una restauración desde bfcache (`pageshow` con `persisted`) con ciclo abierto sigue la misma regla. Sin ciclo abierto, se refresca, salvo que sea la otra mitad de la misma restauración, decidida hace menos de 1 s (`RETURN_PAIR_MS`). Ante la duda, se refresca.
- El umbral es la misma constante que `staleTimes.dynamic` (`ROUTER_CACHE_SECONDS`, `src/lib/router-cache.ts`), así que no pueden divergir. Una prueba lo comprueba.

Pruebas:

- *Componentes (`return-refresh.test.tsx`, reloj falso, router estable como el de Next):*
  - pantalla recién mostrada y oculta 29 s: no refresca; oculta 30 s o más: refresca;
  - visible 60 s y oculta 5 s: refresca; también tras un render sin navegar, y con un router de identidad nueva en cada render;
  - vueltas cortas sucesivas: se decide por la edad de la pantalla;
  - navegar por ruta, cambiar solo la búsqueda o cambiar Yo/Nosotros, y ocultar 5 s: no refresca (una prueba por cada dependencia; quitar cualquiera hace fallar la suya);
  - ocultación larga durante la cual cambia la pantalla: refresca;
  - sin ocultación previa: no refresca;
  - bfcache: los dos órdenes de `pageshow` y `visible`, una restauración sin ocultación registrada tras una vuelta ordinaria, y sin hora fiable.

  Con el listener de antes del 5 de diciembre fallan los casos cortos. Con la primera versión, que medía solo el tiempo oculto, falla «visible 60 s, oculta 5 s».
- *E2E (`annotate`):* tras ocultar unos segundos, la vuelta y las pestañas ya vistas salen de la caché, sin petición ni Skeleton. Tras 30 s o más, se pide Inicio otra vez.

Cerrar sesión, entrar con otra cuenta, cambiar Yo/Nosotros y unirse a una pareja no dependen de este refresco. Invalidan por sí mismos (G1 y G2).

Lo que sigue fuera de este ADR es sincronizar mientras los dos miran la pantalla a la vez, o hacer el refresco en una transición. La comparación, para decidirla aparte:

| Opción | Complejidad y mantenimiento | Seguridad | Recursos | Experiencia |
| --- | --- | --- | --- | --- |
| **Optimizar el refresco al recuperar la visibilidad que ya existe** (hecho el 5 dic 2026: mínimo de 30 s de antigüedad de la pantalla; pendiente, hacerlo en una transición o también con `focus`) | Muy baja: cambia el listener actual, sin dependencias | Igual que hoy: la misma ruta del servidor, con RLS | Una petición por vuelta a la app, solo si pasó el mínimo | Cubre el caso común en el teléfono (abrir la app y ver lo nuevo). No actualiza si los dos miran la misma pantalla a la vez. El refresco vacía la caché de las demás rutas, lo cual está bien en ese momento |
| Revalidación periódica (polling) | Baja | Igual que hoy | Invocaciones continuas de Vercel y lecturas de Supabase con la app abierta | Actualiza sola, pero gasta aunque nada cambie. Excluida por los fundadores |
| Supabase Realtime | Alta: cliente de navegador con sesión, suscripciones por contexto, reconexión e invalidación selectiva. Hoy la app no usa Supabase en el navegador | Hay que diseñar qué se emite. `postgres_changes` sobre tablas con privados exige revisar RLS y lo que viaja en los eventos (los borrados no se filtran por RLS). Canales privados con `broadcast` desde triggers son más seguros, pero son esquema nuevo | Conexiones persistentes (cuota del plan) y una función por evento | La mejor inmediatez. Las cifras cambian solas bajo la vista, lo que choca con E5 y con el contador héroe |

Recomendación: el primer paso, **optimizar el refresco al recuperar la visibilidad**, ya está hecho (mínimo de 30 s de antigüedad de la pantalla) y cubre el caso común. Realtime, solo si los fundadores necesitan ver los cambios del otro sin salir de la pantalla. Ambas necesitan su propio gate.

## Consecuencias

- Volver a una pantalla vista: 0,7–1,2 s con Skeleton → **57–110 ms sin Skeleton y sin petición** (local, mismo script antes y después). Menos carga en Vercel y Supabase, no más.
- Lo que anota la pareja aparece al volver a la app si la pantalla actual se mostró hace 30 s o más, aunque la app haya estado oculta poco tiempo, o si la app estuvo oculta 30 s o más. Si no, no se refresca al volver: aparece en la siguiente navegación, una vez vencidos los 30 s de la caché de esa pantalla, o en la siguiente vuelta. Como los datos de una pantalla tomada de la caché pueden tener hasta 30 s al mostrarse, lo visible puede tener hasta cerca de 60 s. Cuando sí se refresca, también se vacían entradas de la caché que podían seguir vigentes (5 de diciembre de 2026, «Evolución»).
- Primera visita y cambio Yo/Nosotros: sin cambio (0,8–1,5 s en local, Skeleton). En producción, estimado 0,4–0,7 s.
- `experimental.staleTimes` es una API experimental de Next. Si cambia en una versión futura, quitarla devuelve el comportamiento anterior sin otro efecto. Revisar este ADR en cada subida de versión mayor de Next.
- Reversión: borrar la línea de `next.config.ts`.
