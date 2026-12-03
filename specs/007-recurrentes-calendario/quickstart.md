# Quickstart · Validar Recurrentes

Cómo comprueba cada PR que está listo. Los comandos son los de `docs/TESTING.md`;
se ejecutan contra `juntia-dev`, nunca contra producción. Ningún agente lanza CI.

## Requisitos

- Rama del PR actualizada con `main` por merge (sin rebase ni force-push).
- Variables de `juntia-dev` en el entorno local (nunca en el repositorio).
- Migraciones del PR aplicadas en `juntia-dev` con `npm run db:dev:reset`.

## 1. Base de datos, seguridad y dominio (PR A1)

```powershell
npm run db:dev:reset
```

```powershell
npm run test:db:dev
```

```powershell
npm run test:integration:dev
```

```powershell
npm run test:unit
```

```powershell
npm run verify
```

Listo cuando:

1. la salida de C1, C2 y C3 (primera tarea bloqueante, D2) está pegada en el PR **antes** de
   cualquier otra tarea, y ninguna falló;
2. los archivos `15*.test.sql` pasan, y `08_money_functions`, `11_shared_money`,
   `13_goals` y `14c_outings_move` pasan **sin cambios**;
3. la tabla de casos del calendario da lo mismo en dominio y SQL (P2);
4. SC-001: las cifras de Inicio, Actividad, Balance, presupuestos, Análisis y
   DEC-G04 son idénticas con y sin el dataset de recurrencias;
5. la exportación de Tomás es idéntica byte a byte con y sin las programaciones
   privadas de Sara (P4);
6. el ensayo de borrado de cuenta deja cero filas del alcance en las seis tablas;
7. el restaurador (`scripts/order-restore-data.mjs`, `check-invariants.sql`,
   `restore-planning.test.ts`, `12_restore_schema.test.sql` y el ensayo de
   `restore-drill.sh`) conoce las tablas nuevas y restaura las historias
   protegidas sin suspender un trigger nuevo (research R14; F141-5);
8. no existe ninguna sustitución del reloj en la base, y `today_bogota()` y las
   lecturas usan la expresión canónica (research R18; F141-24); el ancla histórica
   se restaura por la vía administrativa (research R14; F141-20);
9. el ensayo real de medianoche de la reanudación tiene su salida en el PR
   (research R18; F141-29);
10. las `[V]` de A1 (plan.md) llevan su salida en el PR.

## 2. Pantallas del núcleo (PR A2)

```powershell
npm run e2e:dev -- tests/a11y/recurrences.a11y.ts
```

Listo cuando hay capturas a 390 y 1440 px, claro y oscuro, de 07·1–07·5 y
07·8–07·13; el Deshacer de 6 s funciona en gasto, ingreso y aporte, y falla
honestamente en los casos de concurrencia de research R9.

## 3. Calendario y avisos (PR B)

```powershell
npm run e2e:dev -- tests/e2e/recurrences.e2e.ts
```

(la spec del sexto hueco, D3). Después, `npm run e2e:dev`
completo antes del push.

Listo cuando el total b2 cuadra con D-6 de [contracts/dataset.md](contracts/dataset.md);
el módulo de Inicio no muestra importes y reaparece solo con una instancia nueva
del contexto; SC-008 y CLS medidos.

## 4. Atajos (PR C)

`npm run test:db:dev` y `npm run test:integration:dev` con
`16_capture_presets.test.sql` y `presets.test.ts`; captura de 07·14; el gasto
habitual sin atajo mantiene su tiempo (US-12).

## 5. Migraciones en producción (A1, B y C)

Las aplica el gestor, nunca un agente de código, con el protocolo de research R15
(FR-065 y decisión 32.4; F141-6). Para cada una de las cinco migraciones:

1. Una consulta de solo lectura comprueba si hay datos reales.
2. Si no los hay, se anota «no hay copia, lo esperado» con la salida de la consulta.
3. Si los hay, la copia es obligatoria y se anota su verificación.
4. Alejandro da su «sí» antes de cada paso de escritura. El «Sí, sin copia» de
   Planes no se reutiliza.

## 6. Aceptación

- Verificaciones humanas de plan.md, con los criterios aprobados **tal cual**, sin
  ampliarlos ni reducirlos (F141-14, F141-26):
  - **SC-004** (spec, literal): «Confirmar cuesta un toque desde el calendario o
    desde «Por confirmar» en Recurrentes (el aviso; el módulo de Inicio solo lleva
    allí, C-1) **solo** cuando la instancia es de importe fijo (en ingresos,
    además, de certeza fija; F101-17), nada cambió y no hay un movimiento
    compatible sugerido por resolver; el gasto habitual sin recurrencia ni preset
    sigue en mediana < 10 s en teléfono real (US-12).» La mediana < 10 s es del
    **gasto habitual**, no de confirmar una recurrencia;
  - **SC-005** (spec, literal): «Los dos fundadores distinguen sin ayuda, en una
    prueba con sus propios datos, lo previsto de lo real en el calendario, y
    ninguno interpreta un ingreso previsto, un aporte programado o el total de
    previstos, si existe, como dinero recibido, reservado o disponible.» Por la
    enmienda 32.5, la prueba de este slice usa un escenario ficticio, sin rebajar
    nada más del criterio. La prueba con datos propios queda en el nivel B;
  - **US-12.**
- PR de cierre documental con `evidence.md` y las `[V]` cerradas con su salida.
  P7 (a) ya está reconciliada en spec FR-004 y en el maestro 29.3 (F141-17); el
  cierre solo la cita.
