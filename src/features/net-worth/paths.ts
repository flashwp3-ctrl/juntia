// 010 PR B · T020: las rutas de Patrimonio, sin "use client". Las usan componentes de servidor (las páginas, los loading y la
// entrada de Plan) y de cliente. Lección de la 009 (CI de f4179d8): un valor de un módulo "use client" llega al servidor como
// referencia de cliente, y llamarlo o leerlo revienta el render.
export { linkStyles } from "@/features/distribution/link-styles";
export const NET_WORTH_PATH = "/plan/patrimonio";
export const netWorthItemPath = (id: string) => `${NET_WORTH_PATH}/${id}`;
