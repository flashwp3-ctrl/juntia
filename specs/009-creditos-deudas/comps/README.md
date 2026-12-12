# Comps aprobados · referencia inmutable (009 · Créditos y deudas)

> **Qué es esta carpeta.** La referencia fija de los comps de los tres patrones
> nuevos de la 009 (09·1 detalle del crédito, 09·2 tabla de cuotas y 09·3
> comparación del simulador), que los fundadores aprobaron el 11 de diciembre de
> 2026 con el literal «Aprobadas» ([design-comps.md](../design-comps.md)). El PR B
> y su gate visual se contrastan **contra estas capturas y sus hashes** (T020).

## Procedencia

- **Cómo se hicieron.** No en Claude Design: el proyecto de Juntia en Claude
  Design pasó a claude.ai y no acepta cambios. Se hicieron en local, con el kit
  aprobado de Recurrentes copiado tal cual (tokens de I2 Bosque & Arena, Brygada
  1918, Onest, Spline Sans Mono y Phosphor). La dirección no cambia. El detalle y
  la decisión del gestor están en [design-comps.md](../design-comps.md).
- **Capturas.** 57 PNG, una por mesa, a escala 1×, tomadas con Playwright
  (Chromium) de `src/comps-009.html.txt`.
- **Cifras.** Ficticias, de Sara y Tomás. Salen de S1 a S5 de
  [casos-sinteticos.md](../contracts/casos-sinteticos.md), recalculadas con la
  aritmética de ADR-022 (`src/amort.mjs.txt`); las filas de control coinciden
  exactamente. El crédito de 36 cuotas de 09·1f es propio del comp (`src/f.mjs.txt`).
  Las fechas (cuotas el día 5; hoy, 3 de diciembre de 2026) también son del comp.
- **Copia verificada.** Volver a capturar `src/comps-009.html.txt` da PNG idénticos
  byte a byte a los de esta carpeta (comparación `sha256sum`, 11 de diciembre de
  2026).
- **Huella del conjunto:** SHA-256 de `SHA256SUMS.txt` =
  `49770d2ceddea472905baecd93dc4866b127deb77d192a40df62a32b53cca900`.

## Qué cubre cada captura

Cada patrón y estado va a **390 y 1440**, en **claro y oscuro**. Los nombres
siguen los del prompt (`09·1a-390-claro`), con «-» en lugar de «·». Las notas de
cada sección (`[P]`, `[V]` y reglas) están en `src/comps-009.html.txt`; la mesa final,
`09-fin-respuestas.png`, trae D-1 a D-5 y los once criterios.

| Archivo | Qué cubre | Píxeles | SHA-256 |
| --- | --- | --- | --- |
| `09-1a-1440-claro.png` | 09·1a · normal · 1440 · claro | 1440 × 995 | `f03333fff43a30546166988088b4e2c2e8813173fc4320c9394e79c0c7a90ae9` |
| `09-1a-1440-oscuro.png` | 09·1a · normal · 1440 · oscuro | 1440 × 995 | `a60d37976876bbca09ccf9c55b691f6c93cf0db1692e49e9e39a054b7fc131bd` |
| `09-1a-390-claro.png` | 09·1a · normal · 390 · claro | 390 × 1885 | `cad809ce1c3a0f20ee54bfe4d33da224d0f1c145e6f71187b5f2bfa359e6ac00` |
| `09-1a-390-oscuro.png` | 09·1a · normal · 390 · oscuro | 390 × 1885 | `033305e57792ef8b3c4d376c2805e32735f7a1e8f717842be125da661852a2ba` |
| `09-1b-1440-claro.png` | 09·1b · recién registrado desde un punto de partida · 1440 · claro | 1440 × 1075 | `df756995177e98450104fa36ecc959bffa88d25308fbaecb82dc8efe1ef3beb7` |
| `09-1b-1440-oscuro.png` | 09·1b · recién registrado desde un punto de partida · 1440 · oscuro | 1440 × 1075 | `44114f1ca12133972abb862ef3c1f0c81eefd83d26198dabf8940e05fec0bd5b` |
| `09-1b-390-claro.png` | 09·1b · recién registrado desde un punto de partida · 390 · claro | 390 × 1609 | `0fccb5662bf8dc4c54f37a020478d228e922410c674145985b4f2d01c55f5a9a` |
| `09-1b-390-oscuro.png` | 09·1b · recién registrado desde un punto de partida · 390 · oscuro | 390 × 1609 | `ce91569ae7cb68de9c9298cae80a1b775f8b85f36fa572eca1425130fbe07976` |
| `09-1c-1440-claro.png` | 09·1c · saldo del extracto desactualizado · 1440 · claro | 1440 × 1174 | `3c246b1e0bd825bccdd34ffc1d82f4e55d9909c03d9f9f1ac20225f80c4e6474` |
| `09-1c-1440-oscuro.png` | 09·1c · saldo del extracto desactualizado · 1440 · oscuro | 1440 × 1174 | `2a1735042642133108f4c54ab7ed0018fe5927634b70adbfa0cba6cdf4aab59b` |
| `09-1c-390-claro.png` | 09·1c · saldo del extracto desactualizado · 390 · claro | 390 × 2086 | `1a0b4b77b6af2c33fc4a9f212425b5a292860a2163f19485ae5c55d9e633ba59` |
| `09-1c-390-oscuro.png` | 09·1c · saldo del extracto desactualizado · 390 · oscuro | 390 × 2086 | `b936d82951d6004cdd77d0abbb771e2ba46151e2882499b1c760016f64994786` |
| `09-1d-1440-claro.png` | 09·1d · la cuota del banco no cuadra con la tasa · 1440 · claro | 1440 × 1147 | `b77c5cf1868c8ccd82b155a11cb2d4602d07d35f6a3f44efe99813345a414cf9` |
| `09-1d-1440-oscuro.png` | 09·1d · la cuota del banco no cuadra con la tasa · 1440 · oscuro | 1440 × 1147 | `6b3c0f57b11e6eb6bbcfba1684621d859d257505573a53271c7a654ca87c5971` |
| `09-1d-390-claro.png` | 09·1d · la cuota del banco no cuadra con la tasa · 390 · claro | 390 × 2112 | `ae6dd65ac1f2c061a889ee794de92bca1b3d6e5cb7a1a8460d128cd22f9a5aa6` |
| `09-1d-390-oscuro.png` | 09·1d · la cuota del banco no cuadra con la tasa · 390 · oscuro | 390 × 2112 | `2ff0644bad337f93015449ecf9333cd7b5f4824531b523813c8442ab7f95d6be` |
| `09-1e-1440-claro.png` | 09·1e · el banco informó otra cuota tras un abono · 1440 · claro | 1440 × 1147 | `f23769ffff1ee19b524bec22a49ab76018fc96dad2b035c7ab41b3153abb3e4a` |
| `09-1e-1440-oscuro.png` | 09·1e · el banco informó otra cuota tras un abono · 1440 · oscuro | 1440 × 1147 | `a1e829e9d770b21bec61a1a149ad4dc0d5db310db6fe739d80c8436184e58b1d` |
| `09-1e-390-claro.png` | 09·1e · el banco informó otra cuota tras un abono · 390 · claro | 390 × 2284 | `95c8fd481f1ec75426bb2d5c61078f0d4935eb6766002023f816d07dbefad4f8` |
| `09-1e-390-oscuro.png` | 09·1e · el banco informó otra cuota tras un abono · 390 · oscuro | 390 × 2284 | `6c722b322098ca162cc90a4e3de69b6b70f760128de7d81fa2af06e2f8ad7f6d` |
| `09-1f-1440-claro.png` | 09·1f · crédito pagado (abono que saldó) · 1440 · claro | 1440 × 1078 | `d8c160ac5e0b7d01e673003a4b95bafbc72674195bf935aef6b7926837504010` |
| `09-1f-1440-oscuro.png` | 09·1f · crédito pagado (abono que saldó) · 1440 · oscuro | 1440 × 1078 | `17e642fff8ff6c2f14467eafa6cbe315e27b4e6d6307a2dccd1ce9fb39db3b5a` |
| `09-1f-390-claro.png` | 09·1f · crédito pagado (abono que saldó) · 390 · claro | 390 × 1571 | `d9aebc4d529bab3a6b9ee4f960b96c179178526a4111d576e964bd84e12293c1` |
| `09-1f-390-oscuro.png` | 09·1f · crédito pagado (abono que saldó) · 390 · oscuro | 390 × 1571 | `21584b2befe9fd5933d4b74e4fd9613546458a214d9654e58cd37ad818a12c3b` |
| `09-1g-1440-claro.png` | 09·1g · Nosotros, vista de Sara · 1440 · claro | 1440 × 1239 | `dd4162b44e7c0fef179471f48cfb9557541b26163a1f44def1fc22be77dbcb88` |
| `09-1g-1440-oscuro.png` | 09·1g · Nosotros, vista de Sara · 1440 · oscuro | 1440 × 1239 | `ab269d9e602b1c5d3fab719e997621be1308ee2494879090e4d010d00b7f621e` |
| `09-1g-390-claro.png` | 09·1g · Nosotros, vista de Sara · 390 · claro | 390 × 2311 | `078d902b72ad0eecabd25e746acab3b5fba3b716484f5d04382ff578b558f05c` |
| `09-1g-390-oscuro.png` | 09·1g · Nosotros, vista de Sara · 390 · oscuro | 390 × 2311 | `dc9a8c06c3672a1bda4c3a302d3ffd038dd6b5f0e3b0d91bdbfabe752eb1d9e2` |
| `09-2a-1440-claro.png` | 09·2a · alrededor de hoy · 1440 · claro | 1440 × 1131 | `be3df65cae7e957b7cba6dcbe1b276d63956f07f14277c5c54d0f35474654ba3` |
| `09-2a-1440-oscuro.png` | 09·2a · alrededor de hoy · 1440 · oscuro | 1440 × 1131 | `a869b2cfbda6df18ce3a4db712337cca6fb9d3b5b7b5573d62ff6540dd3a9db0` |
| `09-2a-390-claro.png` | 09·2a · alrededor de hoy · 390 · claro | 390 × 1609 | `d3a799e2a6c5d332ec5505adf07d59671727b45716bf187036354371d908a5f9` |
| `09-2a-390-oscuro.png` | 09·2a · alrededor de hoy · 390 · oscuro | 390 × 1609 | `4d4bd2cd93b8ae290a748d94ef927fbb6f15ea9296ee3fd1119b21601f3ef92f` |
| `09-2b-1440-claro.png` | 09·2b · abono entre la 24 y la 25 (S2) · 1440 · claro | 1440 × 1063 | `a4814cd9485e092f3474318218898af8b6e468a0c153dcb2dd113102a2688dfc` |
| `09-2b-1440-oscuro.png` | 09·2b · abono entre la 24 y la 25 (S2) · 1440 · oscuro | 1440 × 1063 | `699f57eea0bd17662d4678b5d1a0af37e62a6d3671cdcf0539721bf371453de8` |
| `09-2b-390-claro.png` | 09·2b · abono entre la 24 y la 25 (S2) · 390 · claro | 390 × 1370 | `6a010fab48fb5b33148a9df79d384c2696d415d0b7002db76b8fa958330b7540` |
| `09-2b-390-oscuro.png` | 09·2b · abono entre la 24 y la 25 (S2) · 390 · oscuro | 390 × 1370 | `a8f8d6bed377b77b785583f4e4f5df28440dabb7321bdce26d92972fa02df8c7` |
| `09-2c-1440-claro.png` | 09·2c · última cuota (S1) · 1440 · claro | 1440 × 1062 | `fecfbf9cc8cbca093c58fb15281a92fd28d2e12be24100095fd25705c3fd49cf` |
| `09-2c-1440-oscuro.png` | 09·2c · última cuota (S1) · 1440 · oscuro | 1440 × 1062 | `695315f966175404c30450f003d8a8ad3e4177dbb914873c80e440ec0352b6f2` |
| `09-2c-390-claro.png` | 09·2c · última cuota (S1) · 390 · claro | 390 × 1197 | `d908995f93d1cf8e990535c4c9f0a9b6dc973175c0f8b34284bb90ec4e7d2366` |
| `09-2c-390-oscuro.png` | 09·2c · última cuota (S1) · 390 · oscuro | 390 × 1197 | `e0c18f4ed7be4a1ac01a46aa56a2b12151fd2458786f71fd623b0a70e90d71ac` |
| `09-2d-1440-claro.png` | 09·2d · tramo «sin desglosar» (S5) · 1440 · claro | 1440 × 1064 | `560f2440456a8411444c8622cbd7c0d165ff443931d1dd64b6087bd4fe8fe5ce` |
| `09-2d-1440-oscuro.png` | 09·2d · tramo «sin desglosar» (S5) · 1440 · oscuro | 1440 × 1064 | `4c0f33d9e15a102faf808973482f2646aa4bcd5ea79dfa42db9a510b54bac058` |
| `09-2d-390-claro.png` | 09·2d · tramo «sin desglosar» (S5) · 390 · claro | 390 × 1243 | `88ee255d8b4f0070fee1c733a6734eac3ea787037f11c60b9e6e33e4a7c58247` |
| `09-2d-390-oscuro.png` | 09·2d · tramo «sin desglosar» (S5) · 390 · oscuro | 390 × 1243 | `5cf90eb9c9850e6b71b0d7ad43a3734362127d00af1797c32054a20f0c226891` |
| `09-2e-1440-claro.png` | 09·2e · con seguros (S4) · 1440 · claro | 1440 × 975 | `2c90ac51b80ab3a99c3827c167a6c23202d0913a495b3aa2dc17d3c584ddbc19` |
| `09-2e-1440-oscuro.png` | 09·2e · con seguros (S4) · 1440 · oscuro | 1440 × 975 | `4c98560b961d8ce123170c0fbf3359abdf5ef2c941484332605f85012ca88602` |
| `09-2e-390-claro.png` | 09·2e · con seguros (S4) · 390 · claro | 390 × 964 | `3556a06d7d2a787ed8f7ab0ae9980d73247250f2c75888df7006e4854b9cce43` |
| `09-2e-390-oscuro.png` | 09·2e · con seguros (S4) · 390 · oscuro | 390 × 964 | `a0b6bc2e07d42063c1dfb3ebadb145070ed7b3e77b853640f224d5710b160201` |
| `09-3a-1440-claro.png` | 09·3a · abono único (S2 frente a S3) · 1440 · claro | 1440 × 901 | `04203caff58d1e61e53cf52860bb1616adb05f93160dfc1a23ce174f8549ff8c` |
| `09-3a-1440-oscuro.png` | 09·3a · abono único (S2 frente a S3) · 1440 · oscuro | 1440 × 901 | `e71bd8bc42330b39e2105cb162e18c962ab677e29956591339fcb300e72f64bc` |
| `09-3a-390-claro.png` | 09·3a · abono único (S2 frente a S3) · 390 · claro | 390 × 1840 | `f5c92754b824288b9a080094f6857d36cde8e8f45b5d487fc74171581c9d1247` |
| `09-3a-390-oscuro.png` | 09·3a · abono único (S2 frente a S3) · 390 · oscuro | 390 × 1840 | `f06de4f93fe799a47d2bd556a34bca3b0a220df9e2cba4fb17e4e0ac34fb0076` |
| `09-3b-1440-claro.png` | 09·3b · abono mensual (solo el estado) · 1440 · claro | 1440 × 901 | `f2154b4fddc4a0651adfcc241fe5e7302086e1763bbbf5b599476f8428f881b7` |
| `09-3b-1440-oscuro.png` | 09·3b · abono mensual (solo el estado) · 1440 · oscuro | 1440 × 901 | `91d0a44cae53bfdf1792c154748b4eb09e33fa75ea433aebf6dfed030b72582e` |
| `09-3b-390-claro.png` | 09·3b · abono mensual (solo el estado) · 390 · claro | 390 × 1847 | `fef42406c947aaecdea624cb31b2db792cfdcb541c7eeb1fe855a7ab3e75379d` |
| `09-3b-390-oscuro.png` | 09·3b · abono mensual (solo el estado) · 390 · oscuro | 390 × 1847 | `943b5f5bbcac685928abbf0b72e90349bb2f142f9d380742fd3543af37266d73` |
| `09-fin-respuestas.png` | 09·fin · respuestas a D-1 a D-5 y los once criterios | 2400 × 399 | `c39acf0b3857caa11962515cab0fd553c3a294a0e2592e3e5699d56c8fadab9c` |
**Cómo comprobarlo** (Git Bash, en la raíz del repo):

```bash
cd specs/009-creditos-deudas/comps && sha256sum -c SHA256SUMS.txt
```

Si alguna línea no da `OK`, la captura no es la aprobada y el contraste del PR B
se detiene hasta resolverlo con el gestor.

## La fuente (`src/`)

Va con extensión `.txt` para que este PR siga siendo documental: un `.html` o un
`.mjs` dentro de `specs/` dispara la CI y `eslint .`. Para usarla, copien la
carpeta fuera del repo y quiten el `.txt` de cada archivo.

| Archivo | Para qué |
| --- | --- |
| `comps-009.html.txt` | Los comps en un solo archivo: kit, tablas, componentes y las tres secciones |
| `amort.mjs.txt` | Calcula S1, S2, S3 y S5 con la aritmética de ADR-022 y escribe `tablas.json` |
| `gen.mjs.txt` | Convierte `tablas.json` en las tablas con fechas que usa el HTML |
| `f.mjs.txt` | El crédito de 36 cuotas de 09·1f |
| `serve.mjs.txt` | Servidor local mínimo: `node serve.mjs <carpeta>` en el puerto 5179 |
| `shoot.mjs.txt` | Captura cada mesa (`[data-mesa]`) con Playwright y audita desbordes y objetivos de menos de 44 px |

`shoot.mjs` usa el Playwright de `@playwright/cli` instalado globalmente; no es
una dependencia del proyecto. Ninguno de estos archivos lo usa la app ni la CI.

## Cómo se usa

- **Jerarquía.** Estas capturas tienen el rango de los comps aprobados (`AGENTS.md`
  §2). Si una contradice la spec, ADR-022 o una decisión, mandan ellos y la
  diferencia se anota en el PR B.
- **El PR B** compara sus capturas de 09·1 a 09·3 con estas (T023, T026 y T027, y el gate
  visual de T035).
- **Las `[V]` que se ven en estas capturas siguen abiertas**: aprobar los comps no
  las verificó.
- **No se editan.** Si los fundadores aprueban otra versión, va en otra carpeta o
  en otro PR con su propio hash.
