import Link from "next/link";
import AppShell from "@/components/AppShell";
import DownloadMenu from "@/components/report/DownloadMenu";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { PpicHeader } from "@/components/ppic/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan as planBarel } from "@/lib/barel/data";
import { bolehEditPlan } from "@/lib/ppic";
import { lihatMolding, lihatPress } from "@/lib/features";
import { readPlans } from "@/lib/sheets/plan";
import { SECTIONS } from "@/lib/monthly";
import { dataInduk, type Turunan } from "@/lib/planIndukData";
import { TOLERANSI, type SectionInduk } from "@/lib/planInduk";
import { ICO, Kpi } from "@/components/press/PressDash";
import PvaTabel from "@/components/ppic/PvaTabel";
import { planVsActual } from "@/lib/ppic/aktual";

export const metadata = { title: "PPIC: Ringkasan Plan" };
export const dynamic = "force-dynamic";

const n0 = (n: number) => Math.round(n).toLocaleString("id-ID");

type Status = "ok" | "belum" | "segera";
type Kartu = {
  k: string;
  nama: string;
  href: string | null;
  status: Status;
  utama?: string;
  rincian: { l: string; v: string }[];
  catatan?: string;
  versi?: string;
  diubah?: string;
};

async function kartuBarel(bulan: string): Promise<Kartu> {
  const d = await planBarel(bulan).catch(() => null);
  if (!d || !d.setting.length)
    return {
      k: "barel",
      nama: "Barrel",
      href: `/ppic/induk?bulan=${bulan}`,
      status: "belum",
      rincian: [],
      catatan: "Belum ada Monthly Production Plan bulan ini.",
    };
  const s = (line: string) => d.setting.find((x) => x.line === line);
  const k = s("kakei");
  const j = s("jiki");
  const hk = d.kal.filter((h) => h.kerja).length;
  return {
    k: "barel",
    nama: "Barrel",
    href: `/ppic/induk?bulan=${bulan}`,
    status: "ok",
    utama: `${n0((k?.plan_pcs ?? 0) + (j?.plan_pcs ?? 0))} pcs`,
    versi: "Dari Monthly Production Plan",
    rincian: [
      {
        l: "Kakeishiki",
        v: k
          ? `${n0(k.plan_pcs)} pcs · ${n0(k.plan_mc_hari)} M/c/hari`
          : "belum",
      },
      {
        l: "Jiki",
        v: j
          ? `${n0(j.plan_pcs)} pcs · ${n0(j.plan_mc_hari)} M/c/hari`
          : "belum",
      },
      { l: "Hari kerja", v: `${hk} hari` },
    ],
  };
}

async function kartuQa(bulan: string): Promise<Kartu> {
  const p = await readPlans([bulan]).catch(() => []);
  const isi = SECTIONS.filter((s) => p.some((x) => x.section === s.key));
  const href = `/ppic/induk?bulan=${bulan}`;
  if (!isi.length)
    return {
      k: "qa",
      nama: "QA",
      href,
      status: "belum",
      rincian: [],
      catatan: "Belum ada Monthly Production Plan bulan ini.",
    };
  const total = p
    .filter((x) => x.month === bulan)
    .reduce((a, x) => a + x.production, 0);
  const belum = SECTIONS.filter((s) => !isi.includes(s)).map((s) => s.name);
  return {
    k: "qa",
    nama: "QA",
    href,
    status: belum.length ? "belum" : "ok",
    utama: `${n0(total)} pcs`,
    rincian: [
      { l: "Section dengan plan", v: `${isi.length} dari ${SECTIONS.length}` },
      ...(belum.length ? [{ l: "Belum", v: belum.join(", ") }] : []),
    ],
  };
}

/** Laporan yang memakai plan tiap section. */
const LAPORAN: Partial<Record<SectionInduk, { t: string; href: string }>> = {
  molding: { t: "Dashboard Molding", href: "/molding" },
  press: { t: "Dashboard Press", href: "/press" },
  barel: { t: "Dashboard Barrel", href: "/barel" },
  drum_pf: { t: "Production Report QA", href: "/production-report/rekap" },
  bowl_pf: { t: "Production Report QA", href: "/production-report/rekap" },
  seiretsu: { t: "Production Report QA", href: "/production-report/rekap" },
  senbetsu: { t: "Production Report QA", href: "/production-report/rekap" },
};
const GRUP: { judul: string; k: SectionInduk[] }[] = [
  { judul: "Produksi", k: ["molding", "press", "barel"] },
  { judul: "QA", k: ["drum_pf", "bowl_pf", "seiretsu", "senbetsu"] },
  { judul: "Setelah QA", k: ["wash", "fg", "delivery"] },
];

type Baris = Turunan & {
  tampil: boolean;
  versi?: string;
  diubah?: string;
  status:
    | "cocok"
    | "selisih"
    | "kosong"
    | "tanpaInduk"
    | "modul"
    | "dev"
    | "kapCukup"
    | "kapKurang"
    | "kapKosong";
};

export default async function PpicPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const depan = geserBulan(bulan, 1);
  const ready = supaReady();
  const adaPress = lihatPress(session.role);
  const adaMolding = lihatMolding(session.role);
  const canEdit = bolehEditPlan(session.role);
  const [ind, barel, barelDepan, qaDepan, pva] = ready
    ? await Promise.all([
        dataInduk(bulan).catch(() => null),
        kartuBarel(bulan),
        kartuBarel(depan),
        kartuQa(depan),
        planVsActual(bulan).catch(() => null),
      ])
    : [null, null, null, null, null];
  const pvaRows = (pva?.rows ?? []).filter(
    (r) =>
      (r.section !== "press" || adaPress) &&
      (r.section !== "molding" || adaMolding),
  );
  const tertinggal = pvaRows.filter((r) => r.status === "tertinggal");
  const meta: Partial<Record<SectionInduk, Kartu | null>> = { barel };
  const adaInduk = !!ind?.sel.length;
  const baris: Baris[] = (ind?.turunan ?? []).map((t) => {
    const dev =
      (t.section === "press" && !adaPress) ||
      (t.section === "molding" && !adaMolding);
    const m = meta[t.section];
    const status: Baris["status"] = dev
      ? "dev"
      : t.mode === "kapasitas"
        ? !t.turunan
          ? "kapKosong"
          : !t.induk || t.turunan >= t.induk
            ? "kapCukup"
            : "kapKurang"
        : t.turunan == null
          ? "modul"
          : !t.turunan
            ? "kosong"
            : !adaInduk
              ? "tanpaInduk"
              : Math.abs(t.turunan - t.induk) <= TOLERANSI
                ? "cocok"
                : "selisih";
    const versi =
      t.mode === "kapasitas"
        ? "Target harian = kapasitas"
        : (m?.versi ?? (t.turunan ? "Dari Monthly Production Plan" : undefined));
    return { ...t, tampil: !dev, versi, diubah: m?.diubah, status };
  });
  const aktif = baris.filter((b) => b.status !== "modul" && b.status !== "dev");
  const siap = aktif.filter((b) =>
    ["cocok", "selisih", "tanpaInduk", "kapCukup", "kapKurang"].includes(
      b.status,
    ),
  ).length;
  const cocok = aktif.filter(
    (b) => b.status === "cocok" || b.status === "kapCukup",
  ).length;
  const selisih = aktif.filter(
    (b) => b.status === "selisih" || b.status === "kapKurang",
  );
  const kosong = aktif.filter(
    (b) => b.status === "kosong" || b.status === "kapKosong",
  );
  const depanList = [barelDepan, qaDepan].filter((x): x is Kartu => !!x);
  const depanSiap = depanList.filter((x) => x.status === "ok").length;
  const info = ind?.info;

  return (
    <AppShell session={session} active="ppic">
      <div className="w-full px-4 pb-8 pt-6 lg:px-6">
        <PpicHeader
          actions={
            <>
              {adaInduk && (
                <DownloadMenu
                  secondary
                  links={[
                    {
                      label: "Monthly Production Plan (Excel)",
                      hint: "Ringkasan per section + plan per part",
                      href: `/api/ppic/unduh/plan-induk.xlsx?bulan=${bulan}`,
                    },
                    {
                      label: "Monthly Production Plan (PDF)",
                      hint: "Siap cetak / kirim",
                      href: `/api/ppic/unduh/plan-induk.pdf?bulan=${bulan}`,
                    },
                    {
                      label: "Kapasitas harian (Excel)",
                      hint: "Master kapasitas semua section",
                      href: "/api/ppic/unduh/kapasitas.xlsx",
                    },
                  ]}
                />
              )}
              <Stepper
                label={namaBulan(bulan)}
                prev={`/ppic?bulan=${geserBulan(bulan, -1)}`}
                next={`/ppic?bulan=${depan}`}
              />
            </>
          }
          active="ringkasan"
          bulan={bulan}
          title="Ringkasan Plan"
          sub={`Plan PPIC ${namaBulan(bulan)} untuk semua section, dibanding Monthly Production Plan.`}
        ></PpicHeader>

        {!ready ? (
          <div className="card p-6">Database produksi belum disambungkan.</div>
        ) : (
          <>
            <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi
                icon={ICO.box}
                title="Section siap"
                help="Section yang plan bulan ini sudah diisi PPIC."
                badge={{
                  t: kosong.length ? `${kosong.length} belum` : "Lengkap",
                  tone: kosong.length ? "bad" : "ok",
                }}
              >
                <div className="text-[30px] font-bold leading-none tracking-tight tabular-nums text-slate-900">
                  {siap}
                  <span className="ml-1 text-base font-semibold text-slate-400">
                    / {aktif.length}
                  </span>
                </div>
                <Progres v={aktif.length ? siap / aktif.length : 0} />
                <div className="truncate text-xs text-slate-500">
                  {kosong.length
                    ? `Belum: ${kosong.map((b) => b.nama).join(", ")}`
                    : "Semua section punya plan"}
                </div>
              </Kpi>
              <Kpi
                icon={ICO.stock}
                title="Cocok Monthly Production Plan"
                tone="blue"
                help="Total plan tiap section dibanding Monthly Production Plan (FR/PPC/02)."
                badge={{
                  t: !adaInduk
                    ? "Induk kosong"
                    : selisih.length
                      ? `${selisih.length} selisih`
                      : "Cocok",
                  tone: !adaInduk ? "muted" : selisih.length ? "warn" : "ok",
                }}
              >
                <div className="text-[30px] font-bold leading-none tracking-tight tabular-nums text-slate-900">
                  {adaInduk ? cocok : "–"}
                  <span className="ml-1 text-base font-semibold text-slate-400">
                    / {aktif.length}
                  </span>
                </div>
                <Progres
                  v={adaInduk && aktif.length ? cocok / aktif.length : 0}
                  warna="bg-sky-500"
                />
                <div className="truncate text-xs text-slate-500">
                  {!adaInduk
                    ? "Monthly Production Plan bulan ini belum diisi"
                    : selisih.length
                      ? `Selisih: ${selisih.map((b) => b.nama).join(", ")}`
                      : "Semua sama dengan Monthly Production Plan"}
                </div>
              </Kpi>
              <Kpi
                icon={ICO.clock}
                title="Monthly Production Plan"
                tone="violet"
                help="Plan Production PT TKI (FR/PPC/02), patokan semua section."
                badge={{
                  t: adaInduk ? "Terisi" : "Belum",
                  tone: adaInduk ? "ok" : "bad",
                }}
              >
                <div className="text-lg font-semibold leading-tight text-slate-900">
                  {adaInduk
                    ? `Up date ${info?.update_tgl ? tglPendek(info.update_tgl) : "-"}`
                    : "Belum diisi"}
                </div>
                <div className="text-xs text-slate-500">
                  {adaInduk
                    ? `PIC ${info?.pic ?? "-"}`
                    : "Tempel dari Excel PLAN PRODUCTION"}
                </div>
                <Link
                  href={`/ppic/induk?bulan=${bulan}`}
                  className="mt-auto text-sm font-semibold text-brand-700 hover:underline"
                >
                  {adaInduk
                    ? "Buka Monthly Production Plan"
                    : canEdit
                      ? "Isi Monthly Production Plan"
                      : "Lihat"}{" "}
                  →
                </Link>
              </Kpi>
              <Kpi
                icon={ICO.alert}
                title={`Plan ${namaBulan(depan)}`}
                tone="rose"
                help="Plan bulan depan, otomatis terisi setelah Monthly Production Plan bulan depan disimpan."
                badge={{
                  t: `${depanSiap}/${depanList.length}`,
                  tone: depanSiap === depanList.length ? "ok" : "warn",
                }}
              >
                <div className="flex flex-wrap gap-1.5">
                  {depanList.map((x) => (
                    <span
                      key={x.k}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${x.status === "ok" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-50 text-slate-500 ring-slate-200"}`}
                    >
                      {x.status === "ok" ? "✓ " : ""}
                      {x.nama}
                    </span>
                  ))}
                </div>
                <div className="text-xs text-slate-500">
                  Terisi dari Monthly Production Plan {namaBulan(depan)}
                </div>
                <Link
                  href={`/ppic?bulan=${depan}`}
                  className="mt-auto text-sm font-semibold text-brand-700 hover:underline"
                >
                  Lihat {namaBulan(depan)} →
                </Link>
              </Kpi>
            </div>

            <section className="card anim-in mb-5 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Monthly Production Plan vs Actual
                  </h2>
                  <p className="text-xs text-slate-500">
                    Actual dari input tiap section s/d tanggal data terakhir.{" "}
                    {tertinggal.length ? (
                      <span className="font-semibold text-rose-700">{`${tertinggal.length} section tertinggal: ${tertinggal.map((r) => r.nama).join(", ")}.`}</span>
                    ) : null}
                  </p>
                </div>
                <Link
                  href={`/ppic/laporan?bulan=${bulan}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
                >
                  Lihat laporan →
                </Link>
              </div>
              {pva ? (
                <PvaTabel rows={pvaRows} ringkas />
              ) : (
                <div className="px-5 py-8 text-center text-sm text-slate-500">
                  Data actual tidak terbaca. Coba muat ulang.
                </div>
              )}
            </section>

            <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-3">
              <GrafikSection
                baris={baris.filter((b) => b.tampil && b.induk > 0)}
                bulan={bulan}
              />
              <AksiCepat bulan={bulan} canEdit={canEdit} adaInduk={adaInduk} />
            </div>

            <section className="card anim-in overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Plan per section
                  </h2>
                  <p className="text-xs text-slate-500">
                    Press dan Molding: target harian = kapasitas, dibanding Plan
                    Induk sebulan.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-2.5">Section</th>
                      <th className="px-3 py-2.5 text-right">Monthly Production Plan</th>
                      <th className="px-3 py-2.5 text-right">
                        Plan / kapasitas
                      </th>
                      <th className="w-44 px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Versi berlaku</th>
                      <th className="px-3 py-2.5">Dipakai di</th>
                      <th className="px-5 py-2.5 text-right"></th>
                    </tr>
                  </thead>
                  {GRUP.map((g) => {
                    const rs = g.k
                      .map((k) => baris.find((b) => b.section === k))
                      .filter((b): b is Baris => !!b);
                    if (!rs.length) return null;
                    return (
                      <tbody key={g.judul}>
                        <tr>
                          <td
                            colSpan={7}
                            className="bg-white px-5 pb-1 pt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700"
                          >
                            {g.judul}
                          </td>
                        </tr>
                        {rs.map((b) => (
                          <BarisSection
                            key={b.section}
                            b={b}
                            canEdit={canEdit}
                          />
                        ))}
                      </tbody>
                    );
                  })}
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}

/** Monthly Production Plan tiap section dalam batang; Press/Molding ditambah garis kapasitas sebulan. */
function GrafikSection({ baris, bulan }: { baris: Baris[]; bulan: string }) {
  const max = Math.max(
    1,
    ...baris.map((b) =>
      Math.max(b.induk, b.mode === "kapasitas" ? (b.turunan ?? 0) : 0),
    ),
  );
  return (
    <section className="card anim-in p-5 xl:col-span-2">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Monthly Production Plan per section
          </h2>
          <p className="text-xs text-slate-500">
            {namaBulan(bulan)} · pcs sebulan
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-brand-600" />
            Monthly Production Plan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-0.5 bg-slate-900" />
            Kapasitas sebulan
          </span>
        </div>
      </div>
      {!baris.length ? (
        <div className="py-10 text-center text-sm text-slate-500">
          Monthly Production Plan bulan ini belum diisi.
        </div>
      ) : (
        <div className="grid gap-3">
          {baris.map((b) => {
            const kap = b.mode === "kapasitas" && b.turunan ? b.turunan : null;
            const kurang = kap != null && kap < b.induk;
            return (
              <div
                key={b.section}
                className="grid grid-cols-[92px_1fr_auto] items-center gap-3 text-sm"
              >
                <div className="truncate font-medium text-slate-700">
                  {b.nama}
                </div>
                <div className="relative h-5 rounded-md bg-slate-100">
                  <div
                    className={`anim-bar h-full rounded-md ${kurang ? "bg-amber-500" : "bg-brand-600"}`}
                    style={{ width: `${(b.induk / max) * 100}%` }}
                  />
                  {kap != null && (
                    <div
                      className="absolute -top-1 bottom-[-4px] w-0.5 bg-slate-900"
                      style={{
                        left: `calc(${Math.min(1, kap / max) * 100}% - 1px)`,
                      }}
                      title={`Kapasitas ${n0(kap)} pcs`}
                    />
                  )}
                </div>
                <div className="w-28 text-right tabular-nums">
                  <div className="font-semibold text-slate-900">
                    {n0(b.induk)}
                  </div>
                  {kap != null && (
                    <div
                      className={`text-[11px] ${kurang ? "font-semibold text-amber-700" : "text-slate-500"}`}
                    >{`kap ${Math.round((kap / b.induk) * 100)}%`}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function AksiCepat({
  bulan,
  canEdit,
  adaInduk,
}: {
  bulan: string;
  canEdit: boolean;
  adaInduk: boolean;
}) {
  const item = (
    href: string,
    t: string,
    s: string,
    ikon: string,
    utama = false,
  ) => (
    <Link
      key={href + t}
      href={href}
      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1 transition ${utama ? "bg-brand-600 text-white ring-brand-600 hover:bg-brand-700" : "bg-white ring-slate-200 hover:ring-slate-400"}`}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-base ${utama ? "bg-white/15" : "bg-slate-100"}`}
        aria-hidden
      >
        {ikon}
      </span>
      <span className="min-w-0">
        <span
          className={`block text-sm font-semibold ${utama ? "text-white" : "text-slate-900"}`}
        >
          {t}
        </span>
        <span
          className={`block truncate text-xs ${utama ? "text-white/80" : "text-slate-500"}`}
        >
          {s}
        </span>
      </span>
      <span
        className={`ml-auto ${utama ? "text-white" : "text-slate-400 group-hover:text-slate-700"}`}
      >
        →
      </span>
    </Link>
  );
  return (
    <section className="card anim-in p-5">
      <h2 className="mb-3 text-base font-semibold text-slate-900">
        {canEdit ? "Aksi cepat" : "Lihat"}
      </h2>
      <div className="grid gap-2">
        {canEdit
          ? [
              item(
                `/ppic/induk?bulan=${bulan}`,
                adaInduk ? "Ubah Monthly Production Plan" : "Isi Monthly Production Plan",
                adaInduk
                  ? "Edit angka langsung di tabel"
                  : "Salin bulan lalu, isi manual, atau tempel Excel",
                "✎",
                !adaInduk,
              ),
              item(
                "/ppic/kapasitas",
                "Ubah kapasitas harian",
                "Press per MC, Molding per type, Barrel",
                "⚙",
              ),
            ]
          : [
              item(
                `/ppic/induk?bulan=${bulan}`,
                "Monthly Production Plan",
                "Plan semua section",
                "▦",
              ),
              item(
                "/ppic/kapasitas",
                "Kapasitas harian",
                "Master kapasitas",
                "⚙",
              ),
            ]}
        {adaInduk && (
          <div className="grid grid-cols-2 gap-2">
            <a
              href={`/api/ppic/unduh/plan-induk.xlsx?bulan=${bulan}`}
              className="rounded-xl bg-emerald-50 px-3 py-2.5 text-center text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
            >
              ⬇ Excel
            </a>
            <a
              href={`/api/ppic/unduh/plan-induk.pdf?bulan=${bulan}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-rose-50 px-3 py-2.5 text-center text-sm font-semibold text-rose-800 ring-1 ring-rose-200 hover:bg-rose-100"
            >
              ⬇ PDF
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

const tglPendek = (t: string) =>
  new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function Progres({
  v,
  warna = "bg-emerald-500",
}: {
  v: number;
  warna?: string;
}) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
      <div
        className={`anim-bar h-full rounded-full ${warna}`}
        style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }}
      />
    </div>
  );
}

const STATUS: Record<Baris["status"], { t: string; c: string }> = {
  cocok: { t: "Cocok", c: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  selisih: { t: "Selisih", c: "bg-amber-50 text-amber-800 ring-amber-200" },
  kosong: { t: "Belum ada plan", c: "bg-rose-50 text-rose-700 ring-rose-200" },
  tanpaInduk: {
    t: "Plan siap",
    c: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  modul: {
    t: "Belum ada modul",
    c: "bg-slate-100 text-slate-500 ring-slate-200",
  },
  dev: { t: "Pengembangan", c: "bg-slate-100 text-slate-500 ring-slate-200" },
  kapCukup: {
    t: "Kapasitas cukup",
    c: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  kapKurang: {
    t: "Kapasitas kurang",
    c: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  kapKosong: {
    t: "Kapasitas belum diisi",
    c: "bg-rose-50 text-rose-700 ring-rose-200",
  },
};

function BarisSection({ b, canEdit }: { b: Baris; canEdit: boolean }) {
  const st = STATUS[b.status];
  const redup = b.status === "modul" || b.status === "dev";
  const lap = LAPORAN[b.section];
  const selisih = b.turunan != null ? b.turunan - b.induk : 0;
  const rasio =
    b.induk && b.turunan != null ? Math.min(1, b.turunan / b.induk) : 0;
  return (
    <tr
      className={`border-t border-slate-100 ${redup ? "text-slate-400" : "hover:bg-slate-50/70"}`}
    >
      <td className="px-5 py-3">
        <div
          className={`font-semibold ${redup ? "text-slate-400" : "text-slate-900"}`}
        >
          {b.nama}
        </div>
        <div className="text-xs text-slate-500">
          {b.status === "dev" ? "Modul dalam pengembangan" : b.label}
        </div>
      </td>
      <td className="px-3 py-3 text-right tabular-nums text-slate-600">
        {b.induk ? n0(b.induk) : "–"}
      </td>
      <td
        className={`px-3 py-3 text-right font-semibold tabular-nums ${redup ? "" : "text-slate-900"}`}
      >
        {b.turunan ? n0(b.turunan) : "–"}
      </td>
      <td className="px-3 py-3">
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${st.c}`}
        >
          {st.t}
        </span>
        {b.status === "kapKurang" && (
          <div className="mt-1 text-xs font-medium tabular-nums text-amber-700">{`kurang ${n0(b.induk - (b.turunan ?? 0))} pcs`}</div>
        )}
        {b.status === "kapCukup" && b.induk > 0 && (
          <div className="mt-1 text-xs tabular-nums text-slate-500">{`${Math.round(((b.turunan ?? 0) / b.induk) * 100)}% dari Monthly Production Plan`}</div>
        )}
        {b.status === "selisih" && (
          <div className="mt-1 text-xs font-medium tabular-nums text-amber-700">{`${selisih > 0 ? "+" : ""}${n0(selisih)} pcs`}</div>
        )}
        {(b.status === "cocok" || b.status === "selisih") && (
          <div className="mt-1.5 h-1 w-32 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${b.status === "cocok" ? "bg-emerald-500" : "bg-amber-400"}`}
              style={{ width: `${rasio * 100}%` }}
            />
          </div>
        )}
      </td>
      <td className="px-3 py-3">
        {b.versi && !redup ? (
          <>
            <div className="text-slate-800">{b.versi}</div>
            {b.diubah && (
              <div className="text-xs text-slate-500">{b.diubah}</div>
            )}
          </>
        ) : (
          <span>–</span>
        )}
      </td>
      <td className="px-3 py-3">
        {lap && !redup ? (
          <Link
            href={lap.href}
            className="text-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-brand-700"
          >
            {lap.t}
          </Link>
        ) : (
          <span>–</span>
        )}
      </td>
      <td className="px-5 py-3 text-right">
        {b.href && !redup ? (
          <Link
            href={b.href}
            className={`inline-flex whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${(b.status === "kosong" || b.status === "kapKosong") && canEdit ? "bg-brand-600 text-white hover:bg-brand-700" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
          >
            {canEdit
              ? b.status === "kosong"
                ? "Isi plan"
                : b.status === "kapKosong"
                  ? "Upload kapasitas"
                  : "Buka"
              : "Lihat"}{" "}
            →
          </Link>
        ) : null}
      </td>
    </tr>
  );
}
