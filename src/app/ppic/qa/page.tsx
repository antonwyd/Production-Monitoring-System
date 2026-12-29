import AppShell from "@/components/AppShell";
import PlanQa from "@/components/ppic/PlanQa";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { AksesPlan, PpicHeader } from "@/components/ppic/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { labelTanggal } from "@/lib/planLapis";
import { bolehEditPlan } from "@/lib/ppic";
import { dataPlanQa } from "@/lib/qa/planQa";
import { loadMaster } from "@/lib/service";

export const metadata = { title: "PPIC: Plan QA" };
export const dynamic = "force-dynamic";

export default async function PpicQaPage({ searchParams }: { searchParams: Promise<{ bulan?: string; section?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = await searchParams;
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : addDays(todayJakarta(), -1).slice(0, 7);
  const canEdit = bolehEditPlan(session.role);
  const [d, master] = await Promise.all([dataPlanQa(bulan), loadMaster().catch(() => null)]);
  return (
    <AppShell session={session} active="ppic-qa">
      <div className="w-full px-4 pb-10 pt-6 lg:px-6">
        <PpicHeader
          actions={<Stepper label={namaBulan(bulan)} prev={`/ppic/qa?bulan=${geserBulan(bulan, -1)}`} next={`/ppic/qa?bulan=${geserBulan(bulan, 1)}`} />}
          active="qa"
          bulan={bulan}
          title="Plan QA"
          sub={
            d.terkunci
              ? `Plan Awal per section terkunci sejak ${labelTanggal(d.batas)}. Perubahan harian lewat Eksekusi Plan, wajib dengan alasan.`
              : `Plan Awal per section bisa diisi sampai ${labelTanggal(d.batas)}. Plan langsung dipakai laporan QA (Production Report & Excel bulanan).`
          }
        />
        <AksesPlan canEdit={canEdit} />
        <PlanQa
          key={bulan}
          bulan={bulan}
          sections={d.sections}
          plans={d.plans}
          prev={d.prev}
          eksekusi={d.eksekusi}
          defaultDays={d.defaultDays}
          normalMin={master?.settings.normalMin ?? 480}
          today={d.today}
          terkunci={d.terkunci}
          canEdit={canEdit}
          isAdmin={session.role === "admin"}
          awal={q.section}
        />
      </div>
    </AppShell>
  );
}
