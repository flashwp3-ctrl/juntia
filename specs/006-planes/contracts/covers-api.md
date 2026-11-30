# Contrato · Portadas · **Trasladado (P-1 d), antecedente no normativo**

> **Este contrato no forma parte de la spec 006.** Los fundadores aplazaron las
> fotos de portada el 30 nov 2026 («Sí, las dos»; spec, «Session 2026-11-30 · P-1 y
> sonda»). ADR-014 sigue aceptado, pero pendiente de implementación. Se conserva
> el diseño de las rondas de revisión (F125-2, F125-9 y F125-12), sin valor
> normativo, para la spec que retome las portadas. Lo que aquí dice «PR C» se
> refiere a ese trabajo futuro.

Aplica ADR-014 §2–§5 (opción (a) de lectura, recomendada y aceptada) y FR-060 a
FR-063. Las cifras de tamaño son `[V]` de ADR-014 §3 hasta medirlas en
`juntia-dev`. **Las políticas de Storage de este contrato son la propuesta P-1**
(reconciliación de ADR-014 §2, `plan.md`): el PR C no empieza hasta que los
fundadores la decidan. La frontera de seguridad, el ciclo de vida y el porqué de
cada paso están en research R12.

## Frontera de seguridad (F125-2)

- **La app solo publica bytes validados.** La ruta de lectura descarga cada
  variante, comprueba su `sha256` contra el registrado y vuelve a pasar la lista
  blanca de marcadores antes de responder `200`.
- **Storage niega lo demás** (propuesta P-1):
  - insertar, solo en las rutas de una fila `pending` propia de menos de 23 h,
    sin `upsert`;
  - leer, solo objetos de una portada `ready` y enlazada a una entidad que quien
    llama ve. Nadie lee directamente un objeto pendiente o desenlazado;
  - borrar, solo objetos de una portada no enlazada;
  - actualizar, nunca.
- **Residuo declarado:** una integrante que esquive la app a propósito puede
  dejar sus propios bytes sin validar legibles por su pareja **solo por la API
  directa de Storage**. La app no los sirve, y ninguna tercera persona los ve.
  Cerrarlo exige una credencial de servidor, que P-1 deja como opción (b) para los
  fundadores.

## Subida · `POST /api/covers`

Route Handler, con el tope de cuerpo de research R12.

**Entrada** (`multipart/form-data`): `entity` (`outing` o `goal`), `entity_id`,
`expected_version`, `focal_x` y `focal_y` (0–100), `full` y `thumb` (JPEG),
`idempotency_key`.

**Pasos, en este orden; si uno falla, se para y no queda nada enlazado:**

1. Sesión válida; si no, `401`.
2. **Tope de cuerpo (F125-12):**
   - sin `Content-Length`, o con más de 3,2 MB, `413` sin leer;
   - el cuerpo se lee como flujo contando bytes, y al pasar de 3,2 MB se corta y
     se responde `413`, diga lo que diga la cabecera;
   - si lo leído no coincide con la cabecera, `400`.
3. Cada variante ≤ 1,5 MB, tipo `image/jpeg` y dimensiones dentro de §3 (`full`
   ≤ 2048 px y `thumb` ≤ 640 px de lado largo), leídas del `SOF`.
4. **Lista blanca de marcadores** de ADR-014 §4 en las dos variantes: `SOI`,
   `APP0` JFIF sin miniatura, `DQT`, `DHT`, `DRI`, `SOF0` o `SOF2` (8 bits, 1 o 3
   componentes), `SOS` con sus datos y `RST0`–`RST7`, `EOI` sin bytes después.
   Cualquier otro marcador → `422` `coverMetadataRejected`. No se intenta limpiar.
   Se calculan el `sha256` y los bytes de cada variante.
5. `begin_cover(clave_begin, entity, entity_id, expected_version, sha256 y bytes
   de cada variante)`. Bajo bloqueo, comprueba la autorización y, si es un plan,
   que esté `active`. Crea la fila `pending` con la entidad destino y devuelve
   `cover_id` y las dos rutas. La misma clave devuelve el mismo `cover_id`.
6. Sube `full.jpg` y `thumb.jpg` con la sesión de quien llama, sin `upsert`. Un
   conflicto porque el objeto ya existe (un reintento) cuenta como «ya está».
7. `attach_cover(clave_attach, cover_id, expected_version)`. Bloquea ámbito →
   entidad → portada y comprueba, en este orden:
   1. la fila sigue `pending`, es de quien llama y tiene menos de 23 h;
   2. la autorización vigente: dueña, o integrante activa de la pareja **ahora**;
   3. la entidad es la de la fila y, si es un plan, sigue `active`;
   4. `expected_version`;
   5. los dos objetos existen en `storage.objects` con el tamaño registrado y
      `image/jpeg`.

   Si todo pasa: `ready`, enlaza, sube la versión de la entidad y desenlaza la
   anterior. Si algo falla, no cambia nada.
8. Después del commit, borra el prefijo de la anterior con la API de Storage. Si
   falla, queda huérfano para el barrido.

**Salida:** `200` con `{ cover_id }`; `409` `versionConflict`; `409`
`outingClosed`; `409` `coverIncomplete` (falta una variante; el cliente reintenta
la que falta); `403` `notAuthorized` (se perdió la membresía); `404` si la entidad
no existe o no es visible; `413`, `400` y `422` según los pasos 2 a 4.

**Quitar la foto:** `remove_cover` desenlaza (idempotente y con versión) y,
después del commit, borra el prefijo. **Eliminar un plan** desenlaza en la misma
transacción de `delete_outing`.

## Ciclo de vida (F125-9)

| Situación | Qué pasa |
| --- | --- |
| Una variante subida y la otra no | la fila sigue `pending`; `attach_cover` da `coverIncomplete`; el cliente reintenta solo la que falta. Nunca hay una portada parcial en `ready` |
| Respuesta perdida después de subir las dos y de `attach_cover` | la misma `clave_attach` devuelve el resultado guardado |
| Respuesta perdida antes de `attach_cover` | la misma `clave_begin` devuelve el mismo `cover_id`; la subida da «ya está»; se llama a `attach_cover` |
| El plan se cierra entre `begin_cover` y `attach_cover` | `attach_cover` da `outingClosed`; la fila queda `pending` y la recoge el barrido |
| Dos reemplazos simultáneos | gana el primero en `attach_cover`; el segundo da `versionConflict`, y su fila queda huérfana |
| Barrido concurrente con un enlace | el barrido toma las filas con `for update skip locked` y solo borra las `pending` de más de 24 h y las `ready` sin enlace; `attach_cover` solo acepta las de menos de 23 h; la FK `on delete restrict` impide borrar una enlazada |
| Se pierde la membresía entre la validación y la publicación | `attach_cover` da `notAuthorized`; los objetos quedan huérfanos, y ni la ruta ni Storage los sirven |

## Lectura · `GET /api/covers/{cover_id}/{full|thumb}`

En **cada** petición (ADR-014 §2):

1. Lee la sesión; sin sesión, `401`.
2. Consulta, con la sesión de quien pide, que la portada está `ready` y enlazada a
   un plan o una meta que esa persona ve. Si no, `404`, sin distinguir entre «no
   existe», «no es tuya» y «ya no está enlazada».
3. Si `If-None-Match` coincide con el `sha256` registrado de la variante, `304`
   sin descargar de Storage.
4. Si no, descarga de Storage con la sesión de quien pide, comprueba el `sha256`
   y la lista blanca y responde `200` con `Content-Type: image/jpeg`,
   `Cache-Control: private, no-cache` y `ETag` = `sha256`. Si no cuadra, `404`,
   sin servir nada.

La imagen se pinta con `unoptimized` (sin la optimización de Vercel, ADR-014 §6).
`thumb` en listas y tarjetas; `full` en el detalle y en la meta inmersiva.

## Lo que se prueba

| Caso | Capa | Fuente |
| --- | --- | --- |
| Políticas de `storage.objects` con tres cuentas: insertar solo en una `pending` propia; ninguna lectura directa de objetos pendientes o desenlazados; no borrar ni sustituir objetos enlazados; no actualizar | pgTAP | ADR-014 V1; P-1 |
| Ruta de lectura con tres cuentas; `404` en la petición siguiente a desenlazar o eliminar el plan; `304` sin descarga; `404` si los bytes almacenados no tienen el `sha256` registrado o no pasan la lista blanca (subida directa simulada) | integración | ADR-014 V2; US-6, escenario 2; F125-2 |
| Rechazo de `APP1` con GPS, `APP2`, `COM`, `APP0` con miniatura, bytes tras `EOI` y `SOF` distinto de 0 y 2 | dominio (el validador es puro) e integración (Route Handler y ruta de lectura) | ADR-014 V4 |
| Tope de cuerpo: sin cabecera, cabecera mayor que el tope, cabecera menor que el cuerpo real y cuerpo truncado | integración | F125-12 |
| Las siete situaciones del ciclo de vida | integración (`covers.test.ts`, `outings-races.test.ts`) | F125-9 |
| Reemplazo seguido de barrido; variante borrada a mano | integración y salida del script | ADR-014 V5 |
| Matriz de navegadores y fotos reales de iPhone | manual, con registro de segmentos | ADR-014 V3 |
| Plan cerrado: cambiar o quitar la foto se rechaza | pgTAP y componentes | FR-043; US-5, escenario 3 |
