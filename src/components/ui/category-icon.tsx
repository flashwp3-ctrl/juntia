// FR-010; COMPONENT_SPECIFICATIONS.md §CategoryIcon; DESIGN_SYSTEM.md §1.3 y §3 («Forma = tipo de fila»).
import { AppIcon, type AppIconName } from "./app-icon";

// Las trece categorías de DESIGN_SYSTEM.md §1.3 (diez, más Oficina y Ropa el 22 nov 2026 y Domicilios el 21 dic 2026) con su
// pictograma y sus tokens de fondo y tinta. El mapa no se exporta (revisión del PR 216): fuera de aquí se lee con categoryLook,
// que no lanza con una clave desconocida, y el compilador impide volver a indexarlo a mano.
const categories = {
  market: { icon: "shopping-cart-simple", tone: "bg-category-market-bg text-category-market-fg" },
  restaurants: { icon: "fork-knife", tone: "bg-category-restaurants-bg text-category-restaurants-fg" },
  // Domicilios (21 dic 2026; ícono y tinte aprobados por Alejandro: «sí, apruebo la moto en lavanda»): la moto del
  // domiciliario, distinta del carro de Transporte.
  delivery: { icon: "moped", tone: "bg-category-delivery-bg text-category-delivery-fg" },
  home: { icon: "house-line", tone: "bg-category-home-bg text-category-home-fg" },
  transport: { icon: "car-profile", tone: "bg-category-transport-bg text-category-transport-fg" },
  health: { icon: "first-aid-kit", tone: "bg-category-health-bg text-category-health-fg" },
  entertainment: { icon: "film-slate", tone: "bg-category-entertainment-bg text-category-entertainment-fg" },
  shopping: { icon: "shopping-bag", tone: "bg-category-shopping-bg text-category-shopping-fg" },
  services: { icon: "wifi-high", tone: "bg-category-services-bg text-category-services-fg" },
  // Fundadores, 22 nov 2026 (comp 06b · 4 × 3): el maletín se distingue de la bolsa de Compras; la camiseta, más que el gancho.
  office: { icon: "briefcase", tone: "bg-category-office-bg text-category-office-fg" },
  clothing: { icon: "t-shirt", tone: "bg-category-clothing-bg text-category-clothing-fg" },
  income: { icon: "arrow-down-left", tone: "bg-category-income-bg text-category-income-fg" },
  other: { icon: "tag", tone: "bg-category-other-bg text-category-other-fg" },
} as const satisfies Record<string, { icon: AppIconName; tone: string }>;

export type Category = keyof typeof categories;

/** Las claves que este componente sabe pintar, en el orden del mapa (la galería de primitivos). */
export const CATEGORY_KEYS = Object.keys(categories) as Category[];
/** Si la clave es una categoría que esta versión conoce (no toma claves heredadas como «toString»). */
export const isKnownCategory = (id: string | null | undefined): id is Category => typeof id === "string" && Object.hasOwn(categories, id);

// Lado / pictograma: sm 32/17 · md 40/20 · lg 48/24 · xl 64/30. Radio = 32 % del lado.
const sizes = { sm: { box: "size-8", icon: 17 }, md: { box: "size-10", icon: 20 }, lg: { box: "size-12", icon: 24 }, xl: { box: "size-16", icon: 30 } } as const;

type CategoryIconProps = {
  size?: keyof typeof sizes;
  selected?: boolean;
} & (
  | { kind: "category"; category: Category } // ficha cuadrada: gasto o ingreso
  | { kind: "saving" } // círculo de ahorro: aporte
  | { kind: "settlement" } // círculo de contorno: liquidación
);

// Una clave que esta versión no conoce (una categoría nueva en la base con la app abierta, o tras volver a una versión
// anterior) se pinta como «Otra» en vez de lanzar una excepción, como ya hace occurrence-row.tsx. Protege de aquí en adelante;
// la versión de ac642ee3 no la tiene.
export const categoryLook = (id: string) => (isKnownCategory(id) ? categories[id] : categories.other);

export function CategoryIcon(props: CategoryIconProps) {
  const { size = "md", selected = false } = props;
  const { box, icon } = sizes[size];
  const known = props.kind === "category" ? categoryLook(props.category) : null;
  const look =
    known
      ? { name: known.icon, shape: `rounded-[32%] ${known.tone}` }
      : props.kind === "saving"
        ? { name: "piggy-bank" as const, shape: "rounded-full bg-saving-subtle text-saving" }
        : { name: "arrows-left-right" as const, shape: "rounded-full border-[length:var(--border-strong)] border-border-emphasis text-settlement" };
  // Seleccionado: anillo de 2 px en tinta, sin cambiar el fondo.
  const ring = selected ? "outline-2 outline-offset-2 outline-ink" : "";
  return (
    <span aria-hidden="true" data-category-chip="" className={`${box} ${look.shape} ${ring} inline-grid shrink-0 place-items-center`}>
      <AppIcon name={look.name} weight="duotone" size={icon} />
    </span>
  );
}
