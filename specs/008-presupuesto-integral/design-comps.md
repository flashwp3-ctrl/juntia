# Comps de diseño · 008 Presupuesto integral v1 («Distribución mensual»)

**Estado: aprobados** el 10 de diciembre de 2026 por los fundadores, con el
literal «Aprobados, con notas (Recomendado)». El nombre visible elegido es
**«Distribución mensual»**, con el literal «Distribución mensual (Recomendado)»:
la 28.7 queda resuelta. El gestor transmitió los dos textos (maestro §15.10,
decisión 34.24). Las «notas» de la aprobación son las de la sección «Notas para
la implementación», abajo. La aprobación visual **no verifica** las `[V]`, que
siguen abiertas.

**Jerarquía** (`AGENTS.md` §2). De mayor a menor:

1. el maestro y sus decisiones (§15, en especial la decisión 34);
2. ADR-021 · Distribución mensual, aceptado el 10 de diciembre de 2026, y los ADR
   que cita, con los contratos de dinero y privacidad;
3. el sistema de diseño de `docs/design/` y las convenciones de
   `docs/CONVENTIONS.md` y `docs/GLOSSARY.md`;
4. la spec 008;
5. los comps.

Los comps **no deciden el alcance**, y **un comp no modifica un ADR**, ni la spec,
ni una decisión: si un comp contradice algo de más arriba, manda lo de arriba y el
comp se corrige en la implementación. Con su aprobación quedan cumplidos los
puntos 2 y 3 de «Lo que hace falta para pasar a Plan» de la spec (34.12). Ni la
aprobación ni este documento autorizan la implementación: lo siguiente es el
gate de Plan (ADR-012).

## Dónde están

Son un **artifact de diseño**, ya no páginas de Claude Design como en la 006 y la
007:

- artifact: <https://claude.ai/artifact/7jf4PyxAZb8S1Jm3cPoCma>;
- páginas: **«13a Distribución 08·1–08·6»** y **«13b 08·7–08·12»**.

Salen del prompt de `design-prompt.md` (PR #171), que pedía partir del artifact
con el diseño actual del proyecto, en la dirección I2 Bosque & Arena, sin
reabrirla. Las cifras son ficticias (`design-prompt.md`, «Datos de ejemplo») y
pueden no coincidir con las de los escenarios de la spec: las pruebas usan las de
la spec. A diferencia de la 007, este PR no trae capturas PNG: si difieren, manda
el artifact.

**Referencia inmutable (PR de Tasks, 10 de diciembre de 2026).** El artifact es
vivo y una sesión no lo puede leer (research R18 y R19.2). La versión aprobada
quedó fijada en [comps/](comps/README.md): 27 capturas PNG con el SHA-256 de cada
una y el del paquete aprobado del que salen
(`0d3dd89b450a4060c1a73a4639828b87891595dccac8add575338893b96ef6c8`). **Desde
ese PR, la implementación y el PR B se contrastan contra esas capturas, nunca
contra el artifact vivo**: si el artifact cambia o difiere de ellas, mandan las
capturas. La frase anterior («si difieren, manda el artifact») es del PR #171 y
queda como registro. Las tareas que las usan están en [tasks.md](tasks.md) (T066 y
T067).

## Cómo se revisaron

Cuatro rondas antes de la aprobación:

1. **Revisión de contenido del gestor**: 26 correcciones contra la spec, ADR-021 y
   la decisión 34.
2. **Revisión visual de la sesión de diseño**.
3. **axe, ronda 1**.
4. **axe, ronda 2**. Lo que quedó está en «Notas para la implementación».

El detalle de cada ronda está en las sesiones que las hicieron, fuera del repo;
este documento registra su resultado.

## Notas para la implementación

El Plan y las Tasks de la 008 las recogen **sin otra ronda de diseño**. No
cambian el alcance.

1. **Flechas de mes (13a).** «Mes anterior» y «Mes siguiente» miden 43 × 44;
   tienen que llegar a 44 × 44.
2. **Chips sin rol (13a).** 22 `span.chip` de 40 × 40, sin rol: necesitan el rol
   que les corresponda y un área táctil de 44 × 44.
3. **Volver a Plan (13b).** 8 `span.back` «Plan» de 20 px de alto, sin rol:
   necesitan rol de enlace y 44 px de alto.
4. **Contraste de los controles inactivos.** Los 16 nodos con contraste bajo están
   todos en «08·3 · guardando · campos bloqueados». Son controles inactivos,
   exentos por el criterio 1.4.3 de WCAG; en la implementación hay que verificar
   que el **texto explicativo** de ese estado quede en AA.
5. **Defecto heredado en Inicio (08·1).** El Inicio de 08·1 copia un defecto de la
   referencia 12·4: la fila «En qué se fue» mide 358 px en 350, se corta
   «Restaurantes 121.400» y el contenido se recorta en vertical. Inicio no cambia
   con la 008 (34.6, P-11): hay que comprobarlo contra la app real y, si existe,
   va como **defecto aparte**, no de la 008.
6. **Marcas `[V]` de la sesión de diseño, sin verificar.** Entre ellas: los
   fondos de la variante del 5 de enero, los $950.000 de Tomás, las versiones del
   historial de Yo, los meses de ejemplo de Nosotros y si «Por confirmar» respeta
   lo privado. El Plan las verifica contra la spec y ADR-021; no se dan por
   hechas.
7. **Lo que no se midió.** El CLS y el foco con lector de pantalla. Van a la
   verificación de la implementación, con Playwright y axe (FR-100; SC-008).

## Lo que los comps concretan de las decisiones 34.15 a 34.23

El prompt se escribió antes de esas decisiones. Lo que rige es la decisión, no el
prompt:

| Decisión | Lo que rige en los comps y en la implementación |
| --- | --- |
| 34.15 | Existe la acción «Quitar ajuste» en un mes futuro, auditada; el prompt la prohibía |
| 34.16 | Un ajuste nunca está «sin base»: hereda la vigente o tiene una propia, también de $0 |
| 34.17 | La primera distribución se crea como vigente desde el mes en curso |
| 34.18 | A una meta lograda o archivada no se le añade una asignación nueva; las que había se conservan con su marca |
| 34.19 | «Lo de Nosotros» existe en Yo solo con pareja activa |
| 34.20 | Un cambio de la cifra de lo común entra en el historial de Nosotros, sin subir su versión ni causar conflictos |
| 34.21 | El vacío de Nosotros muestra las cifras declaradas por persona, con el llamado a crearla |
| 34.22 | «Revisar base» puede confirmarla sin cambiar el importe: renueva su fecha y quita la marca |
| 34.23 | El último mes del horizonte es el mes en curso + 12 |

Las respuestas a las preguntas visuales D-1 a D-22 son las que muestran los comps
aprobados. Este documento no las transcribe: si una no está clara en el artifact,
el Plan la pregunta a los fundadores antes de implementarla.
