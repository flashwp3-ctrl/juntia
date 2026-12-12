# Comps · referencia (010 · Cuentas, activos y patrimonio)

> **Qué es esta carpeta.** Los comps de los tres patrones nuevos de la 010 (10·1
> resumen del patrimonio, 10·2 revisar saldos y 10·3 un bien con su crédito),
> **pendientes de la aprobación de los fundadores** ([design-comps.md](../design-comps.md)).
> Si los aprueban tal como están, el PR B y su gate visual se contrastan **contra
> estas capturas y sus hashes**. Si piden cambios, la versión aprobada reemplaza a
> esta en el mismo PR, antes del merge, con hashes nuevos.

## Procedencia

- **Cómo se hicieron.** Como los de la 009, en local y no en Claude Design (el
  proyecto pasó a claude.ai y no acepta cambios). La cabecera de
  `src/comps-010.html.txt`, con el kit aprobado de Recurrentes (tokens de I2
  Bosque & Arena, Brygada 1918, Onest, Spline Sans Mono y Phosphor) y los
  primitivos de la 009, se copió tal cual de los comps aprobados de la 009
  (`specs/009-creditos-deudas/comps/src/comps-009.html.txt`). Lo nuevo de la 010
  va en su propio bloque de estilos y en `ui.jsx`, y se marca `[P]`. La dirección
  no cambia.
- **Capturas.** 49 PNG, una por mesa, a escala 1×, tomadas con Playwright
  (Chromium) de `src/comps-010.html.txt`.
- **Cifras.** Ficticias, de Ana y Beto, de los casos P1 a P10 de
  [casos-sinteticos.md](../contracts/casos-sinteticos.md); hoy es el 20 de
  diciembre de 2026, como en los casos. Lo que es propio del comp está en
  [design-comps.md](../design-comps.md), «Cifras».
- **Copia verificada.** Volver a capturar `src/comps-010.html.txt` da PNG idénticos
  byte a byte a los de esta carpeta (`sha256sum -c`, 12 de diciembre de 2026).
- **Huella del conjunto:** SHA-256 de `SHA256SUMS.txt` =
  `98bdfa32f8b13f74bbd4c47ffef1b52db25b02f3a23ec569c40f67e0195fd5e4`.

## Qué cubre cada captura

Cada patrón y estado va a **390 y 1440**, en **claro y oscuro**. Los nombres
siguen el patrón `10·1a-390-claro`, con «-» en lugar de «·». Las notas de cada
sección (`[P]`, `[V]` y reglas) están en `src/comps-010.html.txt`; la mesa final,
`10-fin-preguntas.png`, trae las preguntas P-1 a P-10.

| Archivo | Qué cubre | Píxeles | SHA-256 |
| --- | --- | --- | --- |
| `10-1a-1440-claro.png` | 10·1a · Yo de Ana: sin deudas, una cuenta sin saldo y su parte de lo de Nosotros (P1, P6) · 1440 · claro | 1440 × 951 | `0bdb5b2e208f7a1b26b6caf6eccc46c5c219a4919d3efedd16ec369fea316747` |
| `10-1a-1440-oscuro.png` | 10·1a · Yo de Ana: sin deudas, una cuenta sin saldo y su parte de lo de Nosotros (P1, P6) · 1440 · oscuro | 1440 × 951 | `1716a3c77fbf468fedf1fccecbf9bcda1c976600c118dce8e861b623af908888` |
| `10-1a-390-claro.png` | 10·1a · Yo de Ana: sin deudas, una cuenta sin saldo y su parte de lo de Nosotros (P1, P6) · 390 · claro | 390 × 1677 | `edb57ff63323663a08372ba6316965b0a6d1f237f739408d555171f3cb34432a` |
| `10-1a-390-oscuro.png` | 10·1a · Yo de Ana: sin deudas, una cuenta sin saldo y su parte de lo de Nosotros (P1, P6) · 390 · oscuro | 390 × 1677 | `c858a53dda24ce4c35adc0631607952d9c8e9aa339d967c6f037c8a0954499e6` |
| `10-1b-1440-claro.png` | 10·1b · Nosotros, vista de Ana: un bien con su crédito y la parte de cada uno (P4, P5) · 1440 · claro | 1440 × 1018 | `4ca168bfa90204f035c164ab276e3f3547eccbaec7c310cfdd4fbf63ebd37736` |
| `10-1b-1440-oscuro.png` | 10·1b · Nosotros, vista de Ana: un bien con su crédito y la parte de cada uno (P4, P5) · 1440 · oscuro | 1440 × 1018 | `9ff82909f33570db51960795a3e49ec3138716a54a0636492ff1ed2804f1aaa1` |
| `10-1b-390-claro.png` | 10·1b · Nosotros, vista de Ana: un bien con su crédito y la parte de cada uno (P4, P5) · 390 · claro | 390 × 1694 | `69acb5f17b170d55b57fdabb407639365aedbac522f1a42f2bb96f0dae9114fa` |
| `10-1b-390-oscuro.png` | 10·1b · Nosotros, vista de Ana: un bien con su crédito y la parte de cada uno (P4, P5) · 390 · oscuro | 390 × 1694 | `29fca2ecdbee08ae46e38556badb84016e8cc33171ddfb264668240300299d87` |
| `10-1c-1440-claro.png` | 10·1c · Yo, con 4 datos desactualizados (P10) · 1440 · claro | 1440 × 1312 | `571b21adec053e347c07ca5075a64ed70c8a62d80cd878e66b5d07b19932ef7c` |
| `10-1c-1440-oscuro.png` | 10·1c · Yo, con 4 datos desactualizados (P10) · 1440 · oscuro | 1440 × 1312 | `e71cb3971432c99bb207bc0550427380e1d15f03e110a524e9e06f089c68455d` |
| `10-1c-390-claro.png` | 10·1c · Yo, con 4 datos desactualizados (P10) · 390 · claro | 390 × 1918 | `021534a333f70b340252a6c9360494b050fac3191257631803368c8c57c3a7eb` |
| `10-1c-390-oscuro.png` | 10·1c · Yo, con 4 datos desactualizados (P10) · 390 · oscuro | 390 × 1918 | `e8bb1b37145277becb03810fae39a50d388f3ee8860836ff1f0117b70bdc334e` |
| `10-1d-1440-claro.png` | 10·1d · Yo, patrimonio neto negativo (P3) · 1440 · claro | 1440 × 901 | `9433af3c3a9cdb005c73962ef75cd88056577f8a0b650dbb1ad118d98ed2c1bf` |
| `10-1d-1440-oscuro.png` | 10·1d · Yo, patrimonio neto negativo (P3) · 1440 · oscuro | 1440 × 901 | `740d0d025dd0c1f26455a55a04b29a8e6fb39ff25da3218bcc131cf2495626f4` |
| `10-1d-390-claro.png` | 10·1d · Yo, patrimonio neto negativo (P3) · 390 · claro | 390 × 1224 | `c4a3787c69b8d95c760d5c6bafa943b851e68d52d85abb059c801de8ca2054ee` |
| `10-1d-390-oscuro.png` | 10·1d · Yo, patrimonio neto negativo (P3) · 390 · oscuro | 390 × 1224 | `e2ddcbc957b3d3d477aae49381dd687ada3fc3e8c4d003abab50fcdc79a30ca5` |
| `10-1e-1440-claro.png` | 10·1e · Yo, vacío (FR-001) · 1440 · claro | 1440 × 901 | `b6c5d258d75eb207fa4c0040e76ef87f4653cedfaf3500752cd41b8c9ecc431f` |
| `10-1e-1440-oscuro.png` | 10·1e · Yo, vacío (FR-001) · 1440 · oscuro | 1440 × 901 | `12b2cf81731d93a9103a382b160be6e72b0d66a12f1d926bc31c308dffe93d68` |
| `10-1e-390-claro.png` | 10·1e · Yo, vacío (FR-001) · 390 · claro | 390 × 794 | `0bb8bb08814d2adbf60ac246b75a26da43af2bb88591296240842a1e78d64a2c` |
| `10-1e-390-oscuro.png` | 10·1e · Yo, vacío (FR-001) · 390 · oscuro | 390 × 794 | `e8b67c795671d5fa702eb7d0b6236f536ff491f9312d9c0591a51244976a7c33` |
| `10-1f-1440-claro.png` | 10·1f · Nosotros vacío: una persona no comparte nada (P9, FR-082) · 1440 · claro | 1440 × 901 | `176daa42e087312879697fd9ac0843d7a1c527cb1799c474905eace2f59b5b70` |
| `10-1f-1440-oscuro.png` | 10·1f · Nosotros vacío: una persona no comparte nada (P9, FR-082) · 1440 · oscuro | 1440 × 901 | `bccf1a9ce249ebb48af43dd2cd1fd97799cbb743efd95de94b7e95fcfb8ca8ac` |
| `10-1f-390-claro.png` | 10·1f · Nosotros vacío: una persona no comparte nada (P9, FR-082) · 390 · claro | 390 × 592 | `be7ac0646d7ec2f00424293f028a103688bc42369c40df5a25ecd16db3f2d22d` |
| `10-1f-390-oscuro.png` | 10·1f · Nosotros vacío: una persona no comparte nada (P9, FR-082) · 390 · oscuro | 390 × 592 | `79771eee8f61e93098d7b1d73b7ac982302cda878884bce89a3964904a3124d9` |
| `10-2a-1440-claro.png` | 10·2a · Yo, todo desactualizado (P10) · 1440 · claro | 1440 × 901 | `e28d7c33eee87b8e100cde4a539775916f8b81616055c538b07ce0950045cafa` |
| `10-2a-1440-oscuro.png` | 10·2a · Yo, todo desactualizado (P10) · 1440 · oscuro | 1440 × 901 | `aad32cbdd0e6ac1d21c4feed3faff8c80adf345b59ce7074f2cb535ec4168fdf` |
| `10-2a-390-claro.png` | 10·2a · Yo, todo desactualizado (P10) · 390 · claro | 390 × 1094 | `b184746cc12da74580144896d67350d25fdcc503f4cecb4bddd9312320047301` |
| `10-2a-390-oscuro.png` | 10·2a · Yo, todo desactualizado (P10) · 390 · oscuro | 390 × 1094 | `1f94f5c98b054a5875b4a6860282e845259d0ec29780ddfe533a7e125eabe404` |
| `10-2b-1440-claro.png` | 10·2b · Yo, todos: al día, nuevos, «sin cambio» y una cuenta sin saldo (P1) · 1440 · claro | 1440 × 901 | `0dfb41c4c57bd4a6804c3f42dd08af861e7e2e79135fcd5c03bc0bd3477025c1` |
| `10-2b-1440-oscuro.png` | 10·2b · Yo, todos: al día, nuevos, «sin cambio» y una cuenta sin saldo (P1) · 1440 · oscuro | 1440 × 901 | `7320cd23bb89df943250ec545e0e07be1c3c980df5aa983f145804c1c5d74e44` |
| `10-2b-390-claro.png` | 10·2b · Yo, todos: al día, nuevos, «sin cambio» y una cuenta sin saldo (P1) · 390 · claro | 390 × 1041 | `8b4fbe68f38d64d1c7d02f282f81e05f9e80e09f21ccf8fe31c72af5a770bddd` |
| `10-2b-390-oscuro.png` | 10·2b · Yo, todos: al día, nuevos, «sin cambio» y una cuenta sin saldo (P1) · 390 · oscuro | 390 × 1041 | `b644c31c176a809f9233bcf5556d76fee5926cef6b36b88389bf157a8b193b69` |
| `10-2c-1440-claro.png` | 10·2c · Nosotros, la pareja actualizó un saldo mientras se revisaba (F182-02, P2b) · 1440 · claro | 1440 × 901 | `019fde7b4cc8326c651be4a5c9625ea4fb8e7aef187cf74b79260af783ef26d2` |
| `10-2c-1440-oscuro.png` | 10·2c · Nosotros, la pareja actualizó un saldo mientras se revisaba (F182-02, P2b) · 1440 · oscuro | 1440 × 901 | `889be4c94fb95f5e0ddd08a40bc2eaf9f4ab05fa346b3aec57eaba7eaca039b7` |
| `10-2c-390-claro.png` | 10·2c · Nosotros, la pareja actualizó un saldo mientras se revisaba (F182-02, P2b) · 390 · claro | 390 × 1163 | `e83500c363a84a1b702d7cc3f651cdb4a695ad6e860eb0cfb917125de242a5e5` |
| `10-2c-390-oscuro.png` | 10·2c · Nosotros, la pareja actualizó un saldo mientras se revisaba (F182-02, P2b) · 390 · oscuro | 390 × 1163 | `70aeb795695ff8b3089a19df0b2f31f04059810f455f562ff1a5525a9046f905` |
| `10-3a-1440-claro.png` | 10·3a · Nosotros, con su crédito y participación 50/50 (P4, P5) · 1440 · claro | 1440 × 1108 | `7e9dc654cb4d6faa57af31b6755300064a18879d73b3bc0f987f3fb1f4688220` |
| `10-3a-1440-oscuro.png` | 10·3a · Nosotros, con su crédito y participación 50/50 (P4, P5) · 1440 · oscuro | 1440 × 1108 | `95b42da1236b97514e56a5f081839357c38bbc643b21b56826ce70081a0fc696` |
| `10-3a-390-claro.png` | 10·3a · Nosotros, con su crédito y participación 50/50 (P4, P5) · 390 · claro | 390 × 1762 | `0d0086d22a41816f72448c698c5839348bfb302b3cc954626b718c7484dc7de6` |
| `10-3a-390-oscuro.png` | 10·3a · Nosotros, con su crédito y participación 50/50 (P4, P5) · 390 · oscuro | 390 × 1762 | `f7861095666da9ac9547d8aed16165db28ab987c355f7fba6f90534ab251544a` |
| `10-3b-1440-claro.png` | 10·3b · Nosotros, con el crédito pagado (P4b) · 1440 · claro | 1440 × 1023 | `3ced5820a7d496102b171ca035b983b0a7b824e8c2d2be4610364bf16a6fae1c` |
| `10-3b-1440-oscuro.png` | 10·3b · Nosotros, con el crédito pagado (P4b) · 1440 · oscuro | 1440 × 1023 | `eb77879ef3a1ba912728c7ee99230226f94cd71e74d259ef76e4bf6951a7a2d8` |
| `10-3b-390-claro.png` | 10·3b · Nosotros, con el crédito pagado (P4b) · 390 · claro | 390 × 1464 | `173c38b515760d48144e2cce3908ddc743f14c0a7ff3955fd2487428e0e5e4d7` |
| `10-3b-390-oscuro.png` | 10·3b · Nosotros, con el crédito pagado (P4b) · 390 · oscuro | 390 × 1464 | `e9546fd4c31a17854d924aa4829b44f64f4db35b20f2af8949f92f0511e49eb0` |
| `10-3c-1440-claro.png` | 10·3c · Yo de Beto, inmueble sobre planos, sin crédito (P8) · 1440 · claro | 1440 × 986 | `c64ba4a50b0df1cbf6a0ea322c0cbe97803cd8ef65fa098fa0c2df9defce9fa3` |
| `10-3c-1440-oscuro.png` | 10·3c · Yo de Beto, inmueble sobre planos, sin crédito (P8) · 1440 · oscuro | 1440 × 986 | `d39396e360040546fd0d0ef65abfd84016851bb138ae2f83c084856019e723ef` |
| `10-3c-390-claro.png` | 10·3c · Yo de Beto, inmueble sobre planos, sin crédito (P8) · 390 · claro | 390 × 1490 | `9ba65dcd6741840a82becd2e1c8a863cbc0414d9b4f8bcfc6d7f066ea9e4c6bc` |
| `10-3c-390-oscuro.png` | 10·3c · Yo de Beto, inmueble sobre planos, sin crédito (P8) · 390 · oscuro | 390 × 1490 | `7486a90d8f597fdf1193b4618151ce358e04497e6935cde5dbd2a34892e0e24a` |
| `10-fin-preguntas.png` | 10·fin · las preguntas P-1 a P-10 | 2400 × 269 | `7269009cafb5a763d6daffea6738f3785936cda85f64e8f04d07e9bc07db8268` |

**Cómo comprobarlo** (Git Bash, en la raíz del repo):

```bash
cd specs/010-cuentas-activos-patrimonio/comps && sha256sum -c SHA256SUMS.txt
```

Si alguna línea no da `OK`, la captura no es la de este conjunto y el contraste del
PR B se detiene hasta resolverlo con el gestor.

## La fuente (`src/`)

Va con extensión `.txt` para que este PR siga siendo documental: un `.html` o un
`.mjs` dentro de `specs/` dispara la CI y `eslint .`. Para usarla, copien la
carpeta fuera del repo y quiten el `.txt` de cada archivo.

| Archivo | Para qué |
| --- | --- |
| `comps-010.html.txt` | Los comps en un solo archivo: kit, primitivos, las tres secciones y la mesa de preguntas |
| `serve.mjs.txt` | Servidor local mínimo: `node serve.mjs <carpeta>` en el puerto 5179 (el de la 009, sin cambios) |
| `shoot.mjs.txt` | Captura cada mesa (`[data-mesa]`) con Playwright y audita desbordes y acciones de menos de 44 px (el de la 009, apuntado a `comps-010.html`) |

`shoot.mjs` usa el Playwright de `@playwright/cli` instalado globalmente; no es
una dependencia del proyecto. Ninguno de estos archivos lo usa la app ni la CI.
La última corrida de `shoot.mjs` dio 49 mesas, 0 desbordes y 0 acciones de menos
de 44 px, sin errores de consola.

## Cómo se usa

- **Jerarquía.** Una vez aprobadas, estas capturas tienen el rango de los comps
  aprobados (`AGENTS.md` §2). Si una contradice la spec, ADR-023 o una decisión,
  mandan ellos y la diferencia se anota en el PR B.
- **El PR B** compara sus capturas de 10·1 a 10·3 con estas.
- **Las `[V]` que se ven en estas capturas siguen abiertas**: aprobar los comps no
  las verifica.
- **No se editan después de aprobadas.** Si los fundadores aprueban otra versión
  más adelante, va en otra carpeta o en otro PR con su propio hash.
