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
