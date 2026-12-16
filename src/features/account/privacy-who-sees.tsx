// «Qué ve cada uno» de Privacidad y datos (FR-055, FR-057), según el estado de la pareja. Sin pareja queda como en P0-1:
// «Solo tú» y la nota de que, al invitarla, aquí se verá qué comparten. Con la invitación pendiente (vigente), el nombre
// visible sale de «Solo tú» y una nota dice que quien recibe la invitación lo ve antes de aceptarla (`preview_invitation`).
// Con la pareja activa, «Solo tú» describe solo lo de Yo y un bloque «Con {nombre}», con la ficha de Mi pareja, dice qué
// ven los dos. El copy está en es.ts y cada línea se comprobó contra las RLS y las funciones de la pareja.
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";
import { Tile, type TileTone } from "./account-ui";

export type PrivacyCoupleState = "none" | "pending" | "active";

function WhoSeesCard({ icon, tone, title, items }: { icon: AppIconName; tone: TileTone; title: string; items: readonly string[] }) {
  return (
    <div className="flex flex-col gap-2 rounded-[18px] px-4 py-3.5 shadow-[0_0_0_1.5px_var(--color-border-subtle)]">
      <span className="flex items-center gap-2.5"><Tile icon={icon} tone={tone} size={32} /><span className="text-[0.9375rem] font-semibold text-ink">{title}</span></span>
      <ul className="flex list-disc flex-col gap-[3px] pl-[18px] text-[0.8125rem] leading-[1.45] text-ink-secondary">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}

function WhoSeesNote({ children }: { children: string }) {
  return (
    <p className="flex items-start gap-2.5 py-1 text-[0.875rem] leading-[1.45] text-ink-secondary">
      <AppIcon name="users-three" size={18} className="mt-px shrink-0 text-ink" />
      {children}
    </p>
  );
}

// La variante la decide el estado de la pareja, no el nombre: con la pareja activa y sin el nombre del otro (la fila no
// llegó en `couple_members`), el título es «Con tu pareja» y nunca vuelve el «cuando invites», que sería falso.
export function PrivacyWhoSees({ state, partnerName }: { state: PrivacyCoupleState; partnerName: string | null }) {
  const text = copy.account.privacy;
  if (state === "active") {
    return (
      <div className="flex flex-col gap-2.5 pt-2">
        <WhoSeesCard icon="lock-simple" tone="home" title={text.onlyYou} items={text.onlyYouItemsWithPartner} />
        <WhoSeesCard icon="users-three" tone="restaurants" title={partnerName === null ? text.withPartnerFallback : text.withPartner(partnerName)} items={text.withPartnerItems} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5 pt-2">
      <WhoSeesCard icon="lock-simple" tone="home" title={text.onlyYou} items={state === "pending" ? text.onlyYouItemsPending : text.onlyYouItems} />
      {state === "pending" ? <WhoSeesNote>{text.invitationSeesName}</WhoSeesNote> : null}
      <WhoSeesNote>{text.partnerLater}</WhoSeesNote>
    </div>
  );
}
