import { n0, nK } from "@/components/press/ui";
import { dow, LINE_LABEL, LINES, type HariLine, type Line, type RekapHariType as Row } from "@/lib/barel/logic";

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
/** Angka ringkas di sel matriks: 1.465.200 -> 1.465 rb. */
const rb = nK;

/** Matriks type × tanggal (pcs normal + OT) untuk satu line, dengan tab Kakeishiki / Jiki. */
export default function RekapHariType({ L, rows, hari, sd, hrefLine, bare }: { L: Line; rows: Row[]; hari: HariLine[]; sd: string; hrefLine: (l: Line) => string; bare?: boolean }) {
  const days = hari.filter((h) => h.tanggal <= sd && (h.kerja || h.mcReg + h.mcOt > 0));
  const max = Math.max(1, ...rows.flatMap((r) => days.map((d) => r.hari[d.tanggal]?.pcs ?? 0)));
  const shade = (v: number) => {
    if (!v) return undefined;
    const a = 0.06 + 0.32 * (v / max);
    return { backgroundColor: `rgba(155, 27, 31, ${a.toFixed(3)})` };
  };
  const tot = rows.reduce((a, r) => a + r.pcs, 0);
  return (
    <section id={bare ? undefined : "rekap-hari"} className={bare ? "" : "card anim-in overflow-hidden"}>
      <div className="flex flex-wrap items-center gap-3 px-5 pb-3 pt-4">
        <div className="mr-auto">
          <h2 className="text-base font-bold text-slate-900">Rekap type per hari</h2>
          <p className="text-xs text-slate-500">Pcs per type per tanggal (normal + OT), K = ribu pcs (24K = 24.000 pcs). Warna makin tua = makin banyak.</p>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200">
          {LINES.map((l) => (
            <a
              key={l}
              href={hrefLine(l)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${l === L ? "bg-white text-brand-700 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-900"}`}
            >
              {LINE_LABEL[l]}
            </a>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-500">
              <th className="sticky left-0 z-10 border-y border-r border-slate-200 bg-slate-50 px-4 py-2 text-left font-semibold">Type</th>
              {days.map((d) => (
                <th key={d.tanggal} className={`min-w-[52px] border-y border-slate-200 px-1.5 py-1.5 text-center font-medium ${d.kerja ? "" : "bg-amber-50/70"}`}>
                  <div className="text-[13px] font-semibold tabular-nums text-slate-800">{Number(d.tanggal.slice(8))}</div>
                  <div className="text-[10px] text-slate-400">{HARI[dow(d.tanggal)]}</div>
                </th>
              ))}
              <th className="border-y border-l border-slate-200 px-3 py-2 text-right font-semibold">Total pcs</th>
              <th className="border-y border-slate-200 px-3 py-2 text-right font-semibold">Porsi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="group">
                <td className="sticky left-0 z-10 whitespace-nowrap border-b border-r border-slate-100 bg-white px-4 py-1.5 font-semibold text-slate-900 group-hover:bg-slate-50">
                  {r.nama} <span className="font-normal text-slate-400">{r.d}</span>
                </td>
                {days.map((d) => {
                  const x = r.hari[d.tanggal];
                  return (
                    <td
                      key={d.tanggal}
                      className="border-b border-white px-1 py-1.5 text-center tabular-nums text-slate-800"
                      style={shade(x?.pcs ?? 0)}
                      title={x ? `${r.nama} ${r.d} · ${d.tanggal.slice(8)}/${d.tanggal.slice(5, 7)}\nNormal ${n0(x.reg)} pcs\nOT ${n0(x.ot)} pcs\n${n0(x.mc)} M/c` : undefined}
                    >
                      {x?.pcs ? rb(x.pcs) : <span className="text-slate-200">·</span>}
                      {x?.ot ? <span className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle" title="ada OT" /> : null}
                    </td>
                  );
                })}
                <td className="border-b border-l border-slate-100 px-3 py-1.5 text-right font-semibold tabular-nums text-slate-900">{n0(r.pcs)}</td>
                <td className="border-b border-slate-100 px-3 py-1.5 text-right tabular-nums text-slate-500">{tot ? `${((r.pcs / tot) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%` : "–"}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={days.length + 3} className="px-4 py-8 text-center text-slate-400">
                  Belum ada hasil {LINE_LABEL[L]} bulan ini.
                </td>
              </tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="sticky left-0 z-10 border-r border-t-2 border-slate-200 bg-slate-50 px-4 py-2">Total / hari</td>
                {days.map((d) => (
                  <td key={d.tanggal} className="border-t-2 border-slate-200 px-1 py-2 text-center tabular-nums">
                    {d.act ? rb(d.act) : "–"}
                  </td>
                ))}
                <td className="border-l border-t-2 border-slate-200 px-3 py-2 text-right tabular-nums">{n0(tot)}</td>
                <td className="border-t-2 border-slate-200 px-3 py-2 text-right text-slate-500">100%</td>
              </tr>
              <tr className="bg-slate-50 text-slate-500">
                <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-4 pb-2 text-[11px] font-medium">Plan / hari</td>
                {days.map((d) => (
                  <td key={d.tanggal} className={`px-1 pb-2 text-center text-[11px] tabular-nums ${d.status === "tidak" ? "font-semibold text-rose-600" : ""}`}>
                    {d.execPcs ? rb(d.execPcs) : "–"}
                  </td>
                ))}
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">
        <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle" /> = ada overtime. Arahkan mouse ke sel untuk melihat pcs normal, OT dan M/c. Plan merah = hari tidak target.
      </p>
    </section>
  );
}
