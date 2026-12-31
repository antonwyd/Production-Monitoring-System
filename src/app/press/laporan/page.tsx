import AppShell from "@/components/AppShell";
import LaporanMesinView from "@/components/laporan/LaporanMesinView";
import { PressHeader } from "@/components/press/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import type { LaporanMolding } from "@/lib/molding/laporan";
import { laporanPressDoc } from "@/lib/press/laporanDoc";

export const metadata = { title: "Press: Production Report" };
export const dynamic = "force-dynamic";

export default async function LaporanPressPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string; sd?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canInput = session.role === "leader" || session.role === "admin";
  const q = await searchParams;
  const today = todayJakarta();
  const bulan =
    q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : today.slice(0, 7);
  let L: (LaporanMolding & { sdDipilih: boolean }) | null = null;
  let err: string | null = supaReady()
    ? null
    : "Database produksi belum disambungkan.";
  if (!err)
    L = await laporanPressDoc(bulan, q.sd, today).catch((e: Error) => {
      err = e.message;
      return null;
    });
  const next = geserBulan(bulan, 1);
  return (
    <AppShell session={session} active="press-laporan">
      <LaporanMesinView
        L={L}
        err={err}
        bulan={bulan}
        slug="press"
        label="Press"
        nama={session.name}
        sumber="input harian Press (pcs OK, material), kapasitas MC PPIC, Monthly Production Plan PPIC, kirim ke Barrel"
        header={
          <PressHeader
            active="laporan"
            canInput={canInput}
            title="Production Report Press"
            sub="Pratinjau laporan. Angka sama dengan dashboard Press dan laporan PPIC."
            actions={
              <Stepper
                label={namaBulan(bulan)}
                prev={`/press/laporan?bulan=${geserBulan(bulan, -1)}`}
                next={
                  next <= today.slice(0, 7)
                    ? `/press/laporan?bulan=${next}`
                    : null
                }
              />
            }
          />
        }
      />
    </AppShell>
  );
}
