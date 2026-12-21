import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import PlanBarel from "@/components/barel/PlanBarel";
import { BarelHeader } from "@/components/barel/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan } from "@/lib/barel/data";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "Barrel: Plan" };
export const dynamic = "force-dynamic";

/** Plan Barrel di section Barrel: hanya lihat. PPIC/admin diarahkan ke modul PPIC untuk mengedit. */
export default async function BarelPlanPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : addDays(todayJakarta(), -1).slice(0, 7);
  if (bolehEditPlan(session.role)) redirect(`/ppic/barel?bulan=${bulan}`);
  const d = supaReady() ? await dataPlan(bulan) : null;
  return (
    <AppShell session={session} active="barel-plan">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <BarelHeader active="plan" canInput={session.role === "leader"} canPlan title="Plan Barrel" sub="Plan bulanan, plan M/c per hari, hari kerja dan QTY per M/c dari PPIC (hanya lihat).">
          <Stepper label={namaBulan(bulan)} prev={`/barel/plan?bulan=${geserBulan(bulan, -1)}`} next={`/barel/plan?bulan=${geserBulan(bulan, 1)}`} />
        </BarelHeader>
        {d ? <PlanBarel key={bulan} bulan={bulan} types={d.types} setting={d.setting} plan={d.plan} kal={d.kal} dariBulan={null} readOnly /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
