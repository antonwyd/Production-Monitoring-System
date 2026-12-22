import AppShell from "@/components/AppShell";
import { MoldingHeader } from "@/components/molding/ui";
import PlanPressView from "@/components/press/PlanPressView";
import { geserBulan, namaBulan, Pill, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan } from "@/lib/molding/data";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "Molding: Plan PPIC · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function MoldingPlanPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const d = supaReady() ? await dataPlan(bulan) : null;
  const exec = d?.uploads.at(-1);
  const lead = session.role === "leader" || session.role === "admin";
  return (
    <AppShell session={session} active="molding-plan">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <MoldingHeader
          active="plan"
          canInput={lead}
          title="Plan PPIC"
          sub="Plan harian per MC dari PPIC. Hanya lihat di sini; PPIC mengubahnya di modul PPIC."
          actions={<Stepper label={namaBulan(bulan)} prev={`/molding/plan?bulan=${geserBulan(bulan, -1)}`} next={`/molding/plan?bulan=${geserBulan(bulan, 1)}`} />}
        >
          {exec ? <Pill tone="brand">Berlaku: {exec.revisi === 0 ? "Original Plan" : `revisi ${exec.revisi}`}</Pill> : <Pill tone="amber">Plan bulan ini belum diisi PPIC</Pill>}
          {bolehEditPlan(session.role) && (
            <a href={`/ppic/molding?bulan=${bulan}`} className="text-sm font-medium text-brand-600 hover:underline">
              Ubah di modul PPIC
            </a>
          )}
        </MoldingHeader>
        {d ? <PlanPressView bulan={bulan} d={d} canEdit={false} upload={false} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
