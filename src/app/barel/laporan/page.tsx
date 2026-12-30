import AppShell from "@/components/AppShell";
import PusatLaporan from "@/components/laporan/PusatLaporan";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";

export const metadata = { title: "Barrel: Laporan" };
export const dynamic = "force-dynamic";

export default async function BarelLaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const qs = `?bulan=${bulan}`;
  return (
    <AppShell session={session} active="barel-laporan">
      <div className="w-full px-4 pb-10 pt-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              Barrel
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Laporan
            </h1>
            <p className="text-sm text-slate-500">
              Semua laporan Barrel di satu tempat. Pratinjau PDF di bawah,
              unduhan di kartu.
            </p>
          </div>
          <Stepper
            label={namaBulan(bulan)}
            prev={`/barel/laporan?bulan=${geserBulan(bulan, -1)}`}
            next={`/barel/laporan?bulan=${geserBulan(bulan, 1)}`}
          />
        </div>
        <PusatLaporan
          kelompok={[
            {
              judul: "Laporan bulanan",
              kartu: [
                {
                  judul: "Production Report Barrel",
                  isi: "Plan vs actual Kakeishiki & Jiki, rekap per type, lost time dan PDCA. Sama dengan dashboard.",
                  buka: `/barel${qs}`,
                  unduh: [
                    {
                      label: "PDF",
                      href: `/api/barel/laporan.pdf${qs}`,
                      jenis: "pdf",
                    },
                    {
                      label: "Excel",
                      href: `/api/barel/laporan.xlsx${qs}`,
                      jenis: "xlsx",
                    },
                    {
                      label: "CSV",
                      href: `/api/barel/laporan.csv${qs}`,
                      jenis: "csv",
                    },
                  ],
                },
                {
                  judul: "Presentasi Barrel",
                  isi: "Slide untuk rapat bulanan, dibuat otomatis dari data yang sama.",
                  buka: `/barel/presentasi${qs}`,
                  unduh: [
                    {
                      label: "PowerPoint",
                      href: `/api/barel/presentasi.pptx${qs}`,
                      jenis: "pptx",
                    },
                  ],
                },
                {
                  judul: "PDCA Barrel",
                  isi: "Daftar masalah, akar masalah, tindakan dan status Open/Close.",
                  buka: "/barel/pdca",
                  unduh: [],
                },
              ],
            },
          ]}
          pratinjau={{
            judul: `Pratinjau Production Report Barrel · ${namaBulan(bulan)}`,
            src: `/api/barel/laporan.pdf${qs}`,
          }}
        />
      </div>
    </AppShell>
  );
}
