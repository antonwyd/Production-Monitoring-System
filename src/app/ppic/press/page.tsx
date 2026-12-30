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
          actions={<Stepper label={namaBulan(bulan)} prev={`/ppic/press?bulan=${geserBulan(bulan, -1)}`} next={`/ppic/press?bulan=${geserBulan(bulan, 1)}`} />}
          active="press"
          bulan={bulan}
          title="Plan Press"
          sub="Qty per mesin per tanggal. Plan Awal diisi sampai tgl 25 bulan sebelumnya, lalu terkunci. Perubahan sesudahnya disimpan sebagai Eksekusi Plan dengan alasan; Plan Awal tetap tersimpan sebagai pembanding."
        >
          {exec ? <Pill tone="brand">Berlaku: {exec.revisi === 0 ? "Plan Awal" : `Eksekusi revisi ${exec.revisi}`}</Pill> : <Pill tone="amber">Belum ada plan</Pill>}
        </PpicHeader>
        <AksesPlan canEdit={canEdit} />
        {d ? <PlanPressView bulan={bulan} d={d} canEdit={canEdit} isAdmin={session.role === "admin"} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
