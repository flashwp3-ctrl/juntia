# Quickstart · Validar Planes

Guía de validación, no de implementación. Dice qué se ejecuta y qué tiene que
salir para dar por buena cada parte. Los comandos son los de `docs/TESTING.md`
§2; las cifras, las de [contracts/dataset.md](contracts/dataset.md). Nada de esto
se ejecuta antes de que exista el código de los PR A, B y C.

## Requisitos

- Rama del PR correspondiente, con `npm ci` hecho.
- `.env.test` creado por un fundador para iterar contra `juntia-dev`
  (decisión 18). Si no existe, se pide; no lo crea el agente.
- Un solo agente a la vez contra `juntia-dev`, con el guardia de destino.

## 1. Base de datos y privacidad (PR A)

**Antes que nada, la sonda de ADR-015 V1** (primera tarea bloqueante del PR A,
research R11): con los roles, los permisos y el `auth.uid()` reales, Tomás elimina
un plan compartido con un gasto privado de Sara. Tiene que salir: la etiqueta
borrada físicamente y un evento con actor Tomás y `visible_to_user_id` = Sara.
**Si no sale, el PR A se para.**

```bash
npm run db:dev:reset
npm run test:db:dev            # pgTAP: 14, 14a, 14b y 14c
npm run test:integration:dev   # outings, outings-races, export, account-deletion
npm run test:unit              # src/domain/outings
```

Tiene que salir:

- D-1: total 2.400.000, desglose 38/33/17/8/4 %, Sara +50.000 y Tomás −50.000,
  idéntico leído por Sara y por Tomás, con P1 y sin P1 (US-3, escenario 5).
- D-2, D-3 y D-4: las cifras de `dataset.md`, con las dos comparaciones de la
  matriz de Q24 (invariancia por etiqueta y transición de financiación).
- D-6: los cuatro bloqueos rechazados por llamada directa; la edición del importe
  y la anulación aceptadas; Mover a Pareja de un plan privado cerrado rechazado
  antes de anular nada.
- D-7: confirmación 3 y 2; evento «2»; evento privado con `visible_to_user_id` =
  Sara también cuando elimina Tomás; ninguna de las tres cuentas lee
  `audit_events`.
- SC-001: Inicio, Balance, presupuestos, Análisis y DEC-G04 idénticos con y sin
  etiquetas.

## 2. Pantallas (PR B)

```bash
npm run verify                 # lint, tipos, dominio y componentes
npm run e2e:dev                # specs 1, 2 y 3; la 3 con el paso de plan
```

Y a mano, a 390 y 1440 px, en claro y en oscuro, comparando con los comps:

1. Crear «Cartagena» compartido con fechas y presupuesto; Tomás lo ve igual.
2. Anotar en Nosotros: la sugerencia aparece sin seleccionar; guardar sin tocarla
   deja el gasto sin plan.
3. Detalle de D-1 con las cifras de arriba; la variante excedida dice «Se pasaron
   por $300.000» con texto y forma.
4. Vista de Sara con la línea de privados y vista de Tomás sin rastro.
5. Cerrar: el plan sale de Anotar y de Editar gasto, la interfaz explica cómo
   reabrir y el histórico lo muestra.
6. Eliminar: el número de la confirmación es el de quien elimina, y los gastos
   siguen en Actividad.
7. US-12: el gasto habitual sin plan, cronometrado en el iPhone de un fundador,
   sigue con mediana < 10 s (SC-003). Lo mide un fundador.

## 3. Fotos · trasladadas

Las portadas salen de esta spec (P-1 d, 30 nov 2026). No hay nada que validar de
fotos en la 006: tarjetas y héroe muestran siempre el fallback, y eso se comprueba
en el paso 2.

## 4. Aceptación

- `[V]` cerradas con su salida en el PR que las trae (`plan.md`, tabla de `[V]`).
- SC-006: los dos fundadores leen el total, el presupuesto y «Quién pagó» de un
  plan real sin ayuda, y ninguno lee la diferencia como una deuda. Lo registra el
  PR de cierre documental, sin cifras reales.
- CLS = 0 en las rutas nuevas con el job `release` lanzado a mano
  ([contracts/ci.md](contracts/ci.md)).

> **Al cierre (T079, 3 dic 2026).** Los criterios de arriba se conservan como antecedente.
>
> - **SC-006:** se hizo con un escenario ficticio, por la enmienda 32.5. La prueba con un
>   plan real queda en el nivel B.
> - **CLS = 0:** las rutas de Planes y Actividad quedan bajo la ampliación de la 26.1:
>   CLS ≤ 0,0004, solo por fuentes tardías (maestro §15.1 y §15.10).
> - Los resultados están en [evidence.md](evidence.md).
