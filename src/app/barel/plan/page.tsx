import AppShell from "@/components/AppShell";
import PlanBarel from "@/components/barel/PlanBarel";
import { BarelHeader } from "@/components/barel/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan, planType, settingBulan } from "@/lib/barel/data";

export const metadata = { title: "Barrel: Plan & Master" };
export const dynamic = "force-dynamic";

export default async function BarelPlanPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : addDays(todayJakarta(), -1).slice(0, 7);
  const d = supaReady() ? await dataPlan(bulan) : null;
  let dariBulan: string | null = null;
  if (d && !d.setting.length) {
    // Bulan baru: salin angka bulan sebelumnya supaya tidak mengetik ulang.
    const lalu = geserBulan(bulan, -1);
    const [s, p] = await Promise.all([settingBulan(lalu), planType(lalu)]);
    if (s.length) {
      d.setting = s;
      d.plan = p;
      dariBulan = namaBulan(lalu);
    }
  }
  return (
    <AppShell session={session} active="barel-plan">
      <div className="mx-auto max-w-[1240px] px-4 pb-6 pt-6 lg:px-8">
        <BarelHeader active="plan" canInput={session.role !== "ppic"} canPlan title="Plan & Master" sub="Pengganti sheet MASTER: plan bulanan, plan M/c per hari, jam normal, hari libur, dan QTY per M/c tiap type.">
          <Stepper label={namaBulan(bulan)} prev={`/barel/plan?bulan=${geserBulan(bulan, -1)}`} next={`/barel/plan?bulan=${geserBulan(bulan, 1)}`} />
        </BarelHeader>
        {d ? <PlanBarel key={bulan} bulan={bulan} types={d.types} setting={d.setting} plan={d.plan} kal={d.kal} dariBulan={dariBulan} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
