# Specification Quality Checklist: 008 · Presupuesto integral v1

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-09
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [ ] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- **Cinco marcas `[NEEDS CLARIFICATION]` quedan abiertas a propósito** para `/speckit-clarify`: FR-012 (si un ajuste de un mes puede cambiar la base de ese mes), FR-013 (valor inicial del umbral de desactualización de la base), FR-016 (si el cero es una asignación declarada), FR-047 (dónde se ejecuta en Yo la parte de cada uno en los gastos compartidos) y FR-047a (dónde se ejecuta en Yo el aporte propio a una meta compartida). Las de FR-013 y FR-047 las pidió la invocación; las otras tres salen de la revisión adversarial del gestor (I1, I4 y M5). Supera el límite de tres de la plantilla a propósito, como en la 003 a la 007.
- **Detalles de implementación:** la spec nombra métricas del maestro (`personal_consumption`, `group_total`, `gross_paid`, `net_owed`, `gasto_financiado_con_meta`, `total_destinado_neto`) y artefactos del contrato de borrado (`scope.sql`, `closure.sql`) y de pruebas (pgTAP, spec E2E). Son vocabulario normativo del proyecto, citado para no ambiguar las reglas, como en las specs 004 a 007; no fijan tecnología nueva.
- **Supuestos del redactor, a revisar en Clarify** (sección «Assumptions» de la spec): «otro» es un solo destino; la cifra de lo común se repite y se ajusta como cualquier asignación; en Yo, metas y provisiones solo incluyen metas privadas; el objetivo de 3 minutos de SC-001.
- **E2E:** 0 specs nuevas; el tope está en 6 de 6 desde la 007 (FR-113).
- Validación: dos iteraciones (la segunda tras la revisión del gestor sobre `b88693a`); todo pasa salvo la marca de clarificaciones, pendiente de Clarify.
