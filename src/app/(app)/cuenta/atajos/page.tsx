// 007 · PR C · T110 (comp 07·14e y 07·14f, [P]): «Mi cuenta › Atajos». Lee los atajos con la sesión y la RLS de quien
// mira (ADR-019 §3); si la lectura falla, la pantalla lo dice sin inventar una lista vacía.
import { AccountPageTitle } from "@/features/account/account-ui";
import { PresetsScreen } from "@/features/presets/presets-screen";
import { listPresets } from "@/lib/db/presets";
import { createClient } from "@/lib/supabase/server";
import { copy } from "@/lib/copy/es";

export const metadata = { title: copy.presets.screen.title };

export default async function PresetsPage() {
  const presets = await listPresets(await createClient()).catch(() => null);
  return (
    <>
      <AccountPageTitle title={copy.presets.screen.title} />
      <PresetsScreen presets={presets} />
    </>
  );
}
