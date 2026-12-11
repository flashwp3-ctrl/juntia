# F-1 · Revalidación 3 (opción 4 y D5): T018 falla, solo en la cifra y por datos

Esta revalidación corresponde al veredicto de GPT sobre `1944479`, que aprueba la opción 4 y D5; la opción 3 y las erratas
de D7 no están aprobadas.

**Opción 4:**

- `active_couple_id()`: definer de `juntia_membership`, stable, `search_path` vacío, sin argumentos y con execute solo
  para `juntia_figures_reader`.
- `distribution_figures` la resuelve una vez por llamada (`v_couple`), con `coalesce(group_id = v_couple, false)`.
- El lector pierde el execute sobre `is_couple_member`; los demás roles quedan igual.

**D5:** 17e usa dos estados inconsistentes, solo dentro de su transacción, que termina en rollback:

- un grupo descartado con las dos membresías todavía activas;
- un grupo activo con una de las dos membresías liberada.

Antes de usarlos, la prueba acredita que ninguno puede confirmarse: cada uno se escribe en una subtransacción y
`set constraints all immediate` adelanta `groups_check_state`, que falla con JT119. También comprueba expresamente a Kike:
`active_couple_id` devuelve su grupo, `active_partner_id` devuelve nulo e `is_couple_member` da verdadero.

T018 corre con el contrato vigente, es decir, sin la opción 3. Se conserva íntegra, junto con `falla-1/`,
`revalidacion-1/` y `revalidacion-2/`.

## Resultados de T014 y T017

- **T014**: los diez pgTAP pasaron después de un reset del esquema: 01 (964), 04 (18), 15a (182), 15e (44), 17 (148),
  17a (110), 17b (154), 17c (53), 17d (117) y 17e (168).
- **T017**: DS-9 resembrada en 241 s, con recuentos idénticos a los de la primera siembra (`t017/seed.json`).

## T018 (`t018/structure.json`; los `plans-*.json` quedan en la carpeta de notas del gestor)

| Lectura | Planes internos (pocas / muchas) | `distribution_shared_figures` (pocas / muchas) | Otras cuatro tablas | Trampa |
|---|---|---|---|---|
| L1 | 35 / 35 | [0,28,0,106] / [0,50,0,106] | 0 | 0 |
| L2 | 888 / 1.600 (antes 1.294 / 8.286) | [0,244,0,3034] / [0,2337,0,3034] | 0 | 0 |
| L3 | 153 / 153 | iguales | iguales | 0 |
| L4 | 1.731 / 2.875 (antes 2.399 / 13.711) | [0,421,0,5040] / [0,3810,0,5040] | iguales (solo Nosotros) | 0 |

**Lo que pasa en las cuatro lecturas:**

- Ningún Seq Scan y ningún recorrido de índice sin condición de índice.
- `enable_seqscan` vuelve a `on`.
- Sin timeouts.
- Control positivo de la trampa en las cuatro tablas: 385, 383, 2 y 1.
- L3 corresponde por completo.
- **Cero accesos a Yo.**

**Lo que falla: la cifra, en L1, L2 y L4, con el mismo número de sondas (`idx_scan`) en pocas y en muchas.**

- **L2 y L4.** Las sondas del ajuste y de su retirada encuentran las filas que dejan las operaciones privadas de Ana:
  - en L2, 1.204 de ajuste y 1.204 de retirada en muchas, frente a 0 en pocas;
  - en L4, 1.960 y 1.960, frente a 0.

  Las sondas de la vigente leen casi lo mismo: 354 frente a 356 en L2 y 602 frente a 604 en L4.
- **Planes internos.** La diferencia que queda viene de la política del lector. Su segunda rama,
  `(select active_partner_id())`, es un InitPlan perezoso: solo se ejecuta cuando la sentencia encuentra una fila de
  Ana. Cada ejecución arrastra sus sentencias anidadas, entre ellas `current_uid`. En L2 se ejecuta 194 veces en pocas y
  372 en muchas; en L4, 316 y 602.
- **L1.** Los planes y las filas por nodo son idénticos, con 6 llamadas a `active_partner_id` en cada caso. Solo
  difieren los `idx_tup_fetch` (22 más en muchas). El diagnóstico de D6 en `revalidacion-2/intento-2/diag/` descarta
  la planificación.

Es la dependencia residual que ADR-021 §5.4 ya reconoce y asigna a la medición de tiempos. La opción 3, el cambio del
criterio, está en manos de GPT y de los fundadores.

## Planes JSON completos (añadido después, D7.5)

Para revisión independiente, los planes de `auto_explain` de esta corrida están comprimidos con gzip en
`t018/planes/` (copia exacta de la carpeta de notas del gestor `f1-revalidacion-3-planes/`). Cada archivo pesa menos de 2 MB; solo
contienen identificadores ficticios de DS-9 y el texto de las funciones de la distribución, sin credenciales ni datos
reales. El resultado de esta corrida no cambia: sigue siendo FAIL.
