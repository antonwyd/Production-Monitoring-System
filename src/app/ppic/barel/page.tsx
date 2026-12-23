import AppShell from "@/components/AppShell";
import PlanBarel from "@/components/barel/PlanBarel";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { AksesPlan, PpicHeader } from "@/components/ppic/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan, planType, settingBulan } from "@/lib/barel/data";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "PPIC: Plan Barrel" };
export const dynamic = "force-dynamic";

export default async function PpicBarelPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : addDays(todayJakarta(), -1).slice(0, 7);
  const canEdit = bolehEditPlan(session.role);
  const d = supaReady() ? await dataPlan(bulan) : null;
  let dariBulan: string | null = null;
  if (d && !d.setting.length && canEdit) {
    // Bulan baru: salin angka bulan sebelumnya supaya PPIC tidak mengetik ulang.
    const lalu = geserBulan(bulan, -1);
    const [s, p] = await Promise.all([settingBulan(lalu), planType(lalu)]);
    if (s.length) {
      d.setting = s;
      d.plan = p;
      dariBulan = namaBulan(lalu);
    }
  }
  return (
    <AppShell session={session} active="ppic-barel">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PpicHeader actions={<Stepper label={namaBulan(bulan)} prev={`/ppic/barel?bulan=${geserBulan(bulan, -1)}`} next={`/ppic/barel?bulan=${geserBulan(bulan, 1)}`} />} active="barel" bulan={bulan} title="Plan Barrel" sub="Plan bulanan per line, plan M/c per hari, hari kerja/libur, dan QTY per M/c tiap type.">
        </PpicHeader>
        <AksesPlan canEdit={canEdit} />
        {d ? <PlanBarel key={bulan} bulan={bulan} types={d.types} setting={d.setting} plan={d.plan} kal={d.kal} dariBulan={dariBulan} readOnly={!canEdit} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
