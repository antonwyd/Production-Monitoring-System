import AppShell from "@/components/AppShell";
import MasterMc from "@/components/press/MasterMc";
import { PressHeader } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, prosesPress } from "@/lib/press/data";

export const metadata = { title: "Press: Master MC · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressMasterPage() {
  const session = await requirePageRole(["leader", "admin"]);
  const [mesin, proses] = supaReady() ? await Promise.all([daftarMesin(), prosesPress()]) : [[], { jam_normal: 8 }];
  return (
    <AppShell session={session} active="press-master">
      <div className="mx-auto max-w-[1200px] px-4 pb-6 pt-6 lg:px-8">
        <PressHeader active="master" canInput title="Master Mesin" sub="Std pcs/jam menentukan kapasitas (std × 8 jam). Berat per pcs dipakai menghitung NG kg = material masuk − pcs × berat." />
        <MasterMc mesin={mesin} jam={Number(proses.jam_normal) || 8} />
      </div>
    </AppShell>
  );
}
