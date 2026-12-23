import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { BarelHeader } from "@/components/barel/ui";
import PdcaWorkspace from "@/components/press/PdcaWorkspace";
import { requirePageRole } from "@/lib/auth";
import { lossLine } from "@/lib/barel/data";
import { LINE_LABEL, LINES, type Line } from "@/lib/barel/logic";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import type { Masalah } from "@/lib/press/pdca-logic";

export const metadata = { title: "Barrel: Masalah baru" };
export const dynamic = "force-dynamic";

export default async function BarelPdcaBaru({ searchParams }: { searchParams: Promise<{ line?: string; tanggal?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  if (!supaReady()) redirect("/barel/pdca");
  const q = await searchParams;
  const today = todayJakarta();
  const line = (LINES as readonly string[]).includes(q.line ?? "") ? (q.line as Line) : null;
  const tanggal = q.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(q.tanggal) ? q.tanggal : null;
  const loss = line ? await lossLine(line, (tanggal ?? today).slice(0, 7)) : [];
  const hari = tanggal ? loss.find((l) => l.tanggal === tanggal) : undefined;

  const awal: Partial<Masalah> = {
    line,
    tanggal_mulai: tanggal ?? today,
    tanggal_akhir: tanggal,
    prioritas: "Medium",
    ...(hari && { judul: (hari.penyebab && !hari.penyebab.startsWith("Other job") ? `${LINE_LABEL[line!]}: ${hari.penyebab}` : `${LINE_LABEL[line!]} tidak target`).slice(0, 200), dampak_pcs: hari.kurang, kategori_4m: hari.kategori_4m }),
  };

  return (
    <AppShell session={session} active="barel-pdca">
      <div className="w-full px-4 pb-10 pt-6 lg:px-6">
        <BarelHeader
          active="pdca"
          canInput
          canPlan
          title="Input masalah baru"
          sub={<><a href="/barel/pdca" className="font-medium text-brand-600 hover:underline">← Kembali ke daftar PDCA</a>{hari ? ` · Data ${LINE_LABEL[line!]} tanggal ${tanggal!.slice(8)}/${tanggal!.slice(5, 7)} sudah diisikan dari input harian, silakan periksa.` : ""}</>}
        />
        <PdcaWorkspace proses="barel" mesin={[]} loss={loss} awal={awal} hak={{ edit: true, setujuiPlan: false, close: false, catatan: false, arahan: false, admin: session.role === "admin" }} today={today} />
      </div>
    </AppShell>
  );
}
