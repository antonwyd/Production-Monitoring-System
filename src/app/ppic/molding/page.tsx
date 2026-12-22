import AppShell from "@/components/AppShell";
import PlanPressView from "@/components/press/PlanPressView";
import { geserBulan, namaBulan, Pill, Stepper } from "@/components/press/ui";
import { AksesPlan, PpicHeader } from "@/components/ppic/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan } from "@/lib/molding/data";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "PPIC: Plan Molding" };
export const dynamic = "force-dynamic";

export default async function PpicMoldingPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const canEdit = bolehEditPlan(session.role);
  const d = supaReady() ? await dataPlan(bulan) : null;
  const exec = d?.uploads.at(-1);
  return (
    <AppShell session={session} active="ppic-molding">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PpicHeader
          actions={<Stepper label={namaBulan(bulan)} prev={`/ppic/molding?bulan=${geserBulan(bulan, -1)}`} next={`/ppic/molding?bulan=${geserBulan(bulan, 1)}`} />}
          active="molding"
          bulan={bulan}
          title="Plan Molding"
          sub="Qty per MC per tanggal (MC01 sampai MC14). Type terisi dari type aktif tiap MC. Simpan pertama = Original Plan; simpan berikutnya = revisi (wajib alasan)."
        >
          {exec ? <Pill tone="brand">Berlaku: {exec.revisi === 0 ? "Original Plan" : `revisi ${exec.revisi}`}</Pill> : <Pill tone="amber">Belum ada plan</Pill>}
        </PpicHeader>
        <AksesPlan canEdit={canEdit} />
        {d ? <PlanPressView bulan={bulan} d={d} canEdit={canEdit} api="/api/molding/plan" upload={false} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
