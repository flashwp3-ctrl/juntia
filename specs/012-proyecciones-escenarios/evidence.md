# Evidencia · 012 Proyecciones y escenarios

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada. Este archivo no tiene datos reales ni identificadores.

## 1. PR

- **PR A (#197):** dominio, migraciones, adaptador y pruebas (T001 a T018).
  - GPT dio **NO GO** sobre `38bcbfa` (run 49306629082): F197-01 (la lectura expandía siempre 60 meses) y F197-02 (un ajuste podía apuntar a algo que ya no era elegible).
  - **NO GO** acotado sobre `03b42a1` (run 49327873158): F197-02a (la última instancia de hoy sin resolver se rechazaba).
  - **GO definitivo sobre `daeb7e1`** (run 49385214719, `gate-completo` en verde). Con esto se cierra T017.
  - La pre-revisión del gestor no encontró F197-01 ni F197-02.
  - Lo fusionaron los fundadores en `77bb4eb` el 14 de diciembre de 2026.

## 2. Producción (T018)

Las migraciones se aplicaron en producción el **14 de diciembre de 2026**, antes del merge.

1. **Antes de escribir, solo lectura:**
   - producción tenía 7 movimientos de prueba (el último, del 21 de noviembre de 2026), 2 usuarios y 2 grupos;
   - había 0 créditos, 0 bienes, 0 metas y 0 recurrencias;
   - ninguna tabla de la 012 existía;
   - el dry-run listó exactamente `20261214120000_projections_tables.sql` y `20261214120100_projections_functions.sql`.
2. **Copia previa (32.4): no se hizo.** Producción no tiene datos reales. GPT la había pedido y el gestor la intentó; la ventana de la frase de cifrado se canceló, no se publicó ningún archivo, y el fundador decidió con estas palabras: «para q estamos copiando prod si solo hay datos de prueba haz la migracion sin copia de resplado».
3. **`db push --yes`:** aplicó las dos migraciones.
4. **Verificación:**
   - las 4 tablas, con RLS activada en las 4;
   - 13 políticas y 55 restricciones;
   - las 4 escrituras privadas son `security definer` de `juntia_writer`, las públicas son `security invoker`, y ninguna es ejecutable por `anon`;
   - los movimientos siguen en 7 y los eventos de auditoría en 15;
   - `migration list` coincide entre local y remoto, hasta `20261214120100`;
   - etiqueta `db-prod-2026-12-14-proyecciones`, sobre `daeb7e1`.
5. **`closure.sql` en solo lectura, tras el merge:** corrió dentro de una transacción con `rollback`, con los 2 usuarios. Las cuatro tablas de la 012 cuentan 0; lo demás coincide: 7 movimientos, 2 grupos, 2 perfiles, 15 eventos de auditoría, 0 metas, 0 créditos y 0 bienes.

## 3. Lo que sigue abierto

- **La copia de producción nunca se ha completado.** En Windows, `scripts/backup.sh` falla porque `psql` termina las líneas con retorno de carro. Con el primer dato real la copia es obligatoria (32.4): antes hay que corregirlo y probar una restauración.
- **`a11y-session` intermitente** de causa no determinada (run 49303927013, `tests/a11y/home-plan.a11y.ts`).
- **Sin prueba dirigida** de la cifra de intereses de toda la vida; el límite de 20 s a 60 meses no se midió.
- **Sin verificar:** un crédito cuyo plazo terminó sin registro de pago seguiría `active` y contaría como elegible.

## 4. PR B: revisión visual y de consumo (14 de diciembre de 2026)

- **Visual:** pantallas renderizadas en local a 390 y 1440 px, claro y oscuro, con los mundos ficticios de las pruebas, en una página temporal que no se confirmó (sin base de datos: no se ejercitaron la lectura, las escrituras ni la sesión). Se compararon por muestreo con 12·1a, 12·1c, 12·1g, 12·2c, 12·2h y 12·3a. Se corrigieron: la escala de la gráfica (las series salían planas), los marcadores y el año en horizontes largos, el mes a mes a 390, el estado vacío, «Otro mes» elegido, los compromisos del mes en Nosotros, la jerarquía de la cifra principal y el selector de tipo agrupado.
- **Diferencias que quedan frente a los comps:** «Editar» y «Quitar» en lugar del menú «…»; el horizonte del editor es una lista; «3 meses» y no «3 m»; los supuestos en lista de dos columnas y no con íconos; la comparación va bajo la lista y no en una pantalla propia; «Lo que entra y sale» muestra el mes en curso y no el mes típico.
- **Sin ver:** el tope de 10 escenarios, el conflicto de edición, los ajustes sin efecto o vencidos, el texto al 200 % y los anchos intermedios.
- **Consumo:** una prueba con la acción simulada cuenta las lecturas: cero al cambiar ajustes, una al pedir un horizonte mayor. Sin mediciones contra Supabase alojado.

## 5. PR B: pre-revisión adversarial y capturas finales (14 de diciembre de 2026)

**Hallazgos corregidos antes del gate:**

| Hallazgo | Origen | Corrección y prueba |
| --- | --- | --- |
| F198-01 (Alto): un escenario con horizonte menor o igual que el de la base se abría como nuevo, y guardar creaba otro | GPT, preventiva | El cargador selecciona siempre el escenario abierto, con una sola lectura que la base recorta a su horizonte. `load.test.tsx` (falla con el cargador anterior) y dos casos en pgTAP 21 |
| La gráfica salía plana: la escala dividía de más | Revisión visual | Escala corregida, con pasos redondos. Prueba de geometría |
| Con cientos de millones las etiquetas del eje salían cortadas | Capturas finales a 60 meses | El margen izquierdo sigue a la etiqueta más larga. Prueba |
| La vista previa releía la base por cada cambio | GPT, preventiva | Cálculo en memoria (plan R12). Pruebas que cuentan las llamadas |
| Borrar un escenario revalidaba la página borrada y perdía la confirmación; también al comprobar el estado | Pre-revisión | Sin revalidar; ir a la lista y refrescar. Prueba del flujo |
| Todos los «Editar» y «Quitar» se anunciaban igual | Pre-revisión | El nombre del ajuste va en texto solo para lectores de pantalla |

**Capturas:** [evidence/pr-b/](evidence/pr-b/), nombradas `estado-ancho-tema.png`, a 390 y 1440 px, claro y oscuro: base (4 y 60 meses), sin datos, Nosotros (vacío y «Planos»), sin escenarios, lista con comparación, editor y «Añadir ajuste». Datos ficticios, sin base de datos; se rehicieron sobre el código final del PR. La barra inferior que aparece a media página en las de 390 es la fija de navegación dentro de una captura de página completa.

**Las diferencias visuales de la sección 4 quedaron aceptadas** en la revisión preventiva de GPT; las cifras de «Lo que entra y sale» nombran su mes, con prueba.

### Primer gate completo (`324b0de3`, run 49436728334) y correcciones

`app`, `db-sql` (con los dos casos nuevos de pgTAP 21), `db-integration` y `restore-drill` en verde. `e2e` y `a11y-session` fallaron al **preparar los datos**: las dos semillas de Proyecciones creaban un ingreso recurrente con categoría y sin `income_type` ni `certainty` (`JT407`). Ninguna pantalla llegó a abrirse.

Antes de repetirlo se corrió en local axe, el barrido de anchos y el texto al 200 % sobre la página temporal (sin base de datos), y salió lo que el siguiente gate habría encontrado:

| Hallazgo | Corrección |
| --- | --- |
| axe serio `definition-list` en «Al final del horizonte» a 390 | El concepto es un párrafo y la lista lleva solo sus pares |
| axe serio `label-content-name-mismatch` en el enlace de cada escenario | El nombre incluye todo lo que se ve. Prueba |
| Desplazamiento horizontal con texto al 200 %: cifras principales, título, «Editar» y «Quitar», mes a mes de la comparación, avisos y la marca | Columnas que pueden encoger, filas que saltan de línea y palabras que parten |

Queda un aviso **moderado** de axe (`landmark-unique`), que no bloquea: al comparar dos escenarios hay dos secciones «Avisos de la proyección». Las 36 capturas se rehicieron después de estos cambios.

### F198-02 (revisión de GPT sobre `5314e7af`)

El editor recalculaba con la instantánea ampliada, pero los selectores, los nombres y la validación seguían con el catálogo de la primera lectura: una recurrencia que empieza después del horizonte inicial entraba en el cálculo y no se podía elegir. Ahora el catálogo del editor sale de la instantánea vigente (`referencesOf`), sin lecturas nuevas. Prueba dirigida en `projections.test.tsx` (3 meses, recurrencia en el sexto, ampliar a 12, elegir, ajustar, calcular y guardar con una sola lectura); falla con el código anterior.

Límite que queda: si un ajuste ya guardado señala una recurrencia que empieza después del horizonte **guardado** del escenario, al abrirlo se muestra con el nombre genérico y no se puede editar (sí quitar o guardar tal cual) hasta ampliar el horizonte, porque la lectura no trae instancias más allá.
