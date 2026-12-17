# Botones de los vacíos (16 de diciembre de 2026)

Pedido de Alejandro, literal: «en el screen ese boton no es consistente todos los otros son verdes revisa y notodos tienes el mismo tamaño estamos usando el design system?». Su captura: Actividad › Planes vacío, «Todavía no hay planes», en escritorio y en oscuro. «+ Crear plan» era una píldora oscura y pequeña.

## Lo que dice el sistema

- **Variante.** `COMPONENT_SPECIFICATIONS.md`, «Button»: `primary` es el bosque lleno, «una sola por vista». La regla general de los vacíos (fundadores, 16 de diciembre de 2026, «Inclúyelos también»; `specs/011-flujo-liquidez/comps/README.md`) es la ficha de 88, sin tarjeta, y **una acción primaria**.
- **El verde.** Lo que la spec de Planes excluye es el verde **de ahorro** (`finance.saving`, el verde de texto de aportes y metas; `specs/006-planes/design-prompt.md`: «no lo pintes con el verde de ahorro»). El botón primario usa `action.primary`, el verde de marca, que es otro token. Ninguna regla aparta a Planes del botón primario.
- **Tamaños.** `sm` mide 36 px, `md` 44 y `lg` de 52 a 56. El 16 de diciembre, el sistema no decía qué tamaño iba en cada contexto. **Ahora lo dice:** el 17 de diciembre de 2026, Alejandro eligió entre opciones del gestor `md` (44 px) para la acción principal de todo estado vacío y `lg` (52 px) para el botón principal del pie fijo de toda hoja. Está escrito en `COMPONENT_SPECIFICATIONS.md`, «Button», «Tamaño por contexto».

## Inventario de las acciones de los vacíos de primer uso

| Vacío | Componente | Variante | Tamaño (alto) |
| --- | --- | --- | --- |
| Inicio (Yo) | `AnnotateFirst` → `Button` | primary | md (44) |
| Inicio (Nosotros) | `AnnotateFirst` | primary | md (44) |
| Actividad (Yo y Nosotros) | `AnnotateFirst` | primary | md (44) |
| Balance | `AnnotateFirst` | primary | md (44) |
| Flujo (#208) | `Button` | primary | md (44) |
| Patrimonio | `Button` | primary (más una `secondary` en Yo) | md (44) |
| Créditos | `Link` con `linkStyles.primary` | aspecto primary | 44 |
| Distribución, sin distribución | `Link` con `linkStyles.primary` | aspecto primary | 44 |
| Proyecciones, la base | `Link` con `linkStyles.primary` y `linkStyles.secondary` | primary | 44 |
| Metas (#208), antes | `Button` | primary | **lg (52)** |
| Metas, después | `Button` | primary | md (44) |
| Recurrentes, antes | `Link` con clases a mano | aspecto primary | **lg (52)**, a lo ancho hasta 320 |
| Recurrentes, después | `Link` con `linkStyles.primary` | aspecto primary | md (44), a lo ancho hasta 320 |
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
- **Tamaño de los vacíos (17 dic):** `md` en todos. Metas pasa de `lg` a `md`. Recurrentes deja sus clases a mano y usa `linkStyles.primary` (44 px). Ese enlace también está al pie de su lista, que pasa de 52 a 44 px.
- **Tamaño del pie de las hojas (17 dic):** el botón principal de cada `SheetDock` y `SheetActions` va en `lg`. Cambian 27 pies, en 10 archivos: 20 primarios y 7 `danger` de confirmaciones de borrar o archivar. En las filas de escritorio (desde `sm`), donde Cancelar en `ghost` (44) queda junto al principal (52), las acciones se centran en vertical: `sm:items-center` en `SheetActions` y en las tres filas a mano de patrimonio y crédito.
- **Prueba:** `src/components/shell/empty-state-actions.test.tsx` lee los 11 vacíos de primer uso: los `ExitState` y `DistributionState` cuyo título sale de una clave `empty`. Fija que su primera acción es el primario del sistema (`AnnotateFirst`, un `Button` sin variante o un `Link` con `linkStyles.primary`) y nunca un `<button>` a mano. También fija la lista de archivos, para que un vacío nuevo entre en la regla. Excepción con nombre: «más allá del horizonte». También fija `md` (ningún `size` sm ni lg, `AnnotateFirst` sin tamaño y `linkStyles.primary` con `min-h-11`) y que Recurrentes use `linkStyles.primary` sin clases a mano. `outings-list.test.tsx` fija el primario de 44 px en Planes vacío. `sheet-anatomy.test.tsx` fija `lg` en el principal de cada pie de las hojas de `FORM_SHEETS` y de `lifecycle.tsx`; la excepción con nombre es el selector de tipo de ajuste de Proyecciones, cuyo pie solo trae Cancelar. Todas fallan con `3aa0f5ed`.

## Capturas

`planes-vacio-{390,1440}-{dark,light}-{antes,despues}.png`: 390 en WebKit y 1440 en Chromium, con un arnés que monta la lista de Planes vacía. Antes: la píldora oscura de 40 × 110 px. Después: el primario de 44 × 113 px.

### El pie en `lg` a 375 × 667

`hoja-{patrimonio,goal,budget}-375x667-{texto200,teclado}-{antes,despues}.png`: WebKit, con un arnés que monta las hojas reales. Metas y presupuesto ya iban en `lg` y sirven de referencia; patrimonio pasa de 44 a 52 px.

- **Texto al 200 %, como `largeText`:**
  - ningún botón del pie corta su texto y no hay scroll horizontal;
  - el pie vuelve al flujo, como manda `SHEET_DOCK` con el texto ampliado (M4 del #207), así que no tapa nada;
  - la captura es al final del área desplazada.
- **Teclado abierto:**
  - simulado con un `visualViewport` de 667 − 336 px, que es la geometría de `keyboard-geometry.ts`;
  - se enfoca el último campo y se mide tres veces por hoja;
  - con `lg`, el último campo de patrimonio («Nota») queda 24 px por encima del pie, y el pie, dentro de lo visible;
  - el pie crece de 128 a 136 px.
- **Una medición rara:** en una de las tres corridas «antes» de Metas, una hoja que este cambio no toca, el campo quedó debajo del pie. Es el tiempo del arnés: la revelación corre al terminar la interpolación de alto.
- **Pendiente:** no hay iPhone, así que nada de esto queda verificado en iOS.
