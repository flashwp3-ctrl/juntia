# Comps aprobados · referencia (011 · Flujo y liquidez)

> **Qué es esta carpeta.** Los comps de los tres patrones nuevos de la 011 (11·1
> Entra y sale, 11·2 Dónde está el dinero y 11·3 Cobertura teórica del fondo de
> emergencia), **aprobados por los fundadores el 12 de diciembre de 2026** con
> «Sí, con las (a)» (decisión 42 del maestro;
> [design-comps.md](../design-comps.md)). El PR B y su gate visual se contrastan
> **contra estas capturas y sus hashes**. Si los fundadores
> piden cambios, la versión nueva va con su propio hash y estas no se editan en
> silencio.

## Procedencia

- **Cómo se hicieron.** Como los de la 009 y la 010: en local, no en Claude
  Design. La cabecera de `src/comps-011.html.txt` (el kit aprobado de
  Recurrentes con los tokens de I2 Bosque & Arena, Brygada 1918, Onest, Spline
  Sans Mono y Phosphor, los primitivos y los estilos aprobados de la 010) se
  copió tal cual de `specs/010-cuentas-activos-patrimonio/comps/src/comps-010.html.txt`.
  Lo nuevo de la 011 va en su propio bloque de estilos y de componentes, y se
  marca `[P]`. La dirección no cambia.
- **Un ajuste de contraste sobre lo copiado.** En los selectores de dos opciones
  (Yo y Nosotros, y las dos secciones de Flujo), la opción no elegida pasa de la
  tinta secundaria a la tinta principal sobre el fondo hundido, para cumplir AA
  (en claro, la secundaria sobre ese fondo da menos de 4,5:1). Va en el bloque
  de la 011 y no toca los comps aprobados de la 010.
- **Capturas.** 73 PNG, una por mesa, a escala 1×, tomadas con Playwright
  (Chromium) de `src/comps-011.html.txt`.
- **Cifras.** Ficticias, de Ana y Beto, de los casos F1 a F11 de
  [casos-sinteticos.md](../contracts/casos-sinteticos.md); hoy es el 20 de
  diciembre de 2026, como en los casos. Lo que es propio del comp está en
  [design-comps.md](../design-comps.md), «Cifras».
- **Copia verificada.** Volver a capturar `src/comps-011.html.txt` da PNG
  idénticos byte a byte a los de esta carpeta (`sha256sum -c`, 12 de diciembre
  de 2026).
- **Huella del conjunto:** SHA-256 de `SHA256SUMS.txt` =
  `2229c720c994088b8d213033eee5936953a8bda308aa3addf11d2fc9fc61fcdf`.

## Qué cubre cada captura

Cada patrón y estado va a **390 y 1440**, en **claro y oscuro**. Los nombres
siguen el patrón `11·1a-390-claro`, con «-» en lugar de «·». Las notas de cada
sección (`[P]`, `[V]` y reglas) están en `src/comps-011.html.txt`; la mesa
final, `11-fin-preguntas.png`, trae las preguntas P-1 a P-10.

| Archivo | Qué cubre | Píxeles | SHA-256 |
| --- | --- | --- | --- |
| `11-1a-1440-claro.png` | 11·1a · Yo de Ana, diciembre: ya pasó, por confirmar con un condicional, un abono y tu parte (F1, F1b, F2) · 1440 · claro | 1440 × 1506 | `5276762ce9c6262a77884e41cf1c1e90420b6dc85be6740a97d544cc844ada4d` |
| `11-1a-1440-oscuro.png` | 11·1a · Yo de Ana, diciembre: ya pasó, por confirmar con un condicional, un abono y tu parte (F1, F1b, F2) · 1440 · oscuro | 1440 × 1506 | `b64b50ba4f0789ba745b2a2061681e6edfa8012d5a7e5cda07924c427ec8aa9b` |
| `11-1a-390-claro.png` | 11·1a · Yo de Ana, diciembre: ya pasó, por confirmar con un condicional, un abono y tu parte (F1, F1b, F2) · 390 · claro | 390 × 2064 | `c675311941ccf7054a31158d4f773d63736465b02225c059307183867fe6f5d5` |
| `11-1a-390-oscuro.png` | 11·1a · Yo de Ana, diciembre: ya pasó, por confirmar con un condicional, un abono y tu parte (F1, F1b, F2) · 390 · oscuro | 390 × 2064 | `752f1a0e7cf54efb761bd92e7042f383ed8252e36f923c148e64a17fa9662256` |
| `11-1b-1440-claro.png` | 11·1b · Nosotros, diciembre: sin ingresos compartidos y un abono a la vivienda (F2, F3) · 1440 · claro | 1440 × 1082 | `ea2bdcb6eef30575132919673990f3d41f68be80b410450ca6b6cad8a61b9a84` |
| `11-1b-1440-oscuro.png` | 11·1b · Nosotros, diciembre: sin ingresos compartidos y un abono a la vivienda (F2, F3) · 1440 · oscuro | 1440 × 1082 | `1b1418363785eb7aad60b26328070ffb5ba6b8e34cfd7269936f4bca39057888` |
| `11-1b-390-claro.png` | 11·1b · Nosotros, diciembre: sin ingresos compartidos y un abono a la vivienda (F2, F3) · 390 · claro | 390 × 1365 | `681df9ac7138c83dc8c2999d4402a79b674b6195d5398c37119f18b1db219958` |
| `11-1b-390-oscuro.png` | 11·1b · Nosotros, diciembre: sin ingresos compartidos y un abono a la vivienda (F2, F3) · 390 · oscuro | 390 × 1365 | `90ca946fab280774439191a91f114be978f5a029ef2a09d690d284f30a012e32` |
| `11-1c-1440-claro.png` | 11·1c · Yo de Ana, enero (mes futuro): una cuota según la tabla del crédito y un vencimiento (F4) · 1440 · claro | 1440 × 1117 | `70f9687cdbbf025651a97c344984f07e3ab6bc3424bf692433241351015b047e` |
| `11-1c-1440-oscuro.png` | 11·1c · Yo de Ana, enero (mes futuro): una cuota según la tabla del crédito y un vencimiento (F4) · 1440 · oscuro | 1440 × 1117 | `e672c606f97878a1b98cae6b2bd272435a43e085a4a93f4eb34823324d83ca86` |
| `11-1c-390-claro.png` | 11·1c · Yo de Ana, enero (mes futuro): una cuota según la tabla del crédito y un vencimiento (F4) · 390 · claro | 390 × 1689 | `6b1eaed0341f979f50d6cf86fe6887dd8a463163e710a72b5d45cca5b4e54f9b` |
| `11-1c-390-oscuro.png` | 11·1c · Yo de Ana, enero (mes futuro): una cuota según la tabla del crédito y un vencimiento (F4) · 390 · oscuro | 390 × 1689 | `8671713980628f9ff4dc0877d53d68eb8bf1911ff15639fa5acfeaee0f172820` |
| `11-1d-1440-claro.png` | 11·1d · Nosotros, enero: recurrencia desvinculada y activa, posible doble registro (F3b) · 1440 · claro | 1440 × 1194 | `664015b979dc781efa75d6ec90f5a697375899ea3b5d2f7405849a893c8d47c7` |
| `11-1d-1440-oscuro.png` | 11·1d · Nosotros, enero: recurrencia desvinculada y activa, posible doble registro (F3b) · 1440 · oscuro | 1440 × 1194 | `f995e22a1eaf4ac62d1f0b59058885df8d584de2c2bf47b8df752add5654defe` |
| `11-1d-390-claro.png` | 11·1d · Nosotros, enero: recurrencia desvinculada y activa, posible doble registro (F3b) · 390 · claro | 390 × 1290 | `2c8e275d27e08c696edd2a674fb0400f347717792ffe70356c673654756e5b68` |
| `11-1d-390-oscuro.png` | 11·1d · Nosotros, enero: recurrencia desvinculada y activa, posible doble registro (F3b) · 390 · oscuro | 390 × 1290 | `f11ff27fee685bde97be72f36d5ca1813329541890481679b421add7b3c0de02` |
| `11-1e-1440-claro.png` | 11·1e · Yo de Ana, noviembre (mes pasado): solo lo real y 1 por confirmar (F5) · 1440 · claro | 1440 × 1205 | `e1a4008e1680cd537757664d7d41f868c38152b2570f2e6aabd70f17c3b14dfd` |
| `11-1e-1440-oscuro.png` | 11·1e · Yo de Ana, noviembre (mes pasado): solo lo real y 1 por confirmar (F5) · 1440 · oscuro | 1440 × 1205 | `fd90af0fd6d82eb288c0cf03bac4a15a2b04edbbc2cd2625b9b1f683d122c85c` |
| `11-1e-390-claro.png` | 11·1e · Yo de Ana, noviembre (mes pasado): solo lo real y 1 por confirmar (F5) · 390 · claro | 390 × 1249 | `290facce0cbc7d716fc29d45a1d3985ec20decfc64b5dce00dc8817520c5c829` |
| `11-1e-390-oscuro.png` | 11·1e · Yo de Ana, noviembre (mes pasado): solo lo real y 1 por confirmar (F5) · 390 · oscuro | 390 × 1249 | `0bedaf69ff1d3ceb3b63f77cae0a74e9979e22f2d15b73ab9478b0f9c4cf2def` |
| `11-1f-1440-claro.png` | 11·1f · Nosotros, diciembre: la cuota inicial a la constructora y una cuota pasada sin resolver (F11a, F11g) · 1440 · claro | 1440 × 926 | `2cd57a7e2b8eea33b42d6ac706c6fee468f16f906dd60da872bfd77d761b09f9` |
| `11-1f-1440-oscuro.png` | 11·1f · Nosotros, diciembre: la cuota inicial a la constructora y una cuota pasada sin resolver (F11a, F11g) · 1440 · oscuro | 1440 × 926 | `4e98185077e87890a72ab17e1964004523eba886558903bfa613182a126f8976` |
| `11-1f-390-claro.png` | 11·1f · Nosotros, diciembre: la cuota inicial a la constructora y una cuota pasada sin resolver (F11a, F11g) · 390 · claro | 390 × 1782 | `ce4e2d31f27fb3f48019b2b59138ca89b03d391c57b5238c3d51f95178362d5b` |
| `11-1f-390-oscuro.png` | 11·1f · Nosotros, diciembre: la cuota inicial a la constructora y una cuota pasada sin resolver (F11a, F11g) · 390 · oscuro | 390 × 1782 | `d64867592e191de0a0a6bee0afad5dda958aa49e565e34ccf96bbfbac8a85c49` |
| `11-1g-1440-claro.png` | 11·1g · Yo de Ana, diciembre: un compromiso con rango, sin ingresos registrados y nada por confirmar (F11e) · 1440 · claro | 1440 × 1180 | `08b10fa3c3b2d582b3da03157b14b533e7a91f1626047449f0f4e2b3cd46ffe2` |
| `11-1g-1440-oscuro.png` | 11·1g · Yo de Ana, diciembre: un compromiso con rango, sin ingresos registrados y nada por confirmar (F11e) · 1440 · oscuro | 1440 × 1180 | `69105c6167bac99089468fbf7ee1e9950f3df71e56638aa21f60f3da59422018` |
| `11-1g-390-claro.png` | 11·1g · Yo de Ana, diciembre: un compromiso con rango, sin ingresos registrados y nada por confirmar (F11e) · 390 · claro | 390 × 1929 | `ec68e7494ff11bddbef11f7429c0a1b8f90942b8e2c1cdacafcc49e972f215f8` |
| `11-1g-390-oscuro.png` | 11·1g · Yo de Ana, diciembre: un compromiso con rango, sin ingresos registrados y nada por confirmar (F11e) · 390 · oscuro | 390 × 1929 | `60fdd552da5f30d603c690d89b475ad4ff58681b6958c2d24ce7b5624ef34480` |
| `11-1h-1440-claro.png` | 11·1h · Yo de Beto, diciembre: salió más de lo que entró y solo estimados por confirmar (comp; tu parte de F2) · 1440 · claro | 1440 × 1381 | `245da4d159aa418eccb7ea9a8f4fbd9790b6f01e23997ae49e228ed31777a1a3` |
| `11-1h-1440-oscuro.png` | 11·1h · Yo de Beto, diciembre: salió más de lo que entró y solo estimados por confirmar (comp; tu parte de F2) · 1440 · oscuro | 1440 × 1381 | `439f457c71fe36750d47c3db951f0c831bd2137d04274f4d85ffc78712336339` |
| `11-1h-390-claro.png` | 11·1h · Yo de Beto, diciembre: salió más de lo que entró y solo estimados por confirmar (comp; tu parte de F2) · 390 · claro | 390 × 1749 | `68f4cd87e031c400219f5d12c2fd9f708bec360e0b7843d98acf7e7ccbea7c38` |
| `11-1h-390-oscuro.png` | 11·1h · Yo de Beto, diciembre: salió más de lo que entró y solo estimados por confirmar (comp; tu parte de F2) · 390 · oscuro | 390 × 1749 | `0a6ec17c9454a725993cf63fd95e7512cab8907bb1931c5da6863dcaf0be4eec` |
| `11-1i-1440-claro.png` | 11·1i · Yo, vacío (FR-001) · 1440 · claro | 1440 × 901 | `4e19ca17a2a53b80811dd333646b68bfb98abd23a9b7be9c51b38e9bb5de3258` |
| `11-1i-1440-oscuro.png` | 11·1i · Yo, vacío (FR-001) · 1440 · oscuro | 1440 × 901 | `25098c2ddfe39987a2bc3031a953e9994aefb0ec561e2db5d6273ffa9a399dec` |
| `11-1i-390-claro.png` | 11·1i · Yo, vacío (FR-001) · 390 · claro | 390 × 829 | `569ec33f94eec1155d7c0c96ab44e6c138fb4293dd3f4adb4b002fa017362d43` |
| `11-1i-390-oscuro.png` | 11·1i · Yo, vacío (FR-001) · 390 · oscuro | 390 × 829 | `8a8dfd747508b95a25c44ec72c1a473eba7d9943647aceb7b62308f8fb7a3cbb` |
| `11-2a-1440-claro.png` | 11·2a · Yo de Ana: cuatro grupos, una cuenta sin saldo, una desactualizada, lo apartado que pasa del saldo y tu parte (F6, F6b, F7b, F8a) · 1440 · claro | 1440 × 1516 | `35c6632de92491a752ee31673f062c2c8dba7d7d6fba1e672b056fa630971e1c` |
| `11-2a-1440-oscuro.png` | 11·2a · Yo de Ana: cuatro grupos, una cuenta sin saldo, una desactualizada, lo apartado que pasa del saldo y tu parte (F6, F6b, F7b, F8a) · 1440 · oscuro | 1440 × 1516 | `80e58cf0eb548121dbf367d167c0bd7d3b44d2757fe2db0e7ce6f84fe0b98e57` |
| `11-2a-390-claro.png` | 11·2a · Yo de Ana: cuatro grupos, una cuenta sin saldo, una desactualizada, lo apartado que pasa del saldo y tu parte (F6, F6b, F7b, F8a) · 390 · claro | 390 × 2758 | `086c2a5308bdb1d329b8791abbe59ce78fb73629a5f57196b42e2083943f62d3` |
| `11-2a-390-oscuro.png` | 11·2a · Yo de Ana: cuatro grupos, una cuenta sin saldo, una desactualizada, lo apartado que pasa del saldo y tu parte (F6, F6b, F7b, F8a) · 390 · oscuro | 390 × 2758 | `0c980b7f062eee86692b0b6e3159cfa70c2c43518d5f21f89bf66d39eb4ca477` |
| `11-2b-1440-claro.png` | 11·2b · Nosotros, vista de Beto: dos grupos vacíos y la cobertura de Nosotros (F6b, F8d) · 1440 · claro | 1440 × 912 | `3897a733d70f56da3cef5e1e75bf324ec7d4f6bf62796bf54c0c8f42f06f4401` |
| `11-2b-1440-oscuro.png` | 11·2b · Nosotros, vista de Beto: dos grupos vacíos y la cobertura de Nosotros (F6b, F8d) · 1440 · oscuro | 1440 × 912 | `5c8f67bd750c03498d4ba2e85fa588be34169d70c5ac269c1a133ed3ac0f1594` |
| `11-2b-390-claro.png` | 11·2b · Nosotros, vista de Beto: dos grupos vacíos y la cobertura de Nosotros (F6b, F8d) · 390 · claro | 390 × 1579 | `79c190fe3d9f11af1d5b3b5ab4440c9bf45b39b0bee2bfd449de012be7cf250d` |
| `11-2b-390-oscuro.png` | 11·2b · Nosotros, vista de Beto: dos grupos vacíos y la cobertura de Nosotros (F6b, F8d) · 390 · oscuro | 390 × 1579 | `9f22ec312e0681f031cc1a64a2f73df2ab346d604e251342958e4ee674445507` |
| `11-2c-1440-claro.png` | 11·2c · Yo, todo desactualizado (comp; saldos de F6) · 1440 · claro | 1440 × 1755 | `d4159efbe1f93e9b321ba374217f394a7eddc966b4db4194991ff84d9c73f6dd` |
| `11-2c-1440-oscuro.png` | 11·2c · Yo, todo desactualizado (comp; saldos de F6) · 1440 · oscuro | 1440 × 1755 | `7b743b59b3897af8264b792d46333126fea8cf373ede8a9fef038adf459884b2` |
| `11-2c-390-claro.png` | 11·2c · Yo, todo desactualizado (comp; saldos de F6) · 390 · claro | 390 × 3190 | `0aa24ae7b9a77d8289898b029c55fbc6b1353e04ab6951fb351ceace0da5b82a` |
| `11-2c-390-oscuro.png` | 11·2c · Yo, todo desactualizado (comp; saldos de F6) · 390 · oscuro | 390 × 3190 | `a5a0d38444ce779f78e9279523b910369ae6df52bbc9fcf6d91ec82dc3539e5a` |
| `11-2d-1440-claro.png` | 11·2d · Yo, sin cuentas: lleva a Patrimonio; la cobertura sigue (F8a, sin vínculo) · 1440 · claro | 1440 × 901 | `017c69621d673dafd64bfaa2831246aaeac8358d5224a793a55ce30fb79618de` |
| `11-2d-1440-oscuro.png` | 11·2d · Yo, sin cuentas: lleva a Patrimonio; la cobertura sigue (F8a, sin vínculo) · 1440 · oscuro | 1440 × 901 | `d0313b2a360f80f16f72c131cd6d2c2d4d849b509c95a3bba7efb084d707ac24` |
| `11-2d-390-claro.png` | 11·2d · Yo, sin cuentas: lleva a Patrimonio; la cobertura sigue (F8a, sin vínculo) · 390 · claro | 390 × 1207 | `7302d0a369999afb1d97b3df4717b50b21e1d21bf1a031dc3b863d703f482d7f` |
| `11-2d-390-oscuro.png` | 11·2d · Yo, sin cuentas: lleva a Patrimonio; la cobertura sigue (F8a, sin vínculo) · 390 · oscuro | 390 × 1207 | `af68207bbbc896774c9719879a286a27195214c25164ffdb728e3f0d07e0ec95` |
| `11-3a-1440-claro.png` | 11·3a · Dos metas de emergencia: 2,0 meses (F8b) · 1440 · claro | 1440 × 1516 | `2b50ca4cb321fc6e02739f0a98aecd96977999890df8dcb20496d48eb70269ab` |
| `11-3a-1440-oscuro.png` | 11·3a · Dos metas de emergencia: 2,0 meses (F8b) · 1440 · oscuro | 1440 × 1516 | `81375c7b39ae8ac9c1829346287de3d35a84966b4b1813749923d1c73e63612a` |
| `11-3a-390-claro.png` | 11·3a · Dos metas de emergencia: 2,0 meses (F8b) · 390 · claro | 390 × 1169 | `d5d688aa9f86bd4db82cc6788c02dde1d731d5f7dbcb3713ff5997d0df13b03e` |
| `11-3a-390-oscuro.png` | 11·3a · Dos metas de emergencia: 2,0 meses (F8b) · 390 · oscuro | 390 × 1169 | `94a122eff32c43513e0c7f8d9168fd5c6f7ec37bccdba482a58abf930c1b1dfc` |
| `11-3b-1440-claro.png` | 11·3b · Sin gasto esencial declarado (F8c) · 1440 · claro | 1440 × 1516 | `de5d97731406b01fbe76b99f5ce2e63f0cc0e6352413adfebb6be8384742a3c6` |
| `11-3b-1440-oscuro.png` | 11·3b · Sin gasto esencial declarado (F8c) · 1440 · oscuro | 1440 × 1516 | `af44e5d308038fbded197b5e54890f5906a5ca695ea5531cc2f3b92a3936e1ca` |
| `11-3b-390-claro.png` | 11·3b · Sin gasto esencial declarado (F8c) · 390 · claro | 390 × 931 | `1e300caeeac385daf72a41d9c1a48686214101ff567b08db8c12eb59e7441905` |
| `11-3b-390-oscuro.png` | 11·3b · Sin gasto esencial declarado (F8c) · 390 · oscuro | 390 × 931 | `02c7856ed22e6363f83697aa13717452f83081341d94ce0de914ae83604db781` |
| `11-3c-1440-claro.png` | 11·3c · Sin metas de emergencia (F8f) · 1440 · claro | 1440 × 1516 | `6dd18554734149cfa8ea4179ebaee452ab192fac41c00078b14c4f811b654007` |
| `11-3c-1440-oscuro.png` | 11·3c · Sin metas de emergencia (F8f) · 1440 · oscuro | 1440 × 1516 | `1309aff44db8bf3b3669edf8fd24a72f94dcc17e384d33b9bdb8a8c99a0468de` |
| `11-3c-390-claro.png` | 11·3c · Sin metas de emergencia (F8f) · 390 · claro | 390 × 979 | `a880e233885d1ba327174e8884f333f637885c0f73ef11ea44b34f95b7b1d943` |
| `11-3c-390-oscuro.png` | 11·3c · Sin metas de emergencia (F8f) · 390 · oscuro | 390 × 979 | `0bafa483823e38ba4830fe702c3d74253829fb85e40d1900391d9ed2f4e38b59` |
| `11-3d-1440-claro.png` | 11·3d · Gasto esencial desactualizado, 96 días (F10) · 1440 · claro | 1440 × 1516 | `afe255ec663963faa14b99dc7f56468799d4c8a548fd8014fccc2ce4f0a3d237` |
| `11-3d-1440-oscuro.png` | 11·3d · Gasto esencial desactualizado, 96 días (F10) · 1440 · oscuro | 1440 × 1516 | `0c35fb6956316038b3d2b17ffdfea804bdb7f78f5d6cd814feeeeda541cbfd8a` |
| `11-3d-390-claro.png` | 11·3d · Gasto esencial desactualizado, 96 días (F10) · 390 · claro | 390 × 1129 | `faecd513b22bfe79d07fe10c4b761800ed21dc05ae77cfcfe5239317005369df` |
| `11-3d-390-oscuro.png` | 11·3d · Gasto esencial desactualizado, 96 días (F10) · 390 · oscuro | 390 × 1129 | `7da8e46bb221c25090dd6c870c0f0b6a7f97c392bfc7fa17e2a514abedc3d52b` |
| `11-3e-1440-claro.png` | 11·3e · Una meta de emergencia con saldo $0: 0,0 meses (F8e) · 1440 · claro | 1440 × 1516 | `1e791e479561902e1fdb666250179f66f80c92c6f301481b7d8f2f3c7a2414e7` |
| `11-3e-1440-oscuro.png` | 11·3e · Una meta de emergencia con saldo $0: 0,0 meses (F8e) · 1440 · oscuro | 1440 × 1516 | `4ffb877015c5e26f97561002f804448405f11a12dabd72e9f7f1f6870a2cbced` |
| `11-3e-390-claro.png` | 11·3e · Una meta de emergencia con saldo $0: 0,0 meses (F8e) · 390 · claro | 390 × 1018 | `d0b81337731428b3211401d59ceddc18dc6a22ad44db20ebf863e745afcee5cd` |
| `11-3e-390-oscuro.png` | 11·3e · Una meta de emergencia con saldo $0: 0,0 meses (F8e) · 390 · oscuro | 390 × 1018 | `a73c020a86e122b24309fef07cf14672e2947791de6c6976ab688c5546af2b28` |
| `11-fin-preguntas.png` | 11·fin · las preguntas P-1 a P-10 | 2400 × 299 | `8162a474f5ae6b660cd8e0fce319ed9d2c1e366f7935f131bccff0d6ac66ea55` |

**Cómo comprobarlo** (Git Bash, en la raíz del repo):

```bash
cd specs/011-flujo-liquidez/comps && sha256sum -c SHA256SUMS.txt
```

Si alguna línea no da `OK`, la captura no es la de este conjunto y el contraste
del PR B se detiene hasta resolverlo con el gestor.

## La fuente (`src/`)

Va con extensión `.txt` para que este PR siga siendo documental: un `.html` o un
`.mjs` dentro de `specs/` dispara la CI y `eslint .`. Para usarla, copien la
carpeta fuera del repo y quiten el `.txt` de cada archivo.

| Archivo | Para qué |
| --- | --- |
| `comps-011.html.txt` | Los comps en un solo archivo: kit, primitivos, las tres secciones y la mesa de preguntas |
| `serve.mjs.txt` | Servidor local mínimo: `node serve.mjs <carpeta>` en el puerto **5181** (el de la 010 era el 5179; se cambió porque estaba ocupado en esta máquina) |
| `shoot.mjs.txt` | Captura cada mesa (`[data-mesa]`) con Playwright y audita desbordes y acciones de menos de 44 px (el de la 010, apuntado a `comps-011.html` y al puerto 5181) |

`shoot.mjs` usa el Playwright de `@playwright/cli` instalado globalmente; no es
una dependencia del proyecto. Ninguno de estos archivos lo usa la app ni la CI.
La última corrida de `shoot.mjs` dio 73 mesas, 0 desbordes y 0 acciones de menos
de 44 px, sin errores de consola.

## Cómo se usa

- **Jerarquía.** Estas capturas tienen el rango de los comps aprobados (`AGENTS.md` §2). Si una contradice la spec, ADR-024 o una decisión,
  mandan ellos y la diferencia se anota en el PR B.
- **El PR B** compara sus capturas de 11·1 a 11·3 con estas.
- **Las `[V]` que se ven en estas capturas siguen abiertas**: aprobar los comps no
  las verifica.

## Sustituciones después de la aprobación

- **11·1i · Vacío** (`11-1i-*.png`), **sustituido el 16 de diciembre de 2026**
  por decisión de los fundadores, «Inclúyelos también». Ahora sigue la regla
  general de los vacíos: ficha de 88, sin tarjeta, una acción primaria y la
  recurrencia como enlace de texto. Las cuatro capturas y sus hashes se quedan
  aquí, sin editar, como referencia histórica. La referencia vigente, con sus
  hashes, está en [design-comps.md](../design-comps.md), «Cambios después de la
  aprobación», y en `docs/audits/2026-12-visual-vi1-vi3/`.
