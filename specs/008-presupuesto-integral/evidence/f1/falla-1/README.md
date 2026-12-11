# F-1 · falla 1 de la estructura (T018, primera corrida, `bdbf092`)

Alcance revisado por la decisión 34.25 del maestro: solo en caliente.

## T017 · siembra de DS-9 (10 de diciembre de 2026)

`../t017/seed.json`: las tres parejas sembradas en `juntia-dev` en 235 s, prefijo de
correo `ds9-`, con los recuentos esperados. «pocas» y «pocas′» son idénticas (50
operaciones de Yo de Ana, 45 cambios de cifra) y «muchas» tiene 1.000 operaciones con los
mismos 45 cambios. Bruno tiene 5 cambios y Nosotros 30 operaciones en las tres.
No se hizo la corrida en seco ni el piloto: la estructura falló antes (abajo).

## T018 · estructura: **falla**

`falla-1/t018/structure.json`: la salida completa. `auto_explain` está precargado en
`juntia-dev`; `load` da 42501, pero sus parámetros se fijan con `set local`. Por eso
no hizo falta el plan B. El rol efectivo es correcto (`distribution_figures`,
definer de `juntia_figures_reader`; las demás, invoker). El control positivo de la
trampa avisa.

Lo que falla (R10, punto 1; O175-1; O175-2):

- **L1 y L3**: el CTE `people` de `distribution_figures` recorre con un Index Only
  Scan **todas** las filas de `distribution_shared_figures` y devuelve todas las de
  Ana (55 en «pocas», 1.005 en «muchas»). La política del lector llama a
  `shares_couple_with` por cada una, así que se ejecutan 3.643 sentencias en
  «pocas» y 5.609 en «muchas». La suma de filas examinadas es la misma porque el
  recorrido cubre la tabla entera para cualquier pareja. Lo detectan las filas
  devueltas por nodo y el número de planes.
- **L2 y L4 con «muchas»**: no terminan dentro del `statement_timeout` del rol
  (2 min) con `auto_explain` analizando cada sentencia anidada. Una sola llamada
  sin `auto_explain`, como orientación y sin valor estadístico: L2 tarda 0,50 s en
  «pocas» y 2,02 s en «muchas», y L4 0,82 s y 3,16 s.
- **L3 y L4 (O175-1, ii)**: la trampa ve filas de Yo que las lecturas de Nosotros
  recorren antes de que RLS las descarte. En L3 son 30 de `distributions`, 2.376 de
  `distribution_revisions` y 1.261 de `distribution_allocations`; en L4/«pocas»,
  108 de `distributions` y 37.830 de `distribution_allocations`. Son recorridos
  de la tabla entera: la condición exige cero.

Los planes JSON (hasta 89 MB cada uno) no van al repositorio. Se guardaron
comprimidos en la carpeta de notas del gestor (`f1-t018-planes/`).

## Planes JSON completos (añadido después, D7.5)

Para revisión independiente, los planes de `auto_explain` de esta corrida están comprimidos con gzip en
`t018/planes/` (copia exacta de la carpeta de notas del gestor `f1-t018-planes/`). Cada archivo pesa menos de 2 MB; solo
contienen identificadores ficticios de DS-9 y el texto de las funciones de la distribución, sin credenciales ni datos
reales. El resultado de esta corrida no cambia: sigue siendo FAIL.
