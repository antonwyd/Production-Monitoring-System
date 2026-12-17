import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import PdcaForm from "@/components/press/PdcaForm";
import { PressHeader } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, lossMesin } from "@/lib/press/data";
import { getMasalah } from "@/lib/press/pdca";

export const metadata = { title: "Press: PDCA · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PdcaDetail({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  if (!supaReady()) notFound();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [d, mesin] = await Promise.all([getMasalah(id), daftarMesin()]);
  if (!d) notFound();
  const loss = d.m.mesin_id ? await lossMesin(d.m.mesin_id, d.m.tanggal_mulai.slice(0, 7)) : [];
  const canEdit = session.role === "leader" || session.role === "admin";
  const mc = mesin.find((x) => x.id === d.m.mesin_id)?.kode;
  return (
    <AppShell session={session} active="press">
      <div className="mx-auto max-w-[1440px] px-4 pb-10 pt-6 lg:px-8">
        <PressHeader active="pdca" canInput={canEdit} title={`#${d.m.id} ${d.m.judul}`} sub={<><a href="/press/pdca" className="font-medium text-brand-600 hover:underline">← Semua masalah</a>{mc ? ` · ${mc}` : ""}</>} />
        <PdcaForm masalah={d.m} catatan={d.catatan} mesin={mesin.map((x) => ({ id: x.id, kode: x.kode }))} loss={loss} canEdit={canEdit} canNote={canEdit || session.role === "manager"} today={todayJakarta()} />
      </div>
    </AppShell>
  );
}
