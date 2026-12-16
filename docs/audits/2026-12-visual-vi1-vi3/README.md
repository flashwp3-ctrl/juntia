# VI1–VI3: capturas de antes y después (16 de diciembre de 2026)

Corrección de los tres hallazgos MOLESTA de la pasada visual de la auditoría UX (decisión 51). Los fundadores decidieron corregirlos ya: «ya», 16 de diciembre de 2026.

- **`antes/`**: las capturas de la pasada visual, tomadas sobre `e2e268a4`, la misma base de esta rama.
- **`despues/`**: las capturas de esta rama, con el mismo arnés local de la auditoría. El arnés no está commiteado; sus datos son ficticios («Ana» y «Beto»).
- **Viewports y navegadores**: 390×844 en WebKit, emulando un teléfono; 1440×900 y 1280×800 en Chromium. Todas en claro y en oscuro.
- **Nombres**: `{vista}-{ancho}-{tema}.png`. Las vistas son estas:
  - `inicio-nos-sinmetas`: Inicio de Nosotros sin metas (VI1).
  - `inicio-nos-vacio`: Inicio de Nosotros con el mes vacío (VI1).
  - `detalle-nos`: Actividad de Nosotros con el detalle abierto (VI2).
  - `detalle-nos-variantes`: la misma vista con un gasto movido desde Yo, uno PENDIENTE, una liquidación anulada y un aporte (VI2).
  - `balance-vacio`: Balance sin ningún gasto compartido (VI3).
- **`-200`**: letra al 200 %, con la raíz a 32 px, en 1440. A ese tamaño Actividad va en una sola columna y la tabla no se monta (PR #117, defecto A).
- **Artefactos del arnés, no hallazgos**: «Aporte a» sin nombre, porque al fixture le falta `goalName`; la barra de pestañas a mitad de página en las capturas de 390 de página completa, porque es `fixed`; el indicador «N» del servidor de desarrollo.

## Los tres vacíos añadidos

Los fundadores decidieron incluir también los tres vacíos que la primera versión de este PR dejó fuera: «Inclúyelos también», 16 de diciembre de 2026.

- **`antes/`**: estas capturas se tomaron sobre `e7848b00`, la primera versión del PR, que no toca estas vistas.
- **`despues/`**: las capturas de esta versión, con el mismo arnés.
- **Viewports y navegadores**: 390 en WebKit y 1440 en Chromium, en claro y en oscuro.
- **Vistas**:
  - `flujo-vacio`: Flujo de Yo con el mes vacío. Tiene la ficha de 88, una sola acción primaria y la recurrencia como enlace de texto, sin la tarjeta contenedora.
  - `planes-vacio`: la lista de Planes vacía. La ficha lleva `bookmark-simple`, el ícono genérico de plan.
  - `actividad-yo-vacio` y `actividad-nos-vacio`: Actividad con el mes vacío. A 1440 ya no aparece el panel «Elige un movimiento» y el vacío usa todo el ancho.
- **Artefacto del arnés, no un hallazgo**: en `planes-vacio`, la pestaña marcada es «Movimientos» antes y después, porque el arnés monta la lista de Planes sin su ruta.
