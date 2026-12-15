# Comps de diseño · 009 Créditos y deudas (09·1 a 09·3)

**Estado: aprobados** el 11 de diciembre de 2026 por los fundadores, con el
literal «Aprobadas» (Alejandro). Respondieron también las cuatro preguntas que
dejaron los comps (K-1 a K-4, en la spec, «Session 2026-12-11 · Comps»). El gestor
transmitió los textos. La aprobación visual **no verifica** las `[V]`, que siguen
abiertas. Con ella queda hecha T020, el paso 2 del Plan y la condición del PR B.

**Jerarquía** (`AGENTS.md` §2). De mayor a menor:

1. el maestro y sus decisiones;
2. ADR-022 · Créditos y amortización, y los ADR que cita, con los contratos de
   dinero y privacidad;
3. el sistema de diseño de `docs/design/` y las convenciones de
   `docs/CONVENTIONS.md` y `docs/GLOSSARY.md`;
4. la spec 009;
5. los comps.

Los comps **no deciden el alcance**, y **un comp no modifica un ADR**, ni la spec,
ni una decisión: si un comp contradice algo de más arriba, manda lo de arriba y el
comp se corrige en la implementación.

## Dónde están

En [comps/](comps/README.md): 57 capturas PNG, una por mesa, con el SHA-256 de
cada una en `comps/SHA256SUMS.txt` y la fuente en `comps/src/`. **La
implementación y el PR B se contrastan contra esas capturas.** No hay artifact
vivo que pueda diferir de ellas.

Cubren solo los tres patrones nuevos (spec, «Patrones de pantalla»; 34.27). La
lista, los formularios, las hojas y los estados vacío, de carga y de error
reutilizan los aprobados y no se dibujaron:

- **09·1 · Detalle del crédito**, estados a–g: normal, recién registrado desde
  un punto de partida, saldo del extracto desactualizado, cuota del banco que no
  cuadra, cuota nueva del banco tras un abono, crédito pagado y Nosotros;
- **09·2 · Tabla de cuotas**, a–e: alrededor de hoy, con un abono, el final, el
  tramo «sin desglosar» y con seguros;
- **09·3 · Comparación del simulador**, a y b: abono único y abono mensual.

Cada una a 390 y 1440 px, en claro y oscuro, y una mesa final con D-1 a D-5 y los
once criterios de `design-prompt.md`.

## Cómo se hicieron: sin Claude Design

`design-prompt.md` pedía hacer los comps como artifact de diseño, a partir del
artifact con el diseño actual. No fue posible:

- el proyecto de Juntia en Claude Design pasó a claude.ai y **no acepta
  cambios**: cada escritura responde que el proyecto se movió;
- la sesión de los comps no puede leer ese artifact ni el de la 008;
- el servidor de Claude Design deja de funcionar a más tardar el 14 de diciembre
  de 2026.

La sesión hizo los comps en local, con el kit aprobado de Recurrentes
(`recurrentes/kit.css` y `kit.jsx` del proyecto de Claude Design, leídos antes de
la mudanza) copiado tal cual: los mismos tokens de I2 Bosque & Arena, Brygada
1918, Onest, Spline Sans Mono y Phosphor. Lo nuevo de la 009 (las tramas del
desglose, las marcas de la tabla y la tarjeta del simulador) se construyó con esos
tokens y va marcado `[P]`. Las capturas salen de Playwright.

**El gestor lo resolvió el 11 de diciembre de 2026, según la 34.27:** Claude
Design ya no acepta cambios, los comps salen del kit aprobado y la dirección no
cambia. Los fundadores aprobaron estos comps, no los de un artifact.

## Cómo se revisaron

Una ronda de la sesión de diseño antes de la aprobación:

- **Contenido**: los once criterios de `design-prompt.md`, DEC-R17, DEC-G04,
  FR-056 (supuesto frente a registrado) y la ausencia frente al cero.
- **Copy**: ningún texto prohibido en las pantallas.
- **Mecánica**: una auditoría con Playwright de cada mesa, sin desbordes
  horizontales y sin acciones de menos de 44 px.
- **Cifras**: S1 a S5 recalculados con la aritmética de ADR-022; las filas de
  control de `contracts/casos-sinteticos.md` coinciden exactamente.

## Respuestas a D-1 a D-5

Son las de los comps aprobados (`comps/09-fin-respuestas.png`):

| # | Respuesta |
| --- | --- |
| D-1 | Barra y lista. La lista lleva la información (ícono, nombre e importe); la barra la refuerza y se oculta al lector de pantalla. Capital liso, interés rayado y seguros punteado |
| D-2 | A 390, filas que se expanden, agrupadas en «Vencidas según la tabla», «Próxima» y «Futuras». Cada fila muestra cuota y saldo después; al tocarla, capital, interés y seguros |
| D-3 | Una pantalla propia, hija del detalle, en los dos anchos. A 1440, las alternativas lado a lado y los supuestos a la izquierda |
| D-4 | Dentro de «Pagado hasta hoy según la tabla», bajo el capital, y repetida al pie de la tabla. Texto: «Aunque el capital baja la deuda, la cuota completa, capital incluido, sigue contando como gasto del mes en Inicio y en Actividad» |
| D-5 | Una tarjeta neutra «Responsabilidad acordada · informativa», con avatares, porcentaje y la parte de cada uno, sin flechas ni «debe», y una línea que dice que no crea deudas en Balance |

**Cambio a D-4 (15 de diciembre de 2026, #200, M3).** La verificación por agentes encontró que la frase de D-4 no se
entendía. Los fundadores decidieron, literal: «Corrige con tu criterio». El texto pasa a ser:

- Dentro de «Pagado hasta hoy según la tabla» y al pie de la tabla: «En Inicio y en Actividad, la cuota completa cuenta
  como gasto del mes, aunque una parte sea capital que baja la deuda.»
- Nuevo, junto al desglose de la próxima cuota en el detalle: «Para tu presupuesto, la cuota completa cuenta como gasto
  del mes, aunque una parte sea capital.»

FR-064 se sigue cumpliendo. El comp `comps/09-fin-respuestas.png` no se rehace.

## Notas para la implementación

El PR B las recoge **sin otra ronda de diseño**. No cambian el alcance.

1. **Texto al 200 %.** Los comps usan tamaños fijos en px y no lo prueban. Se
   verifica en la implementación con Playwright: sin scroll horizontal ni
   importes cortados (FR-100).
2. **Contraste AA** de las tramas de interés y seguros y de la tinta secundaria
   de las filas vencidas, sobre todo en oscuro: se mide en la implementación.
3. **09·1d** usa las cifras de S1, que sí cuadran, solo para mostrar el aviso. El
   caso real que lo dispara es S4b, con la tolerancia de ADR-022 §3.7.
4. **«Terminado según la tabla»** (K-1) no está dibujado. Va con el lenguaje de
   supuesto de «vencida según la tabla», sin check ni «Pagado».
5. **Sin seguros** (K-3): «Sin seguros declarados» en el detalle y la columna
   oculta en la tabla, con la línea que lo dice. Nunca $0.
6. **El prellenado de la hoja de abono** desde el simulador (K-4) es parte del
   alcance de T027.
7. **Lo que no se midió**: el CLS, el foco con teclado y el lector de pantalla. Van
   a la verificación de la implementación con Playwright y axe (FR-100).
8. **Las fechas y el crédito de 36 cuotas de 09·1f** son del comp. Las pruebas
   usan los casos de la spec.
