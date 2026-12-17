// Regla general de los vacíos (fundadores, 16 dic 2026, «Inclúyelos también»; specs/011-flujo-liquidez/comps/README.md): ficha de 88,
// texto útil y **una acción primaria**. COMPONENT_SPECIFICATIONS «Button»: `primary`, bosque lleno, una sola por vista. Pedido de
// Alejandro (16 dic 2026): en Planes vacío, «ese boton no es consistente todos los otros son verdes». Capa: componentes (lectura
// del código; docs/audits/2026-12-v3-overflow/botones/).
// Un vacío de primer uso es un `ExitState` o `DistributionState` cuyo título sale de una clave `empty`/`Empty` del copy (no los errores de carga, «no
// encontrado» ni «sin resultados»). Su primera acción es el Button primario del sistema: `AnnotateFirst`, un `Button` sin
// variante o un `Link` con `linkStyles.primary`; nunca un `<button>` a mano. Tamaño: md, 44 px, en todos (elegido por Alejandro
// entre opciones del gestor, 17 dic 2026; COMPONENT_SPECIFICATIONS «Button»).
import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Empty = { file: string; title: string; actions: string };

/** La etiqueta JSX que empieza en `at`, hasta su `>` de cierre fuera de llaves (un `=>` dentro de `{…}` no la corta). */
function tagAt(source: string, at: number) {
  let depth = 0;
  for (let i = at; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") depth--;
    else if (source[i] === ">" && depth === 0) return source.slice(at, i + 1);
  }
  return source.slice(at);
}

/** El valor de la prop `name={…}` de una etiqueta, con las llaves balanceadas; `null` si no la tiene. */
function propOf(tag: string, name: string) {
  const at = tag.search(new RegExp(`\\s${name}=\\{`));
  if (at === -1) return null;
  let depth = 0;
  const open = tag.indexOf("{", at);
  for (let i = open; i < tag.length; i++) {
    if (tag[i] === "{") depth++;
    else if (tag[i] === "}" && --depth === 0) return tag.slice(open + 1, i).trim();
  }
  return null;
}

/** Los `ExitState` y `DistributionState` de un archivo con su título y el valor de `actions={…}`, leídos solo de su propia etiqueta. */
function exitStates(file: string): Empty[] {
  const source = readFileSync(file, "utf8");
  const found: Empty[] = [];
  for (const match of source.matchAll(/<(?:ExitState|DistributionState)\b/g)) {
    const tag = tagAt(source, match.index!);
    const actions = propOf(tag, "actions");
    if (actions === null) continue;
    found.push({ file: file.replaceAll("\\", "/"), title: propOf(tag, "title") ?? "", actions });
  }
  return found;
}

const all = globSync("src/features/**/*.tsx").filter((file) => !file.includes(".test.")).flatMap(exitStates);
// Excepción con nombre: Distribución «más allá del horizonte» lleva al último mes (navegación, no un primer uso): `secondary`.
const NAVIGATION = ["c.empty.beyond.title"];
const firstUse = all.filter((state) => /\bempty\b|Empty\b|emptyTitle/.test(state.title) && !NAVIGATION.includes(state.title));
/** Cuántos hay hoy: uno nuevo, aunque sea en un archivo de la lista, cambia la cuenta y entra en la regla (revisión del PR 212, N3). */
const COUNT = 11;

describe("los vacíos de primer uso llevan la acción primaria del sistema", () => {
  it("los vacíos de primer uso que hay hoy (si aparece otro, entra en la regla, también en un archivo de la lista)", () => {
    expect(firstUse, firstUse.map((state) => `${state.file} · ${state.title}`).join("\n")).toHaveLength(COUNT);
    expect([...new Set(firstUse.map((state) => state.file))].sort()).toEqual([
      "src/features/activity/activity-view.tsx",
      "src/features/activity/couple-activity-view.tsx",
      "src/features/balance/balance-screen.tsx",
      "src/features/cash-flow/month-section.tsx",
      "src/features/credits/credits-list.tsx",
      "src/features/distribution/distribution-view.tsx",
      "src/features/goals/goals-screen.tsx",
      "src/features/home/couple-home-view.tsx",
      "src/features/home/home-view.tsx",
      "src/features/net-worth/summary.tsx",
      "src/features/outings/outings-list.tsx",
    ]);
  });
  it.each(firstUse.map((state) => [`${state.file} · ${state.title}`, state] as const))("%s", (_name, state) => {
    expect(state.actions, "nunca un <button> a mano").not.toMatch(/<button\b/);
    const at = state.actions.search(/<(AnnotateFirst|Button|Link)\b/);
    const first = at === -1 ? "" : tagAt(state.actions, at);
    expect(first, "la primera acción es un componente del sistema").not.toBe("");
    if (first.startsWith("<Link")) expect(first, "un enlace con el aspecto primario").toContain("linkStyles.primary");
    else expect(first, "sin variante o con variant=\"primary\": el primario").not.toMatch(/\bvariant=(?!"primary")/);
    // Un tamaño o una variante dinámicos (`{…}`) también fallan (revisión del PR 212, N1).
    expect(first, "md: sin otro tamaño").not.toMatch(/\bsize=(?!"md")/);
  });
  it("AnnotateFirst y linkStyles.primary son md (44 px)", () => {
    const annotate = readFileSync("src/features/home/annotate-cta.tsx", "utf8").match(/export function AnnotateFirst[\s\S]*?\n}/)?.[0] ?? "";
    expect(annotate).toContain("<Button ");
    expect(annotate).not.toMatch(/\bsize=/);
    expect(readFileSync("src/features/distribution/link-styles.ts", "utf8")).toMatch(/const primaryLink = "[^"]*\bmin-h-11\b/);
  });
  // Recurrentes no usa ExitState: su vacío es EmptyState y, debajo, «Nueva recurrente». Al pie de la lista, el mismo enlace sigue
  // en lg (no es un vacío; revisión del PR 212, N4).
  it("Recurrentes: su vacío lleva el enlace primario del sistema (linkStyles.primary, md), con su estado presionado", () => {
    const text = readFileSync("src/features/recurrences/recurrences-list.tsx", "utf8");
    const create = text.match(/function CreateLink[\s\S]*?\n}/)?.[0] ?? "";
    expect(create).toMatch(/empty \? `\$\{linkStyles\.primary\} w-full active:bg-primary-pressed`/);
    expect(text).toMatch(/<EmptyState icon="repeat"[^\n]*\/>\s*<div[^>]*><CreateLink context=\{context\} empty \/><\/div>/);
  });
});
