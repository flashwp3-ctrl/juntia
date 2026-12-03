# Contrato · Interfaz de Recurrentes (PR A2, B y C)

Aplica los comps aprobados ([design-comps.md](../design-comps.md); P-1 a P-14 y
C-1 a C-8, 29.14). Este contrato no rediseña nada: dice dónde va cada comp y qué
estados se construyen. La navegación de §15.3 no cambia: Recurrentes es una ruta
hija de Plan (28.8) y la pestaña Plan no lleva recuento (C-7).

## Rutas

| Ruta | Comp | PR | Qué es |
| --- | --- | --- | --- |
| `/plan` (resumen) | 07·7 | A2 | Tarjeta «Recurrentes» con «n por confirmar · de la pareja, aparte»; solo el enlace |
| `/plan/recurrentes` | 07·1 y 07·6 | A2 (segmento «Recurrentes») y B (segmento «Calendario») | Segmentado «Calendario · Recurrentes» (P-7), con el selector Yo/Nosotros de P0 |
| `/plan/recurrentes?vista=calendario&mes=AAAA-MM` | 07·6 | B | Calendario: lista por fecha con flechas de mes en móvil; lista ancha con panel en escritorio (P-6); mes actual y siguiente por defecto |
| `/plan/recurrentes/por-confirmar` | 07·7 | B | Lista de «Por confirmar» con cursor; «Todo confirmado» sin culpa |
| `/plan/recurrentes/nueva` | 07·2 | A2 | Crear, con el aviso exacto de C-8 |
| `/plan/recurrentes/[id]` | 07·3, 07·11, 07·12 | A2 | Detalle, ciclo de vida y aporte programado |
| `/plan/recurrentes/[id]/editar` | 07·4 y 07·5 | A2 | Editar y «Cambiar frecuencia» |
| Hojas sobre la ruta actual | 07·8, 07·9, 07·10 | A2 | Confirmar, vincular, omitir y deshacer |
| `/` (Inicio) | 07·7 | B | Módulo «Por confirmar» descartable, sin importes (C-1, C-4) |
| `/actividad/[id]` | 07·13 | A2 | Enlace a la instancia solo para quien la tiene (FR-019) |
| Anotar | 07·14 | C | Fila de Atajos (P-11) |

`?vista=` y `?mes=` siguen el patrón de `plan/analisis?mes=AAAA-MM`. Una ruta de
una regla que no se ve da «No encontramos esta recurrencia» (07·7, escenario de
error), igual para lo ajeno y lo inexistente.

## Componentes

| Componente | Dónde | Notas |
| --- | --- | --- |
| `ForecastAmount` | `src/features/recurrences/` | Las tres formas de ADR-017 §2; «Importe desconocido», nunca $0 (P-5) |
| `OccurrenceRow` | ídem | Fecha, nombre, importe, estado, condición y «7 de 24»; contorno punteado para lo previsto (P-8), distinguible sin color |
| `OccurrenceStateBadge` | ídem | Prevista · Por confirmar · Confirmada · Omitida · Cancelada; nunca «pagada» |
| `ConfirmSheet` | ídem | Precedencia de 07·8: rechazo si cambió; sugerencias antes de crear; toque único solo con importe fijo (y certeza fija en ingresos); borrador con el rango como ayuda (P-13) |
| `UndoToast` | reutiliza el de Anotar (E5) | 6 s tras confirmar; nunca tras vincular (research R9) |
| `LinkSheet` | ídem | Hasta 3 sugerencias y búsqueda manual; sin vínculo automático |
| `EndPreview` | ídem | La lista exacta de lo que se cancela (FR-007, FR-076) y la vista previa de la pausa de un compromiso finito (P-9) |
| `ExpenseTotalCard` | `src/features/recurrences/calendar/` | b2: fijos y estimados por separado; rótulo y notas de P-3; ausencia sin cifra |
| `HomePendingModule` | `src/features/home/` | Solo recuentos; «Revisar» lleva a «Por confirmar»; descarte por persona y contexto, como conjunto de entradas reconocidas que el servidor devuelve y recibe opaco (research R11); reaparece ante cualquier entrada nueva |
| `PresetRow` | `src/features/expenses/` | Rellena el borrador; nunca guarda |

## Copy (FR-080)

- Todo en `src/lib/copy/es.ts`, con los nombres de `docs/GLOSSARY.md` (29.14).
- Prohibido: «pagada» de una instancia o regla; «te alcanza», «disponible»,
  «ahorro» como gasto, «Total gastado» (DEC-R17, DEC-G04); las listas de GLOSSARY
  §9 y BRAND §4. Prueba de componentes que recorre las claves nuevas.
- Un resultado desconocido nunca dice «No se guardó» (design-comps, `[V]`).

## Estados que se construyen y se prueban (FR-081; 07·15)

Vacío en Yo y en Nosotros (sin «$0»), sin pareja, carga con skeleton (CLS = 0),
error de red distinto de vacío, todo confirmado, 30 por confirmar, nombre de 60
caracteres, condición de 140, rango y desconocido, regla archivada con pendientes
(P5), reabierta por D1, cadena de P6 vista por cada persona.

## Accesibilidad y motion

WCAG AA en claro y oscuro (también el contorno punteado y el importe secundario);
texto al 200 % sin romper filas a 390; movimiento reducido; `AppIcon` con Phosphor;
sin scroll horizontal a 360, 390, 430, 1024 y 1440 (SC-008). Área nueva
`recurrentes` en `tests/a11y/route-registry.ts`.
