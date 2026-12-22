import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { MoldingHeader } from "@/components/molding/ui";
import PdcaWorkspace from "@/components/press/PdcaWorkspace";
import { namaBulan } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, lossMesin } from "@/lib/molding/data";
import type { Masalah } from "@/lib/press/pdca-logic";

export const metadata = { title: "Molding: Masalah baru · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function MoldingPdcaBaru({ searchParams }: { searchParams: Promise<{ mesin?: string; bulan?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  if (!supaReady()) redirect("/molding/pdca");
  const q = await searchParams;
  const today = todayJakarta();
  const mesin = await daftarMesin();
  const mc = mesin.find((x) => String(x.id) === q.mesin);
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : today.slice(0, 7);
  const loss = mc ? await lossMesin(mc.id, bulan) : [];
  let awal: Partial<Masalah> = { tanggal_mulai: today };
  if (mc && loss.length) {
    const penyebab = loss.map((l) => l.penyebab?.trim()).find(Boolean);
    awal = {
      mesin_id: mc.id,
      judul: `Molding ${mc.kode} loss ${namaBulan(bulan)}${penyebab ? `: ${penyebab}` : ""}`.slice(0, 200),
      tanggal_mulai: loss[0].tanggal,
      tanggal_akhir: loss.at(-1)!.tanggal,
      dampak_pcs: loss.reduce((a, b) => a + b.kurang, 0),
      prioritas: "Medium",
    };
  } else if (mc) awal = { ...awal, mesin_id: mc.id };
  return (
    <AppShell session={session} active="molding-pdca">
      <div className="w-full px-4 pb-10 pt-6 lg:px-6">
        <MoldingHeader active="pdca" canInput title="Masalah baru" sub={<><a href="/molding/pdca" className="font-medium text-brand-600 hover:underline">← Kembali ke daftar masalah</a>{mc && loss.length ? ` · Data loss ${mc.kode} ${namaBulan(bulan)} sudah diisikan dari input harian, silakan periksa.` : ""}</>} />
        <PdcaWorkspace proses="molding" mesin={mesin.map((x) => ({ id: x.id, kode: x.kode }))} loss={loss} awal={awal} hak={{ edit: true, setujuiPlan: false, close: false, catatan: false, arahan: false, admin: session.role === "admin" }} today={today} />
      </div>
    </AppShell>
  );
}
