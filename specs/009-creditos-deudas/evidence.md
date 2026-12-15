# Evidencia · 009 Créditos y deudas (T038)

**PR de cierre documental, 12 de diciembre de 2026.** Es la tarea T038 (`tasks.md`, «Cierre»). Recoge:

- los PR y las migraciones de la 009 en producción;
- SC-001 a SC-009;
- el contraste de T036, que los fundadores **sustituyeron** por un contraste sintético (decisión 36);
- lo que sigue abierto.

Registrar un fallo no equivale a superarlo, y una tarea que no se hizo no se da por pasada.

**Fuentes de la evidencia:**

| Fuente | Qué es |
| --- | --- |
| **(CI)** | La salida de la CI sobre un commit |
| **(prod)** | Una comprobación o escritura en producción, con el «sí» de un fundador (32.4) |
| **(gestor)** | Un cálculo o revisión del gestor, con su salida en este directorio |
| **(GPT)** | El veredicto de la revisión externa, con su literal en el PR |
| **(fundadores)** | La respuesta literal de un fundador |

## 1. Los PR de la 009

Todos los fusionó flashwp3-ctrl, con la pre-revisión adversarial del gestor, el GO de GPT y el gate completo en verde (CI).

| PR | Contenido | GO de GPT | Merge en `main` |
| --- | --- | --- | --- |
| #178 | Documental: spec, plan, tasks, ADR-022 (aceptado el 11 dic) y casos S1 a S8 | GO definitivo sobre `7a2f3c4` (F178-01 a F178-03 cerrados) | `21f7bc3` |
| #179 | Comps 09·1a a 09·3a y K-1 a K-4 | Aprobados por los fundadores: «Aprobadas» | `e145588` |
| #180 | PR A: dominio, base y servidor (T001 a T019) | GO definitivo sobre `5ffd4a6` (F180-01 y F180-02 cerrados) | `4ff2bfc` |
| #181 | PR B: interfaz en `/plan/creditos` (T020 a T035) | GO definitivo sobre `f6cd326` (F181-01 y F181-02 cerrados) | `82deebe`, desplegado en Vercel (producción) el 12 dic 2026 |

## 2. Migraciones en producción (T019)

Aplicadas el **12 de diciembre de 2026** (prod) en `enwaxmwgldqohfawxhdm`, desde un worktree aislado y con el «sí» del fundador. El literal: «Solo pruebas; sí, aplica».

- **Antes de escribir** (solo lectura):
  - producción tenía 7 movimientos, 2 usuarios, 2 grupos y 0 recurrencias, todo de prueba;
  - `juntia_data.credits` no existía;
  - el dry-run listó solo las dos migraciones de créditos.
- **Copia previa (32.4):** no se hizo, porque producción solo tenía datos de prueba, confirmado por el fundador. Es lo esperado.
- **`db push`:** aplicó `20261211130000_credits_tables` y `20261211130100_credits_functions` sin errores.
- **Verificación:**
  - `migration list` sin diferencias entre local y remoto;
  - 3 tablas `credit*`, con RLS activada en las 3 y 9 policies;
  - 33 funciones;
  - ninguna ejecutable por `anon`;
  - los movimientos, intactos.
- **Etiqueta:** `db-prod-2026-12-12` sobre `5ffd4a6`. Después se hizo `unlink`, y el checkout principal sigue en `juntia-dev`.
- **`closure.sql` en solo lectura** (prod), después del merge del #181. Corrió dentro de una transacción con `rollback`, sin tocar `juntia_data`:
  - el alcance cierra con los 2 usuarios;
  - `COUNTS` incluye `credits`, `credit_events` y `credit_shares`, las tres en 0;
  - el resto coincide con los datos de prueba (7 movimientos, 2 grupos y 2 perfiles).

## 3. Criterios de éxito

| SC | Resultado | Fuente |
| --- | --- | --- |
| SC-001 · Casos sintéticos al peso | **Pasa.** S1 a S8 de `contracts/casos-sinteticos.md` coinciden al peso en el dominio y en pgTAP; S9, añadido en el PR B (abono «plazo» seguido de abono «cuota»), también. Lo comprueba el recálculo independiente del gestor | CI (`src/domain/credits/*.test.ts`, `18_credits.test.sql`), gestor |
| SC-002 · Contraste externo de la 28.15 | **Pasa por sustitución** (decisión 36). Ver la sección 4 | gestor, fundadores |
| SC-003 · Las métricas no cambian | **Pasa.** `tests/integration/credits-privacy.test.ts` compara `gasto_consumo`, los totales, Balance y la distribución con y sin créditos, y da 0 diferencias | CI |
| SC-004 · Privacidad con tres cuentas | **Pasa.** `18b_credits_privacy.test.sql` y la integración de privacidad dan 0 lecturas de un crédito de Yo por la pareja o por un tercero | CI |
| SC-005 · Escrituras concurrentes | **Pasa.** `credits-races.test.ts`: la segunda escritura recibe el rechazo de versión y nada se suma de más. En la interfaz, F181-01 hace que el borrador se envíe con la versión con la que se abrió, y F181-02 hace que el reintento conserve la misma clave | CI, GPT |
| SC-006 · Sin afirmaciones de disponibilidad | **Pasa.** El copy de Créditos no tiene «disponible», «te alcanza» ni «puedes pagarlo»; la pre-revisión y GPT lo revisaron | gestor, GPT |
| SC-007 · Registrar un crédito en menos de 3 minutos | **Pendiente (T037).** No se ha medido con personas | — |
| SC-008 · Los fundadores explican interés y plazo frente a cuota | **Pendiente (T037)** | — |
| SC-009 · axe, ancho y alerta p95 | **Pasa.** `a11y-session` da 190 de 190 en `f6cd326`, con 0 violaciones graves o críticas en claro y oscuro, y las seis rutas están en `route-registry`. Las 28 capturas a 390 y 1440 no tienen scroll horizontal. La alerta p95 está implementada en `src/lib/perf/p95-alert.ts`: 800 ms sobre las últimas 50 lecturas, con un aviso cada 10 minutos como mucho | CI, gestor |

## 4. T036 · Contraste con datos sintéticos realistas (sustituye al extracto real)

**Decisión de los fundadores, 12 de diciembre de 2026.** El literal de Alejandro: «cierra la 09 la t036 la valemos con un experimento tuyo con datos de prueba q generes lo mas reales posibles». Queda registrada en la decisión 36.

**Método** (gestor).
- **El banco de referencia:** un generador de tablas bancarias escrito aparte, que **no usa el motor de Juntia**.
  - Usa aritmética decimal de punto fijo a 10^20.
  - Calcula la cuota con la fórmula de anualidad.
  - En un abono a «plazo», acorta el plazo; en un abono a «cuota», recalcula la cuota sobre el plazo vigente.
- **Tres convenciones bancarias**, todas comunes:
  - **A:** tasa mes vencido a 10 decimales, interés redondeado;
  - **B:** la tasa mes vencido tal como aparece en el extracto (4 decimales de porcentaje, por ejemplo 0,9789 %), interés redondeado;
  - **C:** tasa a 10 decimales, interés truncado.
- **Cuatro créditos ficticios con cifras de mercado colombiano:**
  - hipoteca de $280 M al 12,4 % E.A. a 240 meses, con seguros de $165.000, un abono a «plazo» de $15 M en la cuota 36 y uno a «cuota» de $10 M en la 60;
  - vivienda VIS de $150 M al 11,2 % E.A. a 360 meses, con seguros de $92.000;
  - vehículo de $72 M al 15,9 % E.A. a 72 meses, con seguros de $38.000 y un abono a «cuota» de $8 M en la 12;
  - libre inversión de $35 M al 22,5 % E.A. a 48 meses, con un abono a «plazo» de $5 M en la 18.
- **Cómo se registra en Juntia:** como lo haría una persona, con el capital, la E.A., la cuota del banco con seguros, el plazo y los abonos con la fecha de su cuota. Se compara fila por fila con `buildSchedule`.
- **Los archivos:**
  - el script está en `t036/contraste-sintetico.ts.txt`, guardado como `.txt` para que no entre en la compilación;
  - la salida, en `t036/resultado.txt`;
  - todas las cifras son ficticias.

**Resultados** (tolerancia de la 35.10: ≤ $5 por cuota, en interés y en capital):

| Convención del banco | Resultado |
| --- | --- |
| **A** (la que supone ADR-022) | **Dentro de la tolerancia en los 4 créditos**, incluidos los abonos «plazo» y «cuota»: diferencia máxima de **$1** por cuota, de **$1** en el saldo y de **$1** en el interés total de 209 cuotas (hipoteca). En vivienda VIS, vehículo y libre inversión, **$0** en todas las filas. El número de cuotas coincide en los 4 créditos (209, 360, 72 y 41) |
| **C** (interés truncado) | Las cuotas intermedias quedan dentro de $5 en interés: entre $1 y $3 en hipoteca, vehículo y libre inversión, y hasta $13 en VIS a 360 meses, por la deriva. La truncación del banco acumula una diferencia de saldo que la **última cuota** absorbe: $25 en libre inversión, $47 en hipoteca, $60 en vehículo y $1.405 en VIS a 360 meses. Solo esa cuota pasa de $5 |
| **B** (tasa redondeada del extracto) | **Fuera de la tolerancia.** La tasa del banco no es exactamente la E.A. llevada a mes, así que el interés difiere entre $17 y $215 por cuota y el saldo se separa poco a poco, hasta $24.201 en 360 meses. Tras un abono a «cuota», Juntia recalcula la cuota con su tasa: en el vehículo, 60 de 72 cuotas difieren en hasta $32. Registrar la cuota nueva que da el banco (un cambio de cuota) baja eso a **una sola cuota** fuera de $5, la última |

**Causas declaradas (SC-002: «o cada diferencia tiene una causa declarada»).**
1. **Con la convención A, el motor coincide con el banco al peso.** El algoritmo, el orden de los eventos y el recálculo tras «plazo» y «cuota» están validados, incluido el caso de S9.
2. **Las diferencias de B y C no son errores de Juntia.** Salen de que el banco usa otra tasa (B) u otro redondeo (C). Juntia no puede reproducirlas sin conocer la convención del banco, porque solo recibe la E.A. (ADR-022 §3.1).
3. **Para eso existe el saldo del extracto** (35.4): con un ancla, el saldo vuelve al del banco y la deriva se corta. El aviso de cuota de la 35.10 (iii) avisa cuando la cuota no cuadra. Con un extracto cada 90 días, la deriva de B se queda en el orden de cientos de pesos.

**Lo que este contraste no prueba.**
- No prueba qué convención usa el banco real de los fundadores.
- No prueba conceptos que el modelo no tiene: cuotas en UVR, tasas variables, intereses de mora ni prorrateo por días (35.2; 35.10 (ii)).

Por eso queda una **salvedad**: la primera vez que registren un crédito real, comparen el saldo de Juntia con el primer extracto. Si la diferencia supera el aviso, registren el saldo del extracto como ancla.

## 5. Lo que sigue abierto

| Qué | Responsable | ¿Bloquea? |
| --- | --- | --- |
| **T037:** SC-007, SC-008 y VoiceOver en iPhone con Safari sobre US1 a US3 | Los dos fundadores | No bloquea el cierre (decisión 36). Queda como salvedad expresa, sin darse por superada |
| La salvedad de la sección 4: comparar el primer extracto real con Juntia al empezar a usarlo | Los fundadores, en el nivel B | No |
| `update_credit` en SQL: no distinguía entre «no lo toco» y «lo quito» en el seguro y el vínculo (mitigado por el tipo `CreditUpdateInput`). **Corregido en SQL, aplicado en producción el 15 dic 2026, etiqueta `db-prod-2026-12-15-update-credit`** (C1 del plan de uso real; maestro, decisión 49.3: #202 fusionado en `96544c78`, migración aplicada antes del merge): la migración `20261215120000_update_credit_clear_signals.sql` añade `p_clear_insurance` y `p_clear_recurring_rule`; un campo nulo conserva lo guardado y la señal lo quita. Pruebas en `supabase/tests/18c_update_credit_clear.test.sql`. **Orden de despliegue:** primero se aplica la migración en producción y enseguida se hacen el merge y el deploy; mientras tanto, nadie usa «Desvincular» (con el código viejo, la función nueva conserva el vínculo sin error, por el `coalesce`). Un preview de la rama contra una base sin la migración falla con PGRST202. Un reintento cuya clave escribió la función vieja da JT008 si cruza el deploy. **Copia:** producción todavía no tiene datos reales, así que por la 32.4 se registra «no hay copia, lo esperado»; después de la migración, una copia y restauración nuevas (V14) acreditan el esquema definitivo; **esa V14 sigue pendiente** (49.4) | Aplicada por el gestor, con el «sí» de Alejandro («Sí, aplícala»). Pendientes: la V14 del esquema definitivo y la confirmación del egress del ciclo por los fundadores | No |
| La guarda de borrado del 007 (T050) | Backlog | No |

**T037, sustituida (decisión 48; 15 dic 2026).** Cuatro agentes «usuario nuevo» con datos ficticios registraron el crédito al peso, desde el desembolso y desde el saldo de hoy, y compararon el abono a plazo con el abono a cuota, 4 de 4, notando que la app no recomienda; un sustituto de VoiceOver recorrió US1 a US3. Pasan con observaciones (D2, M3, M4 y M9, corregidos en el #200). No la hicieron los fundadores: el tiempo de SC-007 y VoiceOver real en iPhone quedan para el feedback del uso real (maestro, 48.3).

## 6. Aceptación

**Créditos y deudas (spec 009) queda aceptada con salvedades el 12 de diciembre de 2026** (decisión 36), por instrucción de Alejandro: «cierra la 09». Las salvedades:

- **T036**, sustituida por el contraste sintético de la sección 4;
- **T037**, pendiente;
- **la comparación con el primer extracto real** cuando empiecen a usar Juntia.

La aceptación no cambia la condición de uso con datos reales de la 32.1, y tampoco la decisión de los fundadores de terminar los siete bloques de planificación antes de usar Juntia en el día a día.
