// T052 / FR-030, FR-032, FR-033. Estados provisionales de la 001: «lo que todavía no existe dice que no existe»
// (maestro §15.10). Anatomía del comp 04·6 «Estados de pantalla»: ficha de 88 con radio 28 (32 % del lado, la geometría
// de CategoryIcon), ícono Duotone de 42, título serif y texto útil. Sin ilustraciones de stock (handoff §Auditoría
// anti-slop) y sin botones que aparenten funcionar: el comp dibuja «Anotar el primero» o «Crear una meta», que la 001
// no tiene (FR-030).
import type { ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";

type StateBlockProps = {
  icon: AppIconName;
  title: string;
  description: string;
  /** `h1` cuando la pantalla no tiene otro encabezado (no encontrado, error). */
  headingLevel?: 1 | 2;
  /** Salidas que sí funcionan: Ir a Inicio o Reintentar en no disponible y error; en un vacío, la acción que desbloquea el uso (una sola primaria, como «Anotar el primero»). */
  actions?: ReactNode;
  tone: "empty" | "unavailable" | "danger";
  /** Clase del ícono de la ficha (Flujo gira `arrows-left-right` para leerlo en vertical, como su comp 11·1i). */
  iconClassName?: string;
  /** Una nota bajo las acciones (Flujo: «Flujo solo lee…»). */
  note?: ReactNode;
};

const chips = {
  // Vacío: ficha hundida, como el comp.
  empty: "bg-sunken text-ink-secondary",
  // Todavía no disponible: contorno punteado, el lenguaje de lo pendiente (DESIGN_SYSTEM.md §1.5, border.pending).
  unavailable: "border-[length:var(--border-strong)] border-dashed border-border-emphasis bg-transparent text-ink-secondary",
  // Error: ficha de error con el ícono en status.danger (≥ 3:1 para un ícono, F17-R1).
  danger: "bg-danger-subtle text-danger",
} as const;

/**
 * La ficha de los vacíos (handoff, auditoría anti-slop: 88 px, radio 28, ícono Duotone de 42). Exportada para que un vacío
 * dentro de un módulo (Metas en Inicio) use la misma ficha que los vacíos de pantalla, sin una caja propia (VI1 y VI3 de la
 * pasada visual del 16 dic 2026: el punteado queda para lo pendiente, DESIGN_SYSTEM.md §1.5).
 */
export function StateChip({ icon, tone = "empty", className = "", iconClassName }: { icon: AppIconName; tone?: StateBlockProps["tone"]; className?: string; iconClassName?: string }) {
  return (
    <span aria-hidden="true" data-state-chip={tone} className={`grid size-[88px] shrink-0 place-items-center rounded-[28px] ${chips[tone]} ${className}`}>
      <AppIcon name={icon} weight="duotone" size={42} className={iconClassName} />
    </span>
  );
}

// CLS = 0 (maestro §15.7): por debajo de lg, el bloque tiene un ancho fijo de 320 px, en px y no en rem. Si el ancho
// depende del viewport (antes, hasta 22rem), en algunos anchos el respaldo y la fuente real cortan el título o la
// descripción en palabras distintas, y el texto centrado se mueve al llegar la fuente: con Onest pasaba en la
// descripción a 362–363 y 384–385 px. Un límite en rem tampoco sirve: con la fuente raíz ampliada vuelve a depender del
// viewport (al 200 %, el título se movía a 438–440 px). Con la fuente raíz ampliada, además, los márgenes laterales
// crecen y entre 360 y 399 px no caben 320: el contenedor (@container) pasa entonces a un segundo ancho fijo de 280 px,
// el que deja libre una pantalla de 360 px al 200 %. Así el bloque solo tiene dos anchos posibles y nunca sigue al viewport.
function StateBlock({ icon, title, description, headingLevel = 2, actions, tone, iconClassName, note }: StateBlockProps) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className="@container">
      <section
        data-provisional-state={tone}
        className="mx-auto mt-14 flex max-w-[320px] flex-col items-center gap-3.5 text-center @max-[320px]:max-w-[280px] lg:mx-0 lg:mt-12 lg:max-w-[34rem] lg:items-start lg:gap-4 lg:text-left"
      >
        <StateChip icon={icon} tone={tone} className="lg:mb-2" iconClassName={iconClassName} />
        <Heading className="font-serif text-[length:var(--state-title-size)] leading-[var(--display-l-line)] font-medium tracking-[var(--display-l-tracking)] text-ink text-balance [--state-title-size:1.75rem] lg:[--state-title-size:2.1875rem]">
          {title}
        </Heading>
        <p className="text-[length:var(--body-m-size)] leading-[1.5] text-pretty text-[var(--comp-shell-muted-fg)] lg:text-[length:var(--body-l-size)]">
          {description}
        </p>
        {actions ? <div className="mt-3 flex flex-wrap justify-center gap-3 lg:justify-start">{actions}</div> : null}
        {note}
      </section>
    </div>
  );
}

type Props = Omit<StateBlockProps, "tone">;

export function EmptyState(props: Omit<Props, "actions">) {
  return <StateBlock {...props} tone="empty" />;
}

/** PR B de la 003 (FR-016): Nosotros sin pareja lleva una salida que sí funciona, «Invitar a mi pareja». */
export function UnavailableState(props: Props) {
  return <StateBlock {...props} tone="unavailable" />;
}

/** No encontrado y error: los únicos estados de la 001 con salidas, porque las dos funcionan. */
export function ExitState({ danger = false, ...props }: Props & { danger?: boolean }) {
  return <StateBlock {...props} tone={danger ? "danger" : "empty"} />;
}
