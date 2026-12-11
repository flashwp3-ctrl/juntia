# F-1 · Revalidación 2 · Intento 2: T018 sigue fallando, solo en la cifra (decisión pendiente)

Este intento corrige las dos sondas no acotadas del intento 1 (`../intento-1/README.md`):

- **Sonda de la vigente** de `distribution_figures`: el mes se resuelve en su propia lateral con `offset 0` y se compara
  como columna.
- **3a**: lleva `offset 0`.
- **`measure.mjs`**: falla ante cualquier Index Scan o Index Only Scan sin condición de índice sobre las cinco tablas.

Resultados de las pruebas:

- **T014**: los diez pgTAP pasaron después de un reset del esquema, con las mismas cifras del intento 1; 17e dio 122.
- **T017**: DS-9 resembrada en 239 s, con recuentos idénticos a los de la primera siembra (`t017/seed.json`).
- **T018**: `t018/structure.json`. Los `plans-*.json` no se suben; quedan en la carpeta de notas del gestor.
- **Diagnóstico de D6**: `diag/` (script y resultado). No se incorpora nada.

## Lo que pasa (O175-1 y la estructura de las lecturas de Nosotros)

- **Accesos a Yo: cero.**
  - La trampa no vio filas de Yo en ninguna celda. Su control positivo avisa en las cuatro tablas (385, 383, 2 y 1).
  - Los contadores independientes de las cuatro tablas de la distribución son iguales en pocas y en muchas en las cuatro
    lecturas. En L1 y L2 son cero; en L3 y L4, solo Nosotros.
- **Acotación:** ningún Seq Scan y ningún recorrido de índice sin condición de índice.
- **Atributo:** `enable_seqscan` vuelve a `on` después de cada lectura.
- **L3** corresponde por completo en planes, forma, filas por nodo, bucles y contadores. La revisión que rige ahora se
  lee con 4 `idx_tup_fetch`; antes eran 1.205.
- **Sin timeouts.**

## Lo que falla: `distribution_shared_figures` en L1, L2 y L4

| Lectura | Contadores pocas | Contadores muchas | Filas devueltas | Planes internos |
|---|---|---|---|---|
| L1 | [0,28,0,106] | [0,50,0,106] | iguales | 111 y 111 |
| L2 | [0,244,0,3034] | [0,2337,0,3034] | 354 frente a 2.764 | 1.294 frente a 8.286 |
| L4 | [0,421,0,5040] | [0,3810,0,5040] | 602 frente a 4.524 | 2.399 frente a 13.711 |

El número de sondas (`idx_scan`) es igual en pocas y en muchas. Lo que cambia es lo que encuentran.

**Causa.**

- Cada operación de Yo escribe una fila de la cifra (ADR-021 §2.3), aunque no cambie el importe. En muchas, Ana tiene
  378 vigentes, 311 ajustes y 311 retiradas; en pocas, 48, 1 y 1.
- Las sondas leen como mucho una fila cada una, por el índice `(user_id, kind, month, seq, part)`. Pero en muchas, la
  sonda del ajuste de un mes encuentra la fila del ajuste privado (y su retirada) donde en pocas no hay nada.
- Por cada fila encontrada, el recálculo de tramos llama a `is_couple_member`, una sentencia anidada más. De ahí la
  diferencia de filas devueltas, de bucles y de planes internos en L2 y L4.
- En L1, los planes y las filas por nodo son idénticos. Los 22 `idx_tup_fetch` de más salen de las sondas de ajuste
  (más bloques leídos: 70 frente a 59).

**Diagnóstico de D6** (`diag/diag-plan-cache.json`): tres llamadas por transacción, después de `discard plans`, con
`plan_cache_mode` en `auto`, `force_custom_plan` y `force_generic_plan`.

- Los contadores de la primera llamada (planificación más ejecución) son idénticos a los de la tercera, que con el plan
  genérico ya en caché solo ejecuta. **La planificación no aporta nada a los contadores.** La diferencia está en la
  ejecución y viene de los datos.
- `force_custom_plan` empeora muchas: 2.498 en L2 y 4.071 en L4. `force_generic_plan` da lo mismo que `auto`.
- Conclusión: `plan_cache_mode` no corrige nada y no se propone.

## Por qué no hay una corrección estructural dentro del contrato

- Para que las filas devueltas sean iguales, una sonda de Bruno no puede encontrar las filas de la cifra que dejan las
  operaciones privadas de Ana.
- Esas filas existen por contrato: una fila por operación, con `changes_figure`. Y una vez escritas, rigen.
- Un ajuste privado con el mismo importe fija ese mes frente a una vigente posterior. Por eso no es seguro dejar de
  escribirlo sin cambiar la semántica de §3.2.
- La decisión queda para el gestor, GPT y los fundadores. Las alternativas están en el reporte al gestor.

## Planes JSON completos (añadido después, D7.5)

Para revisión independiente, los planes de `auto_explain` de esta corrida están comprimidos con gzip en
`t018/planes/` (copia exacta de la carpeta de notas del gestor `f1-revalidacion-2-intento-2-planes/`). Cada archivo pesa menos de 2 MB; solo
contienen identificadores ficticios de DS-9 y el texto de las funciones de la distribución, sin credenciales ni datos
reales. El resultado de esta corrida no cambia: sigue siendo FAIL.
