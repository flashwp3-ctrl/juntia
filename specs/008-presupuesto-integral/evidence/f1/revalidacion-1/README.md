# F-1 · revalidación 1 (erratas A1 y B1, `cb35c8f`): la estructura vuelve a fallar

Candidato modificado tras la falla 1 (`../falla-1/`), con las erratas A1 y B1
autorizadas en el veredicto de GPT sobre `bdbf092`. Se probó en juntia-dev el 10
de diciembre de 2026.

- **T014**: los nueve pgTAP en verde, sobre el esquema reiniciado con las 24
  migraciones de la rama (01 con 956 pruebas, 17b con 141).
- **T017**: la siembra se repitió porque el reinicio la borró. Tardó 246 s y los
  recuentos por tabla y pareja son idénticos a los de la primera
  (`t017/seed.json`). La corrida en seco y el piloto no se hicieron: la corrida
  en seco empieza por la estructura y no mide si esta falla.
- **T018**: **falla** (`t018/structure.json`), con el criterio ampliado.

## Lo que la corrección sí resolvió

- Ningún `Seq Scan` sobre las cinco tablas.
- Las filas devueltas por cada nodo son iguales en «pocas» y en «muchas» en las
  lecturas que terminan.
- La proyección ya no recorre la tabla de la cifra (`people` sale de
  `active_partner_id()`).
- L3 tiene el mismo número de planes y la misma forma en las dos parejas.

## Lo que falla, y por qué

1. **L1: contadores (28 frente a 50 lecturas de `distribution_shared_figures`) y
   planes (220 frente a 281).** Los nodos de los planes son idénticos. La
   diferencia está en trabajo que no aparece en ningún nodo:
   - más llamadas a `shares_couple_with` en «muchas» (29 frente a 51), cada una
     con su plan anidado, agrupadas en pares de `Result`;
   - lecturas del índice que no devuelven filas.

   Es compatible con dos efectos del planificador:
   - el plan de cada sentencia de una función `plpgsql` se rehace con cada
     llamada (plan personalizado) o se fija (plan genérico) según el coste
     estimado, que depende de las estadísticas de la tabla;
   - al estimar, el planificador evalúa la política de RLS con el `user_id`
     constante y lee los extremos del índice (`get_actual_variable_range`).

   Ninguno de los dos depende de la consulta: dependen del volumen de Yo de Ana
   a través de las estadísticas.
2. **L2 y L4 con «muchas»: no terminan** dentro del `statement_timeout` del rol
   (2 min) con `auto_explain`. En L2/«pocas» hay 7.754 planes anidados, 2.261 de
   ellos de `shares_couple_with`: la política del lector se evalúa fila a fila y
   cada evaluación es una llamada `security definer` que corre su propia consulta.
3. **L3: la trampa ve filas de Yo** (4 de `distributions` y 1.115 de
   `distribution_revisions`, igual en las dos parejas):
   - **`rv` de `distribution_effective`** (`r.id = coalesce(…)` correlacionado con
     `root`) se planifica como un recorrido completo de
     `distribution_revisions_pkey` (35 filas devueltas, 1.170 descartadas). Tiene
     arreglo dentro del contrato (una lateral que resuelve el id y una sonda por
     la clave primaria).
   - **Las políticas de RLS** de `distribution_revisions`,
     `distribution_allocations` y `distribution_provision_marks`
     (`exists(select 1 from distributions d where d.id = …)`) se planifican como
     un `hashed SubPlan` sobre todas las raíces visibles. Por el `or` de la
     política de `distributions`, ese `SubPlan` lee la raíz de Yo de quien llama
     (`distributions_owner_key`) y todas las raíces de Nosotros de todas las
     parejas (`group_id is not null`). Las políticas son contrato
     (data-model §1–§4): no se cambian sin autorización.

Los planes JSON no van al repositorio. Hay copias comprimidas en la carpeta de
notas del gestor (`f1-revalidacion-1-planes/`).

## Planes JSON completos (añadido después, D7.5)

Para revisión independiente, los planes de `auto_explain` de esta corrida están comprimidos con gzip en
`t018/planes/` (copia exacta de la carpeta de notas del gestor `f1-revalidacion-1-planes/`). Cada archivo pesa menos de 2 MB; solo
contienen identificadores ficticios de DS-9 y el texto de las funciones de la distribución, sin credenciales ni datos
reales. El resultado de esta corrida no cambia: sigue siendo FAIL.
