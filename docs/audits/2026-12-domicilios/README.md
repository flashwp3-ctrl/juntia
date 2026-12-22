# Categoría «Domicilios» (21 de diciembre de 2026)

Alejandro contó que usan mucho Rappi y Didi y que quieren saber a fin de mes cuánto se va en domicilios en vez de cocinar. El gestor le preguntó: «¿Agrego la categoría «Domicilios» con esa regla antes de T092?». Respondió, literal: «sí, agrega Domicilios antes de T092».

- **La regla de uso** (`docs/GLOSSARY.md`):
  - la comida lista pedida por app va en Domicilios;
  - el mercado pedido por app va en Mercado;
  - salir a comer sigue en Restaurantes.
- **Por qué ahora:** todavía no hay datos reales, así que nadie tendrá que reclasificar gastos.
- **La decisión en el maestro:** §15.10 la numera el PR 205, no este.

## Ícono y tinte (aprobados)

Alejandro los aprobó el 21 de diciembre de 2026, tras ver las capturas. A la pregunta «¿Aprueban la moto en lavanda para Domicilios?» respondió, literal: «sí, apruebo la moto en lavanda». En el maestro es la fila 56.4 (PR 205).

![Domicilios junto a las categorías más cercanas, en claro y oscuro](propuesta-icono-y-tinte.png)

- **Ícono:** `moped` de Phosphor, la moto del domiciliario. No se confunde con el carro de Transporte ni con el tenedor de Restaurantes.
- **Tinte, «Lavanda»:** es el único violeta de la paleta.
  - Tono de 261° en claro: lejos de Restaurantes (16°) y de Transporte (36°), y a unos 40° de Servicios (221°), que además es más gris.
  - Contraste del ícono sobre su fondo: 6,1:1 en claro y 8,0:1 en oscuro, AA con margen.

| | Fondo | Ícono | Contraste |
| --- | --- | --- | --- |
| Claro | `#E6DFF0` | `#5B4683` | 6,1:1 |
| Oscuro | `#29233A` | `#C5B6E8` | 8,0:1 |

## La rejilla de Anotar

Con Domicilios hay 12 categorías de gasto y llenan las 4 × 3. «Otra», la última, vuelve a ocupar una sola casilla: antes ocupaba dos para cerrar la rejilla.

**El alto no cambia.** Medido en Chromium con Onest cargada:

| Ancho | Texto | Rejilla antes → después | Hoja antes → después | «Domicilios» |
| --- | --- | --- | --- | --- |
| 375 | 100 % | 208 → 208 px | 702 → 702 px | 51,6 px en una ficha de 78, una línea |
| 390 | 100 % | 208 → 208 px | 702 → 702 px | 51,6 px en 82, una línea |
| 1440 | 100 % | 208 → 208 px | 687,6 → 687,6 px | 51,6 px en 113, una línea |
| 390 | 200 % | 555,8 → 555,8 px (2 columnas) | 804 → 804 px | 103,2 px en 147, una línea |

Ninguna etiqueta se corta ni se desborda, en ningún caso.

| | Antes | Después |
| --- | --- | --- |
| 390 claro | ![](anotar-390-claro-antes.png) | ![](anotar-390-claro-despues.png) |
| 390 oscuro | ![](anotar-390-oscuro-antes.png) | ![](anotar-390-oscuro-despues.png) |
| 1440 claro | ![](anotar-1440-claro-antes.png) | ![](anotar-1440-claro-despues.png) |
| 1440 oscuro | ![](anotar-1440-oscuro-antes.png) | ![](anotar-1440-oscuro-despues.png) |
| 390 claro, texto al 200 % | ![](anotar-390-claro-200-antes.png) | ![](anotar-390-claro-200-despues.png) |
| 390 oscuro, texto al 200 % | ![](anotar-390-oscuro-200-antes.png) | ![](anotar-390-oscuro-200-despues.png) |

Cómo se hicieron las capturas:
- Con la hoja de Anotar real (`AnnotateProvider` con acciones simuladas) sobre Vite, fuera de Next. Por eso detrás de la hoja hay un botón suelto y no el shell.
- «Antes» es el código de `ac642ee3`; «después», el de este PR.
- 375 px se midió, pero no se capturó.
- La comprobación del gate es `tests/e2e/annotate.e2e.ts`, a 360, 375, 390 y 1440 px, en los dos temas.

## Lista para el iPhone, después del despliegue

- Los dos cierran la app y la vuelven a abrir antes de anotar en Domicilios, para que cargue la versión nueva.
- Domicilios aparece tercera en la rejilla de Anotar, con la moto en lavanda, y «Otra» ocupa una sola casilla.
- Un gasto anotado en Domicilios sale con su ícono y su tinte en Inicio, Actividad y Análisis.
