import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import { MoldingHeader } from "@/components/molding/ui";
import PdcaWorkspace from "@/components/press/PdcaWorkspace";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, lossMesin } from "@/lib/molding/data";
import { getMasalah } from "@/lib/press/pdca";
import { hakDari, STEPS, type StepKey } from "@/lib/press/pdca-logic";

export const metadata = { title: "Molding: PDCA · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function MoldingPdcaDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  if (!supaReady()) notFound();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [d, mesin] = await Promise.all([getMasalah(id), daftarMesin()]);
  if (!d || d.m.proses !== "molding") notFound();
  const loss = d.m.mesin_id ? await lossMesin(d.m.mesin_id, d.m.tanggal_mulai.slice(0, 7)) : [];
  const q = await searchParams;
  const step = STEPS.some((s) => s.key === q.step) ? (q.step as StepKey) : undefined;
  const hak = hakDari(session.role);
  return (
    <AppShell session={session} active="molding-pdca">
      <div className="w-full px-4 pb-10 pt-6 lg:px-6">
        <MoldingHeader active="pdca" canInput={hak.edit} title={`Masalah #${d.m.id}`} sub={<a href="/molding/pdca" className="font-medium text-brand-600 hover:underline">← Kembali ke daftar masalah</a>} />
        <PdcaWorkspace proses="molding" masalah={d.m} tindakan={d.tindakan} catatan={d.catatan} mesin={mesin.map((x) => ({ id: x.id, kode: x.kode }))} loss={loss} hak={hak} today={todayJakarta()} stepAwal={step} />
      </div>
    </AppShell>
  );
}
