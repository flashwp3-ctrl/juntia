# Capturas del PR B · Distribución mensual (T066)

> **Qué es esta carpeta.** Las capturas de la implementación del PR B, para que los
> fundadores las aprueben frente a los comps aprobados (`../../comps/`, por sus
> hashes; nunca el artifact vivo, research R19.2). Solo PNG. La aprobación visual
> es de los fundadores (T066, T070); esta carpeta no la da por hecha.

## Aprobación

Los fundadores aprobaron estas capturas (T066): Alejandro respondió «Aprobadas» el 11 de
diciembre de 2026, a través del gestor. Con ellas aceptaron la diferencia de «Pagado con
meta» sin el desglose por persona (primera viñeta de las diferencias). El resto de las
diferencias de abajo va en las mismas capturas aprobadas. El merge sigue siendo de T070.

Después de la aprobación, el gate pidió los campos de importe a 16 px (la regla de Safari de iPhone).
Pasaron de 15 a 16 px con el mismo alto: el diseño no cambia. Se regeneraron solo las 47 capturas
de la edición (08·3, 08·5 editar, 08·6 editar ajuste, 08·7, 08·9 y 08·12 edición), y la tabla
lleva sus hashes nuevos.

## Cómo se produjeron

- **Arnés:** `tests/evidence/distribucion.capture.ts`, con
  `npm run e2e:dev -- tests/evidence/distribucion.capture.ts` contra juntia-dev, un
  worker, sobre el HEAD del PR. Es laboratorio, no evidencia del gate (ADR-011 §9.8).
- **Datos:** sembrados por las funciones reales (`tests/support/distribution.ts`:
  `save_distribution_standing`, `save_distribution_adjustment`, `create_goal`,
  `create_transaction`), con cifras **ficticias**. Solo la base desactualizada de
  08·8 se fecha por SQL de pruebas (`base_written_on` − 120 días): ninguna función
  escribe una base pasada.
- **Mes:** el mes en curso del día de la corrida (diciembre de 2026); los comps usan
  enero de 2027. Las cifras y los nombres son los de la siembra, no los del comp.
- **Nombre del archivo:** `{estado}--{ancho}--{claro|oscuro}.png`, a página completa.
  En las capturas a 390, la barra inferior fija aparece donde quedaba el viewport:
  es el efecto de la captura a página completa, no un solapamiento real.
- **No capturado aquí:** el esqueleto de carga y el error de carga, que no se pueden
  provocar de punta a punta sin tocar el backend; los cubren `route.test.tsx`
  (T047) y el arnés de CLS (`CLS_FRAMES_SET=distribucion`).

## Verificaciones de la misma corrida

- **Sin scroll horizontal de 360 a 1440** (siete anchos, claro y oscuro) en la vista,
  la edición y el historial con un «Otro» de 40 caracteres anchos (`WM` × 20): 42 de
  42 filas pasan. Con el texto al 200 % a 390, sin scroll ni texto cortado: 6 de 6.
  Salida por fila en `distribucion-limites.jsonl` de la corrida (no se versiona).
- **Correcciones que salieron de este arnés** y ya están en el PR: el nombre de
  «Otro» sin espacios se parte (`overflow-wrap: anywhere`); los importes pasan a una
  columna cuando no caben; la cabecera parte el selector Yo · Nosotros en otra
  línea; «Elegir metas» parte su texto; a 390 ya no sale «Editar» dos veces.

## Diferencias con los comps, para los fundadores

- La fila de destino no lleva el desglose por persona ni el nombre de la meta en
  «Pagado con meta» (D-7): `distribution_screen` trae un solo importe por fila.
- Sin «Vigente: $X» en los chips, sin recuento de cambios del ajuste ni iconos por
  tipo de mes en la lista de 1440; el historial describe la operación, no cada campo.
- La explicación del ejecutado negativo es una línea genérica.
- Los decimales y los negativos no llegan al campo: `AmountInput` los descarta al
  escribir, en vez de mostrar el error del comp.
- La entrada de Plan va en el resumen, encima de Recurrentes.
- A 1440, el historial es un panel en línea, no una hoja.
- Nosotros sin pareja usa la pantalla común de la app (`UsUnavailable`).
- Las filas de destino son algo más holgadas que en el comp.

## Las capturas

| Archivo | Estado | Ancho | Tema | Píxeles | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `08-1-entrada-plan-nosotros--390--claro.png` | 08·1 · Entrada desde Plan, Nosotros | 390 | claro | 390 × 844 | `1c768fc404b326c0fd07352e82fd24684b29d2308d87f7c858b148dcc796e0f6` |
| `08-1-entrada-plan-nosotros--390--oscuro.png` | 08·1 · Entrada desde Plan, Nosotros | 390 | oscuro | 390 × 844 | `69129de2b22592a6ebe5ed6ac462c14b74cabf23e539886396ca43b59b9de728` |
| `08-1-entrada-plan-nosotros--1440--claro.png` | 08·1 · Entrada desde Plan, Nosotros | 1440 | claro | 1440 × 960 | `1c685c7cc0efe9438678c263ea9516457fcb33eb915faac7461ea80695f44e52` |
| `08-1-entrada-plan-nosotros--1440--oscuro.png` | 08·1 · Entrada desde Plan, Nosotros | 1440 | oscuro | 1440 × 960 | `4d0ddf50559d89a3449a629c14514a52ad9775d6a8d4743803a955d9f2bdb910` |
| `08-1-entrada-plan-sin-crear--390--claro.png` | 08·1 · Entrada desde Plan, sin crear | 390 | claro | 390 × 844 | `234f006c218117efd4bd5dcd77503c935ce51ea0e7e686b0f1d4cf4c0879860a` |
| `08-1-entrada-plan-sin-crear--390--oscuro.png` | 08·1 · Entrada desde Plan, sin crear | 390 | oscuro | 390 × 844 | `809495dd245190b26999b5ddb6b333e66a841f03e76095c9ab8c0190654da296` |
| `08-1-entrada-plan-sin-crear--1440--claro.png` | 08·1 · Entrada desde Plan, sin crear | 1440 | claro | 1440 × 960 | `8dd3c1ac870decffd827977ee4fee0c7741335075dcf1d9c11117b76484fa59c` |
| `08-1-entrada-plan-sin-crear--1440--oscuro.png` | 08·1 · Entrada desde Plan, sin crear | 1440 | oscuro | 1440 × 960 | `c99dd7a5853d9df0e7c2822beeb9590d3b25486001e63a3303280c32fe026bf5` |
| `08-1-entrada-plan-yo--390--claro.png` | 08·1 · Entrada desde Plan, Yo (repartido) | 390 | claro | 390 × 844 | `3fb71fc3c95d6c8369789b93fb1a32b469e53b77538ec4fe54a96a7c8669729e` |
| `08-1-entrada-plan-yo--390--oscuro.png` | 08·1 · Entrada desde Plan, Yo (repartido) | 390 | oscuro | 390 × 844 | `be19d1830ebd2c00f844cbe28191db9e350768a1b55482c34bb5ca8e081ca56a` |
| `08-1-entrada-plan-yo--1440--claro.png` | 08·1 · Entrada desde Plan, Yo (repartido) | 1440 | claro | 1440 × 960 | `2d064d342d9e46711b818e39e8612f155acfabea78eab672e275674b47988a32` |
| `08-1-entrada-plan-yo--1440--oscuro.png` | 08·1 · Entrada desde Plan, Yo (repartido) | 1440 | oscuro | 1440 × 960 | `dfab5cc65c2b78a57bd1f8a71c5904f6be42ad9a9114b0acce1ffe565848bd0c` |
| `08-2-vacio-nosotros--390--claro.png` | 08·2 · Sin distribución, Nosotros | 390 | claro | 390 × 850 | `85104b994b152e3e36398cd2616b5772c66358d28ad4abcd06f5570eba22fc23` |
| `08-2-vacio-nosotros--390--oscuro.png` | 08·2 · Sin distribución, Nosotros | 390 | oscuro | 390 × 850 | `ed53c5dcc73da3819c6b6a45ca6af0d30386ba64074346a1c0bd42203dbe4476` |
| `08-2-vacio-nosotros--1440--claro.png` | 08·2 · Sin distribución, Nosotros | 1440 | claro | 1440 × 979 | `bd7ebd62da6c2ffffe3257a351c9488751db0dd3ccb8241b44b0e1eea65503d6` |
| `08-2-vacio-nosotros--1440--oscuro.png` | 08·2 · Sin distribución, Nosotros | 1440 | oscuro | 1440 × 979 | `b3bf5a1a926c012974930b4c01d96e99ef13370ab9a099f1e0cc838967abadbe` |
| `08-2-vacio-yo--390--claro.png` | 08·2 · Sin distribución, Yo | 390 | claro | 390 × 844 | `8e27402a5335d4134ac668a08676befe565c11c9834f068ac50abc7c911b50fc` |
| `08-2-vacio-yo--390--oscuro.png` | 08·2 · Sin distribución, Yo | 390 | oscuro | 390 × 844 | `b0dd2c001b8f10fd22834a31a83daaf197c238621785419d73b3e6c9d649a669` |
| `08-2-vacio-yo--1440--claro.png` | 08·2 · Sin distribución, Yo | 1440 | claro | 1440 × 979 | `67f1f18c7e8728f0f49c3e13f5efbcccb7e0218f36162fe45b099f7ccf48fb53` |
| `08-2-vacio-yo--1440--oscuro.png` | 08·2 · Sin distribución, Yo | 1440 | oscuro | 1440 × 979 | `be284e4399117cb5496dc3c7e983a1aff043644049b21d1da7a713438a3f2757` |
| `08-3-crear-yo--390--claro.png` | 08·3 · Crear (Yo) | 390 | claro | 390 × 1312 | `aefc853b7e4fa5ea3b4cbc1fef5ae10e98bcd72d0b67c8b1b683ba0ce0608803` |
| `08-3-crear-yo--390--oscuro.png` | 08·3 · Crear (Yo) | 390 | oscuro | 390 × 1312 | `c9a85cd8b6fde28f8f812ed7ea5ff19f38813c2f296ee962cb43c37a16d56738` |
| `08-3-crear-yo--1440--claro.png` | 08·3 · Crear (Yo) | 1440 | claro | 1440 × 1162 | `79007617b7ed8b1900c194ba548f33064ed62b05d906da26c49808906318f949` |
| `08-3-crear-yo--1440--oscuro.png` | 08·3 · Crear (Yo) | 1440 | oscuro | 1440 × 1162 | `ed5d56de06e220f714df695bb000dc7707a8361b8dddf681df8bf310685061be` |
| `08-3-editar-en-linea--1440--claro.png` | 08·3 · Editar en línea a 1440 | 1440 | claro | 1440 × 1760 | `c37a6049fe9646c2e0d62dbab3e0b65ace8424636c1185a056f489c71b6342e8` |
| `08-3-editar-en-linea--1440--oscuro.png` | 08·3 · Editar en línea a 1440 | 1440 | oscuro | 1440 × 1760 | `b021556497060617fa3f67ebab907710a6d641a43bafe976318c3f6895fb6b4a` |
| `08-3-editar-yo--390--claro.png` | 08·3 · Editar el mes en curso (Yo) | 390 | claro | 390 × 1798 | `2d93341ff9ed1df2970048f5e3167820040a9e76d59bc940d5f974596746e74e` |
| `08-3-editar-yo--390--oscuro.png` | 08·3 · Editar el mes en curso (Yo) | 390 | oscuro | 390 × 1798 | `d1e0c77870772520f3fe81df3ae459afa640a09361ef018b9b18cd2c9608690c` |
| `08-3-editar-yo--1440--claro.png` | 08·3 · Editar el mes en curso (Yo) | 1440 | claro | 1440 × 1614 | `9d490c40b6b2850bcba36b3ec16b1a62d8ddb253ec451aad52848f316722018c` |
| `08-3-editar-yo--1440--oscuro.png` | 08·3 · Editar el mes en curso (Yo) | 1440 | oscuro | 1440 × 1614 | `86a77f6413ddce4d3fae37eeb9ee3a761dfa90293909ab9eef7083a8bc5a59bc` |
| `08-3-elegir-metas--390--claro.png` | 08·3 · Hoja «Elegir metas» | 390 | claro | 390 × 1798 | `cca75861f4036c4845bb8792d584515af6ab3ce81e01b8134d7ae09893372a4e` |
| `08-3-elegir-metas--390--oscuro.png` | 08·3 · Hoja «Elegir metas» | 390 | oscuro | 390 × 1798 | `96eafe4210a9751001598faf75fbcaedd1945d08526ea5fe82885f31cb8ad44a` |
| `08-3-elegir-metas--1440--claro.png` | 08·3 · Hoja «Elegir metas» | 1440 | claro | 1440 × 1614 | `6d0b5730c0627f0709abdfbf8deca2fed9fb7ed1ae369d4c22e5ef013f318936` |
| `08-3-elegir-metas--1440--oscuro.png` | 08·3 · Hoja «Elegir metas» | 1440 | oscuro | 1440 × 1614 | `d073fa8c27587992fa6af8aba2c7391cf5eaf9b09f3d62bcf88e4a61006d7ecd` |
| `08-3-error-de-guardado--390--claro.png` | 08·3 · Error de guardado (resultado desconocido) | 390 | claro | 390 × 1955 | `50250a9c9819a60eb0668a867c96c27988745dc5bca420d5162e95a689a9f120` |
| `08-3-error-de-guardado--390--oscuro.png` | 08·3 · Error de guardado (resultado desconocido) | 390 | oscuro | 390 × 1955 | `ba64b1ac98e98145532885eec7d2f6ec64ea80615a2b1568cd989734d29b05d1` |
| `08-3-error-de-guardado--1440--claro.png` | 08·3 · Error de guardado (resultado desconocido) | 1440 | claro | 1440 × 1751 | `3e255408bd22187f7f832db11eae1fb8b65f1df0967ea4fdea83e466c59777c5` |
| `08-3-error-de-guardado--1440--oscuro.png` | 08·3 · Error de guardado (resultado desconocido) | 1440 | oscuro | 1440 × 1751 | `5c42f4dc1559ac0cbc1b55e918f3a44ddfb88a14e2912ee44636d6dc827ee4d2` |
| `08-3-guardando--390--claro.png` | 08·3 · Guardando | 390 | claro | 390 × 1818 | `6c4986654732217a1e64ba71a091f62bb7e6cadfdddc030a239b7cc423818a3c` |
| `08-3-guardando--390--oscuro.png` | 08·3 · Guardando | 390 | oscuro | 390 × 1818 | `c03d97a0c5ba282f455207f3691220b9adc8dc3bbf300c74bb68dc011fc7ed0f` |
| `08-3-guardando--1440--claro.png` | 08·3 · Guardando | 1440 | claro | 1440 × 1633 | `8dc3736e54de8cd7eb0de72f1a66db44dac9879443e9d376008b8389d399c34e` |
| `08-3-guardando--1440--oscuro.png` | 08·3 · Guardando | 1440 | oscuro | 1440 × 1633 | `09359d8c921e1edce26dbe6f5789515608a3b9cc9131e00870c927b261352056` |
| `08-4-mes-yo--390--claro.png` | 08·4 · El mes en Yo | 390 | claro | 390 × 1843 | `0603a0cbcee7c8bee902dd19cded4809cb297a1d663dd24cdc428d1f83c97801` |
| `08-4-mes-yo--390--oscuro.png` | 08·4 · El mes en Yo | 390 | oscuro | 390 × 1843 | `b0d382dbac01b30ea2645ccaf8bb344bfd6c5501ba91a111a82cba5a83c72315` |
| `08-4-mes-yo--1440--claro.png` | 08·4 · El mes en Yo | 1440 | claro | 1440 × 1462 | `3ceb86bfe2ffcdf9e3abc9115abc34af21c47b0d7fb1891288d362d6810d133a` |
| `08-4-mes-yo--1440--oscuro.png` | 08·4 · El mes en Yo | 1440 | oscuro | 1440 × 1462 | `2ba18dffaf2478056269e0ac2ba47a49b549ee765478a537f402af4d5da8a8de` |
| `08-4-notas-abiertas--390--claro.png` | 08·4 · Notas de lectura abiertas | 390 | claro | 390 × 2078 | `a9c86d649182d764d2c819e71d135e4826a7c1a3af71a67cfe3dfd6e831cc202` |
| `08-4-notas-abiertas--390--oscuro.png` | 08·4 · Notas de lectura abiertas | 390 | oscuro | 390 × 2078 | `9f97414a50100e85b23bd6da04fcfd8b4996ba5a3df01f0811de056dc837103e` |
| `08-4-notas-abiertas--1440--claro.png` | 08·4 · Notas de lectura abiertas | 1440 | claro | 1440 × 1600 | `bb99401c6b574b21ca0cdd3569309409340ab82e84cce47654ced4437b41106f` |
| `08-4-notas-abiertas--1440--oscuro.png` | 08·4 · Notas de lectura abiertas | 1440 | oscuro | 1440 × 1600 | `942ccf616a9763165f9c1fccd88c6443137dab334701663a7ab6c7c87575efc3` |
| `08-5-editar-nosotros--390--claro.png` | 08·5 · Editar Nosotros | 390 | claro | 390 × 1645 | `fabf72bf7f757fe83e6bedff8a0c8a8ab19d7d93bb4723c5bbe88876ea25abc7` |
| `08-5-editar-nosotros--390--oscuro.png` | 08·5 · Editar Nosotros | 390 | oscuro | 390 × 1645 | `540b2169511f3f06bb5c76a8c9de05d80fe36e1f164901f1666f1be69624b697` |
| `08-5-editar-nosotros--1440--claro.png` | 08·5 · Editar Nosotros | 1440 | claro | 1440 × 1460 | `4c25ec22d288a70ed83d1f3813c8e06f819fc42fcf4bbbf1adee344a9080f759` |
| `08-5-editar-nosotros--1440--oscuro.png` | 08·5 · Editar Nosotros | 1440 | oscuro | 1440 × 1428 | `587440e68bb4e6501f14e19a56a686c00a0d37fd66a336ea23ca98c678de7f5d` |
| `08-5-nosotros--390--claro.png` | 08·5 · Nosotros | 390 | claro | 390 × 1462 | `848f6be81587db6887dfea8e5c19a3d32fbb33dabbdcfa5e90fa7113cf8fc835` |
| `08-5-nosotros--390--oscuro.png` | 08·5 · Nosotros | 390 | oscuro | 390 × 1462 | `e8969762708e7a423df978e7b0cd4d7251ffc739352f45d7c4de09f4f4091839` |
| `08-5-nosotros--1440--claro.png` | 08·5 · Nosotros | 1440 | claro | 1440 × 1376 | `6e003751d89e3fca690bac794c9151e30d8642bab808e29f3bc6305a621e1b04` |
| `08-5-nosotros--1440--oscuro.png` | 08·5 · Nosotros | 1440 | oscuro | 1440 × 1324 | `7189ebd2215275c986e3e97a17fc9946e987282a31cd4e4ba941e6608225f31b` |
| `08-6-editar-ajuste--390--claro.png` | 08·6 · Editar un ajuste futuro | 390 | claro | 390 × 1859 | `d17b7a0aa0456821d588f67e8d112a5fa733803ba55f131450dba0567def2418` |
| `08-6-editar-ajuste--390--oscuro.png` | 08·6 · Editar un ajuste futuro | 390 | oscuro | 390 × 1859 | `a4534abc446fee4463f7df2ca8b5e83dfa781a08d07f2eae1859cb2176e692f3` |
| `08-6-editar-ajuste--1440--claro.png` | 08·6 · Editar un ajuste futuro | 1440 | claro | 1440 × 1692 | `be8fd02a5f58ed0498718b4936b47c36d343ea51937f87bc55db4110d5030174` |
| `08-6-editar-ajuste--1440--oscuro.png` | 08·6 · Editar un ajuste futuro | 1440 | oscuro | 1440 × 1692 | `d3b460d3c0961c5eb83cd0320a0a026be698adf32535b4f690188251f2c7c577` |
| `08-6-fuera-del-horizonte--390--claro.png` | 08·6 · Fuera del horizonte | 390 | claro | 390 × 844 | `fe670917bb3c9f1bd332c96f956f9b1d0475db00fc5754ad70c848fbca70010b` |
| `08-6-fuera-del-horizonte--390--oscuro.png` | 08·6 · Fuera del horizonte | 390 | oscuro | 390 × 844 | `a9703f5c2657d43d14efbcac5255ad96f606947d9f908194bc8ef578d42b292e` |
| `08-6-fuera-del-horizonte--1440--claro.png` | 08·6 · Fuera del horizonte | 1440 | claro | 1440 × 960 | `60864b264bebc1aa4bb635b60c933217e7bedf630b87f9831ddee0e6a643c571` |
| `08-6-fuera-del-horizonte--1440--oscuro.png` | 08·6 · Fuera del horizonte | 1440 | oscuro | 1440 × 960 | `77f0c07bec3d558e16f1293c6d77f2661756d86c172b796cf27058465097bd1e` |
| `08-6-futuro-ajuste--390--claro.png` | 08·6 · Mes futuro con ajuste | 390 | claro | 390 × 1856 | `77387b000367407b576d5fd643a71e03a31a38b172cb1333b8e32ff0c5efac16` |
| `08-6-futuro-ajuste--390--oscuro.png` | 08·6 · Mes futuro con ajuste | 390 | oscuro | 390 × 1856 | `5406eccdb2dc0e6d920b45283a285c2fa72911e22d08364d42b77c906c963bad` |
| `08-6-futuro-ajuste--1440--claro.png` | 08·6 · Mes futuro con ajuste | 1440 | claro | 1440 × 1390 | `5870e8433bdd23d8a5a6625eba649c4fe2f3c370d915104597bf29cd8c41571d` |
| `08-6-futuro-ajuste--1440--oscuro.png` | 08·6 · Mes futuro con ajuste | 1440 | oscuro | 1440 × 1390 | `56e638b1730602739d004ce61d5fda9d65f90eaef6341388c322062344b49d34` |
| `08-6-futuro-vigente--390--claro.png` | 08·6 · Mes futuro con la vigente | 390 | claro | 390 × 1789 | `177b84f6fc12a77b1fcdcd8cc2bf62d3ce68a10d88f8d98ff25db1aa4cd8ef73` |
| `08-6-futuro-vigente--390--oscuro.png` | 08·6 · Mes futuro con la vigente | 390 | oscuro | 390 × 1789 | `4ada2fe2ab2e4ef94079099160ab707b442d666ef7360228d279b46f1869cc54` |
| `08-6-futuro-vigente--1440--claro.png` | 08·6 · Mes futuro con la vigente | 1440 | claro | 1440 × 1390 | `2ff05ba7c5bec545eed74d1f2ba41d9efb30594fbf51dbb29a25fbe2cea3f521` |
| `08-6-futuro-vigente--1440--oscuro.png` | 08·6 · Mes futuro con la vigente | 1440 | oscuro | 1440 × 1390 | `e8d019e1f1396b4c698b194531a55e384fe87bd8613d19c74e78fe224d4db9f0` |
| `08-6-pasado-sin-distribucion--390--claro.png` | 08·6 · Mes pasado sin distribución | 390 | claro | 390 × 844 | `56cebc719999f36f6548c917e6258020095a4f1cddbf62f2aa50e8db49e57cc0` |
| `08-6-pasado-sin-distribucion--390--oscuro.png` | 08·6 · Mes pasado sin distribución | 390 | oscuro | 390 × 844 | `9e06e7323b98e80e9c4b51e71c04d05df878625219c7617af7fcd3bd31142d44` |
| `08-6-pasado-sin-distribucion--1440--claro.png` | 08·6 · Mes pasado sin distribución | 1440 | claro | 1440 × 979 | `f010b595bc3906aa2ae80c84d147e940fbf7cd1ad3d132d6bc3807b779659b84` |
| `08-6-pasado-sin-distribucion--1440--oscuro.png` | 08·6 · Mes pasado sin distribución | 1440 | oscuro | 1440 × 979 | `985896eabe0df1a24105ebd0d70379bf117a2f868a5c842bb525feb5279d5625` |
| `08-6-quitar-ajuste--390--claro.png` | 08·6 · «Quitar ajuste» | 390 | claro | 390 × 1856 | `f4eb3a269ab140eb8ccecdc49c40aaa38cdfc000c168e992f94e0fb5215c3432` |
| `08-6-quitar-ajuste--390--oscuro.png` | 08·6 · «Quitar ajuste» | 390 | oscuro | 390 × 1856 | `ae8656d8b0fbdda0037011378c28b9f9a9c429e9aeb61851c32ec4827f997a7d` |
| `08-6-quitar-ajuste--1440--claro.png` | 08·6 · «Quitar ajuste» | 1440 | claro | 1440 × 1390 | `2f55be984ca2b47ddd1df26aaed43323e00178404859d8a8b3328d3b2f374ba4` |
| `08-6-quitar-ajuste--1440--oscuro.png` | 08·6 · «Quitar ajuste» | 1440 | oscuro | 1440 × 1390 | `2b467dd040475fe98604f6f0b74c8e6bdc93e9d71605b3e71365858de7399f30` |
| `08-6-ultimo-mes--390--claro.png` | 08·6 · Último mes del horizonte | 390 | claro | 390 × 1887 | `1434ce19ead28fce69660455f658f4d3ae953b742b3e1a05ecd4bf0d7d10dfae` |
| `08-6-ultimo-mes--390--oscuro.png` | 08·6 · Último mes del horizonte | 390 | oscuro | 390 × 1887 | `14074be7732fc583ec116a19c19cd871195862f88ef7ac12f0b1921e51f7e19c` |
| `08-6-ultimo-mes--1440--claro.png` | 08·6 · Último mes del horizonte | 1440 | claro | 1440 × 1449 | `8c6d353d0bce402e228e972cca837d462fd4720904deb6025aac1ce9dda2503e` |
| `08-6-ultimo-mes--1440--oscuro.png` | 08·6 · Último mes del horizonte | 1440 | oscuro | 1440 × 1449 | `aa447f884400781dea60bef0ca0c436ed777d1743ca5e95dce63cc3540c0830b` |
| `08-7-desde-este-mes--390--claro.png` | 08·7 · Diálogo, «Desde este mes» | 390 | claro | 390 × 1798 | `48b265ec29382f0199878835fff4f8e6f25537a5d8ce60bfefc0a7f0e797d5f3` |
| `08-7-desde-este-mes--390--oscuro.png` | 08·7 · Diálogo, «Desde este mes» | 390 | oscuro | 390 × 1798 | `081c8945663bce1926db6957425a1db3a18ef203aa13ddb59eaa75b1809c62c5` |
| `08-7-desde-este-mes--1440--claro.png` | 08·7 · Diálogo, «Desde este mes» | 1440 | claro | 1440 × 1614 | `ece20a5f4feeac441b12a66f800b57d39dc51bfd9b1609a061a9631b0b78e428` |
| `08-7-desde-este-mes--1440--oscuro.png` | 08·7 · Diálogo, «Desde este mes» | 1440 | oscuro | 1440 × 1614 | `5d655e34590b497358a709b78970f648c9398437dcb1be6424214b7059c9ade6` |
| `08-7-solo-este-mes--390--claro.png` | 08·7 · Diálogo, «Solo este mes» | 390 | claro | 390 × 1798 | `82e9ca239ec21d35246a6763bde18a600528d3ae3f569f1096f83cbf885abb04` |
| `08-7-solo-este-mes--390--oscuro.png` | 08·7 · Diálogo, «Solo este mes» | 390 | oscuro | 390 × 1798 | `33ea6f13b7679fa90c1158527515548f1fe301f97f326d728432ff1d176c33db` |
| `08-7-solo-este-mes--1440--claro.png` | 08·7 · Diálogo, «Solo este mes» | 1440 | claro | 1440 × 1614 | `4fdff159027e92accf389eedeaf73d999113eaee3b3859b6a00f7d9b05f2bd20` |
| `08-7-solo-este-mes--1440--oscuro.png` | 08·7 · Diálogo, «Solo este mes» | 1440 | oscuro | 1440 × 1614 | `d8ea1acdd936dee6a1ba0c05835dac22df374eecf252717368f5a9c2ff93e968` |
| `08-8-base-desactualizada--390--claro.png` | 08·8 · Base desactualizada (Tomás) | 390 | claro | 390 × 1355 | `54b3a36a87fec2655a30240cc9621d0c70cf1837bb69f882056a5c7d802dc8c6` |
| `08-8-base-desactualizada--390--oscuro.png` | 08·8 · Base desactualizada (Tomás) | 390 | oscuro | 390 × 1355 | `6916ad8d581fd82016eb66e7e7f41d7a28f3b18714b27d6878fd93500d104c22` |
| `08-8-base-desactualizada--1440--claro.png` | 08·8 · Base desactualizada (Tomás) | 1440 | claro | 1440 × 1471 | `c807bb1e0d9e34657a266b7a2bef823c20cb07652147cd214a1c688bbddac7c2` |
| `08-8-base-desactualizada--1440--oscuro.png` | 08·8 · Base desactualizada (Tomás) | 1440 | oscuro | 1440 × 1471 | `7ca74f858a1a2753a88efb1930efdfb51d85031b5f9c4c3075331fd3c8a4fdea` |
| `08-9-conflicto-nosotros--390--claro.png` | 08·9 · Conflicto en Nosotros | 390 | claro | 390 × 2083 | `bc4f4bbd62a3f1e3a50cbc42edd72d0e4ee6de58e3ecee4ebf244eeaf37f8323` |
| `08-9-conflicto-nosotros--390--oscuro.png` | 08·9 · Conflicto en Nosotros | 390 | oscuro | 390 × 2083 | `c3abc384e063b5d7b79e413ecb6f0735cf8e3f6f3d83a6a78214a1fc7c5c4724` |
| `08-9-conflicto-nosotros--1440--claro.png` | 08·9 · Conflicto en Nosotros | 1440 | claro | 1440 × 1757 | `1d80189fdd0b0e3ddf80ba3017b91a2641544ce560badb05dd7ddbe47a88665a` |
| `08-9-conflicto-nosotros--1440--oscuro.png` | 08·9 · Conflicto en Nosotros | 1440 | oscuro | 1440 × 1725 | `5a6ce44dae4b676134ef69e2d5b73c820698e7f31be9ebc25f974be884e5c510` |
| `08-10-historial-nosotros--390--claro.png` | 08·10 · Historial de Nosotros | 390 | claro | 390 × 1462 | `68a18fc151298fb5ca9b830873d60b4e2e2309bb76a730d113b644cd7da11bd7` |
| `08-10-historial-nosotros--390--oscuro.png` | 08·10 · Historial de Nosotros | 390 | oscuro | 390 × 1410 | `f88c30aa638cb0dda79e8de013f358cabc72b2bde28abc6f50dfe4531700cd8d` |
| `08-10-historial-nosotros--1440--claro.png` | 08·10 · Historial de Nosotros | 1440 | claro | 1440 × 1978 | `f79749a32da6a6a42289184eef0381fe66db59d97559a06ac3a5d7a7d51106c9` |
| `08-10-historial-nosotros--1440--oscuro.png` | 08·10 · Historial de Nosotros | 1440 | oscuro | 1440 × 2116 | `b97bc3b89091b7b7b4f8408dd51ceba39944f7827bfb8293e59ec5b12939c060` |
| `08-10-historial-yo--390--claro.png` | 08·10 · Historial de Yo | 390 | claro | 390 × 1843 | `5b40c061f1a97880fae2acd946f596c44436de1e73b128f6ba3863a614e08b8b` |
| `08-10-historial-yo--390--oscuro.png` | 08·10 · Historial de Yo | 390 | oscuro | 390 × 1843 | `f0eacf91fe9a488da1462aef0976b081d556348acf0ef0ad6964b520672b7872` |
| `08-10-historial-yo--1440--claro.png` | 08·10 · Historial de Yo | 1440 | claro | 1440 × 1588 | `24a37094fb24c57d4a5c836e76369a4cc8e59738292a99c027ff24d7a82e8f24` |
| `08-10-historial-yo--1440--oscuro.png` | 08·10 · Historial de Yo | 1440 | oscuro | 1440 × 1588 | `12f92b5eade232193b98568a264a7a0df28b71b81f7d508439904f37421cb135` |
| `08-12-nosotros-sin-pareja--390--claro.png` | 08·12 · Nosotros sin pareja | 390 | claro | 390 × 844 | `ba0ba3dedc0d3a3f245f7c5c6d1b9b869fece945ae84a15275db563a7c9a0f2f` |
| `08-12-nosotros-sin-pareja--390--oscuro.png` | 08·12 · Nosotros sin pareja | 390 | oscuro | 390 × 844 | `0064f3c16262e83434c1b4808eb74d90ec7f246fd7be37f32f4d056713aa7195` |
| `08-12-nosotros-sin-pareja--1440--claro.png` | 08·12 · Nosotros sin pareja | 1440 | claro | 1440 × 960 | `056c5f829be43a9a95d62184a103271b29561f01dd0a329a4109f1f3bd70854a` |
| `08-12-nosotros-sin-pareja--1440--oscuro.png` | 08·12 · Nosotros sin pareja | 1440 | oscuro | 1440 × 960 | `ed27a65a238b124b1c77908d6f8f3c718db2efa3481dfe4d2c9327f928a8193f` |
| `08-12-otro-largo-edicion--390--claro.png` | 08·12 · «Otro» de 40 caracteres anchos, edición | 390 | claro | 390 × 1817 | `61be1a130c9a4884f292ca5a5db8d32c0d242f6ad776927dd8cdb6507e74513b` |
| `08-12-otro-largo-edicion--390--oscuro.png` | 08·12 · «Otro» de 40 caracteres anchos, edición | 390 | oscuro | 390 × 1817 | `cf0a49820e166f3759cc829bf229e57e5e15fcbae23fca63f4c98d0d4c1a4781` |
| `08-12-otro-largo-edicion--1440--claro.png` | 08·12 · «Otro» de 40 caracteres anchos, edición | 1440 | claro | 1440 × 1610 | `07965014eb441c91985318ffd6a54fe53371c9bd5612c87ca8a33dd5b3608f15` |
| `08-12-otro-largo-edicion--1440--oscuro.png` | 08·12 · «Otro» de 40 caracteres anchos, edición | 1440 | oscuro | 1440 × 1610 | `9b68434e6e990f33e576bb6d978b3c917a166df2622313bf4f551adfdd386b76` |
| `08-12-otro-largo-edicion-200--390--claro.png` | 08·12 · «Otro» largo, edición con texto al 200 % | 390 | claro | 390 × 4678 | `6c0ab20540abb99510cd209bbeddf8feac6083766f6010e673fade0288edf357` |
| `08-12-otro-largo-historial--390--claro.png` | 08·12 · «Otro» de 40 caracteres anchos, historial | 390 | claro | 390 × 1885 | `25c1a62b1f1ab9040521616978518eb34036da4d893e970cfa7e9dc7ee597af6` |
| `08-12-otro-largo-historial--390--oscuro.png` | 08·12 · «Otro» de 40 caracteres anchos, historial | 390 | oscuro | 390 × 1885 | `b6ea887e361df5bca53dbc6339211af1767c313b0d779725aeb9a21be53fc71c` |
| `08-12-otro-largo-historial--1440--claro.png` | 08·12 · «Otro» de 40 caracteres anchos, historial | 1440 | claro | 1440 × 1655 | `6a5c6e513c24f0a6e89b06c21cfb09c633deda9023aeb8220e296e3f2025ff63` |
| `08-12-otro-largo-historial--1440--oscuro.png` | 08·12 · «Otro» de 40 caracteres anchos, historial | 1440 | oscuro | 1440 × 1655 | `cdd90820494ff4b620f954bc97c451297eb52c876855947978a14e054242dfca` |
| `08-12-otro-largo-historial-200--390--claro.png` | 08·12 · «Otro» largo, historial con texto al 200 % | 390 | claro | 390 × 5961 | `ad27b5d4831a06b2ce5d02ecb2999c87a3c0c58cd4a061b5eb700a404e1fe573` |
| `08-12-otro-largo-vista--390--claro.png` | 08·12 · «Otro» de 40 caracteres anchos, vista | 390 | claro | 390 × 1885 | `b0ede70433f1c5bc21caf078a6415b1d46907015dda14b400b4893f7d4f318a5` |
| `08-12-otro-largo-vista--390--oscuro.png` | 08·12 · «Otro» de 40 caracteres anchos, vista | 390 | oscuro | 390 × 1885 | `1c18f52eaa67346072b9e589e68a60b16a898a87735aa608834d65c7c0cda267` |
| `08-12-otro-largo-vista--1440--claro.png` | 08·12 · «Otro» de 40 caracteres anchos, vista | 1440 | claro | 1440 × 1462 | `26290789f4e8bc1772d24a8537b09c2f0f883578e9f6f8e990b467b1e30c0c6f` |
| `08-12-otro-largo-vista--1440--oscuro.png` | 08·12 · «Otro» de 40 caracteres anchos, vista | 1440 | oscuro | 1440 × 1462 | `c32bb4238ca1d9e80d43feacc60bb26bbfd836daf5873ecd601d589a13a065eb` |
| `08-12-otro-largo-vista-200--390--claro.png` | 08·12 · «Otro» largo, vista con texto al 200 % | 390 | claro | 390 × 5961 | `d7cb3be1cde6a4a75777f89a1b1420e8abdd720de569f80def350003ec96e56a` |
