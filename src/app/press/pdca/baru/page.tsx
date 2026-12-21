import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import PdcaWorkspace from "@/components/press/PdcaWorkspace";
import { namaBulan, PressHeader } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, lossMesin } from "@/lib/press/data";
import type { Masalah } from "@/lib/press/pdca-logic";

export const metadata = { title: "Press: Masalah baru · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PdcaBaru({ searchParams }: { searchParams: Promise<{ mesin?: string; bulan?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  if (!supaReady()) redirect("/press/pdca");
  const q = await searchParams;
  const today = todayJakarta();
  const mesin = await daftarMesin();
  const mc = mesin.find((x) => String(x.id) === q.mesin);
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : today.slice(0, 7);
  const loss = mc ? await lossMesin(mc.id, bulan) : [];

  let awal: Partial<Masalah> = { tanggal_mulai: today };
  if (mc && loss.length) {
    const hit = <T extends string>(xs: (T | null)[]) => {
      const c = new Map<T, number>();
      for (const x of xs) if (x) c.set(x, (c.get(x) ?? 0) + 1);
      return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    };
    const penyebab = hit(loss.map((l) => l.penyebab?.trim() || null));
    awal = {
      mesin_id: mc.id,
      judul: `${mc.kode} loss ${namaBulan(bulan)}${penyebab ? `: ${penyebab}` : ""}`.slice(0, 200),
      kategori_4m: hit(loss.map((l) => l.kategori_4m)),
      tanggal_mulai: loss[0].tanggal,
      tanggal_akhir: loss.at(-1)!.tanggal,
      dampak_pcs: loss.reduce((a, b) => a + b.kurang, 0),
      downtime_jam: loss.some((l) => l.downtime_jam != null) ? Math.round(loss.reduce((a, b) => a + (b.downtime_jam ?? 0), 0) * 10) / 10 : null,
      prioritas: "Medium",
    };
  } else if (mc) awal = { ...awal, mesin_id: mc.id };

  return (
    <AppShell session={session} active="press-pdca">
      <div className="mx-auto max-w-[1440px] px-4 pb-10 pt-6 lg:px-8">
        <PressHeader active="pdca" canInput title="Masalah baru" sub={<><a href="/press/pdca" className="font-medium text-brand-600 hover:underline">← Kembali ke daftar masalah</a>{mc ? ` · Data loss ${mc.kode} ${namaBulan(bulan)} sudah diisikan dari input harian, silakan periksa.` : ""}</>} />
        <PdcaWorkspace mesin={mesin.map((x) => ({ id: x.id, kode: x.kode }))} loss={loss} awal={awal} hak={{ edit: true, setujuiPlan: false, close: false, catatan: false, arahan: false, admin: session.role === "admin" }} today={today} />
      </div>
    </AppShell>
  );
}
