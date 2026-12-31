import Link from "next/link";
import type { PvaSection, StatusPva } from "@/lib/ppic/aktual";

const n0 = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "–"
    : Math.round(v).toLocaleString("id-ID");
const pc = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v)
    ? "–"
    : `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const tg = (d: string | null) =>
  d ? `${Number(d.slice(8))}/${Number(d.slice(5, 7))}` : "–";

export const PVA_STATUS: Record<StatusPva, { t: string; c: string }> = {
  tercapai: {
    t: "Tercapai",
    c: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  dekat: { t: "Mendekati", c: "bg-amber-50 text-amber-800 ring-amber-200" },
  tertinggal: { t: "Tertinggal", c: "bg-rose-50 text-rose-700 ring-rose-200" },
  belumData: {
    t: "Belum ada data",
    c: "bg-slate-100 text-slate-600 ring-slate-200",
  },
  tanpaPlan: {
    t: "Tidak ada plan",
    c: "bg-slate-100 text-slate-500 ring-slate-200",
  },
  tanpaModul: {
    t: "Belum ada modul",
    c: "bg-slate-100 text-slate-500 ring-slate-200",
  },
  error: {
    t: "Data tidak terbaca",
    c: "bg-rose-50 text-rose-700 ring-rose-200",
  },
};

/** Monthly Production Plan vs Actual per section. Angka dari planVsActual() = angka di dashboard tiap section. */
export default function PvaTabel({
  rows,
  link = true,
  ringkas = false,
}: {
  rows: PvaSection[];
  link?: boolean;
  ringkas?: boolean;
}) {
  const tampil = rows.filter((r) => r.induk > 0 || r.actual != null);
  if (!tampil.length)
    return (
      <div className="px-5 py-10 text-center text-sm text-slate-500">
        Monthly Production Plan bulan ini belum diisi.
      </div>
    );
  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full min-w-[900px] text-sm print:min-w-0 print:text-[10px]">
        <thead>
          <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <th className="px-5 py-2.5 print:px-1.5 print:py-1">Section</th>
            <th className="px-3 py-2.5 print:px-1.5 print:py-1 text-right">
              Monthly Production Plan
            </th>
            <th className="px-3 py-2.5 print:px-1.5 print:py-1 text-right">
              Data s/d
            </th>
            <th className="px-3 py-2.5 print:px-1.5 print:py-1 text-right">
              Plan s/d
            </th>
            <th className="px-3 py-2.5 print:px-1.5 print:py-1 text-right">
              Actual s/d
            </th>
            <th className="w-40 print:w-auto px-3 py-2.5 print:px-1.5 print:py-1">
              Ach. s/d
            </th>
            <th className="px-3 py-2.5 print:px-1.5 print:py-1 text-right">
              Gap s/d
            </th>
            {!ringkas && (
              <th className="px-3 py-2.5 print:px-1.5 print:py-1 text-right">
                Sisa ke Induk
              </th>
            )}
            {!ringkas && (
              <th className="px-3 py-2.5 print:px-1.5 print:py-1 text-right">
                Perlu / hari
              </th>
            )}
            <th className="px-3 py-2.5 print:px-1.5 print:py-1">Status</th>
          </tr>
        </thead>
        <tbody>
          {tampil.map((r) => {
            const st = PVA_STATUS[r.status];
            const redup = r.status === "tanpaModul" || r.status === "tanpaPlan";
            const bar = r.achSd == null ? 0 : Math.min(1, r.achSd);
            const warna =
              r.status === "tercapai"
                ? "bg-emerald-500"
                : r.status === "dekat"
                  ? "bg-amber-400"
                  : "bg-rose-500";
            return (
              <tr
                key={r.section}
                className={`border-t border-slate-100 ${redup ? "text-slate-400" : "hover:bg-slate-50/70"}`}
              >
                <td className="px-5 py-3 print:px-1.5 print:py-1">
                  {link && r.href ? (
                    <Link
                      href={r.href}
                      className="font-semibold text-slate-900 hover:text-brand-700 hover:underline"
                    >
                      {r.nama}
                    </Link>
                  ) : (
                    <span
                      className={`font-semibold ${redup ? "" : "text-slate-900"}`}
                    >
                      {r.nama}
                    </span>
                  )}
                  {r.catatan && (
                    <div className="text-xs text-amber-700 print:text-[9px]">
                      {r.catatan}
                    </div>
                  )}
                </td>
                <td className="px-3 py-3 print:px-1.5 print:py-1 text-right tabular-nums text-slate-600">
                  {r.induk ? n0(r.induk) : "–"}
                </td>
                <td className="px-3 py-3 print:px-1.5 print:py-1 text-right tabular-nums text-slate-500">
                  {tg(r.sd)}
                </td>
                <td className="px-3 py-3 print:px-1.5 print:py-1 text-right tabular-nums text-slate-600">
                  {n0(r.planSd)}
                </td>
                <td className="px-3 py-3 print:px-1.5 print:py-1 text-right font-semibold tabular-nums text-slate-900">
                  {n0(r.actual)}
                </td>
                <td className="px-3 py-3 print:px-1.5 print:py-1">
                  <div className="flex items-center gap-2">
                    <span className="w-12 print:w-auto text-right font-semibold tabular-nums">
                      {pc(r.achSd)}
                    </span>
                    {r.achSd != null && (
                      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 print:hidden">
                        <span
                          className={`anim-bar block h-full rounded-full ${warna}`}
                          style={{ width: `${bar * 100}%` }}
                        />
                      </span>
                    )}
                  </div>
                </td>
                <td
                  className={`px-3 py-3 print:px-1.5 print:py-1 text-right tabular-nums ${r.gapSd != null && r.gapSd > 0 ? "font-semibold text-rose-700" : "text-slate-600"}`}
                >
                  {r.gapSd == null
                    ? "–"
                    : r.gapSd > 0
                      ? `-${n0(r.gapSd)}`
                      : `+${n0(-r.gapSd)}`}
                </td>
                {!ringkas && (
                  <td className="px-3 py-3 print:px-1.5 print:py-1 text-right tabular-nums text-slate-600">
                    {n0(r.sisa)}
                  </td>
                )}
                {!ringkas && (
                  <td className="px-3 py-3 print:px-1.5 print:py-1 text-right tabular-nums text-slate-600">
                    {r.perluPerHari ? `${n0(r.perluPerHari)}` : "–"}
                  </td>
                )}
                <td className="px-3 py-3 print:px-1.5 print:py-1">
                  <span
                    className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs print:px-1.5 print:text-[9px] font-semibold ring-1 ${st.c}`}
                  >
                    {st.t}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
