import AppShell from "@/components/AppShell";
import TypeMcPanel from "@/components/molding/TypeMc";
import { MoldingHeader } from "@/components/molding/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataMaster } from "@/lib/molding/data";

export const metadata = { title: "Molding: Type per MC · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function MoldingMasterPage() {
  const session = await requirePageRole(["leader", "admin"]);
  const today = todayJakarta();
  const d = supaReady() ? await dataMaster(today) : null;
  return (
    <AppShell session={session} active="molding-master">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <MoldingHeader active="master" canInput title="Type per MC" sub="Type yang sedang dijalankan tiap MC Molding. Ganti type dicatat dengan tanggal mulai berlaku, riwayat lama tetap tersimpan." />
        {d ? <TypeMcPanel mesin={d.mesin} riwayat={d.riwayat} types={d.types} hariIni={today} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
