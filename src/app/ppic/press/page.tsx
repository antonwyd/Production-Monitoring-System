import AppShell from "@/components/AppShell";
import PlanPressView from "@/components/press/PlanPressView";
import { geserBulan, namaBulan, Pill, Stepper } from "@/components/press/ui";
import { AksesPlan, PpicHeader } from "@/components/ppic/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan } from "@/lib/press/data";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "PPIC: Plan Press" };
export const dynamic = "force-dynamic";

export default async function PpicPressPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const canEdit = bolehEditPlan(session.role);
  const d = supaReady() ? await dataPlan(bulan) : null;
  const exec = d?.uploads.at(-1);
  return (
    <AppShell session={session} active="ppic-press">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PpicHeader
          active="press"
          bulan={bulan}
          title="Plan Press"
          sub="Qty per mesin per tanggal. Simpan pertama = Original Plan; simpan berikutnya = revisi (wajib alasan). Plan lama tetap tersimpan."
        >
          <Stepper label={namaBulan(bulan)} prev={`/ppic/press?bulan=${geserBulan(bulan, -1)}`} next={`/ppic/press?bulan=${geserBulan(bulan, 1)}`} />
          {exec ? <Pill tone="brand">Berlaku: {exec.revisi === 0 ? "Original Plan" : `revisi ${exec.revisi}`}</Pill> : <Pill tone="amber">Belum ada plan</Pill>}
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-3 w-3 rounded bg-purple-100 ring-1 ring-purple-300" /> melebihi kapasitas
          </span>
        </PpicHeader>
        <AksesPlan canEdit={canEdit} />
        {d ? <PlanPressView bulan={bulan} d={d} canEdit={canEdit} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
