# Checklist de release · MVP-1

**Qué es:** la evidencia de la fila P0-4 del backlog («Checklist de release + exportación»)
y de FR-069. La crea el plan **sin marcar**; las casillas se marcan durante los pasos 5 a 7
del [plan](plan.md) y se firman en el PR C. Cada casilla lleva su evidencia (enlace a
`evidence.md`, a `evidence/` o la salida resumida), **sin secretos ni datos personales**.
Protocolos: [contracts/human-verifications.md](contracts/human-verifications.md).

> **Enmienda del 25 de noviembre de 2026 (maestro §15.10, decisión 30).** Esta checklist
> es de la **aceptación técnica** de MVP-1, que es su declaración. Lo que se hacía en el
> paso 7 (§5, restauración real, y §8) se hace tras el paso 6 y antes de declarar. Los 7
> días de uso son la validación por uso real, aplazada (30.6), y no tienen casilla aquí.
> **Precisión del 1 de diciembre de 2026 (decisión 31):** la restauración real de §5 ya no
> es de esta checklist; va antes del uso con datos reales («Trasladadas»).

> **Enmienda del 29 de noviembre de 2026 (maestro §15.10, decisión 31).** Esta checklist
> es la del **nivel A**: la aceptación técnica para uso privado, no la apertura al
> público. Las verificaciones de los niveles B y C no tienen casilla aquí; están en
> «Trasladadas (decisión 31)», al final, sin marcar nunca como superadas.

**Privacidad (F85-6):** se aplica la regla única del [plan](plan.md), «PR C · Evidencia y
cierre».

- **Al repositorio:** solo capturas con datos de prueba o capturas de producción
  anonimizadas, y recuentos, tiempos e identificadores de run o de despliegue.
- **Con los fundadores:** las imágenes originales, los nombres identificables y las
  firmas.
- Aquí se escribe solo el rol («fundador 1», «fundador 2», «la dueña», «el gestor») y la
  fecha.

**Commit candidato:** `2a99a3e` · **Etiqueta:** `mvp-1-2026-11-29` · **Despliegue de Vercel:** `BeF5A63VyguxoESjJWjiPbi5vS55` (producción del HEAD `3535a3d`, equivalente a `2a99a3e`; T076, 2 dic 2026)

## 1. Antes de etiquetar (paso 4)

> **Excepción a T074 solo para el #121** (fundadores, 29 nov 2026, «Sí, autorizado»; maestro, decisión 30). Sobre
> `2a99a3e` se ejecutaron el 4a y los dos `webkit-e2e`; el 4b y los otros 23 tramos del `release` son evidencia
> reutilizada de `d99a71e`, con la equivalencia comprobada ([evidence.md](evidence.md), «Paso 4 tras el #121»).

- [x] Run completo sobre el candidato: `app`, `db` (con el ensayo de restauración y
      N1–N11), `e2e` (las cinco specs) y `a11y-session`, todo verde. Run: `46315090422` sobre `2a99a3e` (FR-010, FR-020)
- [x] Barrido `@sweep` verde, acreditado para el candidato `2a99a3e` mediante la excepción del #121. Run: `46200960499`, **evidencia reutilizada de `d99a71e`** (excepción del #121) (FR-040)
- [x] Job `release` completo con `webkit-e2e` verde: `webkit-e2e` sobre el candidato; el resto, acreditado para el candidato `2a99a3e` mediante la excepción del #121. Runs: `webkit-e2e` en `46315830501` sobre
      `2a99a3e`; los otros 23 tramos en `46201658127`, **evidencia reutilizada de `d99a71e`**: 19 en verde y 4 «rojo por
      excepción aprobada» (26.1) (FR-020, FR-050–FR-054)

## 2. Despliegue y sondas (paso 5)

- [x] Etiqueta `mvp-1-*` anotada en el commit candidato; Vercel muestra a la dueña como
      autora del HEAD de `main` (FR-022). T076, PASS (2 dic 2026): `mvp-1-2026-11-29` es una etiqueta
      anotada sobre `2a99a3e`; el HEAD de `main`, `3535a3d`, tiene como autor la cuenta de la dueña, y
      su despliegue de producción es `BeF5A63VyguxoESjJWjiPbi5vS55`
- [x] Si un PR documental cambió el SHA de `main`: equivalencia del despliegue con
      `2a99a3e` acreditada; SHA desplegado: `3535a3d`; `git diff --name-only 2a99a3e 3535a3d` solo lista
      documentos: **22 archivos, todos `.md`, `.png` o `.txt`**, sin código, configuración, migraciones
      ni pruebas: `docs/BACKLOG_MVP2.md`, `docs/JUNTIA_MASTER.md`, `docs/adr/ADR-014-fotos-de-portada.md`, `specs/005-gate-mvp-1/contracts/human-verifications.md`, `specs/005-gate-mvp-1/evidence.md`, `specs/005-gate-mvp-1/plan.md`, `specs/005-gate-mvp-1/release-checklist.md`, `specs/005-gate-mvp-1/research.md`, `specs/005-gate-mvp-1/spec.md`, `specs/005-gate-mvp-1/tasks.md`, `specs/006-planes/contracts/ci.md`, `specs/006-planes/contracts/covers-api.md`, `specs/006-planes/contracts/dataset.md`, `specs/006-planes/contracts/db-api.md`, `specs/006-planes/contracts/ui.md`, `specs/006-planes/data-model.md`, `specs/006-planes/design-comps.md`, `specs/006-planes/plan.md`, `specs/006-planes/quickstart.md`, `specs/006-planes/research.md`, `specs/006-planes/spec.md`, `specs/006-planes/tasks.md` (decisión 31.8). Cuando se mergee este PR el SHA desplegado cambia otra vez: la
      equivalencia se vuelve a acreditar con el mismo comando en el PR de T109. **Reacreditada en el PR de T109 (2 dic 2026):**
      `git diff --name-only 2a99a3e f99d99d` (el merge del PR C) lista **29 archivos, todos `.md`**: los 22 de arriba más
      `specs/002-cuentas-y-gastos-privados/evidence.md` y `tasks.md`, `specs/003-pareja-y-balances/evidence.md` y `tasks.md`,
      `specs/004-presupuestos-y-metas/evidence.md` y `tasks.md` y `specs/005-gate-mvp-1/states-matrix.md`
- [x] **SHA servido registrado antes de cada verificación en producción** de esta
      checklist (desde el 2 dic 2026, solo lecturas: T077, T078, T078a y T099; decisión 31, precisión del 2 dic 2026) y
      equivalente a `2a99a3e`. La regla de no mergear durante la vuelta atrás se aplica a V12,
      antes del uso real. SHA por sesión: `3535a3d`, equivalente a `2a99a3e`, el 2 dic 2026 (decisión 31.8; F123-7). Desde las
      precisiones del 1 dic 2026, T098 corre en `juntia-dev` (su commit construido va en §8)
      y T097 va antes del uso con datos reales, donde se aplica la misma regla
- [x] Superficie interna: `/interno/primitivos` en producción devuelve 404 con el host
      propio y con uno no autorizado, sin el título interno en HTML ni RSC (FR-014). T077, PASS
      (2 dic 2026, 05:08 UTC): HTML con el host propio, 404 sin el título; con un host no autorizado,
      404 sin el título; RSC, 200 con la carga `notFound` y sin el título, el comportamiento ya aceptado
      el 29 nov
- [x] Variables de producción: ninguna clave secreta con prefijo `NEXT_PUBLIC_` (solo
      nombres revisados) (FR-015). T078, PASS (2 dic 2026): en Project, `SITE_URL`,
      `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; en Shared, «No shared
      variables linked» ([evidence.md](evidence.md), «Paso 5»)
- [x] Migraciones de producción = repositorio (FR-015; T078a): comparación **de solo lectura**
      de `supabase_migrations.schema_migrations` de producción con las migraciones del
      candidato y su etiqueta `db-prod-*`; coinciden una a una: **sí** (T078a, 2 dic 2026: 13 de 13) (F131-5; método
      ratificado por los fundadores el 1 dic 2026, «si las tres»). SHA: `2a99a3e` (y `db-prod-2026-11-23`). **Una
      discrepancia bloquea la aceptación técnica**. *Constancia:* antes, «la comprobación
      de `backup.sh` contra la última `db-prod-*` pasa»; `backup.sh` la conserva para cuando
      se haga la copia

## 3. Exportación y acceso (paso 6)

- **Todo este apartado es «TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026). V3 con la parte A de V10 (T081, T089) y V11
      con el límite de correos (T090) se hacen antes del primer dato real; sin casilla en la checklist de
      declaración; ver «Trasladadas». Salida efectiva: [evidence.md](evidence.md), «Antes del uso con datos reales» (F132-3). *Constancia de las casillas:*

  > - [ ] Fundador 1, dentro de V3 y antes de eliminar el gasto ficticio: JSON y CSV se descargan
  > y traen ese gasto (FR-060, nivel A; decisión de los fundadores del 1 dic 2026, «Sí, dividir V10»; decisión 31)
  > - [ ] Fundador 2: ídem (FR-060, nivel A)
  > - La exportación completa con datos reales (lo suyo autorizado y nada privado del otro):
  > **TRASLADADA (decisión 31) — uso real (nivel B)**, sin casilla aquí (decisión de los fundadores del 1 dic 2026, «Sí, dividir V10»; decisión 31). *Constancia:*
  > las casillas pedían «JSON y CSV descargan, abren, contienen lo suyo autorizado y nada privado del otro»
  > - [ ] Recuperación de acceso por enlace en producción, fundador 1 (FR-063)
  > - [ ] Recuperación de acceso por enlace en producción, fundador 2 (FR-063)
  > - [ ] Límite de envío de correos de Auth copiado del panel: `____`; qué hacer si se
  > alcanza: esperar la ventana o restablecer desde el panel (la dueña) (FR-063)
  > - [ ] Humo de release en producción, fundador 1 (entrar, anotar, Inicio y Actividad,
  > balance, meta, exportar, salir y entrar), sin peticiones a terceros (FR-021, FR-013)
  > - [ ] Humo de release en producción, fundador 2 (FR-021, FR-013)
  > - [ ] Gasto de prueba de V3, por fundador: exclusivamente ficticio e identificable, anotado,
  > editado y eliminado **en el escritorio con la inspección de red activa** (F131-23), persistió
  > y no dejó efectos en saldos, totales ni registros financieros activos; en el iPhone, el
  > teclado y el giro se comprobaron sin guardar. Limitaciones, sin cubrir: el guardado desde
  > el iPhone (trasladado al nivel B, ratificado el 1 dic 2026, «Sí, al nivel B») y, sin Mac,
  > la red del iPhone:
  > fundador 1 sí / no; fundador 2 sí / no (ratificación de los fundadores del 1 dic 2026, decisión 31; F131-2)
  > - [ ] Comprobación breve en el iPhone, fundador 1: teclado nativo al anotar, el importe
  > sigue al girar el teléfono y el gesto de la pila de metas (decisión 31.2; FR-070)
  > - [ ] Comprobación breve en el iPhone, fundador 2: ídem (decisión 31.2; FR-070)

## 4. Despliegue y recuperación (paso 6)

- **Vuelta atrás ensayada (V12, T091): «TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026), sin casilla aquí. Salida efectiva: [evidence.md](evidence.md), «Antes del uso con datos reales», entre dos despliegues compatibles con el mismo esquema y nunca de vuelta a `2a99a3e` (F132-3, F132-4). *Constancia:*
  > Instant Rollback al despliegue anterior y vuelta al candidato, sin tocar la base de datos. Identificadores: `____` → `____` → `____` (FR-064)
- [x] **Regla escrita:** la vuelta atrás sin tocar la base solo vale entre despliegues sin
      migraciones intermedias; si hubo una, se decide antes (FR-064). Escrita aquí y en V12, con dos despliegues compatibles
      con el mismo esquema y nunca de vuelta a `2a99a3e` (F132-4)

## 5. Copias, restauración y migraciones (paso 6 y antes de declarar; decisión 30; la restauración real, antes del uso con datos reales desde el 1 dic 2026)

- [x] 002-T097 (2 dic 2026: **no hay copia, lo esperado**, porque producción no tiene datos reales): hubo copia antes del primer movimiento real, o se registró que no y se
      hizo de inmediato, informando a los fundadores (FR-004). **Caso válido (decisión 31, precisiones y ratificación del 1 dic 2026;
      F131-14):** sin datos reales en producción, «no hay copia y es lo esperado»; esta casilla
      se cierra así, sin T079 ni V14
- **Cadencia: «TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026; la escribe T097), sin casilla aquí. *Constancia:* **Cadencia escrita:** copia semanal los `________` (**desde el uso con datos reales**;
      ratificación de los fundadores del 1 dic 2026, decisión 31) y una antes de cada migración de producción, **también la de
      Planes**. **Pérdida máxima aceptada: 7 días** (decisión de los fundadores, Q9).
      Dueño: `________`. Recordatorio: evento semanal en su calendario (FR-062)
- **Restauración real (FR-061): trasladada, sin casilla aquí** (decisión 31, precisión del 1 dic 2026). Pasa a la
      condición previa al uso con datos reales: ver «Trasladadas». *Constancia:* la casilla
      pedía una restauración real tras el paso 6 y antes de declarar (decisión 30.5)
- [x] **Antes de cada migración de producción:** una copia y el «sí» de un fundador antes
      de cada paso de escritura (regla vigente, FR-065). Ratificada el 1 dic 2026, también para las migraciones de Planes.
      **Desde el 2 dic 2026 (maestro, decisión 32.4; F135-8):** mientras producción no tenga datos reales, cada migración
      registra «no hay copia, lo esperado» (caso de 002-T097) tras **comprobar en solo lectura** que no hay datos reales, y
      esa comprobación queda registrada en cada migración. Con el primer dato real, la copia es obligatoria. El «sí» de un
      fundador antes de cada paso de escritura sigue igual

## 6. Plan Free de Supabase (FR-066)

- [x] **Cómo se detecta una pausa:** el panel de Supabase marca el proyecto como pausado
      y la app no puede leer; la dueña recibe el aviso por correo. Confirmado por los fundadores el 2 dic 2026 («Sí, confirmado»): la dueña conoce el procedimiento escrito (FR-066)
- [x] **Cómo se reactiva:** la dueña, desde el panel («Restore project»); se comprueba la
      app al terminar. Confirmado por los fundadores el 2 dic 2026 («Sí, confirmado»): la dueña conoce el procedimiento escrito (FR-066)
- [x] **No se usa un «ping»** como garantía de que no se pause. Confirmado por los fundadores el 2 dic 2026 («Sí, confirmado»): la dueña conoce el procedimiento escrito (FR-066)

## 7. Eliminación de cuenta y pendientes de lanzamiento (FR-067, Q8)

- [x] Procedimiento manual de [contracts/account-deletion.md](contracts/account-deletion.md)
      ensayado en `juntia-dev`, con recuentos antes y después, en los dos casos de D2
      (opción a: sin pareja y con pareja), cada uno con su manifiesto de aprobaciones y
      exportaciones y hasta el estado `verified` (sin datos ni cuentas de Auth). V15 (T053), 2 dic 2026, sobre `2a99a3e`:
      pareja `47100144` (125 → 0, `verified`, espera real de 3600 s) y sola `db5ecf84` (28 → 0, `verified`); sin
      confirmaciones `f9996e53`, rechazado; `--abort` desde `locked` `c67673ed`, persona desbloqueada y con sus datos; Auth
      4 → 1; `check-invariants: ok` antes y después. Desviación aprobada por los fundadores: espera de 60 s en «sola» y
      «abort». Detalle en [evidence.md](evidence.md), «Ensayo del borrado de cuenta en `juntia-dev` (V15, T053)»
- **Mi cuenta → Privacidad en producción: «TRASLADADA (decisión 31) — antes del uso real»** (decisión 31, precisión del 2 dic 2026), con V3, sin casilla aquí. *Constancia:* Mi cuenta → Privacidad dice en producción que la eliminación no está disponible y
      cómo pedirla
- [x] **Trasladados al gate de apertura al público (nivel C; decisión 31.4), no a MVP-1:**
      eliminación en la interfaz, términos legales definitivos, correo propio, apertura del
      registro y cierre de la enumeración por la API de Auth. **Revisión legal antes de
      abrir la app a terceros.** Esta casilla acredita que el **traslado** está registrado
      con su condición y su responsable, no que se hayan hecho (F123-6). Registrado en el maestro, 31.4: «Se suman a los
      requisitos públicos que ya existían», con su condición (si los fundadores deciden abrir Juntia) y sus responsables
- **Sin objeto, sin casilla (decisión 31, segunda precisión del 1 dic 2026):** ya no hay cuentas de prueba en producción.
      *Constancia:* **Cuentas de prueba de la sesión concentrada de FR-013 eliminadas** con el
      procedimiento completo de [contracts/account-deletion.md](contracts/account-deletion.md),
      tras T098 y T099: estado `verified`, recuentos antes y después sin datos, con la
      copia del mismo día que exige su procedimiento (maestro, decisiones 30 y 31.1;
      T099a). La copia cifrada posterior pasa a la condición previa al uso con datos reales
      (decisión 31, precisión del 1 dic 2026)

## 8. Datos y registros (tras el paso 6, antes de declarar; decisión 30)

- [x] Tabla de idempotencia sin purga en MVP-1 (`juntia_data.idempotency_records`, T099, 2 dic 2026); tamaño medido: `15` filas, `0,03` MB (32.768 bytes); su
      revisión, en la lista de MVP-2 (FR-068, Q12)
- [x] **Lista de MVP-2 con dueño (T101; FR-083)**, aceptada por los fundadores el 2 dic 2026 («Sí, las dos»); en [evidence.md](evidence.md), «Lista de MVP-2»
- [x] **Excepción de Android prorrogada más allá de MVP-1 (T102; decisión 12)**: **EXCEPCIÓN APROBADA** por los fundadores el 2 dic 2026 («Sí, las dos»), con los cinco datos en [evidence.md](evidence.md). No es «verificado»: la revalidación con un Android real sigue en el nivel C. T003 hecha (F132-5)
- [x] **Sesión concentrada de FR-013 en `juntia-dev` (T098; decisión 31, segunda precisión del 1 dic 2026).** PASS, ratificado por los fundadores el 1 dic 2026 («Sí, PASS»); detalle en [evidence.md](evidence.md).
      Campos efectivos (F131-10):
      - commit construido: `2a99a3e`;
      - migraciones de `juntia-dev` = las del candidato del MVP-1, sin las de Planes: **sí**
        (F131-7); versiones aplicadas: las 13 de `evidence.md` (F131-18);
      - captura de stdout y stderr del `next start` en ejecución (F131-13);
      - bloques (inicio, fin, recuentos, resultado): los 7 bloques y los 15 tramos de `evidence.md`, todos con 0 y PASS;
      - los bloques cubren la sesión entera, sin huecos: **sí**;
      - operaciones y errores provocados ejecutados: la tabla de bloques de `evidence.md`;
      - búsquedas (importes, comercios, notas, correos y tokens) y sus recuentos: 17 búsquedas, 0 coincidencias; control 17 de 17;
      - resultado: PASS / FAIL / NO VERIFICADO. **PASS solo si todos los bloques son PASS**
        (F131-18). Una **captura fallida** (sin capturar, o con un hueco) da NO VERIFICADO y esta
        casilla no se marca. Un **bloque sin líneas** con la captura funcionando, acreditada por el
        arranque y por un error provocado de control, cuenta como 0 coincidencias (ratificado el
        1 dic 2026, «Sí, PASS»; F131-33). Captura funcionando: arranque 6 líneas, error de control `expenses: idempotencyKeyReused` a las 15:06:22Z.

      No cubre las líneas propias de Vercel en producción; la revisión repetida de los 7 días
      sigue en producción (30.6), fuera de esta checklist.
- *Histórico de esta casilla, no rige desde el 1 dic 2026:*

  > **Enmienda (decisión 31, segunda precisión del 1 dic 2026):** la sesión se hace en `juntia-dev`, con un build de
  > producción, y se revisan los registros del servidor de la app (salida estándar del
  > build), por bloques, con las mismas búsquedas y resultado. No cubre las líneas propias
  > de Vercel en producción, y no se presenta como tal. Commit construido: `____`.
  > Lo que sigue en esta casilla queda como constancia de lo que se pedía en producción.
  > Registros de ejecución de Vercel de la sesión concentrada en producción: cero
  > coincidencias de importes, comercios, notas o tokens (se registran las búsquedas,
  > no las líneas) (FR-013). **Decisión 30, nota del 27 de noviembre de 2026:** la
  > sesión la ejecuta un agente con dos cuentas de prueba dedicadas, tras el paso 6, y
  > recorre las operaciones de la corrida completa con errores controlados, solo con
  > sesiones normales de usuario de esas dos cuentas (F118-1). Se registra (F118-2):
  > commit candidato: `____`; identificador del despliegue: `____`; inicio y fin de la
  > ventana: `____`; los registros disponibles cubren toda la ventana: sí / no;
  > operaciones y errores controlados ejecutados: `____`; búsquedas y recuentos: `____`;
  > resultado: PASS / FAIL / NO VERIFICADO. Una consulta vacía o una ventana sin
  > acreditar es NO VERIFICADO y esta casilla no se marca. Revisión por bloques
  > mientras se ejecuta la sesión (F118-6 y F118-9; retención de Hobby: 1 hora, según
  > https://vercel.com/docs/logs/runtime#limits y https://vercel.com/docs/plans/hobby; la suscripción real la comprueba la dueña;
  > las 4.000 filas son un antecedente de enero de 2026 que ya no figura en las páginas
  > actuales). Límites efectivos de volumen comprobados antes de la revisión: `____`.
  > Cada bloque se revisa con margen antes de que expire; un bloque que pudo
  > truncarse no está cubierto. Bloques (ventana, recuentos, resultado): `____`. Los bloques cubren la
  > ventana completa sin huecos: sí / no. La sesión es PASS solo si todos los bloques
  > son PASS y la cubren entera. Cronología (F118-5): orden
  > efectivo de la sesión y de T099: `____`; la medición de idempotencia incluye sus
  > operaciones: sí / no. (T097 ya no va antes de declarar; decisión 31, precisión del 1 dic 2026.)
  > No vale la corrida de `juntia-dev`. La revisión se repite durante la
  > validación por uso real (30.6), fuera de esta checklist. *Constancia:* hasta el
  > 27 de noviembre pedía una semana de uso en producción con actividad representativa

## Trasladadas (decisión 31)

Sin casilla en esta checklist. Ninguna se marca como superada; cada una tiene su
destino, su condición y su responsable (maestro, decisión 31.5).

| Verificación | Nivel | Condición | Responsable |
| --- | --- | --- | --- |
| V3 entero con la parte A de V10 (T081, T089), V11 con el límite de correos (T090), V12 (T091), la cadencia de copias y «Mi cuenta → Privacidad»; V16, las siete celdas de FR-041 en `juntia-dev` (T104a). Salida: [evidence.md](evidence.md), «Antes del uso con datos reales» | Antes del uso con datos reales | Antes del primer dato real, cuando Planes y la planeación estén en producción (30.6; desde el 2 dic 2026, con la condición y la secuencia de la decisión 32) | Los mismos responsables de cada tarea (decisión 31, precisión del 2 dic 2026) |
| T079 copia y V14 restauración real (FR-061, SC-009; T097), con el SHA y el esquema vigentes al empezar el uso real (F131-8). La copia posterior al borrado (T099a) quedó sin objeto | Antes del uso con datos reales | Antes del primer dato real en producción; hoy, precondición de T094 | El fundador con gpg y el gestor (decisión 31, precisión del 1 dic 2026) |
| V10 completa: exportación con datos reales (FR-060) | B | En el periodo de la 30.6 | Cada fundador (decisión de los fundadores del 1 dic 2026, «Sí, dividir V10»; decisión 31) |
| V1 F02 (FR-032); V4 teclado y safe areas (FR-044); V6 back-swipe y V7 US-12 (FR-070, FR-055); V8 tema (FR-072) | B | En el periodo de la 30.6 | Los fundadores; el gestor registra |
| V2 S1–S5 y `[P]` (FR-030, FR-033, FR-034; SC-010); V5 VoiceOver y contraste (FR-070); V9 CLS en iPhone con el Mac (FR-071); Android real | C | Si los fundadores deciden abrir Juntia | Los fundadores; el gestor prepara y registra |

## Firmas

Las firmas se quedan con los fundadores (F85-6). Aquí solo consta que existen. Las filas se rellenan en T108, con el rol y
la fecha; no se escribe ninguna firma antes:

| Rol | Firmada (sí/no) | Fecha |
| --- | --- | --- |
| Gestor (Claude Code, sesión principal) | sí | 2 dic 2026 |
| Fundador 1 | sí | 2 dic 2026 |
| Fundador 2 | sí | 2 dic 2026 |

**Evidencia (T108):** a la pregunta «¿ustedes firman la checklist del gate y aprueban el PR C para que la dueña lo mergee?», los
fundadores respondieron el 2 dic 2026, literal: «Sí, firmamos y aprobamos» (vía el gestor). **Evidencia de la firma del gestor:** el GO definitivo
de la revisión adversarial de GPT en la ronda 5, sobre `52f5695`; el HEAD y los archivos verificados por el gestor con `gh pr view`
y `gh pr diff` (solo `.md`); y las casillas comprobadas contra `evidence.md` en las rondas 1 a 5. *Constancia:* en `dbf07e1` esta
fila estaba sin rellenar.
