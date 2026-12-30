import AppShell from "@/components/AppShell";
import PusatLaporan from "@/components/laporan/PusatLaporan";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, monthEnd, todayJakarta } from "@/lib/dates";
import { defaultMonth } from "@/lib/monthly";

export const metadata = { title: "QA: Laporan" };
export const dynamic = "force-dynamic";

/** Pusat laporan QA: tautan ke laporan & unduhan yang sudah ada (tidak mengubah isi laporan QA). */
export default async function QaLaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin"]);
  const kemarin = addDays(todayJakarta(), -1);
  const q = (await searchParams).month;
  const month = q && /^\d{4}-\d{2}$/.test(q) ? q : defaultMonth(todayJakarta());
  const akhir = monthEnd(`${month}-01`);
  const to = akhir < kemarin ? akhir : kemarin;
  const rentang = `from=${month}-01&to=${to}`;
  const exp = (k: string, judul: string, isi: string, buka: string) => ({
    judul,
    isi,
    buka,
    unduh: [
      {
        label: "PDF",
        href: `/api/export/${k}.pdf?${rentang}`,
        jenis: "pdf" as const,
      },
      {
        label: "Excel",
        href: `/api/export/${k}.xlsx?${rentang}`,
        jenis: "xlsx" as const,
      },
    ],
  });
  return (
    <AppShell session={session} active="qa-laporan">
      <div className="w-full px-4 pb-10 pt-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              QA
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Laporan
            </h1>
            <p className="text-sm text-slate-500">
              Semua laporan QA di satu tempat. Isi laporan sama persis dengan
              menu masing-masing. Periode {namaBulan(month)} (s/d {to.slice(8)}
              ).
            </p>
          </div>
          <Stepper
            label={namaBulan(month)}
            prev={`/qa/laporan?month=${geserBulan(month, -1)}`}
            next={`/qa/laporan?month=${geserBulan(month, 1)}`}
          />
        </div>
        <PusatLaporan
          kelompok={[
            {
              judul: "Laporan harian",
              kartu: [
                {
                  judul: "Laporan Harian (Hari Ini)",
                  isi: `Produksi, lost time, antrian validasi dan yang belum kirim untuk tanggal ${kemarin.slice(8)}/${kemarin.slice(5, 7)}.`,
                  buka: "/hari-ini",
                  unduh: [
                    {
                      label: "PDF",
                      href: `/api/export/hari-ini.pdf?date=${kemarin}`,
                      jenis: "pdf",
                    },
                    {
                      label: "Excel",
                      href: `/api/export/hari-ini.xlsx?date=${kemarin}`,
                      jenis: "xlsx",
                    },
                  ],
                },
              ],
            },
            {
              judul: "Laporan bulanan",
              kartu: [
                {
                  judul: "Production Report bulanan",
                  isi: "Plan & result per section (Senbetsu, Seiretsu, Drum PF, Bowl PF), grafik harian, untuk Presdir.",
                  buka: `/production-report/rekap?month=${month}`,
                  unduh: [
                    {
                      label: "PDF",
                      href: `/api/production-report/production-report.pdf?month=${month}`,
                      jenis: "pdf",
                    },
                    {
                      label: "Excel",
                      href: `/api/production-report/production-report.xlsx?month=${month}`,
                      jenis: "xlsx",
                    },
                  ],
                },
                {
                  judul: "Presentasi QA",
                  isi: "Slide rapat bulanan dari data yang sama.",
                  buka: `/qa/presentasi?month=${month}`,
                  unduh: [
                    {
                      label: "PowerPoint",
                      href: `/api/qa/presentasi.pptx?month=${month}`,
                      jenis: "pptx",
                    },
                  ],
                },
                {
                  judul: "Laporan NG bulanan (QC Result)",
                  isi: "Format file QC: QC Result, Produk Jatuh, Page 1, NG%, NG Rate dan grafik.",
                  buka: `/reports/ng-bulanan?month=${month}`,
                  unduh: [
                    {
                      label: "Excel",
                      href: `/api/export/ng-bulanan.xlsx?month=${month}`,
                      jenis: "xlsx",
                    },
                  ],
                },
              ],
            },
            {
              judul: "Analisa",
              kartu: [
                exp(
                  "ng-type",
                  "Kualitas (NG)",
                  "NG per jenis, per part dan per lot, Pareto dan Top 10.",
                  `/reports/ng-type?${rentang}`,
                ),
                exp(
                  "member",
                  "Produktivitas",
                  "Achievement dan pcs per jam per member.",
                  `/reports/member?${rentang}`,
                ),
                exp(
                  "waktu",
                  "Waktu & Lost Time",
                  "Jam normal, lembur, lost time dan another job.",
                  `/reports/waktu?${rentang}`,
                ),
                exp(
                  "machine",
                  "Mesin",
                  "Utilisasi dan achievement per mesin PF / Drum.",
                  `/reports/machine?${rentang}`,
                ),
              ],
            },
          ]}
        />
      </div>
    </AppShell>
  );
}
