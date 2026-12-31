import AppShell from "@/components/AppShell";
import PlanSectionView from "@/components/plan/PlanSectionView";
import { MoldingHeader } from "@/components/molding/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { planSection } from "@/lib/planSection";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "Molding: Monthly Production Plan" };
export const dynamic = "force-dynamic";

/** Plan section ini saja, dari Monthly Production Plan PPIC (hanya lihat). */
export default async function Page({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : addDays(todayJakarta(), -1).slice(0, 7);
  const d = supaReady() ? await planSection("molding", bulan) : null;
  const step = <Stepper label={namaBulan(bulan)} prev={`/molding/plan?bulan=${geserBulan(bulan, -1)}`} next={`/molding/plan?bulan=${geserBulan(bulan, 1)}`} />;
  return (
    <AppShell session={session} active="molding-plan">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <MoldingHeader actions={step} active="plan" canInput={session.role === "leader" || session.role === "admin"} title="Monthly Production Plan · Molding" sub="Plan bulanan Molding per type dari Monthly Production Plan PPIC." />
        {d ? <PlanSectionView d={d} modul="molding" bulan={bulan} canPpic={bolehEditPlan(session.role)} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
