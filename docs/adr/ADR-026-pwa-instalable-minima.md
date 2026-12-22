# ADR-026 — PWA instalable mínima: manifest nativo de Next y un service worker que solo muestra «Sin conexión»

**Estado:** **Aceptado** (15 de diciembre de 2026). Los fundadores ratificaron la PWA básica instalable con las precisiones de GPT, literal: «Sí, ratificamos». Registrado en el maestro §15.10, **decisión 50**. Rige con el merge del PR documental que lo registra, con el GO de GPT. · **Origen:** los fundadores quieren usar Juntia como app instalada desde su primera sesión con datos reales; propuesta técnica del gestor del 15 de diciembre de 2026 y respuestas de GPT a sus siete preguntas. · **Alcance:** transversal (el shell, el arranque y la navegación sin red). No toca reglas de dinero, privacidad, Auth ni el esquema.

**Cómo leer este ADR.** Decide **arquitectura**: qué capacidades se usan, qué hace el service worker, qué guarda y qué no, y cómo se da de baja. Lo de producto está en la decisión 50. Los requisitos de §4 son **obligatorios**: el PR de código no se fusiona si incumple alguno. `[V]` es una verificación pendiente (maestro §15.9): un comportamiento del navegador o de la plataforma que se confirma en el build real o en los teléfonos, no un hecho.

## 1. Contexto

- El maestro permite una instalación mínima y segura sin promesa offline: §7.5 («estados sin red», sin prometer registro offline antes de una cola segura) y §12 («Manifest y estrategia de service worker seleccionada tras prueba con la versión real de Next; no fijar Serwist sin validar bundler»). ADR-006 (maestro §12.2): «Offline: no prometer sin cola idempotente y resolución de conflictos».
- `docs/design/DESIGN_SYSTEM.md` §3a registraba «Sin manifest ni service worker: la PWA está aplazada por los fundadores». La decisión 50 levanta ese aplazamiento.
- CLAUDE.md (punto 10) excluye el **modo offline** de MVP-1. Este ADR no lo introduce: sin red no se lee ni se guarda nada.
- Hoy Next ya emite el `apple-touch-icon` (`src/app/apple-icon.png`, 180 px). No hay manifest, service worker ni CSP en el repositorio.
- La sesión vive en cookies de `@supabase/ssr`; `src/proxy.ts` la renueva y marca las respuestas autenticadas con `Cache-Control: private, no-store`. Los enlaces de correo usan PKCE (`/auth/confirm`), y el `code` solo se canjea en el navegador que guardó el verificador.

## 2. Decisión

1. **Capacidades nativas de Next, sin dependencias.** `src/app/manifest.ts` (servido como `/manifest.webmanifest`), los iconos de la marca, `viewport.themeColor` y `metadata.appleWebApp`. `display: "standalone"`, `start_url` y `scope` en `/`. **Splash lino e icono bosque** (decisión 50.1): fondo del manifest en lino; iconos en baldosa bosque, con una variante `maskable` cuyo isotipo cabe en la zona segura. Ni Serwist, ni next-pwa, ni otra biblioteca.
2. **Un service worker mínimo, escrito a mano** (`/sw.js`, alcance `/`), que solo atiende navegaciones: red siempre; si la red falla, la página estática «Sin conexión». No sirve nada de la app desde caché.
3. **La página «Sin conexión»** es un HTML estático y autónomo, sin datos, sin chunks de Next y sin fuentes externas, con el texto de la decisión 50.2: «Juntia necesita internet para mostrar y guardar tus datos. Vuelve a conectarte para continuar», y un botón para reintentar.
4. **Se registra solo en el build de producción**, con `updateViaCache: "none"`, y `/sw.js` se sirve sin caché (`no-cache`) y con un tipo JavaScript. `/sw.js`, el manifest y la página offline quedan fuera del `matcher` del proxy, para no pasar por la sesión.
5. **iOS instalado y la recuperación de contraseña** (decisión 50.4): en Recuperar, cuando la app corre instalada en iOS, **antes** de pedir el correo se avisa que la recuperación se inicia y se completa en Safari y que después se entra en la app con la contraseña nueva. Es un aviso: el flujo de Auth no cambia.
6. **`theme-color` sigue al tema elegido** en Mi cuenta (no solo al del sistema) y se fija `formatDetection` para que iOS no convierta cifras en enlaces de teléfono (decisión 50.6). **`themeScript` no se toca**: la sincronización vive en un componente cliente aparte.
7. **Baja (kill switch):** un `sw.js` de reemplazo que en `activate` borra sus cachés y se da de baja a sí mismo, sin manejador `fetch`, más quitar el registro. Borrar `sw.js` no basta: si responde 404, el navegador conserva el service worker instalado [V].

## 3. Lo que este ADR no decide

No hay modo offline, cola de sincronización, lectura desde caché, notificaciones push, aviso de instalación propio (`beforeinstallprompt`) ni `viewport-fit=cover` (**la enmienda 1 de §9**, aprobada por los fundadores el 15 de diciembre de 2026, lo declara). Las pantallas de arranque de iOS por tamaño ya no están excluidas: las incluye **la enmienda 2 de §10** (20 de diciembre de 2026). Tampoco CSP para la app: si algún día se añade, necesitará `worker-src 'self'` y `manifest-src 'self'`, y la página offline, hashes para lo que tenga en línea.

## 4. Requisitos obligatorios

Son las precisiones de GPT ratificadas con la decisión 50. Cada uno necesita su prueba o su evidencia en el PR de código.

| # | Requisito |
| --- | --- |
| R1 | **Solo el namespace propio.** Las cachés del service worker se llaman `juntia-offline-<versión>`. `activate` borra **solo** las cachés cuyo nombre empieza por `juntia-offline-` y no son la versión actual; el mecanismo de baja borra **solo** las de ese namespace. Ninguna otra caché del origen se toca |
| R2 | **Solo el mismo origen.** El manejador `fetch` ignora (no llama a `respondWith`) toda petición cuyo origen no sea el de la app, toda petición que no sea `GET` y toda la que no sea una navegación (`mode: "navigate"`): peticiones RSC, acciones de servidor, `fetch` del cliente, `/_next/`, imágenes, fuentes, iconos y el manifest van directo al navegador |
| R3 | **Rutas sensibles excluidas, con sus variantes exactas y subrutas.** Como mínimo `/auth`, `/api` e `/interno`, cada una tanto en su forma exacta como con cualquier subruta (`/auth/confirm`, `/api/export`, `/api/planes/…`, `/interno/…`), comparando por segmento de ruta y no por prefijo de texto. El PR inventaría las rutas de `src/app` y añade a la lista cualquier otra que maneje tokens, códigos o exportaciones (por ejemplo `/invitacion` y `/nueva-contrasena`), con su prueba. Desde la enmienda 2 (§10), excluida significa sin página offline y sin Cache Storage: el service worker devuelve la respuesta de la precarga o de la red tal cual, y sin red, la página de error genérica del navegador (en Chromium, `ERR_FAILED`; en iOS puede verse distinto [V]), nunca «Sin conexión» |
| R4 | **Un único recurso almacenado: la página offline estática esperada.** La **única escritura permitida en Cache Storage** es la de `offline.html`, que es pública, estática y validada. Se pide en `install` sin credenciales (`credentials: "omit"`), sin caché HTTP y **sin seguir redirecciones**, y solo se guarda si la respuesta es la esperada: mismo origen, 200, no redirigida y HTML; si no, la instalación falla. Si validarla antes de guardarla exige `cache.put`, se permite **solo para ese recurso**. Quedan **prohibidas** todas las escrituras de respuestas autenticadas, de datos financieros y de respuestas de navegación; tampoco hay IndexedDB, `localStorage` ni `postMessage` con datos. Las respuestas de la red se devuelven sin copiarlas |
| R5 | **Precarga de navegación** (cambiada por la enmienda 2, §10; antes, «Sin `navigationPreload`»). `activate` la habilita si el navegador la soporta; un fallo al habilitarla no detiene la activación. Toda navegación GET del mismo origen se responde con `preloadResponse` o, si no hay, con la red, tal cual y sin copiarla. Las rutas de R3 también pasan por ahí, pero sin página offline ni Cache Storage: si el service worker no respondiera, el navegador descartaría la precarga y repetiría la petición |
| R6 | **Pruebas locales del ciclo de vida del service worker:** instalación (solo la página offline, en el namespace propio), actualización (una versión nueva borra la anterior y nada más), desactivación (el reemplazo de baja borra sus cachés y se da de baja) y recuperación (al volver la red, «Reintentar» lleva a la app; un service worker defectuoso se sustituye con el siguiente despliegue) |
| R7 | **Comprobación autenticada dirigida, reutilizando la suite existente.** Sin crear una spec E2E nueva (el tope de `docs/TESTING.md` está lleno): con el service worker permitido en un caso de una spec existente con sesión, navegar por pantallas autenticadas y cerrar sesión, y comprobar en Cache Storage que solo existe la caché del namespace propio con la página offline, sin ningún dato privado. Los proyectos existentes bloquean el service worker para no cambiar sus tiempos |
| R8 | **El aislamiento de cookies en iOS no se presenta como universal.** Según la versión, iOS separa el almacén de la app instalada del de Safari; desde iOS 17.2 las cookies se copian al instalar [V]. Ni las instrucciones ni la interfaz afirman que la sesión se comparte o que no se comparte: se verifica en los teléfonos reales de los fundadores y se registra lo observado |
| R9 | **PKCE y la arquitectura de Auth actual se mantienen.** Sin `token_hash`, sin cambios en las plantillas de correo ni en `/auth/confirm`, sin SMTP propio. El aviso de 2.5 es el único cambio en el recorrido de recuperación |
| R10 | **Las escrituras desconocidas y la idempotencia se preservan.** El service worker no intercepta escrituras, así que «Comprobar estado» (`write_status`), las claves idempotentes y los conflictos de versión siguen igual. Ningún texto, de la página offline ni de la app, promete que algo se guardó, ni que «se guardará después», cuando se perdió la conexión |
| R11 | **P3 de la decisión 49 se mantiene.** La PWA no recupera las verificaciones trasladadas al primer día de uso (metas, teclado y giro) ni añade gastos o metas ficticios para comprobarla |
| R12 | **V12 sin despliegues artificiales.** No se crean despliegues para tener un par de rollback. Con el par disponible, el PR documenta cómo se comporta el service worker ante ese rollback (también si el despliegue anterior no tiene la PWA: el service worker instalado se queda, solo deja pasar las navegaciones y muestra la página offline sin red) y el procedimiento de baja de 2.7 |
| R13 | **Convenciones del build real.** Antes de implementar se leen las páginas de `manifest`, iconos, `viewport` y PWA de la versión instalada de Next (`node_modules/next/dist/docs/`), y en el HTML del build de producción se confirman las etiquetas que emite (`manifest`, `theme-color`, las de `appleWebApp` y `formatDetection`) y el respaldo de navegación completa cuando falla una petición RSC |
| R14 | **Sin infraestructura nueva y un solo gate.** Sin dependencias nuevas, migraciones, Docker, `juntia-dev`, servicios externos ni CI lanzada a mano. Un único gate completo sobre el candidato final del PR de código |

## 5. Criterios de aceptación

### 5.1 Técnicos, antes del merge del PR de código

Se acreditan con pruebas locales y con el gate completo sobre el candidato final.

1. `/manifest.webmanifest` es JSON válido con `display: "standalone"`, `start_url` y `scope` en `/`, el nombre «Juntia», fondo lino y los iconos declarados (192, 512 y 512 `maskable`) existentes, del tamaño que declaran y sin transparencia. Los colores salen de `src/styles/tokens.css`, con una prueba que lo compruebe.
2. Las pruebas de R1 a R7 pasan en local y en el gate completo del candidato final.
3. Sin red, una navegación a una ruta de la app muestra «Sin conexión» con el texto de la decisión 50.2; con red de nuevo, «Reintentar» vuelve a la app. axe (WCAG 2.0, 2.1 y 2.2, A y AA) sin infracciones sobre la página offline a 390 px, en los dos temas.
4. Cache Storage contiene, después de navegar con sesión y de cerrar sesión, una sola caché del namespace `juntia-offline-` con una sola entrada: la página offline (R4 y R7).
5. `/sw.js`, el manifest y la página offline responden con sus cabeceras y no pasan por el proxy.
6. En iOS instalado, el aviso de Recuperar aparece antes del campo del correo (prueba de componente con `display-mode: standalone`).
7. `theme-color` cambia con el tema elegido en Mi cuenta; `themeScript` y `check:theme-script` no cambian.
8. Los tiempos de los jobs existentes no cambian de forma apreciable (los proyectos existentes bloquean el service worker).
9. Los documentos afectados se actualizan en el mismo PR: `docs/design/DESIGN_SYSTEM.md` §3a (la lista de archivos), `docs/TESTING.md` (dónde viven las pruebas de la PWA) y el estado del maestro §15.1.

### 5.2 En los teléfonos reales, después del despliegue

Se integran en V3 básica; no son condición del merge.

1. **En los teléfonos reales de los fundadores, después del despliegue** (dentro de V3 básica, sin una corrida aparte): instalar en iPhone y, si alguno lo usa, en Android; abrir desde el icono, con el icono y el nombre correctos; entrar en la app; modo avión → «Sin conexión»; volver a conectar → «Reintentar»; cerrar sesión. Se registra lo observado sobre las cookies (R8). No se piden correos de recuperación fuera de V11.

## 6. Fuera de alcance

- El **offline completo**: leer o guardar sin red, cachés de lectura de pantallas o de datos.
- Cualquier **cola de sincronización** (ADR-006 y maestro §7.5 siguen igual).
- Las **notificaciones push**.
- La **PWA avanzada de MVP-3** (maestro §11): aviso de instalación propio, `shortcuts`, offline robusto. Las pantallas de arranque de iOS salieron de esta lista con la enmienda 2 (§10).
- El **SMTP propio** y el camino `token_hash` para recuperar desde cualquier navegador (siguen aplazados).

## 7. Alternativas descartadas

| Alternativa | Por qué no |
| --- | --- |
| Serwist o next-pwa | Una dependencia y un bundler sin validar (maestro §12), y precachean por defecto los chunks, que aquí no aportan y amplían lo que queda en el teléfono |
| Sin service worker (solo manifest e iconos) | La instalación funciona igual, pero sin red el arranque muestra la página de error del navegador, distinta en cada plataforma [V], y en iOS instalado no hay barra para recargar |
| Un aviso dentro de la app con los eventos `online` y `offline` | Solo sirve con la app ya cargada; no cubre el arranque en frío, que es el caso más visible en una app instalada |
| Caché de lectura de pantallas | Sería un modo offline y guardaría datos financieros en el teléfono |

## 8. Consecuencias

- Un service worker queda instalado en los teléfonos hasta que llega una versión nueva o el reemplazo de baja. Un error en `sw.js` afecta a todas las navegaciones hasta el siguiente despliegue; lo mitigan su tamaño mínimo, R1 a R7 y el procedimiento de 2.7.
- Cambiar la página offline obliga a subir la versión de la caché; una prueba lo comprueba.
- La aceptación técnica de MVP-1 (nivel A) y las de las specs no se reabren: es un cambio aditivo del shell, sin migraciones ni cambios de esquema.
- El despliegue que se verifica en V12, V16 y V3 pasa a ser el que incluye la PWA (decisión 49.2).
- Reversión: el reemplazo de baja de 2.7 y quitar el registro; después, borrar el manifest y los iconos si se quiere volver a no ser instalable.

## 9. Enmienda 1 — `viewport-fit=cover` y el teclado en las hojas (**aprobada**, 15 de diciembre de 2026)

**Estado:** **aprobada** por los fundadores el 15 de diciembre de 2026. Alejandro, en nombre de los dos, literal: «y acepto q cambies el ADR». La aprobación cubre el cambio de las áreas seguras (`viewport-fit=cover`, punto 1 de «Cambio»), no otra cosa; el arreglo del teclado (punto 2) es un cambio de implementación de `BottomSheet` que no necesitaba decisión de arquitectura. La implementa el PR #207, en borrador; las [V] de abajo siguen abiertas hasta la comprobación en el iPhone. · **Origen:** V3, la prueba en el teléfono antes del primer dato real (15 de diciembre de 2026), con la app instalada en un **iPhone 17 Pro Max** y abierta desde el icono (modo standalone).

**Hallazgos.**

1. **La barra inferior queda pegada al borde.** Sus esquinas redondeadas se cortan con las del teléfono y queda encima del indicador de inicio. **Causa:** sin `viewport-fit=cover`, iOS instalado extiende la página hasta el borde inferior de la pantalla pero `env(safe-area-inset-*)` vale 0, así que el `pb-[calc(8px+env(safe-area-inset-bottom))]` de la barra (y el resto de las reglas de área segura del diseño: RESPONSIVE_SPECIFICATIONS.md, «Safe areas») no descuentan nada. §3 lo había dejado fuera de este ADR.
2. **El teclado tapa el monto de «Anotar gasto».** No depende de esta decisión, pero se encontró en la misma prueba. **Causa:** en iOS el teclado no encoge el layout viewport sino el visual, y iOS lo desplaza (`visualViewport.offsetTop`) para llevar el campo a la vista. La hoja se apoyaba bien en el teclado, pero su alto máximo salía del layout viewport (`100dvh − 96 − teclado`): su borde superior quedaba siempre 96 px por debajo del borde superior del layout, y con el viewport visual desplazado más de 96 px, la parte de arriba de la hoja quedaba fuera de la vista.

**Cambio.**

1. `viewport` declara `viewportFit: "cover"`. El `body` descuenta las áreas seguras superior y laterales; la barra inferior, el relleno del shell, el rail de escritorio, las hojas y los diálogos descuentan la inferior (la mayoría ya lo hacía y ahora recibe un valor real). Las pantallas inmersivas (meta y plan) dejan de sumar la superior por su cuenta, para no descontarla dos veces. `statusBarStyle` sigue en `"default"`. La página «Sin conexión» no cambia: es autónoma, tiene su propia etiqueta `viewport` sin `cover` y su contenido va centrado con relleno, así que su caché no cambia de versión.
2. `BottomSheet` mide el teclado con el alto visible además del desplazamiento: el alto máximo es el menor entre el de antes y **lo visible − 96**, así que el borde superior de la hoja queda siempre 96 px por debajo del borde superior visible (la parada `full` de §BottomSheet, medida sobre lo que se ve). Con el teclado abierto, el relleno inferior de la hoja no suma el área segura (queda debajo del teclado). Al enfocar un campo, y cada vez que el teclado cambia de alto, la hoja desplaza **solo su área desplazable** para mostrar el campo y su etiqueta, sin contar el pie fijo de «Guardar». Vale para todas las hojas que usan `BottomSheet`; la presentación como diálogo desde 768 px, el arrastre y el movimiento reducido no cambian.

**Por qué `cover` y no otra salida.** La alternativa sin tocar este ADR es un relleno fijo bajo `@media (display-mode: standalone)` (por ejemplo, 34 px). Se descarta: adivina la medida de cada teléfono (los iPhone con botón de inicio no tienen indicador; en horizontal la medida y los lados cambian), no cubre los bordes laterales en horizontal y deja sin efecto las reglas de área segura que el diseño ya pide. `cover` es lo que hace que `env()` devuelva la medida real; donde no hay áreas seguras (Android sin recortes, escritorio), `env()` sigue en 0 y nada cambia.

**Lo que queda por verificar [V]** (no se dio por verificado: el PR se escribió sin un iPhone).

- Con `statusBarStyle: "default"` y `cover`, si iOS instalado pinta la página debajo de la barra de estado (área segura superior en 0) o detrás de ella (el `body` la descuenta). En el segundo caso, una página más corta que la pantalla puede desplazarse lo que mide esa área.
- El borde inferior de la barra, las hojas y los avisos sobre el indicador de inicio, y los bordes laterales en horizontal.
- Con el teclado abierto, en Safari y en la app instalada: el monto y su etiqueta a la vista, «Guardar» alcanzable desplazando la hoja.

**Nota del 22 de diciembre de 2026 (teclado sin saltos; no es una enmienda).** El punto 2 de «Causa» decía que iOS desplaza el viewport visual para llevar el campo a la vista. En las hojas, desde este cambio, ese desplazamiento se evita (el foco va con `preventScroll`) y la hoja se anticipa al teclado con el último alto medido; el alto máximo sigue siendo lo visible − 96. Es implementación de `BottomSheet`, como el punto 2 de «Cambio»; detalle en `COMPONENT_SPECIFICATIONS.md` §BottomSheet y `docs/audits/2026-12-teclado-sin-saltos/`. La [V] del teclado de arriba sigue abierta.

**Consecuencias.** §3 deja de excluir `viewport-fit=cover`. Sin dependencias, migraciones ni cambios en el service worker, el manifest o la página offline; R1 a R14 no cambian. Reversión: quitar `viewportFit` (los `env()` vuelven a valer 0 en iOS instalado y el resto de las reglas queda inerte).

## 10. Enmienda 2 — Pantallas de arranque de iOS y precarga de navegación (**aprobada**, 20 de diciembre de 2026)

**Estado:** aprobada por Alejandro el 20 de diciembre de 2026. El gestor le preguntó: «¿Lo dejo planeado para después de T092?». Respondió, literal: «y porq no de una vez?». La decisión se numera en el maestro con el PR #205; aquí no.

**Hallazgo.** Al abrir Juntia instalada en el iPhone, en frío, la pantalla queda negra unos 3 s.
- Sin `apple-touch-startup-image`, iOS no tiene nada que pintar hasta la primera pintura de la página.
- Ese tramo es el arranque de la función (~1,1 s en frío, medido por el gestor sin sesión) más la verificación y las lecturas del layout con sesión.
- Diagnóstico del tramo con sesión, por lectura de código: `docs/audits/2026-12-pwa-arranque/README.md`.

**Cambio.**
- Una pantalla de arranque por tamaño de iPhone vigente, en vertical, del SE (375 × 667 @2x) a los Pro Max (440 × 956 @3x): 12 imágenes en `public/pwa/splash/`.
- Las enlaza `metadata.appleWebApp.startupImage` del layout raíz, con media queries de `device-width`, `device-height`, `-webkit-device-pixel-ratio` y `orientation: portrait`.
- La lista vive en `src/lib/brand/splash.ts`.
- **Cómo se ven:** fondo lino (`canvasLight`, el `background_color` del manifest; decisión 50.1, splash en lino, sin versión oscura) con el isotipo centrado a 96 pt, en los colores de la marca sobre claro (fuste bosque, curva arena 600, como `icon.svg`). Sin texto.
- Las genera `scripts/brand/generate-assets.mjs splash`, sin red ni dependencias nuevas.
- `tests/pwa.test.ts` comprueba que cada imagen enlazada existe, mide lo que declara su media query y tiene la esquina en lino, y que el proxy no pasa por ellas.
- **iPad:** no se incluye. Necesitaría el doble de tamaños (los dos sentidos) para un uso que hoy no existe.
- **`apple-mobile-web-app-capable`** (revisión del gestor del PR 215, MAYOR 1). Next 16.4.6 traduce `appleWebApp.capable` a `mobile-web-app-capable`, y hay informes de que iOS ignora `apple-touch-startup-image` sin la meta de Apple. El layout la añade con `metadata.other`, una sola vez. El título, la barra de estado y el modo standalone no cambian. Lo prueban `tests/pwa.test.ts`, con el generador de etiquetas de Next, y R13 de `tests/a11y/routes.a11y.ts`.
- **Límite conocido: en horizontal y en iPad, el arranque sigue en negro.** Solo hay imágenes en vertical, para iPhone; las media queries exigen `orientation: portrait`. Abrir la app con el iPhone girado, o en un iPad, vuelve al negro de antes. No se fija la orientación del manifest: es otra decisión.

**Lo que queda por verificar [V]** (el PR se escribió sin un iPhone):
- que iOS elija la imagen de cada modelo;
- que la transición a la primera pintura no parpadee;
- que iOS lea las pantallas con la meta `apple-mobile-web-app-capable`; si sigue negro, revisar primero esa meta en el `<head>`;
- que, con la precarga, el arranque en frío no muestre ni negro ni errores, también sin red (la página offline).

iOS guarda el splash al instalar: para verlo hay que borrar la PWA y volver a añadirla a la pantalla de inicio.

**Precarga de navegación (cambia R5).** Las pantallas de arranque quitan el negro, pero detrás queda la espera del servidor. El gestor le preguntó a Alejandro: «Las pantallas de arranque ya quitan la pantalla negra. Detrás quedan ~1-3 s de espera del servidor… ¿Agregamos algo más en este mismo PR para acortar esa espera?». Las opciones eran «Precarga en el SW (Recomendado)», «Solo las pantallas» y «Precarga y mantener caliente». Respondió, literal: «Precarga en el SW (Recomendado)».

- **Qué gana.** Sin precarga, en una apertura en frío iOS despierta el service worker y solo entonces sale la petición. Con ella, la petición sale mientras el service worker arranca.
- **Cómo se activa.** En `activate`, `self.registration.navigationPreload.enable()`, solo si existe. Un rechazo no detiene la activación.
- **Qué responde.** Toda navegación GET del mismo origen se responde con `event.preloadResponse` o, si no hay, con `fetch(request)`, tal cual (R4). Sin red, la página offline, como antes.
- **Las rutas excluidas (R3).** También se responden con la precarga, pero sin página offline ni Cache Storage. Si el service worker no llamara a `respondWith`, el navegador descartaría la precarga y pediría la URL otra vez. `/auth/confirm` canjearía dos veces su código PKCE, y `/invitacion` usaría dos veces su token. Así sigue habiendo una sola petición. Sin red, la página de error genérica del navegador, nunca «Sin conexión». En Chromium el código cambia de `ERR_INTERNET_DISCONNECTED` a `ERR_FAILED`, porque ahora rechaza la respuesta del service worker; en iOS puede verse distinto [V].
- **La cabecera `Service-Worker-Navigation-Preload: true`.** La precarga la lleva. Ni el proxy (`src/proxy.ts`, `lib/supabase/proxy.ts`), ni `next.config.ts`, ni el servidor de Next la leen: la respuesta es la misma con o sin ella, y la sesión se verifica igual.
- **Lo que no cambia.**
  - R2: lo que no es una navegación GET del mismo origen sigue sin respuesta del service worker.
  - Nada privado se guarda: la única escritura sigue siendo `offline.html` (R4, FR-039).
  - La página offline, la versión de la caché y la actualización y el registro del PR 204.
- **Pruebas.** `tests/sw.test.ts`, «precarga de navegación (R5, enmienda 2)»:
  - con soporte, se habilita; sin soporte o con rechazo, la activación termina igual;
  - las navegaciones usan `preloadResponse` sin una segunda petición ni escrituras;
  - las rutas excluidas también la usan, y nunca reciben la página offline;
  - sin red, la página offline;
  - R2 se mantiene.

  Las cinco nuevas, y la de exclusiones reescrita, fallan con el `sw.js` de `b192acd5`.
- **R7 en las pruebas (gate del PR 215).** El `use` de `playwright.config.ts` solo llega al contexto del fixture `page`/`context` de Playwright. Los 42 `browser.newContext()` hechos a mano (`signedContext` y las pruebas que crean el suyo) no lo heredaban, y el service worker se registraba en ellos desde el PR 204. Con la precarga, `page.route` sobre una navegación terminó en `ERR_ABORTED` (a11y-session, «cada ruta con su esqueleto o ninguno…»). Playwright no garantiza interceptar con un service worker activo y recomienda `serviceWorkers: "block"`. Cada contexto hecho a mano lo declara ahora; solo los casos de la PWA lo permiten. `tests/pwa.test.ts` lo comprueba. Fuera de Playwright no hay intercepción: no cambia nada que vea un usuario.
- **Descartadas en esta enmienda.** Un `loading.tsx` en la raíz que pinte el isotipo mientras el layout lee: gana poco sobre la pantalla de arranque y cambia cada carga completa. Mantener caliente la función con Vercel Schedules: Alejandro eligió solo la precarga. Quedan para después si la espera sigue molestando.

**Consecuencias.**
- §3 y §6 dejan de excluir las pantallas de arranque de iOS.
- R5 se invierte y R3 precisa qué significa excluida.
- R1, R2, R4 y R6 a R14 no cambian. Sin cambios en el manifest, la página offline ni el proxy (las `.png` ya están fuera de su matcher).
- Reversión:
  - pantallas: quitar `startupImage` del layout y la carpeta `public/pwa/splash/`;
  - precarga: **no basta con volver al `sw.js` anterior.** El estado de la precarga vive en la registración y sobrevive a las actualizaciones: un service worker que ya no use `preloadResponse` haría que cada navegación llegara dos veces al servidor. El `sw.js` de la reversión tiene que llamar a `self.registration.navigationPreload.disable()` en `activate`. Si no, la baja de §2.7 (`scripts/pwa/sw-baja.js`) quita la registración entera.
