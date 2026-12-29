import Image from "next/image";
import AppShell from "@/components/AppShell";
import { MoldingHeader } from "@/components/molding/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import ReportToolbar from "@/components/ppic/ReportToolbar";
import { requirePageRole } from "@/lib/auth";
import { formatDateId, nowJakarta, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import {
  analisisMolding,
  nomorMolding,
  type LaporanMolding,
} from "@/lib/molding/laporan";
import { laporanMolding } from "@/lib/molding/laporanData";
import { STATUS_PVA } from "@/lib/ppic/laporan";

export const metadata = { title: "Molding: Production Report" };
export const dynamic = "force-dynamic";

const n0 = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "–"
    : Math.round(v).toLocaleString("id-ID");
const pc = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "–"
    : `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const tone = (a: number | null) =>
  a == null
    ? "text-slate-400"
    : a >= 1
      ? "text-emerald-700"
      : a >= 0.9
        ? "text-amber-700"
        : "text-rose-700";
const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
    {children}
  </h2>
);
const Th = ({ children, r }: { children: React.ReactNode; r?: boolean }) => (
  <th
    className={`px-3 py-2 print:px-1.5 print:py-1 ${r ? "text-right" : "text-left"}`}
  >
    {children}
  </th>
);
const Td = ({
  children,
  r,
  cls = "",
}: {
  children: React.ReactNode;
  r?: boolean;
  cls?: string;
}) => (
  <td
    className={`px-3 py-2 print:px-1.5 print:py-1 ${r ? "text-right tabular-nums" : ""} ${cls}`}
  >
    {children}
  </td>
);

function Tabel({
  head,
  kanan,
  children,
  kosong,
}: {
  head: string[];
  kanan: number[];
  children: React.ReactNode;
  kosong: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200 print:overflow-visible">
      <table className="w-full min-w-[720px] text-sm print:min-w-0 print:text-[9.5px]">
        <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 print:text-[8.5px]">
          <tr>
            {head.map((h, i) => (
              <Th key={h} r={kanan.includes(i)}>
                {h}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {kosong ? (
            <tr>
              <td
                colSpan={head.length}
                className="px-3 py-4 text-center text-slate-400"
              >
                Tidak ada data.
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}

function Kartu({
  k,
  v,
  sub,
  cls = "text-slate-900",
}: {
  k: string;
  v: string;
  sub: string;
  cls?: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 print:p-2">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {k}
      </div>
      <div
        className={`mt-1 text-xl font-bold tabular-nums print:text-base ${cls}`}
      >
        {v}
      </div>
      <div className="text-xs text-slate-500">{sub}</div>
    </div>
  );
}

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
  const R = L?.ringkas;
  const adaIsi = !!L && (R!.induk > 0 || L.mc.some((m) => m.actual > 0));
  const qs = L ? `?bulan=${bulan}&sd=${L.sd}` : "";
  const n = nowJakarta();
  return (
    <AppShell session={session} active="molding-laporan">
      <div className="w-full px-4 pb-10 pt-6 lg:px-8 print:p-0">
        <style>{`@media print{@page{size:A4 landscape;margin:10mm}}`}</style>
        <div className="no-print">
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
                  geserBulan(bulan, 1) <= today.slice(0, 7)
                    ? `/molding/laporan?bulan=${geserBulan(bulan, 1)}`
                    : null
                }
              />
            }
          />
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <ReportToolbar
              disabled={
                !L
                  ? "Data tidak terbaca"
                  : adaIsi
                    ? undefined
                    : "Belum ada Plan Induk dan hasil Molding bulan ini"
              }
              files={[
                {
                  label: "PDF",
                  href: `/api/molding/laporan/pdf${qs}`,
                  ikon: "pdf",
                },
                {
                  label: "Excel",
                  href: `/api/molding/laporan/xlsx${qs}`,
                  ikon: "xlsx",
                },
                {
                  label: "CSV",
                  href: `/api/molding/laporan/csv${qs}`,
                  ikon: "csv",
                },
              ]}
            />
            {L && (
              <form
                className="flex items-center gap-2 text-sm text-slate-600"
                action="/molding/laporan"
              >
                <input type="hidden" name="bulan" value={bulan} />
                <label htmlFor="sd">Data s/d</label>
                <input
                  id="sd"
                  type="date"
                  name="sd"
                  defaultValue={L.sd}
                  min={`${bulan}-01`}
                  max={`${bulan}-31`}
                  className="input h-9 w-auto py-1 text-sm"
                />
                <button className="btn-secondary h-9 px-3 text-sm">
                  Terapkan
                </button>
                {!L.sdDipilih && (
                  <span className="text-xs text-slate-400">
                    (default: input terakhir)
                  </span>
                )}
              </form>
            )}
          </div>
        </div>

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
                  Production Report MOLDING
                </h1>
                <p className="text-sm font-semibold text-brand-700">
                  {namaBulan(bulan)}
                  {L ? ` · data s/d ${formatDateId(L.sd)}` : ""}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-[auto_auto] gap-x-3 text-xs">
              <dt className="text-slate-400">No.</dt>
              <dd className="font-semibold text-slate-800">
                {L ? nomorMolding(L.sd) : "–"}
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

          {!L || !R ? (
            <p className="py-12 text-center text-slate-500">
              {err ?? "Data produksi tidak terbaca."} Coba muat ulang.
            </p>
          ) : (
            <>
              <section className="mt-6">
                <H2>1. Summary</H2>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:grid-cols-4">
                  <Kartu
                    k="Result s/d"
                    v={`${n0(R.actual)} pcs`}
                    sub={`Plan Induk s/d ${n0(R.indukSd)} pcs`}
                  />
                  <Kartu
                    k="Ach. vs Plan Induk s/d"
                    v={pc(R.achSd)}
                    cls={tone(R.achSd)}
                    sub={
                      R.gapSd == null
                        ? "Belum bisa dihitung"
                        : R.gapSd > 0
                          ? `Kurang ${n0(R.gapSd)} pcs`
                          : `Lebih ${n0(-R.gapSd)} pcs`
                    }
                  />
                  <Kartu
                    k="Ach. vs kapasitas s/d"
                    v={pc(R.achKap)}
                    cls={tone(R.achKap)}
                    sub={`Kapasitas 100% s/d ${n0(R.kapSd)} pcs`}
                  />
                  <Kartu
                    k="Stok akhir"
                    v={`${n0(R.stokAkhir)} pcs`}
                    sub={`Kirim ke QA ${n0(R.kirim)} pcs`}
                  />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4 print:grid-cols-4 print:text-[10px]">
                  {(
                    [
                      ["Plan Induk bulan", n0(R.induk || null)],
                      ["Ach. bulan", pc(R.achBulan)],
                      ["Sisa ke Plan Induk", n0(R.sisa)],
                      [
                        "Perlu / hari kerja",
                        R.perluPerHari
                          ? `${n0(R.perluPerHari)} (${R.hariKerjaSisa} hari)`
                          : "–",
                      ],
                      ["Kapasitas bulan", n0(R.kapBulan)],
                      [
                        "Jam jalan normal / OT",
                        `${n0(R.jamNormal)} / ${n0(R.jamOt)} jam`,
                      ],
                      [
                        "MC aktif",
                        `${R.mcAktif}${R.mcTanpaType ? ` (${R.mcTanpaType} belum ada type)` : ""}`,
                      ],
                      ["Status", STATUS_PVA[R.status]],
                    ] as const
                  ).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex justify-between gap-2 border-b border-slate-100 py-1"
                    >
                      <dt className="text-slate-500">{k}</dt>
                      <dd className="font-semibold tabular-nums text-slate-800">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="mt-6">
                <H2>2. Performance per MC</H2>
                <Tabel
                  head={[
                    "MC",
                    "Mesin",
                    "Type",
                    "Kapasitas s/d",
                    "Result s/d",
                    "Ach.",
                    "Jam normal",
                    "Jam OT",
                    "Hari loss",
                    "Hari mati",
                  ]}
                  kanan={[3, 4, 5, 6, 7, 8, 9]}
                  kosong={!L.mc.length}
                >
                  {L.mc.map((m) => (
                    <tr key={m.kode}>
                      <Td cls="font-semibold text-slate-900">{m.kode}</Td>
                      <Td cls="text-slate-500">{m.jenis ?? "–"}</Td>
                      <Td cls="font-mono">{m.type}</Td>
                      <Td r>{n0(m.kapSd)}</Td>
                      <Td r cls="font-semibold">
                        {n0(m.actual)}
                      </Td>
                      <Td r cls={`font-semibold ${tone(m.ach)}`}>
                        {pc(m.ach)}
                      </Td>
                      <Td r>{n0(m.jamNormal)}</Td>
                      <Td r>{n0(m.jamOt)}</Td>
                      <Td r cls={m.hariLoss ? "text-rose-700" : ""}>
                        {m.hariLoss}
                      </Td>
                      <Td r>{m.hariMati}</Td>
                    </tr>
                  ))}
                </Tabel>
                <h3 className="mb-2 mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Per type
                </h3>
                <Tabel
                  head={[
                    "Type",
                    "MC",
                    "Kapasitas s/d",
                    "Result s/d",
                    "Ach.",
                    "Kirim QA",
                    "Stok akhir",
                  ]}
                  kanan={[2, 3, 4, 5, 6]}
                  kosong={!L.type.length}
                >
                  {L.type.map((t) => (
                    <tr key={t.type}>
                      <Td cls="font-mono font-semibold">{t.type}</Td>
                      <Td cls="text-slate-500">{t.mc || "–"}</Td>
                      <Td r>{n0(t.kapSd)}</Td>
                      <Td r cls="font-semibold">
                        {n0(t.actual)}
                      </Td>
                      <Td r cls={`font-semibold ${tone(t.ach)}`}>
                        {pc(t.ach)}
                      </Td>
                      <Td r>{n0(t.kirim)}</Td>
                      <Td r>{n0(t.stok)}</Td>
                    </tr>
                  ))}
                </Tabel>
              </section>

              <section className="mt-6">
                <H2>3. Loss / downtime</H2>
                <Tabel
                  head={[
                    "Tanggal",
                    "MC",
                    "Type",
                    "Kapasitas",
                    "Result",
                    "Kurang",
                    "MC mati",
                    "Penyebab",
                  ]}
                  kanan={[3, 4, 5]}
                  kosong={!L.loss.length}
                >
                  {L.loss.map((l) => (
                    <tr key={`${l.tanggal}${l.mc}`}>
                      <Td>{formatDateId(l.tanggal)}</Td>
                      <Td cls="font-semibold">{l.mc}</Td>
                      <Td cls="font-mono">{l.type ?? "–"}</Td>
                      <Td r>{n0(l.kap)}</Td>
                      <Td r>{n0(l.actual)}</Td>
                      <Td r cls="font-semibold text-rose-700">
                        {n0(l.kurang)}
                      </Td>
                      <Td>{l.mati ? "Ya" : ""}</Td>
                      <Td cls={l.penyebab ? "" : "italic text-amber-700"}>
                        {l.penyebab ?? "belum diisi"}
                      </Td>
                    </tr>
                  ))}
                </Tabel>
                <p className="mt-2 text-xs italic text-slate-500">
                  Quality (NG) tidak ditampilkan karena Molding tidak mencatat
                  NG. Hasil dikirim ke QA dan NG dicatat di QA.
                </p>
              </section>

              <section className="mt-6 break-inside-avoid">
                <H2>4. Analysis</H2>
                <ul className="mb-3 grid gap-1.5 text-sm text-slate-700 print:text-[10px]">
                  {analisisMolding(L).map((t) => (
                    <li key={t} className="flex gap-2">
                      <span className="text-brand-700">•</span>
                      {t}
                    </li>
                  ))}
                </ul>
                <Tabel
                  head={[
                    "No",
                    "Masalah",
                    "MC",
                    "4M",
                    "Akar masalah",
                    "Tindakan (CA/PA)",
                    "PIC",
                    "Target",
                    "Status",
                  ]}
                  kanan={[]}
                  kosong={!L.pdca.length}
                >
                  {L.pdca.map((p) => (
                    <tr key={p.id}>
                      <Td>
                        <a
                          href={`/molding/pdca/${p.id}`}
                          className="text-brand-700 hover:underline print:text-slate-800"
                        >
                          {p.id}
                        </a>
                      </Td>
                      <Td cls="font-medium">{p.judul}</Td>
                      <Td>{p.mc}</Td>
                      <Td>{p.kategori ?? "–"}</Td>
                      <Td>{p.akar ?? "–"}</Td>
                      <Td>{p.tindakan}</Td>
                      <Td>{p.pic ?? "–"}</Td>
                      <Td>{p.target ? formatDateId(p.target) : "–"}</Td>
                      <Td
                        cls={
                          p.status === "Open"
                            ? "font-semibold text-rose-700"
                            : "text-emerald-700"
                        }
                      >
                        {p.status}
                      </Td>
                    </tr>
                  ))}
                </Tabel>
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
                  PT. Takai Seiki Indonesia · Production Monitoring System ·
                  Sumber: input harian Molding, Type per MC, kapasitas PPIC,
                  Plan Induk PPIC
                </span>
                <span>{nomorMolding(L.sd)}</span>
              </footer>
            </>
          )}
        </article>
      </div>
    </AppShell>
  );
}
