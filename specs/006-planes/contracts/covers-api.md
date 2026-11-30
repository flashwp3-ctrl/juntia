# Contrato · Portadas (PR C)

Aplica ADR-014 §2–§5 (opción (a) de lectura, recomendada y aceptada) y FR-060 a
FR-063. Las cifras de tamaño son `[V]` de ADR-014 §3 hasta medirlas en
`juntia-dev`.

## Subida · `POST /api/covers`

Route Handler, con el tope de cuerpo propio de research R12.

**Entrada** (`multipart/form-data`): `entity` (`outing` o `goal`), `entity_id`,
`expected_version`, `focal_x` y `focal_y` (0–100), `full` y `thumb` (JPEG),
`idempotency_key`.

**Pasos, en este orden; si uno falla, se para y no queda nada enlazado:**

1. Sesión válida; si no, `401`.
2. `Content-Length` ≤ 3,2 MB antes de leer el cuerpo; si no, `413`.
3. Cada variante ≤ 1,5 MB, tipo `image/jpeg`, y dimensiones dentro de §3
   (`full` ≤ 2048 px y `thumb` ≤ 640 px de lado largo), leídas del `SOF`.
4. **Lista blanca de marcadores** de ADR-014 §4 en las dos variantes: `SOI`,
   `APP0` JFIF sin miniatura, `DQT`, `DHT`, `DRI`, `SOF0` o `SOF2` (8 bits, 1 o 3
   componentes), `SOS` con sus datos y `RST0`–`RST7`, `EOI` sin bytes después.
   Cualquier otro marcador → `422` `coverMetadataRejected`. No se intenta limpiar.
5. `begin_cover` (función): comprueba que la entidad existe, que quien llama la ve
   y puede editarla, y, si es un plan, que está `active`; crea la fila `pending` con
   sus rutas deterministas y devuelve `cover_id`.
6. Sube `full.jpg` y `thumb.jpg` bajo `u/{owner}/{cover_id}/` o
   `g/{group}/{cover_id}/` con la sesión de quien llama. Se aplica la RLS del bucket.
7. `attach_cover` (función, atómica e idempotente): marca `ready`, enlaza el
   `cover_id` a la entidad con `expected_version` y desenlaza el anterior.
8. Después del commit, borra el prefijo del anterior con la API de Storage. Si
   falla, queda huérfano para el barrido.

**Salida:** `200` con `{ cover_id }`; `409` `versionConflict`; `409`
`outingClosed`; `404` si la entidad no existe o no es visible.

**Quitar la foto:** `remove_cover` (función) desenlaza y, después del commit, borra
el prefijo. **Eliminar un plan** desenlaza en la misma transacción de
`delete_outing`.

## Lectura · `GET /api/covers/{cover_id}/{full|thumb}`

En **cada** petición (ADR-014 §2):

1. Lee la sesión; sin sesión, `401`.
2. Consulta, con la sesión de quien pide, que la portada está `ready` y enlazada a
   un plan o una meta que esa persona ve. Si no, `404`, sin distinguir entre «no
   existe», «no es tuya» y «ya no está enlazada».
3. Si `If-None-Match` coincide con el `sha256` de la variante, `304` sin descargar
   de Storage.
4. Si no, descarga de Storage con la sesión de quien pide (segunda barrera) y
   responde `200` con `Content-Type: image/jpeg`, `Cache-Control: private,
   no-cache` y `ETag` = `sha256`.

La imagen se pinta con `unoptimized` (sin la optimización de Vercel, ADR-014 §6).
`thumb` en listas y tarjetas; `full` en el detalle y en la meta inmersiva.

## Lo que se prueba

| Caso | Capa | Fuente |
| --- | --- | --- |
| Leer, crear y borrar en `storage.objects` con tres cuentas | pgTAP | ADR-014 V1 |
| Ruta de lectura con tres cuentas; `404` en la petición siguiente a desenlazar o eliminar el plan; `304` sin descarga | integración | ADR-014 V2; US-6, escenario 2 |
| Rechazo de `APP1` con GPS, `APP2`, `COM`, `APP0` con miniatura, bytes tras `EOI` y `SOF` distinto de 0 y 2 | dominio (el validador es puro) e integración (el Route Handler) | ADR-014 V4 |
| Reemplazo seguido de barrido; variante borrada a mano | integración y salida del script | ADR-014 V5 |
| Matriz de navegadores y fotos reales de iPhone | manual, con registro de segmentos | ADR-014 V3 |
| Plan cerrado: cambiar o quitar la foto se rechaza | pgTAP y componentes | FR-043; US-5, escenario 3 |
