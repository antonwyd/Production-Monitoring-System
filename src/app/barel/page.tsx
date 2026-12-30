import AppShell from "@/components/AppShell";
import { BarelHeader } from "@/components/barel/ui";
import BarelTabs from "@/components/barel/BarelTabs";
import GrafikBarel from "@/components/barel/GrafikBarel";
import RekapHariType from "@/components/barel/RekapHariType";
import { CountUp } from "@/components/Motion";
import DownloadMenu from "@/components/report/DownloadMenu";
import {
  geserBulan,
  n0,
  n1,
  namaBulan,
  pct,
  Stepper,
} from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { laporanBarel } from "@/lib/barel/data";
import {
  dow,
  jamDariMc,
  LINE_LABEL,
  LINES,
  type Harian,
  type HariLine,
  type Line,
  type MasalahRingkas,
  type RingkasLine,
  type TidakStatus,
} from "@/lib/barel/logic";

export const metadata = { title: "Barrel: Dashboard" };
export const dynamic = "force-dynamic";

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const tgl = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
const achBadge = (v: number | null) =>
  v == null
    ? "bg-slate-50 text-slate-500 ring-slate-200"
    : v >= 1
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : v >= 0.9
        ? "bg-amber-50 text-amber-800 ring-amber-200"
        : "bg-rose-50 text-rose-700 ring-rose-200";
const achText = (v: number | null) =>
  v == null
    ? "text-slate-400"
    : v >= 1
      ? "text-emerald-700"
      : v >= 0.9
        ? "text-orange-600"
        : "text-brand-700";
/** Warna identitas line: Kakeishiki merah TKI, Jiki teal (sama di kartu & grafik). */
/** Jam: tanpa desimal bila bulat (87 jam), 1 desimal bila tidak (95,7 jam). */
const jamF = (v: number) =>
  Math.abs(v - Math.round(v)) < 0.05 ? n0(Math.round(v)) : n1(v);

/** Info sebab tidak target per hari: Other job / Masalah (+ status PDCA). */
type Info = { s: TidakStatus; x?: Harian; ms: MasalahRingkas[] };
const jam = (v: number | null) => (v == null ? "–" : v ? n1(v) : "–");

/** Status satu hari: Target / Tidak (Other job atau Masalah + PDCA) / Belum input. */
function Status({
  h,
  L,
  info,
  canInput,
}: {
  h: HariLine;
  L: Line;
  info?: Info;
  canInput: boolean;
}) {
  if (h.status === "target")
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
        ✓ Target
      </span>
    );
  if (h.status === "belum")
    return (
      <span className="inline-flex rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
        Belum input
      </span>
    );
  if (h.status !== "tidak")
    return <span className="text-xs text-slate-300">–</span>;
  const s = info?.s ?? "sebab";
  const chip =
    "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold";
  if (s === "other")
    return (
      <span
        className={`${chip} bg-amber-50 text-amber-800 ring-1 ring-amber-200`}
        title={info?.x?.other_jobs ?? ""}
      >
        ✕ Other job
      </span>
    );
  if (s === "sebab")
    return canInput ? (
      <a
        href={`/barel/input?tanggal=${h.tanggal}&line=${L}#sebab`}
        className={`${chip} bg-white text-orange-700 ring-1 ring-orange-300 hover:bg-orange-50`}
      >
        ✕ Isi sebab →
      </a>
    ) : (
      <span className={`${chip} bg-orange-50 text-orange-700`}>
        ✕ Sebab belum diisi
      </span>
    );
  const pdca =
    s === "belum" ? (
      canInput ? (
        <a
          href={`/barel/pdca/baru?line=${L}&tanggal=${h.tanggal}`}
          className={`${chip} bg-rose-600 text-white hover:bg-rose-700`}
        >
          Buat PDCA
        </a>
      ) : (
        <span className={`${chip} bg-rose-100 text-rose-700`}>Belum PDCA</span>
      )
    ) : (
      <a
        href={`/barel/pdca/${info!.ms[0].id}`}
        className={`${chip} ${s === "open" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"} hover:underline`}
      >
        PDCA {s === "open" ? "Open" : "Close"}
      </a>
    );
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`${chip} bg-rose-50 text-rose-700 ring-1 ring-rose-200`}>
        ✕ Masalah
      </span>
      {pdca}
    </span>
  );
}

const ICO = {
  box: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  alert:
    "M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  check:
    "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  // Drum barrel (Kakeishiki) dan roda gigi (Jiki).
  kakei:
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v5M12 16v5M3 12h5M16 12h5",
  jiki: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
};
/** Kartu KPI: judul huruf kapital di kiri, badge/ikon di kanan, angka besar berjalan. */
function Kpi({
  icon,
  title,
  help,
  tone = "brand",
  badge,
  alert,
  delay = 0,
  children,
}: {
  delay?: number;
  icon: string;
  title: string;
  help: string;
  tone?: "brand" | "amber" | "blue" | "rose";
  badge?: { l: string; c: string };
  alert?: boolean;
  children: React.ReactNode;
}) {
  const ic = {
    brand: "bg-brand-50 text-brand-700",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-sky-50 text-sky-700",
    rose: "bg-rose-50 text-rose-700",
  }[tone];
  return (
    <div
      className={`lift anim-in flex flex-col gap-2.5 rounded-2xl bg-white p-5 shadow-sm ${alert ? "ring-2 ring-brand-600/40" : "ring-1 ring-slate-200/70"}`}
      style={{ animationDelay: `${delay}ms` }}
      title={help}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`anim-pop grid h-9 w-9 shrink-0 place-items-center rounded-xl ${ic}`}
          style={{ animationDelay: `${delay + 120}ms` }}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px]"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d={icon} />
          </svg>
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        {badge && (
          <span
            className={`ml-auto whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ${badge.c}`}
          >
            {badge.l}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
/** Bar pencapaian yang "tumbuh" saat halaman tampil. */
function Bar({ v }: { v: number | null }) {
  const w = Math.max(0, Math.min(1, v ?? 0)) * 100;
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
      <div
        className={`anim-bar h-full rounded-full ${v == null ? "bg-slate-300" : v >= 1 ? "bg-emerald-600" : v >= 0.9 ? "bg-orange-500" : "bg-brand-700"}`}
        style={{ width: `${w}%` }}
      />
    </div>
  );
}

/** Kartu ringkas per line: plan per hari, plan vs actual s/d, jumlah hari target. */
function LineCard({
  L,
  r,
  hari,
  sd,
  mcPerJam,
  lossHari,
  info,
}: {
  L: Line;
  r: RingkasLine;
  hari: HariLine[];
  sd: string;
  mcPerJam: number | null | undefined;
  lossHari: number | null;
  info: Map<string, Info>;
}) {
  const kerja = hari.find((h) => h.kerja);
  const jamPlan = jamDariMc(r.mcExecSd, mcPerJam);
  const jamN = jamDariMc(r.mcReg, mcPerJam);
  const jamOt = jamDariMc(r.mcOt, mcPerJam);
  const tidak = hari
    .filter((h) => h.tanggal <= sd && h.status === "tidak")
    .map((h) => info.get(`${h.tanggal}|${L}`)?.s ?? "sebab");
  const nOther = tidak.filter((x) => x === "other").length;
  const nMasalah = tidak.filter(
    (x) => x === "belum" || x === "open" || x === "close",
  ).length;
  const nSebab = tidak.filter((x) => x === "sebab").length;
  const ach = r.execSd > 0 ? r.act / r.execSd : null;
  const achMc = r.mcExecSd > 0 ? r.mcReg / r.mcExecSd : null;
  return (
    <section
      className="lift anim-in rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70"
      style={{ animationDelay: L === "kakei" ? "260ms" : "330ms" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-3 text-lg font-semibold text-slate-900">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${L === "kakei" ? "bg-brand-50 text-brand-700" : "bg-teal-50 text-teal-700"}`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d={ICO[L]} />
            </svg>
          </span>
          {LINE_LABEL[L]}
        </div>
        <div className="text-right font-mono text-xs text-slate-500">
          Plan / hari{" "}
          <b className="tabular-nums text-slate-900">
            {n0(kerja?.planMc ?? 0)} M/c
          </b>{" "}
          · <span className="tabular-nums">{n0(kerja?.planPcs ?? 0)} pcs</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">
            Achievement M/c (jam normal)
          </div>
          <div
            className={`mt-0.5 text-3xl font-bold tabular-nums tracking-tight ${achText(achMc)}`}
          >
            {achMc == null ? (
              "–"
            ) : (
              <CountUp value={achMc * 100} decimals={1} suffix="%" />
            )}
          </div>
          <Bar v={achMc} />
          <div className="mt-1 font-mono text-xs tabular-nums text-slate-500">
            {n0(r.mcReg)} / {n0(r.mcExecSd)} M/c
            {r.mcOt > 0 && (
              <span className="text-amber-700"> · OT +{n0(r.mcOt)}</span>
            )}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <div className="text-xs font-medium text-slate-500">
            Achievement pcs (normal + OT)
          </div>
          <div
            className={`mt-0.5 text-3xl font-bold tabular-nums tracking-tight ${achText(ach)}`}
          >
            {ach == null ? (
              "–"
            ) : (
              <CountUp value={ach * 100} decimals={1} suffix="%" />
            )}
          </div>
          <Bar v={ach} />
          <div className="mt-1 font-mono text-xs tabular-nums text-slate-500">
            {n0(r.act)} / {n0(r.execSd)} pcs
          </div>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 font-mono text-sm sm:grid-cols-3 [&_dt]:font-sans">
        <div>
          <dt className="text-xs text-slate-500">Plan s/d</dt>
          <dd className="font-semibold tabular-nums text-slate-900">
            {n0(r.execSd)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Actual s/d</dt>
          <dd className="font-semibold tabular-nums text-slate-900">
            {n0(r.act)}
            {r.actOt > 0 && (
              <span className="font-normal text-amber-700">
                {" "}
                · OT {n0(r.actOt)}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Jam jalan normal</dt>
          <dd className="font-semibold tabular-nums text-slate-900">
            {jamN != null ? `${jamF(jamN)} jam` : "–"}
            {jamPlan != null && (
              <span className="font-normal text-slate-500">
                {" "}
                / {jamF(jamPlan)}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Jam overtime</dt>
          <dd
            className={`font-semibold tabular-nums ${jamOt ? "text-amber-700" : "text-slate-400"}`}
          >
            {jamOt ? `${jamF(jamOt)} jam` : "–"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Prepare + 5S</dt>
          <dd className="font-semibold tabular-nums text-slate-900">
            {n0(r.mnRencana)} mnt
            {lossHari != null && (
              <span className="font-normal text-slate-500">
                {" "}
                · {n0(lossHari)}/hari
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Lost time (tak terencana)</dt>
          <dd
            className={`font-semibold tabular-nums ${r.mnLoss ? "text-brand-700" : "text-teal-700"}`}
          >
            {n0(r.mnLoss)} mnt
          </dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs">
        <span className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">
          {r.hariTarget} hari target
        </span>
        {nOther > 0 && (
          <span className="rounded-md bg-amber-50 px-2 py-1 font-semibold text-amber-800">
            {nOther} hari other job
          </span>
        )}
        {nMasalah > 0 && (
          <span className="rounded-md bg-rose-50 px-2 py-1 font-semibold text-rose-700">
            {nMasalah} hari masalah
          </span>
        )}
        {nSebab > 0 && (
          <span className="rounded-md bg-orange-50 px-2 py-1 font-semibold text-orange-700">
            {nSebab} hari sebab belum diisi
          </span>
        )}
        {r.hariTidak === 0 && (
          <span className="rounded-md bg-slate-50 px-2 py-1 font-semibold text-slate-400">
            0 hari tidak target
          </span>
        )}
        {r.hariBelum > 0 && (
          <span className="rounded-md bg-amber-50 px-2 py-1 font-semibold text-amber-700">
            {r.hariBelum} hari belum input
          </span>
        )}
        <span className="ml-auto self-center text-slate-400">
          s/d {tgl(sd)}
        </span>
      </div>
    </section>
  );
}

/** Tabel harian satu line: plan vs actual (normal & overtime), status. */
function TabelHarian({
  L,
  hari,
  sd,
  mcPerJam,
  info,
  canInput,
}: {
  L: Line;
  hari: HariLine[];
  sd: string;
  mcPerJam: number | null | undefined;
  info: Map<string, Info>;
  canInput: boolean;
}) {
  const rows = hari.filter(
    (h) => h.tanggal <= sd && (h.kerja || h.mcReg + h.mcOt > 0),
  );
  return (
    <div>
      <div className="flex items-center justify-between bg-slate-50/70 px-5 py-2.5">
        <span className="text-sm font-semibold text-slate-700">
          {LINE_LABEL[L]} per hari
        </span>
        <span className="text-xs text-slate-500">
          M/c = mesin{mcPerJam ? ` · 1 jam = ${n1(Number(mcPerJam))} M/c` : ""}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-t border-slate-200 bg-slate-50 text-xs text-slate-500">
              <th
                className="px-3 pb-1 pt-2.5 text-left font-medium"
                rowSpan={2}
              >
                Tanggal
              </th>
              <th
                className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium"
                colSpan={2}
              >
                Plan
              </th>
              <th
                className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium"
                colSpan={3}
              >
                Actual
              </th>
              <th
                className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium"
                colSpan={4}
              >
                Waktu (menit)
              </th>
              <th
                className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium"
                rowSpan={2}
              >
                Status
              </th>
            </tr>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
              <th className="border-l border-slate-200 px-3 pb-2 text-right font-medium">
                M/c
              </th>
              <th className="px-3 pb-2 text-right font-medium">pcs</th>
              <th className="border-l border-slate-200 px-3 pb-2 text-right font-medium">
                M/c normal
              </th>
              <th className="px-3 pb-2 text-right font-medium">M/c OT</th>
              <th className="px-3 pb-2 text-right font-medium">pcs</th>
              <th
                className="border-l border-slate-200 px-3 pb-2 text-right font-medium"
                title="Lost time terencana: prepare + 5S"
              >
                Prep + 5S
              </th>
              <th
                className="px-3 pb-2 text-right font-medium"
                title="M/c normal × menit per M/c"
              >
                Jalan
              </th>
              <th
                className="px-3 pb-2 text-right font-medium"
                title="Menit kerja − prepare/5S − jalan"
              >
                Lost time
              </th>
              <th className="px-3 pb-2 text-right font-medium">OT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((h) => (
              <tr
                key={h.tanggal}
                className={h.status === "tidak" ? "bg-rose-50/40" : ""}
              >
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="font-semibold tabular-nums text-slate-900">
                    {tgl(h.tanggal)}
                  </span>{" "}
                  <span className="text-xs text-slate-400">
                    {HARI[dow(h.tanggal)]}
                  </span>
                  {!h.kerja && (
                    <span className="ml-1 text-[10px] font-semibold uppercase text-amber-700">
                      libur
                    </span>
                  )}
                </td>
                <td className="border-l border-slate-100 px-3 py-2 text-right tabular-nums text-slate-700">
                  {h.execMc ? n0(h.execMc) : "–"}
                  {h.diubah && (
                    <span
                      className="ml-0.5 text-[10px] text-amber-600"
                      title={`Plan diubah dari ${n0(h.planMc)} M/c`}
                    >
                      *
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-500">
                  {h.execPcs ? n0(h.execPcs) : "–"}
                </td>
                <td
                  className={`border-l border-slate-100 px-3 py-2 text-right font-semibold tabular-nums ${h.status === "tidak" ? "text-rose-700" : "text-slate-900"}`}
                >
                  {h.mcReg ? n0(h.mcReg) : "–"}
                </td>
                <td
                  className={`px-3 py-2 text-right tabular-nums ${h.mcOt ? "font-semibold text-amber-700" : "text-slate-300"}`}
                >
                  {h.mcOt ? n0(h.mcOt) : "–"}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                  {h.act ? n0(h.act) : "–"}
                </td>
                <td className="border-l border-slate-100 px-3 py-2 text-right tabular-nums text-slate-500">
                  {h.mnRencana ? n0(h.mnRencana) : "–"}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                  {h.mnJalan ? n0(h.mnJalan) : "–"}
                </td>
                <td
                  className={`px-3 py-2 text-right tabular-nums ${h.mnLoss ? "font-semibold text-rose-700" : "text-slate-300"}`}
                >
                  {h.mnLoss ? n0(h.mnLoss) : h.mnRencana ? "0" : "–"}
                </td>
                <td
                  className={`px-3 py-2 text-right tabular-nums ${h.mcOt ? "font-semibold text-amber-700" : "text-slate-300"}`}
                >
                  {h.mnOt ? n0(h.mnOt) : "–"}
                </td>
                <td className="border-l border-slate-100 px-3 py-2">
                  <Status
                    h={h}
                    L={L}
                    info={info.get(`${h.tanggal}|${L}`)}
                    canInput={canInput}
                  />
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td
                  colSpan={11}
                  className="px-3 py-8 text-center text-slate-400"
                >
                  Belum ada hari kerja.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">
        Target bila M/c jam normal ≥ plan M/c. Pcs = normal + OT. Menit jalan =
        M/c normal × menit per M/c. Lost time = menit kerja − prepare/5S − menit
        jalan. * = plan hari itu diubah. Tidak target: Other job (M/c dipakai
        pekerjaan lain) atau Masalah (wajib PDCA).
      </p>
    </div>
  );
}

export default async function BarelPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string; sd?: string; rk?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canInput = session.role === "leader" || session.role === "admin";
  const canPlan = canInput || session.role === "ppic";
  if (!supaReady())
    return (
      <AppShell session={session} active="barel">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const bulan =
    q.bulan && /^\d{4}-\d{2}$/.test(q.bulan)
      ? q.bulan
      : addDays(today, -1).slice(0, 7);
  const sdQ = q.sd && /^\d{4}-\d{2}-\d{2}$/.test(q.sd) ? q.sd : "";
  const d = await laporanBarel(bulan, sdQ, addDays(today, -1));
  const sd = d.sd;
  const K = d.lines.kakei.r;
  const info = d.info as Map<string, Info>;
  const rkLine: Line = q.rk === "jiki" ? "jiki" : "kakei";
  const qs = (o: Record<string, string>) =>
    `/barel?${new URLSearchParams({ bulan, ...(sdQ && { sd: sdQ }), rk: rkLine, ...o })}`;

  // KPI gabungan Kakeishiki + Jiki.
  const sumL = (f: (L: Line) => number) => LINES.reduce((a, L) => a + f(L), 0);
  const act = sumL((L) => d.lines[L].r.act);
  const planSd = sumL((L) => d.lines[L].r.execSd);
  const jamN = sumL(
    (L) => jamDariMc(d.lines[L].r.mcReg, d.lines[L].setting?.mc_per_jam) ?? 0,
  );
  const jamOt = sumL(
    (L) => jamDariMc(d.lines[L].r.mcOt, d.lines[L].setting?.mc_per_jam) ?? 0,
  );
  const jamPlan = sumL(
    (L) =>
      jamDariMc(d.lines[L].r.mcExecSd, d.lines[L].setting?.mc_per_jam) ?? 0,
  );
  const mnLoss = sumL((L) => d.lines[L].r.mnLoss);
  const tidakRows = LINES.flatMap((L) =>
    d.lines[L].hari
      .filter((h) => h.tanggal <= sd && h.status === "tidak")
      .map((h) => ({ h, s: info.get(`${h.tanggal}|${L}`)?.s ?? "sebab" })),
  );
  const lossOf = (f: (s: TidakStatus) => boolean) =>
    tidakRows
      .filter((x) => f(x.s))
      .reduce((a, x) => a + Math.max(0, x.h.execPcs - x.h.act), 0);
  const nMasalah = tidakRows.filter(
    (x) => x.s === "belum" || x.s === "open" || x.s === "close",
  ).length;
  const nOther = tidakRows.filter((x) => x.s === "other").length;
  const pdcaOpen = new Set(
    d.masalah.filter((m) => m.status === "open").map((m) => m.id),
  ).size;
  const belumPdca = tidakRows.filter((x) => x.s === "belum").length;

  // Rekap per part: actual saja (normal + OT), tanpa plan.
  const rekap = d.rekap
    .map((r) => ({ ...r, total: r.act.kakei + r.act.jiki }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);
  const sumR = (f: (r: (typeof rekap)[number]) => number) =>
    rekap.reduce((a, r) => a + f(r), 0);
  const dash = (v: number, cls = "") =>
    v ? (
      <span className={cls}>{n0(v)}</span>
    ) : (
      <span className="text-slate-300">–</span>
    );

  return (
    <AppShell session={session} active="barel">
      <div className="w-full px-4 pb-12 pt-6 lg:px-6">
        <BarelHeader
          active="dash"
          canInput={canInput}
          canPlan={canPlan}
          title="Dashboard Barrel"
          sub={`Data s/d ${tgl(sd)} · hari kerja ${K.hariKerjaSd} dari ${K.hariKerja} · diperbarui ${new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} WIB`}
          actions={
            <>
              <Stepper
                label={namaBulan(bulan)}
                prev={`/barel?bulan=${geserBulan(bulan, -1)}`}
                next={`/barel?bulan=${geserBulan(bulan, 1)}`}
              />
              <DownloadMenu
                compact
                secondary
                links={[
                  {
                    label: "Presentasi (PowerPoint)",
                    hint: "Lihat pratinjau slide dulu, lalu unduh",
                    href: `/barel/presentasi?bulan=${bulan}&sd=${sd}`,
                  },
                  {
                    label: "Laporan Barrel (Excel)",
                    hint: "Ringkasan + grafik, per hari, rekap type per hari, PDCA",
                    href: `/api/barel/laporan.xlsx?bulan=${bulan}&sd=${sd}`,
                  },
                  {
                    label: "Laporan Barrel (PDF)",
                    hint: "Untuk rapat atau dikirim ke WhatsApp",
                    href: `/api/barel/laporan.pdf?bulan=${bulan}&sd=${sd}`,
                  },
                  {
                    label: "Data harian (CSV)",
                    hint: "Per line per hari: plan, eksekusi, M/c, pcs, ach, status",
                    href: `/api/barel/laporan.csv?bulan=${bulan}&sd=${sd}`,
                  },
                ]}
              />
              {canInput && (
                <a
                  href="/barel/input"
                  className="btn-primary h-10 px-4 text-sm"
                >
                  + Input hari ini
                </a>
              )}
            </>
          }
        >
          {!d.adaSetting && (
            <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 ring-1 ring-amber-200">
              Plan bulan ini belum diisi
              {canPlan && (
                <a
                  className="ml-1 underline"
                  href={`/barel/plan?bulan=${bulan}`}
                >
                  isi plan
                </a>
              )}
            </span>
          )}
        </BarelHeader>

        <section className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi
            icon={ICO.box}
            title="Total produksi"
            badge={
              planSd
                ? { l: pct(act / planSd), c: achBadge(act / planSd) }
                : undefined
            }
            help="Pcs actual Kakeishiki + Jiki (jam normal + overtime) s/d tanggal data."
          >
            <div className="text-[28px] font-bold leading-none">
              <CountUp value={act} />{" "}
              <span className="text-sm font-semibold text-slate-500">pcs</span>
            </div>
            <Bar v={planSd ? act / planSd : null} />
            <div className="text-xs text-slate-500">
              dari plan s/d <b className="text-slate-700">{n0(planSd)}</b> pcs
            </div>
          </Kpi>
          <Kpi
            delay={70}
            icon={ICO.clock}
            title="Jam kerja"
            tone="blue"
            help="Jam jalan = M/c × menit per M/c. Lost time tak terencana = menit kerja − prepare/5S − menit jalan."
          >
            <div className="text-[28px] font-bold leading-none">
              <CountUp value={jamN} decimals={1} />{" "}
              <span className="text-sm font-semibold text-slate-500">
                jam normal
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="anim-bar h-full rounded-full bg-teal-600"
                style={{
                  width: `${Math.min(100, jamPlan ? (jamN / jamPlan) * 100 : 0)}%`,
                }}
              />
            </div>
            <div className="text-xs text-slate-500">
              Plan {jamF(jamPlan)} jam ·{" "}
              <b className={jamOt ? "text-orange-600" : ""}>
                OT {jamF(jamOt)} jam
              </b>{" "}
              ·{" "}
              <b className={mnLoss ? "text-brand-700" : "text-teal-700"}>
                Lost time {n0(mnLoss)} mnt
              </b>
            </div>
          </Kpi>
          <Kpi
            delay={140}
            icon={ICO.alert}
            title="Hari tidak target"
            tone="rose"
            alert={tidakRows.length > 0}
            help="Hari kerja dengan M/c jam normal di bawah plan, dipisah sebabnya. Loss = plan pcs − actual pcs hari itu."
          >
            <div className="text-[28px] font-bold leading-none">
              <CountUp value={tidakRows.length} />{" "}
              <span className="text-sm font-semibold text-slate-500">hari</span>
            </div>
            <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-rose-50 px-2 py-1.5 text-rose-800">
                <b>{nMasalah}</b> masalah
                <div className="tabular-nums text-rose-700/80">
                  loss{" "}
                  {n0(
                    lossOf(
                      (s) => s === "belum" || s === "open" || s === "close",
                    ),
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-amber-50 px-2 py-1.5 text-amber-900">
                <b>{nOther}</b> other job
                <div className="tabular-nums text-amber-800/80">
                  loss {n0(lossOf((s) => s === "other"))}
                </div>
              </div>
            </div>
            {tidakRows.length - nMasalah - nOther > 0 && (
              <div className="text-xs font-semibold text-brand-700">
                {tidakRows.length - nMasalah - nOther} hari sebab belum diisi
              </div>
            )}
          </Kpi>
          <Kpi
            delay={210}
            icon={ICO.check}
            title="PDCA"
            tone="amber"
            badge={
              !pdcaOpen && !belumPdca
                ? {
                    l: "Clear",
                    c: "bg-emerald-50 text-emerald-700 ring-emerald-200",
                  }
                : belumPdca
                  ? {
                      l: `${belumPdca} belum PDCA`,
                      c: "bg-rose-50 text-rose-700 ring-rose-200",
                    }
                  : undefined
            }
            help="Masalah Barrel yang masih Open, dan hari masalah yang belum dibuat PDCA-nya."
          >
            <div className="text-[28px] font-bold leading-none">
              <CountUp value={pdcaOpen} />{" "}
              <span className="text-sm font-semibold text-slate-500">Open</span>
            </div>
            <div
              className={`text-xs ${belumPdca ? "font-semibold text-rose-700" : "text-slate-500"}`}
            >
              {belumPdca
                ? `${belumPdca} hari masalah belum dibuat PDCA`
                : "Semua hari masalah sudah ada PDCA"}
            </div>
            <a
              href="/barel/pdca"
              className="mt-auto text-xs font-semibold text-brand-600 hover:underline"
            >
              Buka PDCA →
            </a>
          </Kpi>
        </section>

        <div className="grid grid-cols-1 gap-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {LINES.map((L) => (
              <LineCard
                key={L}
                L={L}
                r={d.lines[L].r}
                hari={d.lines[L].hari}
                sd={sd}
                mcPerJam={d.lines[L].setting?.mc_per_jam}
                lossHari={d.lines[L].setting?.loss_terencana ?? null}
                info={info}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {LINES.map((L) => (
              <GrafikBarel key={L} L={L} hari={d.lines[L].hari} sd={sd} />
            ))}
          </div>

          <BarelTabs
            title="Rincian harian & rekap part"
            sub="Pilih tab untuk melihat per hari Kakeishiki, Jiki, rekap type per hari, atau total per part bulan ini."
            awal={q.rk ? "type" : undefined}
            tabs={[
              ...LINES.map((L) => ({
                key: L,
                label: `${LINE_LABEL[L]} per hari`,
                node: (
                  <TabelHarian
                    L={L}
                    hari={d.lines[L].hari}
                    sd={sd}
                    mcPerJam={d.lines[L].setting?.mc_per_jam}
                    info={info}
                    canInput={canInput}
                  />
                ),
              })),
              {
                key: "type",
                label: "Rekap type",
                node: (
                  <RekapHariType
                    bare
                    L={rkLine}
                    rows={d.rekapHari[rkLine]}
                    hari={d.lines[rkLine].hari}
                    sd={sd}
                    hrefLine={(l) => `${qs({ rk: l })}#rincian`}
                  />
                ),
              },
              {
                key: "part",
                label: "Rekap per part",
                node: (
                  <div>
                    <div className="flex items-center justify-between bg-slate-50/70 px-5 py-2.5">
                      <span className="text-sm font-semibold text-slate-700">
                        Rekap per part (bulan ini)
                      </span>
                      <span className="text-xs text-slate-500">
                        Actual pcs s/d {tgl(sd)}, tanpa plan
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-sm">
                        <thead>
                          <tr className="border-t border-slate-200 bg-slate-50 text-xs text-slate-500">
                            <th
                              className="px-4 pb-1 pt-2.5 text-left font-medium"
                              rowSpan={2}
                            >
                              Part
                            </th>
                            {LINES.map((L) => (
                              <th
                                key={L}
                                colSpan={2}
                                className="border-l border-slate-200 px-3 pb-1 pt-2.5 text-center font-medium"
                              >
                                {LINE_LABEL[L]}
                              </th>
                            ))}
                            <th
                              className="border-l border-slate-200 px-4 pb-1 pt-2.5 text-right font-medium"
                              rowSpan={2}
                            >
                              Total pcs
                            </th>
                          </tr>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                            {LINES.map((L) => [
                              <th
                                key={`${L}n`}
                                className="border-l border-slate-200 px-3 pb-2 text-right font-medium"
                              >
                                Normal
                              </th>,
                              <th
                                key={`${L}o`}
                                className="px-3 pb-2 text-right font-medium"
                              >
                                OT
                              </th>,
                            ])}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rekap.map((r) => (
                            <tr key={r.t.id} className="hover:bg-slate-50">
                              <td className="whitespace-nowrap px-4 py-2 font-medium text-slate-900">
                                {r.t.type}{" "}
                                <span className="text-xs font-normal text-slate-400">
                                  {r.t.d}
                                </span>
                              </td>
                              {LINES.map((L) => [
                                <td
                                  key={`${L}n`}
                                  className="border-l border-slate-100 px-3 py-2 text-right tabular-nums text-slate-700"
                                >
                                  {dash(r.reg[L])}
                                </td>,
                                <td
                                  key={`${L}o`}
                                  className="px-3 py-2 text-right tabular-nums"
                                >
                                  {dash(r.ot[L], "text-amber-700")}
                                </td>,
                              ])}
                              <td className="border-l border-slate-100 px-4 py-2 text-right font-semibold tabular-nums text-slate-900">
                                {n0(r.total)}
                              </td>
                            </tr>
                          ))}
                          {!rekap.length && (
                            <tr>
                              <td
                                colSpan={6}
                                className="px-4 py-8 text-center text-slate-400"
                              >
                                Belum ada hasil bulan ini.
                              </td>
                            </tr>
                          )}
                        </tbody>
                        {rekap.length > 0 && (
                          <tfoot>
                            <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                              <td className="px-4 py-2.5">Total</td>
                              {LINES.map((L) => [
                                <td
                                  key={`${L}n`}
                                  className="border-l border-slate-200 px-3 py-2.5 text-right tabular-nums"
                                >
                                  {dash(sumR((r) => r.reg[L]))}
                                </td>,
                                <td
                                  key={`${L}o`}
                                  className="px-3 py-2.5 text-right tabular-nums"
                                >
                                  {dash(
                                    sumR((r) => r.ot[L]),
                                    "text-amber-700",
                                  )}
                                </td>,
                              ])}
                              <td className="border-l border-slate-200 px-4 py-2.5 text-right tabular-nums">
                                {n0(sumR((r) => r.total))}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </div>
    </AppShell>
  );
}
