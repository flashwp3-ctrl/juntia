# Botones de los vacíos (16 de diciembre de 2026)

Pedido de Alejandro, literal: «en el screen ese boton no es consistente todos los otros son verdes revisa y notodos tienes el mismo tamaño estamos usando el design system?». Su captura: Actividad › Planes vacío, «Todavía no hay planes», en escritorio y en oscuro. «+ Crear plan» era una píldora oscura y pequeña.

## Lo que dice el sistema

- **Variante.** `COMPONENT_SPECIFICATIONS.md`, «Button»: `primary` es el bosque lleno, «una sola por vista». La regla general de los vacíos (fundadores, 16 de diciembre de 2026, «Inclúyelos también»; `specs/011-flujo-liquidez/comps/README.md`) es la ficha de 88, sin tarjeta, y **una acción primaria**.
- **El verde.** Lo que la spec de Planes excluye es el verde **de ahorro** (`finance.saving`, el verde de texto de aportes y metas; `specs/006-planes/design-prompt.md`: «no lo pintes con el verde de ahorro»). El botón primario usa `action.primary`, el verde de marca, que es otro token. Ninguna regla aparta a Planes del botón primario.
- **Tamaños.** `sm` mide 36 px, `md` 44 y `lg` de 52 a 56. **El sistema no dice qué tamaño corresponde a qué contexto.**

## Inventario de las acciones de los vacíos de primer uso

| Vacío | Componente | Variante | Tamaño (alto) |
| --- | --- | --- | --- |
| Inicio (Yo) | `AnnotateFirst` → `Button` | primary | md (44) |
| Inicio (Nosotros) | `AnnotateFirst` | primary | md (44) |
| Actividad (Yo y Nosotros) | `AnnotateFirst` | primary | md (44) |
| Balance | `AnnotateFirst` | primary | md (44) |
| Flujo (#208) | `Button` | primary | md (44) |
| Patrimonio | `Button` | primary (más una `secondary` en Yo) | md (44) |
| Créditos | `Link` con `linkStyles.primary` (a mano) | aspecto primary | 44 |
| Distribución, sin distribución | `Link` con `linkStyles.primary` (a mano) | aspecto primary | 44 |
| Proyecciones, la base | `Link` primary y `Link` secondary (a mano) | primary | 44 |
| Metas (#208) | `Button` | primary | **lg (52)** |
| Recurrentes | `Link` con clase a mano | aspecto primary | **lg (52)**, a lo ancho hasta 320 |
| **Planes (#208), antes** | **`<button>` a mano** (`bg-sunken`, `rounded-full`) | **ninguna del sistema** | **40** |
| **Planes, después** | `Button` | primary | md (44) |

No entran en la regla, a propósito, y no cambian:
- **Plan sin presupuestos:** `ghost`. Es una fila dentro de Plan, no un vacío de pantalla, y está escrito como «una acción secundaria» (DEC-R01: el presupuesto es opcional).
- **Distribución, «más allá del horizonte»:** un enlace `secondary` que lleva al último mes. Es navegación, no un primer uso.
- **Actividad, «Sin resultados»:** `secondary`, «Limpiar filtros».
- **La cabecera de sección de Planes** (lista con planes): la píldora del comp 06·1. Es una acción de sección, no la del vacío.

Las hojas con formulario, como contexto: 29 acciones de envío primarias, 13 en `lg` y 16 en `md`. También ahí el tamaño varía, y tampoco lo fija el sistema.

## El cambio

- **Planes vacío:** pasa a `Button` primary `md`, como Flujo, su vecino del #208, y como los vacíos de Anotar.
- **Tamaño, pendiente de los fundadores:** queda igual en Metas (`lg`), Recurrentes (`lg`) y en los demás (`md`). Opciones:
  - (a) `md` en todos los vacíos (cambian Metas y Recurrentes);
  - (b) `lg` en todos (cambian ocho);
  - (c) dejarlo como está.
- **Prueba:** `src/components/shell/empty-state-actions.test.tsx` lee los 11 vacíos de primer uso: los `ExitState` y `DistributionState` cuyo título sale de una clave `empty`. Fija que su primera acción es el primario del sistema (`AnnotateFirst`, un `Button` sin variante o un `Link` con `linkStyles.primary`) y nunca un `<button>` a mano. También fija la lista de archivos, para que un vacío nuevo entre en la regla. Excepción con nombre: «más allá del horizonte». `outings-list.test.tsx` fija el primario de 44 px en Planes vacío. Las dos fallan con `3aa0f5ed`.

## Capturas

`planes-vacio-{390,1440}-{dark,light}-{antes,despues}.png`: 390 en WebKit y 1440 en Chromium, con un arnés que monta la lista de Planes vacía. Antes: la píldora oscura de 40 × 110 px. Después: el primario de 44 × 113 px.
