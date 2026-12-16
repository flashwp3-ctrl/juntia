// VI2 (pasada visual del 16 dic 2026; RESPONSIVE_SPECIFICATIONS: desde xl, tabla de 5 columnas con el detalle de 400 px).
// En la tabla de Nosotros, la primera columna va en `w-full` (PR #117) y «Pagó · reparto» y «Fecha» quedaban en su ancho
// mínimo: el texto se partía palabra a palabra y, sin relleno entre celdas, la liquidación se leía «no es un8 dic gasto».
// Ahora esas celdas tienen 16 px a la derecha y lo que dicen va en unidades que no se parten: «Beto · 50/50», «Liquidado ·
// no es un gasto», «· movido desde Yo», «· Anulada» y el plan. Si no caben juntas, la siguiente baja entera a otra línea;
// una unidad más ancha que 14rem (un nombre muy largo) se corta con elipsis en vez de empujar la tabla fuera de su columna,
// el criterio de F78-4 en el desglose de Balance. El texto libre (el nombre de una meta, el motivo de un retiro, la
// descripción de un uso) no se corta: va en su propia unidad, que sí se parte dentro de sus 14rem (`overflow-wrap:anywhere`,
// como F78-4), sin montarse sobre la siguiente. La fecha va siempre en una línea. Al 200 % la tabla no se monta: Actividad
// va en una columna (PR #117, defecto A). El texto completo sigue en el DOM, así que la tabla lo lee entero.
import { Fragment, type ReactNode } from "react";

export const tableMeta = "pr-4 text-[0.8125rem]";
export const tableDate = "pr-4 font-mono text-[0.8125rem] whitespace-nowrap";

/** Una unidad: un texto fijo (nombres, reparto, marcas), que no se parte, o texto libre, que sí. */
export type MetaUnit = string | { text: string; free: true };
const fixedUnit = "max-w-full truncate whitespace-nowrap";
const freeUnit = "max-w-full whitespace-normal [overflow-wrap:anywhere]";

export function MetaUnits({ units, children }: { units: readonly MetaUnit[]; children?: ReactNode }) {
  return (
    <span data-meta-units="" className="flex max-w-[14rem] flex-wrap items-center gap-x-1">
      {/* El espacio entre unidades no se pinta (en un flex, el texto solo de espacios no ocupa lugar), pero mantiene el texto
          de la celda igual al de la fila de la lista: «Japón · Cambio · Tomás», no «Japón· Cambio· Tomás». */}
      {units.map((unit, index) => (
        <Fragment key={index}>
          {index > 0 ? " " : null}
          {typeof unit === "string"
            ? <span data-meta-unit="" className={fixedUnit}>{unit}</span>
            : <span data-meta-unit="" data-meta-free="" className={freeUnit}>{unit.text}</span>}
        </Fragment>
      ))}
      {children}
    </span>
  );
}

/**
 * La línea de un retiro («{meta} · {motivo} · {nombre}») o de un uso («Aportes de {nombre} · {descripción}»), partida por
 * « · » en unidades: la del nombre de la persona queda fija y el resto es texto libre, que se parte en vez de cortarse.
 */
export function metaUnitsOf(text: string, who: string): MetaUnit[] {
  return text.split(" · ").map((part, index) => {
    const shown = index === 0 ? part : `· ${part}`;
    return part === who || part.endsWith(` ${who}`) ? shown : { text: shown, free: true as const };
  });
}
