import Link from "next/link";
import { n0, Panel } from "@/components/press/ui";
import { ICO, Kpi, KpiAngka } from "@/components/press/PressDash";
import { SECTION_INDUK } from "@/lib/planInduk";
import type { planSection } from "@/lib/planSection";

type D = Awaited<ReturnType<typeof planSection>>;
const th = "px-3 py-2.5 text-right";
const td = "px-3 py-2.5 text-right tabular-nums";
const n1 = (v: number) => v.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const nama = (k: string) => SECTION_INDUK.find((x) => x.k === k)?.nama ?? k;
const tgl = (s: string | null | undefined) => (s ? s.slice(0, 10).split("-").reverse().join("/") : "-");

function Tabel({ head, children, foot }: { head: React.ReactNode; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{head}</thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
        {foot && <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">{foot}</tfoot>}
      </table>
    </div>
  );
}

/** Plan satu section dari Monthly Production Plan PPIC (hanya lihat). */
export default function PlanSectionView({ d, modul, bulan, canPpic }: { d: D; modul: "press" | "molding" | "barel" | "qa"; bulan: string; canPpic: boolean }) {
  const total = d.blok.reduce((a, b) => a + b.total, 0);
  if (!total)
    return (
      <div className="card p-8 text-center">
        <div className="text-base font-semibold text-slate-900">Plan bulan ini belum ada</div>
        <p className="mt-1 text-sm text-slate-500">PPIC belum mengisi Monthly Production Plan untuk bulan ini.</p>
        {canPpic && (
          <Link href={`/ppic/induk?bulan=${bulan}`} className="btn-primary mt-4 inline-flex">
            Isi Monthly Production Plan →
          </Link>
        )}
      </div>
    );
  const sumber = `Monthly Production Plan PPIC${d.info?.update_tgl ? ` · Up date ${tgl(d.info.update_tgl)}` : ""}${d.info?.pic ? ` · PIC ${d.info.pic}` : ""}`;
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {"barel" in d && d.barel ? (
          <>
            <Kpi icon={ICO.box} title="Plan bulan ini" help="Monthly Production Plan Barrel (pcs) dikonversi ke tsubo memakai standar pcs/tsubo tiap type." badge={{ t: `${n0(total)} pcs`, tone: "muted" }}>
              <KpiAngka value={Math.round(d.barel.tsubo)} unit="tsubo" />
            </Kpi>
            <Kpi icon={ICO.stock} title="Plan per hari kerja" tone="blue" help={`Tsubo sebulan ÷ ${d.hk} hari kerja.`} badge={{ t: `${d.hk} hari kerja`, tone: "muted" }}>
              <KpiAngka value={Math.round(d.barel.tsuboHari)} unit="tsubo / hari" />
            </Kpi>
            <Kpi icon={ICO.alert} title="Kapasitas line" tone={d.barel.kapBulan >= d.barel.tsubo ? "violet" : "rose"} help={`Kakeishiki ${d.barel.kakei} + Jiki ${d.barel.jiki} M/c per hari × ${d.hk} hari kerja.`} badge={{ t: d.barel.kapBulan >= d.barel.tsubo ? "Cukup" : "Kurang", tone: d.barel.kapBulan >= d.barel.tsubo ? "ok" : "bad" }}>
              <KpiAngka value={d.barel.kapBulan} unit="tsubo / bulan" />
            </Kpi>
          </>
        ) : (
          <>
            <Kpi icon={ICO.box} title="Plan bulan ini" help="Total Monthly Production Plan PPIC untuk section ini.">
              <KpiAngka value={total} unit="pcs" />
            </Kpi>
            <Kpi icon={ICO.stock} title="Plan per hari kerja" tone="blue" help={`Plan sebulan ÷ ${d.hk} hari kerja (Senin–Jumat).`} badge={{ t: `${d.hk} hari kerja`, tone: "muted" }}>
              <KpiAngka value={Math.round(total / (d.hk || 1))} unit="pcs / hari" />
            </Kpi>
            {"press" in d && d.press ? (
              <Kpi icon={ICO.alert} title="Kapasitas MC sebulan" tone={d.press.kapBulan >= total ? "violet" : "rose"} help="Kapasitas 100% semua MC × hari kerja. Target harian tiap MC = kapasitasnya." badge={{ t: d.press.kapBulan >= total ? "Cukup" : "Kurang", tone: d.press.kapBulan >= total ? "ok" : "bad" }}>
                <KpiAngka value={d.press.kapBulan} unit="pcs" />
              </Kpi>
            ) : (
              <Kpi icon={ICO.alert} title="Jumlah type" tone="violet" help="Type yang punya plan bulan ini.">
                <KpiAngka value={d.blok.reduce((a, b) => a + b.baris.length, 0)} unit="type" />
              </Kpi>
            )}
          </>
        )}
      </section>

      {d.blok
        .filter((b) => b.total > 0)
        .map((b) => (
          <Panel key={b.section} title={modul === "qa" ? nama(b.section) : `Plan per type · ${nama(b.section)}`} sub={[sumber, ...b.kelompok.map((k) => `${k.nama} ${n0(k.qty)}`)].join(" · ")} right={<span className="text-sm font-semibold tabular-nums text-slate-900">{n0(b.total)} pcs</span>} pad={false}>
            <Tabel
              head={
                <tr>
                  <th className="px-5 py-2.5 text-left">Type</th>
                  <th className="px-3 py-2.5 text-left">D</th>
                  <th className={th}>Plan (pcs)</th>
                  {modul === "barel" ? (
                    <>
                      <th className={th}>pcs / tsubo</th>
                      <th className={th}>Plan (tsubo)</th>
                      <th className={`${th} pr-5`}>tsubo / hari</th>
                    </>
                  ) : modul === "molding" ? (
                    <>
                      <th className={th}>pcs / hari</th>
                      <th className={`${th} pr-5`}>Kapasitas / hari</th>
                    </>
                  ) : (
                    <th className={`${th} pr-5`}>pcs / hari</th>
                  )}
                </tr>
              }
              foot={
                modul === "barel" && "barel" in d && d.barel ? (
                  <tr>
                    <td className="px-5 py-2.5" colSpan={2}>Total</td>
                    <td className={td}>{n0(b.total)}</td>
                    <td className={td}></td>
                    <td className={td}>{n0(Math.round(d.barel.tsubo))}</td>
                    <td className={`${td} pr-5`}>{n1(d.barel.tsuboHari)}</td>
                  </tr>
                ) : undefined
              }
            >
              {b.baris.map((r) => (
                <tr key={`${r.part}|${r.d}|${r.kelompok}`} className="hover:bg-slate-50/70">
                  <td className="px-5 py-2.5 font-semibold text-slate-900">{r.part}</td>
                  <td className="px-3 py-2.5 text-slate-600">{r.d || "–"}</td>
                  <td className={td}>{n0(r.qty)}</td>
                  {modul === "barel" ? (
                    <>
                      <td className={td}>{r.qtyTsubo ? n0(r.qtyTsubo) : <span className="text-rose-600">belum ada</span>}</td>
                      <td className={`${td} font-semibold text-slate-900`}>{r.tsubo != null ? n1(r.tsubo) : "–"}</td>
                      <td className={`${td} pr-5`}>{r.tsubo != null && d.hk ? n1(r.tsubo / d.hk) : "–"}</td>
                    </>
                  ) : modul === "molding" ? (
                    <>
                      <td className={td}>{n0(Math.round(r.perHari))}</td>
                      <td className={`${td} pr-5`}>{r.kapHari ? n0(Math.round(r.kapHari)) : <span className="text-slate-400">–</span>}</td>
                    </>
                  ) : (
                    <td className={`${td} pr-5`}>{n0(Math.round(r.perHari))}</td>
                  )}
                </tr>
              ))}
            </Tabel>
          </Panel>
        ))}
      {"barel" in d && d.barel && d.barel.tanpaQty.length > 0 && <p className="text-sm text-rose-700">Belum ada standar pcs/tsubo: {d.barel.tanpaQty.join(", ")}. Tambahkan di PPIC › Kapasitas Harian › Barrel.</p>}
    </div>
  );
}
