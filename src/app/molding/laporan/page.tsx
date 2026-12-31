import AppShell from "@/components/AppShell";
import LaporanMesinView from "@/components/laporan/LaporanMesinView";
import { MoldingHeader } from "@/components/molding/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import type { LaporanMolding } from "@/lib/molding/laporan";
import { laporanMolding } from "@/lib/molding/laporanData";

export const metadata = { title: "Molding: Production Report" };
export const dynamic = "force-dynamic";

export default async function LaporanMoldingPage({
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
    L = await laporanMolding(bulan, q.sd, today).catch((e: Error) => {
      err = e.message;
      return null;
    });
  const next = geserBulan(bulan, 1);
  return (
    <AppShell session={session} active="molding-laporan">
      <LaporanMesinView
        L={L}
        err={err}
        bulan={bulan}
        slug="molding"
        label="Molding"
        nama={session.name}
        sumber="input harian Molding, Type per MC, kapasitas PPIC, Monthly Production Plan PPIC"
        header={
          <MoldingHeader
            active="laporan"
            canInput={canInput}
            title="Production Report Molding"
            sub="Pratinjau laporan. Angka sama dengan dashboard Molding dan laporan PPIC."
            actions={
              <Stepper
                label={namaBulan(bulan)}
                prev={`/molding/laporan?bulan=${geserBulan(bulan, -1)}`}
                next={
                  next <= today.slice(0, 7)
                    ? `/molding/laporan?bulan=${next}`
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
