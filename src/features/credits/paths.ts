// 009 PR B · las rutas y los estilos de enlace de Créditos, sin "use client": los usan componentes de servidor (la lista,
// las páginas, los loading) y de cliente. Un valor de un módulo "use client" llega al servidor como referencia de cliente:
// llamarlo o leerlo revienta el render (CI de f4179d8, run 48941939205).
export { linkStyles } from "@/features/distribution/link-styles";
export const CREDITS_PATH = "/plan/creditos";
export const creditPath = (id: string) => `${CREDITS_PATH}/${id}`;
