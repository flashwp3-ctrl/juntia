// Los estilos de los enlaces con forma de botón de las rutas hijas de Plan (008 · 08·2, 08·12; 009 · 09·1 a 09·3). Sin
// "use client": los importan componentes de servidor (la lista de Créditos), que no pueden leer valores de un módulo de
// cliente (llegan como referencias de cliente, no como texto).
const primaryLink = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--comp-button-primary-bg)] px-[14px] py-2 text-center text-[length:var(--label-m-size)] font-semibold text-[var(--comp-button-primary-fg)] shadow-[var(--comp-button-primary-highlight),var(--comp-button-primary-edge)] hover:bg-primary-hover";
export const linkStyles = {
  primary: primaryLink,
  secondary: "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-raised px-[14px] py-2 text-[length:var(--label-m-size)] font-semibold text-ink shadow-raised hover:bg-sunken",
  chip: "inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] bg-sunken px-3 py-2 text-[length:var(--label-s-size)] font-semibold text-ink hover:bg-[var(--surface-pressed,var(--color-surface-sunken))]",
};
