// 010 · T001 · Ruta de los casos sintéticos P1 a P10 que piden las Tasks (contracts/casos-sinteticos.md). El contenido
// vive en src/domain/golden/net-worth.ts porque las pruebas de dominio no pueden importar de tests/ (regla
// juntia/domain-imports, maestro §7.2), como los datasets de la 006 a la 009. La integración lee las mismas cifras.
export * from "../../../src/domain/golden/net-worth";
