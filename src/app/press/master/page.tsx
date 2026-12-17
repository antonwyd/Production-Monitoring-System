import AppShell from "@/components/AppShell";
import MasterMc from "@/components/press/MasterMc";
import { PressTabs } from "@/components/press/ui";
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
      <div className="mx-auto max-w-[1100px] p-4 lg:p-6">
        <h1 className="mb-1 text-xl font-semibold">Press · Master MC</h1>
        <p className="mb-3 text-sm text-slate-500">Std pcs/jam dipakai untuk Capacity (std × jam kerja). Berat per pcs dipakai untuk NG kg = material masuk − pcs × berat.</p>
        <PressTabs active="master" canInput />
        <MasterMc mesin={mesin} jam={Number(proses.jam_normal) || 8} />
      </div>
    </AppShell>
  );
}
