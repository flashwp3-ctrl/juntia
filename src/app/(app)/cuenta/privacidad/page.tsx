// T047 / FR-055, FR-057; 04·16 D1. Qué ve cada uno, Exportar (hoja D2) y «Eliminar tu cuenta» como LimitNote de no
// disponible (§15.6.1), no como control. «Qué ve cada uno» depende de la pareja, que se lee como en Mi cuenta
// (`loadCouple`, en caché por petición: el layout ya la pidió, así que no hay otra consulta): sin pareja, «Solo tú» y
// la nota de invitar; con la invitación pendiente, además, que quien la recibe ve tu nombre visible; con la pareja
// activa, lo de Yo y lo que ven los dos (PrivacyWhoSees). Si la lectura de la pareja falla, la página va a su error en
// lugar de afirmar algo que puede ser falso. Sin «Documentos»: P0-1 no tiene texto legal (Q9).
import { ExportEntry } from "@/features/account/account-controls";
import { AccountPageTitle, MenuGroup } from "@/features/account/account-ui";
import { LimitNote } from "@/features/account/limit-note";
import { PrivacyWhoSees, type PrivacyCoupleState } from "@/features/account/privacy-who-sees";
import { loadCouple, partnerOf } from "@/features/couple/load";
import { copy } from "@/lib/copy/es";

export const metadata = { title: copy.account.privacy.title };

export default async function PrivacyPage() {
  const couple = await loadCouple();
  // «Pendiente» solo mientras alguien puede abrir la invitación: `preview_invitation` exige que siga pendiente y sin
  // vencer. Vencida o cancelada, nadie ve el nombre y la pantalla vuelve al estado sin pareja.
  const state: PrivacyCoupleState = couple.status === "active" ? "active" : couple.status === "provisional" && couple.invitation && !couple.invitation.expired ? "pending" : "none";
  return (
    <>
      <AccountPageTitle title={copy.account.privacy.title} />
      <MenuGroup title={copy.account.privacy.whoSees}>
        <PrivacyWhoSees state={state} partnerName={partnerOf(couple)} />
      </MenuGroup>
      <MenuGroup title={copy.account.privacy.yourData}>
        <ExportEntry />
        <div className="pt-2.5"><LimitNote title={copy.account.privacy.deleteTitle} description={copy.account.privacy.deleteDescription} detail={copy.account.privacy.deleteHowTo} /></div>
      </MenuGroup>
    </>
  );
}
