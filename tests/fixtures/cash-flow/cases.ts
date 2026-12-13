// 011 · T001 · Ruta de los casos sintéticos F1 a F11 que piden las Tasks (contracts/casos-sinteticos.md). El contenido
// vive en src/domain/golden/cash-flow.ts porque las pruebas de dominio no pueden importar de tests/ (regla
// juntia/domain-imports, maestro §7.2), como los datasets de la 006 a la 010. La integración lee las mismas cifras.
export * from "../../../src/domain/golden/cash-flow";
