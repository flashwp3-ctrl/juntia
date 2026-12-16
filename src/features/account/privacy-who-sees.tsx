// «Qué ve cada uno» de Privacidad y datos (FR-055, FR-057), según el estado de la pareja. Sin pareja activa (sin pareja o
// con la invitación pendiente) queda como en P0-1: «Solo tú» y la nota de que, al invitarla, aquí se verá qué comparten.
// Con la pareja activa, «Solo tú» describe solo lo de Yo y un bloque «Con {nombre}», con la ficha de Mi pareja, dice qué
// ven los dos. El copy está en es.ts y cada línea se comprobó contra las RLS.
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";
import { Tile, type TileTone } from "./account-ui";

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

export function PrivacyWhoSees({ partnerName }: { partnerName: string | null }) {
  const text = copy.account.privacy;
  if (partnerName === null) {
    return (
      <div className="flex flex-col gap-2.5 pt-2">
        <WhoSeesCard icon="lock-simple" tone="home" title={text.onlyYou} items={text.onlyYouItems} />
        <p className="flex items-start gap-2.5 py-1 text-[0.875rem] leading-[1.45] text-ink-secondary">
          <AppIcon name="users-three" size={18} className="mt-px shrink-0 text-ink" />
          {text.partnerLater}
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5 pt-2">
      <WhoSeesCard icon="lock-simple" tone="home" title={text.onlyYou} items={text.onlyYouItemsWithPartner} />
      <WhoSeesCard icon="users-three" tone="restaurants" title={text.withPartner(partnerName)} items={text.withPartnerItems} />
    </div>
  );
}
