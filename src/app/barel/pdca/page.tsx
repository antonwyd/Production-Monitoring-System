import AppShell from "@/components/AppShell";
import PdcaBarel, { type PdcaItem } from "@/components/barel/PdcaBarel";
import { BarelHeader } from "@/components/barel/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dashboard } from "@/lib/barel/data";
import { LINES } from "@/lib/barel/logic";

export const metadata = { title: "Barrel: PDCA" };
export const dynamic = "force-dynamic";

export default async function BarelPdcaPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = session.role === "leader" || session.role === "admin";
  const q = (await searchParams).bulan;
  const today = todayJakarta();
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : addDays(today, -1).slice(0, 7);
  let items: PdcaItem[] = [];
  if (supaReady()) {
    const d = await dashboard(bulan, today);
    const hm = new Map(d.harian.map((h) => [`${h.tanggal}|${h.line}`, h]));
    items = LINES.flatMap((L) =>
      d.lines[L].hari
        .filter((h) => h.status === "tidak")
        .map((h) => {
          const x = hm.get(`${h.tanggal}|${L}`) ?? null;
          return { tanggal: h.tanggal, line: L, execMc: h.execMc, mcReg: h.mcReg, achExec: h.achExec, alasan: h.diubah ? x?.alasan_plan ?? null : null, x };
        }),
    ).sort((a, b) => b.tanggal.localeCompare(a.tanggal) || a.line.localeCompare(b.line));
  }
  return (
    <AppShell session={session} active="barel-pdca">
      <div className="mx-auto max-w-[1100px] px-4 pb-10 pt-6 lg:px-8">
        <BarelHeader active="pdca" canInput={canEdit} canPlan={canEdit || session.role === "ppic"} title="PDCA · hari tidak capai target" sub="Muncul otomatis bila M/c reguler di bawah Exec Plan M/c. Status: Belum diisi → Open (4M, masalah, tindakan terisi) → Close (hasil cek Efektif).">
          <Stepper label={namaBulan(bulan)} prev={`/barel/pdca?bulan=${geserBulan(bulan, -1)}`} next={`/barel/pdca?bulan=${geserBulan(bulan, 1)}`} />
        </BarelHeader>
        {supaReady() ? <PdcaBarel key={bulan} items={items} canEdit={canEdit} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
