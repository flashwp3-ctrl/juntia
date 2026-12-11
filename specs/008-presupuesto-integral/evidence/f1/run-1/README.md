# T019 · corrida 1 · detenida por decisión de los fundadores, sin análisis

**Detenida por decisión de los fundadores, sin análisis; no es pasa ni falla; F-1 temporal diferida (decisión 34.27, en
registro).** La decisión la tomó Alejandro el 11 de diciembre de 2026 y la transmitió el gestor: F-1 temporal se difiere
al checklist de apertura pública, y el resto de la 008 deja de depender de las 20.000 medidas. **Nadie abrió ni analizó
el CSV**: `raw.csv` se conserva tal como lo escribió el script.

## La corrida

- **Semillas**: C = 540519164 y V = 599501232, las del primer intento, reutilizadas por decisión del gestor (anotado en
  el PR antes de lanzar). Protocolo íntegro: 8.000 medidas en caliente en C y 12.000 en V, 400 de calentamiento, solo en
  caliente (34.25).
- **P8**: saldo de Disk IO de `juntia-dev` 99 % («Disk IO balance», Observability › Overview, últimas 24 h, ventana que
  termina a las 04:19 UTC del 11 de diciembre de 2026). Lo leyó de nuevo el gestor en el panel, con la sesión iniciada
  por Alejandro y en su presencia, antes de lanzar.
- **HEAD** `67bdfbd`; árbol limpio.
- **Inicio**: 04:19:34 UTC del 11 de diciembre de 2026 (huella de inicio). La medida empezó a las 04:19:38.
- **Preflight** (el mismo validador y la misma versión del criterio que T018, 34.26): cero bloqueantes. Los mismos cuatro
  diagnósticos que la revalidación 6: L2 Δ178 frente a Δ179, L2 885 frente a 1.600 planes, L2 plan 32 con otra forma, L4
  1.665 frente a 2.809 planes.
- **Detención**: archivo `STOP` en esta carpeta, a las **05:05:34 UTC**. El script lo comprueba antes de cada medida y
  aborta con el criterio 2 (`result.json`, `outcome: anulada`, `who: script`). Su texto genérico («aviso de Disk IO o
  CPU, o lo pidió una persona») se precisa aquí: **la pidieron los fundadores**, por medio del gestor, y la ejecutó esta
  sesión del agente. No se tocó nada más en `juntia-dev`.
- **Hasta dónde llegó**: 8.980 de 20.000 medidas. El bloque C completo (8.000) y 980 del bloque V. Último progreso a las
  05:05:34 (`progress.log`).

## Huellas

| Momento | A (identidad) | B (entorno estadístico) |
|---|---|---|
| Inicio (`huella-inicio/`) | `2d3cf2185695…` | `727b3fd54100…` |
| Estructura y antes de muestrear (`run.json`) | `2d3cf2185695…` | `727b3fd54100…` |
| Fin del bloque C, 04:59:08 (`run.json`) | `2d3cf2185695…` | `727b3fd54100…` |
| Al detenerla (`huella-fin/`) | `2d3cf2185695…` | `727b3fd54100…` |

Completas: A `2d3cf2185695223cd67236f7b4e27ef15c17ab65fcecc846af1492ed4e17389b` y B
`727b3fd5410018e18ad940f53487e66bc0703bbb0410e01aad59299a21064578`. Son las mismas que en la revalidación 6: ningún
cambio del candidato ni del entorno estadístico durante la corrida.

## Archivos

`run.json`, `result.json`, `progress.log`, `STOP`, `structure.json`, `huella-inicio/`, `huella-fin/`, `raw.csv` (sin
abrir), y `planes/` y `resultados/` del preflight, comprimidos con gzip. Solo identificadores ficticios de DS-9; sin
credenciales ni datos reales.
