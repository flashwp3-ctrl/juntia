// VI2 (pasada visual del 16 dic 2026; RESPONSIVE_SPECIFICATIONS: desde xl, tabla de 5 columnas con el detalle de 400 px).
// En la tabla de Nosotros, la primera columna va en `w-full` (PR #117) y «Pagó · reparto» y «Fecha» quedaban en su ancho
// mínimo: el texto se partía palabra a palabra y, sin relleno entre celdas, la liquidación se leía «no es un8 dic gasto».
// Ahora esas celdas tienen 16 px a la derecha y lo que dicen va en unidades que no se parten: «Beto · 50/50», «Liquidado ·
// no es un gasto», «· movido desde Yo», «· Anulada» y el plan. Si no caben juntas, la siguiente baja entera a otra línea;
// una unidad más ancha que 14rem (un nombre muy largo) se corta con elipsis en vez de empujar la tabla fuera de su columna,
// el criterio de F78-4 en el desglose de Balance. La fecha va siempre en una línea. Al 200 % la tabla no se monta: Actividad
// va en una columna (PR #117, defecto A). El texto completo sigue en el DOM, así que la tabla lo lee entero.
import type { ReactNode } from "react";

export const tableMeta = "pr-4 text-[0.8125rem]";
export const tableDate = "pr-4 font-mono text-[0.8125rem] whitespace-nowrap";

export function MetaUnits({ units, children }: { units: readonly string[]; children?: ReactNode }) {
  return (
    <span data-meta-units="" className="flex max-w-[14rem] flex-wrap items-center gap-x-1">
      {units.map((unit) => <span key={unit} data-meta-unit="" className="max-w-full truncate whitespace-nowrap">{unit}</span>)}
      {children}
    </span>
  );
}
