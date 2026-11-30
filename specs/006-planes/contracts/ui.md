# Contrato · Interfaz de Planes (PR B y PR C)

Las pantallas salen de los comps aprobados (decisión 27.5;
`design-comps.md`): «10a Planes 06-1-06-4» y «10b Planes 06-5-06-9». Si un comp y la
spec no coinciden, manda la spec. Las `[P]` de pantalla se aprueban viendo la
pantalla construida en el PR que la trae (FR-072; maestro §15.9).

## Rutas

| Ruta | Pantalla | Comp | PR |
| --- | --- | --- | --- |
| `/actividad` | segmentado «Movimientos · Planes»; Movimientos es lo de hoy | 06·1 | B |
| `/actividad/planes` | lista de activos e «Histórico»; en Yo, personales y «De la pareja» aparte, sin un total común; en Nosotros, solo los de la pareja (FR-041) | 06·1, 06·6 | B |
| `/actividad/planes/[id]` | detalle | 06·3, 06·3h, 06·9 | B |
| hoja o modal sobre el detalle | crear y editar | 06·2 | B (foto en C) |
| hoja o modal sobre el detalle | añadir gastos | 06·4 | B |
| hoja de Anotar | fila «Plan» bajo la rejilla de 4 × 3 | 06·5 | B |
| hoja de Editar gasto | campo «Plan» | 06·5 | B |
| fila de Actividad | etiqueta del plan, sin cambiar la altura a 390 `[P]` | 06·5 | B |
| Inicio | tarjeta del plan activo | **sin comp** | ver D1 en `plan.md` |
| diálogos | eliminar y cerrar | 06·8 | B |
| foto de portada | elegir, reencuadrar, cambiar y quitar | 06·7 | C |

Escritorio: el mismo segmento dentro de Actividad, con el rail de 76 px desde 1024 y
el sidebar de 248 px desde 1280; sin destino nuevo (Q3; §15.3).

## Componentes

- **Se reutilizan:** `ExpenseRow`, `CategoryIcon`, `AppIcon` (Phosphor),
  `BottomSheet`, `Modal`, la presentación de `BudgetIndicator` (con
  `budgetState`/`displayedPercent` del dominio, sin leer `budgets`) y la lectura
  pagó/corresponde de `SharedBalance`, sin su texto de deuda.
- **Nuevos, en `src/features/outings`:** `OutingCard` (portada o fallback de
  `GoalCard` `[A]`, con tinte, inicial en serif e ícono por `outing_type` `[P]`),
  `OutingHero`, `OutingBudget`, `OutingCategories` (máximo seis y «Ver todas»),
  `OutingPayers` (solo en compartidos), `OwnPrivateLine` («Solo tú lo ves»),
  `OutingPicker` (Anotar y Editar), `OutingExpensePicker` (añadir gastos) y
  `CoverPicker` (PR C).

## Reglas de copy (FR-070)

Todo en `src/lib/copy/es.ts`, bajo `copy.outings`. Sin «Total gastado», «te
alcanza», «puedes gastar», «debe» ni «le debe» (GLOSSARY §9; DEC-R17; Q10).

| Contexto | Texto |
| --- | --- |
| Héroe compartido / privado | «Gastaron en {plan}» / «Gastaste en {plan}» |
| Presupuesto | «Quedan ${x}», «Cerca del límite», «Se pasaron por ${x}» |
| Quién pagó | «Pagó», «Le corresponde», «Diferencia en este plan», «Ver el balance de la pareja» |
| Meta | «Pagado con la meta {meta}» (línea de Quién pagó); «Pagado con una meta» (fila) |
| Privados propios | «Tus gastos privados en este plan · ${x} · Solo tú lo ves» |
| Plan cerrado | «{plan} está cerrado. Reábrelo para cambiarlo» · «Reábrelo para eliminarlo» · «{plan} está cerrado. Reábrelo para quitar este gasto» · «{plan} está cerrado. Reábrelo para mover este gasto» |
| Eliminar | «¿Eliminar {plan}? Los {n} gastos seguirán en Actividad, sin plan. La foto se borra.», con `n` de `outing_delete_preview` |
| Cerrar | el texto de 06·8 |
| Anotar | sugerencia sin seleccionar («¿Es de {plan}?»); aviso al cambiar de contexto «{plan} es de la pareja; este gasto ya no lleva plan» (FR-051) |
| Foto | «La foto no se incluye en la exportación. Guardamos una copia sin ubicación ni datos de la cámara.» |
| Vacío | «Agrupa los gastos de un viaje o una salida. Siguen contando igual en Yo y Nosotros.» |

## Selector en Anotar (Q18; FR-050)

- Fila opcional y cerrada por defecto, «Plan · Sin plan». Nunca preselecciona.
- **Sugerencia:** un plan activo, compatible con el contexto, cuyas fechas incluyen
  hoy. Si solo tiene inicio, hoy ≥ inicio; si solo tiene fin, hoy ≤ fin; sin fechas,
  no se sugiere. Si hay varios, el de inicio más reciente y, si empatan, el creado
  más tarde (decisión del plan).
- La lista: planes **activos** y compatibles; «Crear plan» al final. Un plan
  cerrado nunca aparece (Q12).
- Sin planes activos compatibles, la fila queda mínima, como en 06·5 `[P]`.
- **Sin cambio en el recorrido habitual:** guardar sin tocar la fila es el flujo de
  hoy, con las funciones de P0 (US-12; SC-003).

## Estados que se construyen y se prueban (FR-071)

Vacío, carga (skeleton sin saltos), error de red, sin presupuesto, cerca,
excedido, cerrado, sin foto, con foto (PR C), 200 gastos, nombre de 60
caracteres, texto al 200 %, movimiento reducido, claro y oscuro, a 360, 390, 430,
1024 y 1440 sin scroll horizontal (SC-007).

## Accesibilidad y motion

WCAG AA. El estado del presupuesto se dice con texto y forma, nunca solo con color
(US-2, escenario 2). La línea de privados propios lleva su texto, no solo un
ícono. Las transiciones de portada reutilizan `goal-photo-{id}` en metas y un
nombre equivalente en planes (`outing-photo-{id}`), con el movimiento reducido de
`docs/design/MOTION_SYSTEM.md`.
