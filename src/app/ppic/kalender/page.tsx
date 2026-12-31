import AppShell from "@/components/AppShell";
import KalenderKerja from "@/components/ppic/KalenderKerja";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { AksesPlan, PpicHeader } from "@/components/ppic/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { kalenderKerja } from "@/lib/kalenderKerja";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "PPIC: Kalender Kerja" };
export const dynamic = "force-dynamic";

export default async function KalenderKerjaPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const kal = await kalenderKerja(bulan);
  const canEdit = bolehEditPlan(session.role);
  return (
    <AppShell session={session} active="ppic-kalender">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PpicHeader
          active="kalender"
          bulan={bulan}
          title="Kalender Kerja"
          sub="Hari kerja dan libur tiap bulan. Dipakai Monthly Production Plan per hari, target Press, Molding, Barrel, plan QA, dan laporan PPIC."
          actions={<Stepper label={namaBulan(bulan)} prev={`/ppic/kalender?bulan=${geserBulan(bulan, -1)}`} next={`/ppic/kalender?bulan=${geserBulan(bulan, 1)}`} />}
        />
        <AksesPlan canEdit={canEdit} />
        <KalenderKerja key={bulan} bulan={bulan} awal={kal.map((k) => ({ tanggal: k.tanggal, status: k.status, keterangan: k.keterangan ?? "" }))} boleh={canEdit} />
      </div>
    </AppShell>
  );
}
