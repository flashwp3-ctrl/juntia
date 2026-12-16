// El `select` nativo de los formularios. Hallazgo del fundador en Safari del iPhone (16 dic 2026, literal: «la altura de los
// select es muy pequeña como ejemplo aca en la screenshot se ve en ahorros pero en general todos los select»; «Agregar a
// Patrimonio»: «Tipo» y «Disponibilidad» de unos 40 px y sin fondo, junto a campos de texto con fondo). El código ya pedía
// 48 px y el fondo de campo (COMPONENT_SPECIFICATIONS, Input: campo de 46–48 px, radio 14, `surface.sunken` con sombra
// interior), pero con la apariencia nativa Safari de iOS ignora el alto, el relleno y el fondo del `select`. Con
// `appearance-none` los respeta, y la flecha la pone `caret-down`, como ya hacía Recurrentes. Todos los `select` de la app
// pasan por aquí (native-select.test.tsx lo comprueba).
import type { ComponentProps } from "react";
import { AppIcon } from "./app-icon";

/** El contenedor de campo de los formularios: el del Input (48 px, `surface.sunken`, sombra interior, foco y error). */
export const SELECT_FIELD = "min-h-12 rounded-[var(--radius-md)] bg-sunken px-3 text-[length:max(var(--field-text-min),var(--body-m-size))] font-medium text-ink shadow-[var(--comp-field-inset)] focus-visible:outline-[length:var(--border-focus)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid disabled:opacity-60 aria-[invalid=true]:shadow-[0_0_0_var(--border-strong)_var(--color-status-danger)]";

type NativeSelectProps = ComponentProps<"select"> & {
  /** Otro contenedor cuando la pantalla usa el suyo en sus campos (proyecciones, simulador de crédito). */
  className?: string;
  /** Dentro de una píldora o una línea de texto (el horizonte de Proyecciones): ancho del contenido, la flecha con el color del
   *  texto que la rodea y sin el relleno de un campo. */
  inline?: boolean;
};

export function NativeSelect({ className = SELECT_FIELD, inline = false, children, ...rest }: NativeSelectProps) {
  // La flecha va después del select (`peer`): se atenúa con él cuando está deshabilitado.
  return (
    <span className={inline ? "relative inline-flex min-w-0" : "relative flex min-w-0"}>
      <select {...rest} className={`${className} peer min-w-0 appearance-none ${inline ? "pr-5" : "w-full pr-9"}`}>
        {children}
      </select>
      <AppIcon name="caret-down" weight="bold" size={inline ? 12 : 14} className={`pointer-events-none absolute top-1/2 -translate-y-1/2 peer-disabled:opacity-60 ${inline ? "right-0" : "right-3 text-ink-secondary"}`} />
    </span>
  );
}
