import AppShell from "@/components/AppShell";
import PlanBarel from "@/components/barel/PlanBarel";
import EksekusiBarel from "@/components/barel/EksekusiBarel";
import { labelTanggal } from "@/lib/planLapis";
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
  // Eksekusi Plan per hari: hanya kalau Plan Awal bulan ini sudah ada. Saat terkunci, tampil paling atas.
  const eks =
    d && d.setting.length > 0 && !dariBulan ? (
      <EksekusiBarel
        key={`eks-${bulan}`}
        bulan={bulan}
        kal={d.kal}
        planMc={{ kakei: Number(d.setting.find((x) => x.line === "kakei")?.plan_mc_hari ?? 0), jiki: Number(d.setting.find((x) => x.line === "jiki")?.plan_mc_hari ?? 0) }}
        eksekusi={d.eksekusi}
        today={d.today}
        terkunci={d.terkunci}
        readOnly={!canEdit}
        isAdmin={session.role === "admin"}
      />
    ) : null;
  return (
    <AppShell session={session} active="ppic-barel">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PpicHeader actions={<Stepper label={namaBulan(bulan)} prev={`/ppic/barel?bulan=${geserBulan(bulan, -1)}`} next={`/ppic/barel?bulan=${geserBulan(bulan, 1)}`} />} active="barel" bulan={bulan} title="Plan Barrel" sub={d?.terkunci ? `Plan Awal terkunci sejak ${labelTanggal(d.batas)}. Perubahan harian lewat Eksekusi Plan di bawah, wajib dengan alasan.` : `Plan Awal bisa diisi sampai ${d ? labelTanggal(d.batas) : "tgl 25 bulan sebelumnya"}. Setelah itu terkunci, perubahan lewat Eksekusi Plan.`}>
        </PpicHeader>
        <AksesPlan canEdit={canEdit} />
        {d ? (
          <>
            {d.terkunci && eks}
            <PlanBarel key={bulan} bulan={bulan} types={d.types} setting={d.setting} plan={d.plan} kal={d.kal} dariBulan={dariBulan} readOnly={!canEdit} kunciAwal={d.terkunci && session.role !== "admin" && !!eks} />
            {!d.terkunci && eks}
          </>
        ) : (
          <div className="card p-6">Database produksi belum disambungkan.</div>
        )}
      </div>
    </AppShell>
  );
}
