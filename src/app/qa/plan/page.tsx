import AppShell from "@/components/AppShell";
import PlanSectionView from "@/components/plan/PlanSectionView";
import PageHeader from "@/components/ui/PageHeader";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { planSection } from "@/lib/planSection";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "QA: Monthly Production Plan" };
export const dynamic = "force-dynamic";

/** Plan section ini saja, dari Monthly Production Plan PPIC (hanya lihat). */
export default async function Page({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : addDays(todayJakarta(), -1).slice(0, 7);
  const d = supaReady() ? await planSection("qa", bulan) : null;
  const step = <Stepper label={namaBulan(bulan)} prev={`/qa/plan?bulan=${geserBulan(bulan, -1)}`} next={`/qa/plan?bulan=${geserBulan(bulan, 1)}`} />;
  return (
    <AppShell session={session} active="qa-plan">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PageHeader modul="QA" title="Monthly Production Plan · QA" sub="Plan bulanan Drum PF, Bowl PF, Seiretsu dan Senbetsu dari Monthly Production Plan PPIC." actions={step} />
        {d ? <PlanSectionView d={d} modul="qa" bulan={bulan} canPpic={bolehEditPlan(session.role)} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
