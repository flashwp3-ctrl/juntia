# Comps aprobados · referencia inmutable (008 · Distribución mensual)

> **Qué es esta carpeta.** La referencia fija de los comps que los fundadores
> aprobaron el 10 de diciembre de 2026 con «Aprobados, con notas (Recomendado)»
> (maestro §15.10, decisión 34.24; [design-comps.md](../design-comps.md)). El
> artifact de diseño es vivo y puede cambiar, y una sesión no lo puede leer
> (research R18 y R19.2). Por eso el PR B y su gate visual se contrastan **contra
> estas capturas y sus hashes**, nunca contra el artifact vivo. Esta carpeta cumple
> la condición del PR de Tasks que fija research R19.2 (plan.md, «Orden de
> ejecución», paso 1).

## Procedencia

- **Versión aprobada:** el paquete exportado del artifact que los fundadores
  aprobaron. El gestor lo descargó y capturó cada página antes de este PR. El
  paquete no se guarda en el repo; su huella sí:

  `SHA-256 del paquete aprobado: 0d3dd89b450a4060c1a73a4639828b87891595dccac8add575338893b96ef6c8`

- **Capturas:** 27 PNG, las del nivel superior de la captura del gestor. Las
  versiones intermedias de las rondas de corrección **no** se copian: no son la
  versión aprobada.
- **Copia verificada:** el SHA-256 de cada PNG de esta carpeta es igual al de su
  original (comparación `sha256sum` origen frente a destino, sin diferencias, el
  10 de diciembre de 2026).
- Las cifras y los nombres de las capturas (Sara, Tomás, enero de 2027) son
  **ficticios** y del comp: las pruebas usan los de la spec y de
  [contracts/dataset.md](../contracts/dataset.md).

## Qué cubre cada captura

Las páginas del artifact son **13a** («Distribución 08·1–08·6») y **13b**
(«08·7–08·12» y «08·fin»). Cada página está capturada por secciones a 3240 px de
ancho (escala 2×). Una sección contiene las **mesas** de su comp, cada una con su
rótulo debajo (por ejemplo, «08·5 · Nosotros (Tomás) · 1440 · claro · vista
principal»), y al pie los recuadros «Lo que proponemos» (`[P]`, D-1 a D-22) y
«Por verificar y reglas que aplica» (`[V]`). Según «08·fin», punto 1, las
secciones cubren 08·1 a 08·12 a **390 y 1440**, en **claro y oscuro**, en Yo y en
Nosotros donde aplica; algunas variantes menores de estado a 390 van en un solo
tema, y el rótulo de cada mesa lo dice. Una sección larga se partió en varias
capturas (`-1`, `-2`, `-3`), en orden vertical y sin solaparse.

Los tres **recortes oscuros a 390 px** (`*-oscuro-390-frame*`) son marcos de
teléfono sueltos, a escala 1×, sacados de las mesas oscuras para revisar el tema
oscuro a tamaño real.

| Archivo | Página | Qué cubre | Píxeles | SHA-256 |
| --- | --- | --- | --- | --- |
| `13a-header.png` | 13a | Cabecera: título, resumen, índice de 08·1 a 08·fin y «Reglas que el diseño respeta» (1 a 7) | 3240 × 447 | `b1372aa74ee70c969b89f0a33789f748bdf9b576cbd2e380dd0896d56cd2aa70` |
| `13a-s1.png` | 13a | 08·1 · Entrada desde Plan | 3240 × 5170 | `8194f0f4d6b324a7a6defda1d993c7cbf53c59ee7a40cb12efcee67971110bfe` |
| `13a-s2.png` | 13a | 08·2 · Sin distribución | 3240 × 3399 | `040296d13e08812f857b5c1d315294dad047a4327f2ea8c8fb38dd8703d2ba3a` |
| `13a-s3-1.png` | 13a | 08·3 · Crear y editar (parte 1 de 3) | 3240 × 7000 | `8e78972de97a480f5169c55b1f9e9f077538d1a97b2c22b2116e8c647cf96457` |
| `13a-s3-2.png` | 13a | 08·3 · Crear y editar (parte 2 de 3) | 3240 × 7000 | `bb10f0920b6ebd18f2954473de65e107cf213a6bb7c8f1a997ba85e2ac22f3be` |
| `13a-s3-3.png` | 13a | 08·3 · Crear y editar (parte 3 de 3) | 3240 × 2236 | `5fcee83d174e8133360adc5e206a88743e4386db0219461561175b9af438b09d` |
| `13a-s4-1.png` | 13a | 08·4 · El mes en Yo (parte 1 de 2) | 3240 × 7000 | `3607aaca7be897a36d31d5eb724473a6e3a88533d7645fa7e6c2d7f6a4d303c0` |
| `13a-s4-2.png` | 13a | 08·4 · El mes en Yo (parte 2 de 2) | 3240 × 1871 | `6e83937f4c672eba0148ade38151f4b1d08dc27f0618d5d5e4e8f2b5ffaf42cd` |
| `13a-s5-1.png` | 13a | 08·5 · Nosotros (parte 1 de 2) | 3240 × 7000 | `8cf8edc713904e2286567d92dc4badcc78e43738009fcb9fd34bd7415904e97d` |
| `13a-s5-2.png` | 13a | 08·5 · Nosotros (parte 2 de 2: final de las mesas a 1440 y notas D-10, D-14, D-15 y 34.20) | 3240 × 638 | `b30f51e1e5a41b5874e1057f80c2aaad1f773aa8a8d41531dcb2fd0e974d2b40` |
| `13a-s6-1.png` | 13a | 08·6 · Meses (parte 1 de 3) | 3240 × 7000 | `8c901e8b8bed7dcee54ce3071feb66eca5aaeedcb0f6a97a1d16593bd2b6993a` |
| `13a-s6-2.png` | 13a | 08·6 · Meses (parte 2 de 3) | 3240 × 7000 | `d743e3499eff09fdbdefb407c92b8568b07886d5e3f4c74e0a6776a2ab441047` |
| `13a-s6-3.png` | 13a | 08·6 · Meses (parte 3 de 3) | 3240 × 6107 | `7edac78a0c2cdb9b297baadcd46dc8664f21ea98900cf144439f58962078a6ec` |
| `13a-oscuro-390-frame64.png` | 13a | Recorte oscuro a 390: 08·4, Yo, enero (mes en curso, «En curso · vigente»), con base, «Sin asignar», destinos asignado frente a ejecutado, «Pagado con meta», provisión, metas, «Lo de Nosotros» y «Otro» | 390 × 2145 | `95348287bb0abc9e299324ecc15acdc66622ca7473501926a0544fb8725d78ff` |
| `13a-oscuro-390-frame102.png` | 13a | Recorte oscuro a 390: 08·6, Yo, febrero (mes futuro, «Rige la vigente»): solo lo asignado y «Crear ajuste de febrero» | 390 × 1702 | `b8d16a3f253f1d5469a5a0cad826ebb4bb1a4eab78fd594e3d7380c58f52917e` |
| `13b-header.png` | 13b | Cabecera de la página 2, con el mismo índice y las mismas reglas | 3240 × 557 | `989f07fdc2ef83450d4f1842836c6178c3399d954ac6f2fee449a16d9b0783fb` |
| `13b-s7.png` | 13b | 08·7 · Solo este mes / Desde este mes | 3240 × 5899 | `488081078168e66496bf4add43546e0cef9f22adafc835d9ba8a582748c52a43` |
| `13b-s8-1.png` | 13b | 08·8 · Base desactualizada (parte 1 de 2) | 3240 × 7000 | `b85ef1e5aa10fae9ec0c54c53d90c791b3502de6b6691e9c743bf9cbee2b20bd` |
| `13b-s8-2.png` | 13b | 08·8 · Base desactualizada (parte 2 de 2) | 3240 × 1754 | `4b7dfeed1127a47c7d4c13db77b582a8ae980f2fa776f9b1de48fdeea2478356` |
| `13b-s9.png` | 13b | 08·9 · Conflicto | 3240 × 3270 | `ce0067fdc654d81cab30a666a869724ab5e2a83e7cccfceec7cbfa66af248a4f` |
| `13b-s10.png` | 13b | 08·10 · Historial | 3240 × 4518 | `28fc12e48db7d6f8e3be10671ab827b46e37dae886a8c033303ef47680c80461` |
| `13b-s11.png` | 13b | 08·11 · Nombre visible (los candidatos; la 34.24 eligió «Distribución mensual») | 3240 × 2859 | `0f3da75b7d3cdcd3e7b1e0e4cf1933e7c31047f54d5645ce633d3c93d7a9ddbd` |
| `13b-s12-1.png` | 13b | 08·12 · Privacidad, estados y límites (parte 1 de 3) | 3240 × 7000 | `6297914d33a5e50aef82b97a0da80077aa39e7ece49cc15479613815700cbd27` |
| `13b-s12-2.png` | 13b | 08·12 · Privacidad, estados y límites (parte 2 de 3) | 3240 × 7000 | `1c49102fc6dc19b05f4138a6a08ed92a7125e877e2dc5fa668e2796145728359` |
| `13b-s12-3.png` | 13b | 08·12 · Privacidad, estados y límites (parte 3 de 3) | 3240 × 4000 | `0e37fa02d90f4d86293c39b2693eafa86f56327a7f99dbec69622768b37511c2` |
| `13b-s13.png` | 13b | 08·fin · Criterios de aprobación y nota final: qué cumple, `[P]` de D-9, movimiento y accesibilidad, y `[V]` pendientes | 3240 × 1000 | `cc286464bb3e5b748ca14dfcf31d28e191e91fd4d6a47842b429775625380e0b` |
| `13b-oscuro-390-frame41.png` | 13b | Recorte oscuro a 390: 08·9, conflicto en Nosotros mientras se edita, con «Lo que cambió Sara», «Lo que escribiste (se conserva)» y las tres acciones de D-16 | 390 × 807 | `baa70a10676bb3c0859d698653b998c16423c4fe63004ec7aced6a257f9ce0f3` |

**Cómo comprobarlo** (Git Bash, en la raíz del repo):

```bash
cd specs/008-presupuesto-integral/comps && sha256sum *.png
```

Cada línea tiene que coincidir con la tabla. Si alguna no coincide, la captura no
es la aprobada y el contraste del PR B se detiene hasta resolverlo con el gestor.

## Cómo se usa

- **Jerarquía.** Es la de [design-comps.md](../design-comps.md): estas capturas
  tienen el rango de los comps aprobados. Si una contradice la spec, ADR-021 o la
  decisión 34, mandan ellos y la diferencia se anota en el PR B.
- **El PR B** compara sus capturas de 08·1 a 08·12 (390 y 1440, claro y oscuro)
  con estas, sección por sección ([tasks.md](../tasks.md), tareas del gate
  visual).
- **Las `[V]` que se ven en estas capturas siguen abiertas.** Aprobar los comps
  no las verificó (design-comps, nota 6; research R18).
- **El defecto heredado de Inicio** que se ve en 08·1 (design-comps, nota 5) no
  es de la 008.
- **No se editan.** Si los fundadores aprueban otra versión, va en otra carpeta o
  en otro PR con su propio hash; esta queda como registro.
