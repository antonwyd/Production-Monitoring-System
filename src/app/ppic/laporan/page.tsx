import Image from "next/image";
import AppShell from "@/components/AppShell";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { PpicHeader } from "@/components/ppic/ui";
import PvaTabel from "@/components/ppic/PvaTabel";
import ReportToolbar from "@/components/ppic/ReportToolbar";
import { requirePageRole } from "@/lib/auth";
import { formatDateId, nowJakarta, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { lihatMolding, lihatPress } from "@/lib/features";
import { planVsActual } from "@/lib/ppic/aktual";
import { analisis, nomorLaporan } from "@/lib/ppic/laporan";
import ManpowerLaporan from "@/components/ppic/ManpowerLaporan";
import { analisisManpower, susunIsian } from "@/lib/ppic/manpower";
import { bacaManpower, laporanManpower } from "@/lib/ppic/manpowerData";
import { bolehEditPlan } from "@/lib/ppic";
import type { SectionInduk } from "@/lib/planInduk";

export const metadata = { title: "PPIC: Laporan Plan vs Actual" };
export const dynamic = "force-dynamic";

export default async function LaporanPpic({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const d = supaReady() ? await planVsActual(bulan).catch(() => null) : null;
  const rows = (d?.rows ?? []).filter(
    (r) =>
      (r.section !== "press" || lihatPress(session.role)) &&
      (r.section !== "molding" || lihatMolding(session.role)),
  );
  const ada = rows.some((r) => r.induk > 0);
  const boleh = (sec: SectionInduk) =>
    (sec !== "press" || lihatPress(session.role)) &&
    (sec !== "molding" || lihatMolding(session.role));
  const [M, inputM] = d
    ? await Promise.all([
        laporanManpower(bulan, d.rows, boleh).catch(() => null),
        bacaManpower(bulan),
      ])
    : [null, []];
  const n = nowJakarta();
  const qs = `?bulan=${bulan}`;
  return (
    <AppShell session={session} active="ppic-laporan">
      <div className="w-full px-4 pb-10 pt-6 lg:px-8 print:p-0">
        {/* Hanya halaman ini: cetak A4 landscape dengan margin. */}
        <style>{`@media print{@page{size:A4 landscape;margin:10mm}}`}</style>
        <div className="no-print">
          <PpicHeader
            active="laporan"
            bulan={bulan}
            title="Laporan Plan vs Actual"
            sub="Pratinjau laporan bulanan. Angka sama dengan dashboard tiap section."
            actions={
              <Stepper
                label={namaBulan(bulan)}
                prev={`/ppic/laporan?bulan=${geserBulan(bulan, -1)}`}
                next={`/ppic/laporan?bulan=${geserBulan(bulan, 1)}`}
              />
            }
          />
          <div className="mb-4">
            <ReportToolbar
              disabled={ada ? undefined : "Monthly Production Plan bulan ini belum diisi"}
              files={[
                {
                  label: "PDF",
                  href: `/api/ppic/unduh/laporan.pdf${qs}`,
                  ikon: "pdf",
                },
                {
                  label: "Excel",
                  href: `/api/ppic/unduh/laporan.xlsx${qs}`,
                  ikon: "xlsx",
                },
                {
                  label: "CSV",
                  href: `/api/ppic/unduh/laporan.csv${qs}`,
                  ikon: "csv",
                },
                {
                  label: "CSV Manpower",
                  href: `/api/ppic/unduh/manpower.csv${qs}`,
                  ikon: "csv",
                },
              ]}
            />
          </div>
        </div>

        {/* ---- Dokumen ---- */}
        <article className="mx-auto max-w-[1180px] rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-10 print:max-w-none print:rounded-none print:p-0 print:shadow-none print:ring-0">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-brand-700 pb-4">
            <div className="flex items-center gap-4">
              <Image
                src="/logo-tki.png"
                alt="TKI"
                width={120}
                height={40}
                className="h-10 w-auto"
              />
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  Production Report PPIC
                </h1>
                <p className="text-sm font-semibold text-brand-700">
                  Monthly Production Plan vs Actual · {namaBulan(bulan)}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-[auto_auto] gap-x-3 text-xs">
              <dt className="text-slate-400">No.</dt>
              <dd className="font-semibold text-slate-800">
                {nomorLaporan(bulan)}
              </dd>
              <dt className="text-slate-400">Periode</dt>
              <dd className="font-semibold text-slate-800">
                {namaBulan(bulan)}
              </dd>
              <dt className="text-slate-400">Dibuat</dt>
              <dd className="font-semibold text-slate-800">
                {formatDateId(n.slice(0, 10))} {n.slice(11, 16)} WIB
              </dd>
            </dl>
          </header>

          {!d ? (
            <p className="py-12 text-center text-slate-500">
              Data produksi tidak terbaca. Coba muat ulang.
            </p>
          ) : (
            <>
              <section className="mt-6">
                <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
                  1. Plan vs Actual per section
                </h2>
                <div className="overflow-hidden rounded-xl ring-1 ring-slate-200">
                  <PvaTabel rows={rows} link={false} />
                </div>
                <p className="mt-2 text-xs italic text-slate-500">
                  Total antar section tidak dijumlahkan karena part yang sama
                  melewati beberapa proses. Plan s/d = Monthly Production Plan dibagi ke hari
                  kerja dengan aturan tiap section. Ach. = Actual ÷ Plan s/d.
                </p>
              </section>

              {M && (
                <section className="mt-6">
                  <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
                    2. Plan & Actual produksi, manpower dan produktivitas
                  </h2>
                  <ManpowerLaporan
                    L={M}
                    bulan={bulan}
                    canEdit={bolehEditPlan(session.role)}
                    isian={susunIsian({ pva: d.rows, input: inputM, boleh })}
                  />
                  <p className="mt-2 text-xs italic text-slate-500">
                    Plan produksi = Monthly Production Plan (Barrel per line = plan line
                    Barrel). Pcs / jam = produksi ÷ total jam orang (normal +
                    lembur). Jam QA (Bowl PF, Drum PF, Seiretsu, Senbetsu) =
                    menit orang dari laporan QA yang disetujui. Total pcs antar
                    section tidak dijumlahkan karena part yang sama melewati
                    beberapa proses.
                  </p>
                </section>
              )}

              <section className="mt-6">
                <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
                  3. Analisis
                </h2>
                <ul className="grid gap-1.5 text-sm text-slate-700">
                  {[...analisis(rows), ...(M ? analisisManpower(M) : [])].map((t) => (
                    <li key={t} className="flex gap-2">
                      <span className="text-brand-700">•</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="mt-6">
                <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
                  4. Sumber data
                </h2>
                <ul className="grid gap-1 text-xs text-slate-500 sm:grid-cols-2">
                  {rows
                    .filter(
                      (r) => r.sumber && (r.induk > 0 || r.actual != null),
                    )
                    .map((r) => (
                      <li key={r.section}>
                        <span className="font-semibold text-slate-700">
                          {r.nama}:
                        </span>{" "}
                        {r.sumber}
                      </li>
                    ))}
                </ul>
              </section>

              <section className="mt-8 grid grid-cols-3 gap-4 break-inside-avoid">
                {[
                  ["Prepared by", session.name],
                  ["Checked by", ""],
                  ["Approved by", ""],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl p-3 ring-1 ring-slate-200">
                    <div className="text-xs font-semibold text-slate-700">
                      {k}
                    </div>
                    <div className="mt-12 border-t border-slate-300 pt-1 text-xs text-slate-500">
                      {v || "Nama & tanggal"}
                    </div>
                  </div>
                ))}
              </section>
              <footer className="mt-6 flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                <span>
                  PT. Takai Seiki Indonesia · Production Monitoring System
                </span>
                <span>{nomorLaporan(bulan)}</span>
              </footer>
            </>
          )}
        </article>
      </div>
    </AppShell>
  );
}
