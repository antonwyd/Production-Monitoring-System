import AppShell from "@/components/AppShell";
import MasterMc from "@/components/press/MasterMc";
import { PressHeader } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, prosesPress } from "@/lib/press/data";
import { daftarOperatorPress } from "@/lib/press/operator";

export const metadata = { title: "Press: Master MC · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressMasterPage() {
  const session = await requirePageRole(["leader", "admin"]);
  const [[mesin, proses], operatorPress] = await Promise.all([supaReady() ? Promise.all([daftarMesin(), prosesPress()]) : Promise.resolve([[], { jam_normal: 8 }] as const), daftarOperatorPress()]);
  return (
    <AppShell session={session} active="press-master">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PressHeader active="master" canInput title="Master Mesin" sub="Data referensi per MC: type utama, operator tetap, running time standar per hari, dan std pcs/jam (kapasitas)." />
        <MasterMc mesin={[...mesin]} jam={Number(proses.jam_normal) || 8} operatorPress={operatorPress} />
      </div>
    </AppShell>
  );
}
