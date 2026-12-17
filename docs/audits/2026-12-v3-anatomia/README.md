# Anatomía de las hojas con formulario: antes y después (PR 2 de anatomía)

Decisión de los fundadores del 16 de diciembre de 2026 (maestro §15.10, decisión 52; `docs/design/COMPONENT_SPECIFICATIONS.md` §BottomSheet). Alejandro, literal: «voy con lo q me recomiendas».

## Cómo se tomaron

- Arnés local de Vite que monta las hojas reales: Nueva meta, Presupuesto y Agregar a Patrimonio (con las acciones del servidor simuladas). Chromium de Playwright con `deviceScaleFactor` 2 y toque. «Antes» es `dd62fd79` (main antes de este PR) y «después», esta rama.
- Tamaños:
  - `440x956`: iPhone grande, con 34 px de área segura (franja roja).
  - `375x667`: iPhone SE, con 34 px de área segura. Es el caso más exigente, aunque el SE real no tiene área segura inferior.
  - `440x830-safari`: el alto que queda con la barra inferior de Safari visible, sin área segura.
- «teclado»: se enfoca el primer campo y `visualViewport` baja 336 px, simulado (la banda gris oscura).
- Las capturas muestran la hoja recién abierta, sin desplazar. La pregunta es si se ve la acción principal.

## Resultado

| Hoja | Tamaño | Sin teclado, antes → después | Con teclado, antes → después |
| --- | --- | --- | --- |
| Nueva meta | 440×956 | visible → visible | **oculta** (128 px debajo del teclado) → visible |
| Nueva meta | 375×667 | **oculta** → visible | **oculta** → visible |
| Nueva meta | 440×830 con barra | visible → visible | **oculta** → visible |
| Presupuesto | 440×956 | visible → visible | **oculta** → visible |
| Presupuesto | 375×667 | **oculta** → visible | **oculta** → visible |
| Presupuesto | 440×830 con barra | visible → visible | **oculta** → visible |
| Patrimonio | 440×956 | **oculta** → visible | **oculta** → visible |
| Patrimonio | 375×667 | **oculta** → visible | **oculta** → visible |
| Patrimonio | 440×830 con barra | **oculta** → visible | **oculta** → visible |

- **Antes**, la acción principal quedaba fuera de la vista en 13 de los 18 casos. **Después**, se ve en los 18.
- La × está en el encabezado en todos los casos de «después». En Patrimonio, «antes» no tenía ×: tenía un «Cerrar» al final.

## Lo que esto no verifica

- Ningún iPhone real. El teclado y la barra de Safari se simulan.
- En la variante con barra, solo se reduce el alto de la ventana. Que Safari reporte su barra en `visualViewport` está por verificar en iOS [V].

## Comprobación en iPhone (pendiente; nada de esto se ha verificado en iOS)

Hacerla en la PWA instalada y en Safari con la barra visible, con un iPhone con área segura y, si se puede, un SE:

1. Nueva meta, Presupuesto, Agregar a Patrimonio, Registrar liquidación y Nueva recurrente: al abrir, el botón principal se ve abajo, sin desplazar, con aire sobre el indicador de inicio.
2. Con el teclado abierto en el primer campo, el botón principal queda justo encima del teclado y no detrás de él. Desplazar el formulario no lo mueve.
3. **[V] J, la barra de Safari:** en Safari, no en la PWA, y con la barra inferior visible, el pie queda encima de la barra, no detrás. Repetir después de que la barra se oculte y vuelva a aparecer al desplazar.
4. La × del encabezado mide 44 × 44 al tacto y no se confunde con el asa.
5. Escribir algo y cerrar por cada vía (la ×, el scrim y, con teclado físico, Escape): cada una pregunta «¿Descartar los cambios?». «Seguir editando» conserva lo escrito y «Descartar» cierra. El arrastre hacia abajo solo existe en Anotar, que confirma por su cuenta.
6. Sin escribir nada, esas vías cierran sin preguntar. Después de guardar con éxito, la hoja se cierra sola, sin preguntar.
7. El aviso o el resumen que va encima del botón (por ejemplo, el de «resultado desconocido») se lee completo y no tapa el último campo.
8. Con el texto del sistema agrandado (Tamaño del texto al máximo): el pie no ocupa más de la mitad de la hoja, y el contenido sigue desplazándose por encima de él.
9. «Reintentar» (flujo de caja, crédito, patrimonio y proyecciones) se toca cómodamente, con 44 px de alto. (Es la corrección K de la auditoría, de accesibilidad, aparte de la decisión 52.)
10. Desde 768 px (iPad o escritorio): Registrar liquidación y Mover, en diálogo, también preguntan antes de descartar; la × del encabezado se llama «Cerrar».
