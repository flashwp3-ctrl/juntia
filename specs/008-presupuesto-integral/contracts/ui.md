# Contrato · Interfaz de la Distribución mensual (PR B)

> La interfaz sigue los **comps aprobados** (artifact de `design-comps.md`, páginas
> 13a y 13b; 34.24) en la dirección I2 Bosque & Arena, sin reabrirla. Este
> contrato recoge lo que la spec, ADR-021, la decisión 34 y las notas de los
> comps exigen y cómo se comprueba; **no tiene rango propio frente a los comps
> aprobados** (M-10). La jerarquía es la de `design-comps.md`: si el artifact
> contradice la spec, ADR-021 o la decisión 34, mandan ellos y la diferencia se
> anota en el PR B; frente a todo lo demás, mandan los comps aprobados. Una
> respuesta visual (D-1 a D-22) que no esté clara, o que no tenga respaldo en esos
> documentos, va a los fundadores **antes** de implementarla (plan.md, «Preguntas
> abiertas para los fundadores»; research R18).

## Ruta y navegación

- `/plan/distribucion`, hija de Plan (28.8). La barra no gana destinos y **Inicio
  no cambia** (FR-002; P-11).
- Mes en `?mes=AAAA-MM`; sin parámetro, el mes en curso. Un mes anterior al
  primero con distribución o fuera del horizonte muestra su estado, sin crear nada
  (FR-005; US6.5).
- Contexto por el selector global de Yo y Nosotros; `<html data-context>`, el
  selector y el contenido dicen lo mismo (`docs/TESTING.md`).
- Entrada desde Plan (D-2) sin cifra ejecutada como héroe; enlace a Presupuestos
  y a Recurrentes (FR-033, FR-044), **sin recuento** de lo por confirmar (R18).

## Estados (FR-003, FR-004)

| Estado | Yo | Nosotros |
| --- | --- | --- |
| Vacío | Explicación y un único llamado a crearla, sin ceros ni barras (FR-003) | Las cifras declaradas por persona y el llamado (34.21) |
| Con distribución | Base con fecha, destinos con asignado y ejecutado, «Sin asignar» con nota fija | Cifras por persona, destinos, «Sin asignar» con desglose |
| Parcial | Sin base: sin «Sin asignar», con el motivo; destinos sin asignación sin barra | «Sin asignar» parcial con quién no indicó; «sin cifras declaradas» si nadie |
| Desactualizada | Marca, fecha y «Revisar base» (34.22), que envía el mes de la pantalla como mes objetivo (research R12, F173-3) | — (nunca depende de Yo) |
| Mes futuro | Solo lo asignado (FR-056); marca de ajuste; «Quitar ajuste» si lo hay | Ídem |
| Guardando | `role="status"`, `aria-busy`, controles inactivos con texto explicativo en AA (R17) | Ídem |
| Conflicto (`JT601`) | Aviso con lo cambiado (historial desde la versión vista) y la decisión de la persona (FR-060; D-16) | Ídem |
| Error de guardado | Conserva lo escrito, reintenta con la misma clave (FR-062), `role="alert"` | Ídem |
| Error de carga | Sin ceros ni distribución vacía en su lugar | Ídem |
| Mes cambiado (`JT602`) | Vuelve a leer y lo dice | Ídem |

## Edición

- **Mes en curso:** Juntia pregunta «Solo este mes» o «Desde este mes» (FR-053a;
  34.14). **Mes futuro:** siempre ajuste. **Crear:** siempre vigente desde el mes
  en curso (34.17).
- La carga es la distribución **completa** del alcance (ADR-021 §6.1); la interfaz
  manda `version`, `p_seen_month` y una clave de idempotencia nueva por intento
  de la persona (la misma al reintentar).
- **Dónde se edita** (D-13): a 390, una pantalla propia, ruta hija
  `/plan/distribucion/editar?contexto=me|us&mes=AAAA-MM`, con barra de guardado; a
  1440, en línea en `/plan/distribucion`. Las dos usan la misma Server Action y la
  misma carga.
- **Conflicto** (D-16; FR-060): tres acciones. «Revisar los cambios de …» abre la
  vista previa de la versión nueva; «Descartar lo mío» recarga sin escribir;
  «Aplicar lo mío sobre la versión N» se hace **en el cliente**: toma la versión
  nueva, le aplica solo los campos que la persona cambió respecto de la versión
  que vio, y envía la carga completa con la versión nueva y una clave de
  idempotencia nueva. El servidor no fusiona (ADR-021 §6.1); si vuelve a haber
  conflicto, se repite el aviso. Una prueba de componentes cubre las tres.
- «Lo de Nosotros» en Yo solo con pareja activa (34.19).
- Metas archivadas o logradas con asignación: se ven con «ya no está activa»; no se
  ofrecen para asignaciones nuevas (34.18).
- **Provisión cuya meta perdió la fecha** (D-A, «Se conserva con nota»): la marca
  se conserva y la meta sigue en «Provisiones», con la nota «Esta meta ya no tiene
  fecha» en texto (no solo con color ni ícono) en la vista y en la edición. En la
  edición, el selector «Meta | Provisión» de esa meta deja pasar a «Meta» pero, una
  vez quitada la marca, «Provisión» queda desactivada con el motivo de D-8. Una
  prueba de componentes cubre la nota y el selector.
- «Otro»: nombre de 1 a 40 caracteres (R4); nota fija de que no ejecuta (FR-036).

## Copy (DEC-R17, DEC-G04; FR-070, FR-071; SC-006)

- Todo texto en `src/lib/copy/es.ts`; ninguno inline (CONVENTIONS B.1).
- Prohibidas en la distribución: «te alcanza», «puedes pagarlo», «tienes
  disponible», «dinero disponible», «excedente», «Total gastado»; y «aportaste»,
  «recibió», «ingreso» aplicadas a la cifra de lo común. La nota fija de «Sin
  asignar» que niega la disponibilidad no cuenta (SC-006).
- **FR-015:** nunca ingreso previsto frente a real ni la base comparada con los
  ingresos reales. Prohibidas también: «ingreso previsto», «ingreso real»,
  «previsto vs. real», «te faltó» o «te sobró» referidos al ingreso, y cualquier
  texto o cifra que ponga la base junto a la suma de ingresos anotados.
- **FR-046 y FR-082:** Yo y Nosotros son vistas no aditivas. Ningún texto ni
  cifra suma las dos vistas, ni hay «total del hogar», «entre los dos» como
  suma, ni un agregado de lo privado de los dos.
- Una prueba de componentes recorre el copy de la distribución con la lista,
  sobre los textos y los `aria-label` renderizados en Yo y en Nosotros, y
  afirma que cambiar de vista no acumula importes (contracts/ci.md, RTL).
- La cifra propia en segunda persona y la del otro en tercera (US3.1).
- Notas fijas (D-21): «Otro» no ejecuta; reembolso anotado como ingreso no se
  descuenta; la cuota se cuenta completa; lo por confirmar está en Recurrentes.

## Accesibilidad y responsive (FR-100, FR-101; SC-008; R17)

- 390 y 1440 px; sin scroll horizontal de 360 a 1440; claro y oscuro; texto al
  200 % sin cortar importes.
- Flechas de mes **44 × 44**; chips con semántica nativa y área de **44 × 44**;
  «Volver a Plan» como enlace de **44 px** de alto.
- Estado guardando con texto explicativo en AA; anuncios de estado y error.
- Foco de teclado (automático) y lector de pantalla (humano, VoiceOver en iPhone
  con Safari), por separado.
- Iconos Phosphor por `AppIcon` (D-19).
- CLS = 0 en la carga, con esqueleto.

## Capturas del PR B

08·1 a 08·12 a 390 y 1440, claro y oscuro, en PNG bajo `specs/008-presupuesto-integral/`
(o en la carpeta de notas del gestor si pesan), con el HEAD del PR.
