import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import PdcaFilter, { type FilterDef } from "@/components/press/PdcaFilter";
import { Pdca, PrioBadge, StatusBadge } from "@/components/press/pdcaUi";
import { geserBulan, n0, n1, namaBulan, nShort, Panel, PressHeader } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, dashboard, dt } from "@/lib/press/data";
import { daysOfMonth, KATEGORI_4M } from "@/lib/press/logic";
import { daftarMasalah } from "@/lib/press/pdca";
import { ddmmyyyy, langkah, PRIORITAS, tahap, targetAkhir, terlambat, type Tahap } from "@/lib/press/pdca-logic";

export const metadata = { title: "Press: Masalah & PDCA · PPCIMS" };
export const dynamic = "force-dynamic";

const TAHAPS: Tahap[] = ["Draft", "Analisa", "Plan", "Do", "Check", "Act", "Menunggu Close"];
type Q = { mc?: string; m4?: string; section?: string; pic?: string; status?: string; prio?: string; periode?: string };

export default async function PdcaPage({ searchParams }: { searchParams: Promise<Q> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = session.role === "leader" || session.role === "admin";
  if (!supaReady())
    return (
      <AppShell session={session} active="press-pdca">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const periode = q.periode && /^\d{4}-\d{2}$/.test(q.periode) ? q.periode : "";
  const bulanLoss = periode || addDays(today, -1).slice(0, 7);
  const days = daysOfMonth(bulanLoss);
  const kemarin = addDays(today, -1);
  const sd = kemarin < days[0] ? days[0] : kemarin > days.at(-1)! ? days.at(-1)! : kemarin;
  const [semua, mesin, dash] = await Promise.all([daftarMasalah(), daftarMesin(), dashboard(bulanLoss, sd)]);
  const kode = new Map(mesin.map((m) => [m.id, m.kode]));

  const rows = semua.map((m) => {
    const t = tahap(m, m.tindakan);
    const target = targetAkhir(m, m.tindakan);
    const over = terlambat({ ...m, target_selesai: target }, today, m.tindakan);
    return { m, t, target, over, closed: m.status === "close", l: langkah(m, m.tindakan) };
  });

  const open = rows.filter((r) => !r.closed);
  const overdue = rows.filter((r) => r.over);
  const closeBulan = rows.filter((r) => r.closed && r.m.ditutup_pada?.slice(0, 7) === today.slice(0, 7));

  const list = rows
    .filter((r) => !q.mc || String(r.m.mesin_id ?? "") === q.mc)
    .filter((r) => !q.m4 || r.m.kategori_4m === q.m4)
    .filter((r) => !q.section || r.m.proses === q.section)
    .filter((r) => !q.pic || (r.m.pic ?? "") === q.pic || r.m.tindakan.some((t) => t.pic === q.pic))
    .filter((r) => !q.prio || r.m.prioritas === q.prio)
    .filter((r) => !periode || r.m.tanggal_mulai.startsWith(periode))
    .filter((r) => {
      const s = q.status ?? "";
      if (!s) return true;
      if (s === "open") return !r.closed;
      if (s === "overdue") return r.over;
      if (s === "closed") return r.closed;
      return r.t === s;
    })
    .sort((a, b) => Number(a.closed) - Number(b.closed) || Number(b.over) - Number(a.over) || PRIORITAS.indexOf(a.m.prioritas) - PRIORITAS.indexOf(b.m.prioritas) || (a.target ?? "9").localeCompare(b.target ?? "9") || b.m.id - a.m.id);

  // MC loss di bulan itu yang belum punya PDCA (masalah yang mulai di bulan itu untuk MC tsb).
  const jam = Number(dash.proses.jam_normal) || 8;
  const adaPdca = new Set(semua.filter((m) => m.tanggal_mulai.startsWith(bulanLoss) && m.mesin_id).map((m) => m.mesin_id));
  const perlu = dash.rows
    .filter((r) => r.status === "loss" && !adaPdca.has(r.mesin.id))
    .map((r) => {
      const lossHari = r.hari.filter((h) => h.status === "loss" && h.actual != null);
      const H = new Map(dash.hasil.filter((h) => h.mesin_id === r.mesin.id).map((h) => [h.tanggal, h]));
      const down = lossHari.reduce((a, h) => a + (dt(jam, H.get(h.tanggal)?.jam_jalan) ?? 0), 0);
      return { r, loss: lossHari.reduce((a, h) => a + (h.plan - h.actual!), 0), down, frek: lossHari.length };
    })
    .sort((a, b) => b.loss - a.loss);

  const pics = [...new Set(semua.flatMap((m) => [m.pic, ...m.tindakan.map((t) => t.pic)]).filter((x): x is string => !!x))].sort();
  const bulanOpt = [...new Set([...semua.map((m) => m.tanggal_mulai.slice(0, 7)), today.slice(0, 7), geserBulan(today.slice(0, 7), -1)])].sort().reverse();
  const defs: FilterDef[] = [
    { key: "status", label: "Status", opts: [{ v: "", l: "Semua" }, { v: "open", l: "Open" }, { v: "overdue", l: "Overdue" }, { v: "closed", l: "Closed" }, ...TAHAPS.map((t) => ({ v: t, l: `Tahap ${t}` }))] },
    { key: "prio", label: "Prioritas", opts: [{ v: "", l: "Semua" }, ...PRIORITAS.map((p) => ({ v: p, l: p }))] },
    { key: "mc", label: "MC", opts: [{ v: "", l: "Semua MC" }, ...mesin.map((m) => ({ v: String(m.id), l: m.kode }))] },
    { key: "m4", label: "Kategori 4M", opts: [{ v: "", l: "Semua" }, ...KATEGORI_4M.map((k) => ({ v: k, l: k }))] },
    { key: "section", label: "Section", opts: [{ v: "", l: "Semua" }, { v: "press", l: "Press" }] },
    { key: "pic", label: "PIC", opts: [{ v: "", l: "Semua PIC" }, ...pics.map((p) => ({ v: p, l: p }))] },
    { key: "periode", label: "Periode", opts: [{ v: "", l: "Semua bulan" }, ...bulanOpt.map((b) => ({ v: b, l: namaBulan(b) }))] },
  ];
  const href = (k: string, v: string) => `/press/pdca?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, x]) => x)), [k]: v }).toString()}`;

  return (
    <AppShell session={session} active="press-pdca">
      <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 lg:px-8">
        <PressHeader active="pdca" canInput={canEdit} title="Masalah & PDCA" sub="Masalah penyebab loss / downtime dianalisa dengan 5 Why sampai root cause, lalu diperbaiki dengan Plan–Do–Check–Act sampai Closed.">
          {canEdit && (
            <a href="/press/pdca/baru" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
              + Masalah baru
            </a>
          )}
        </PressHeader>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi t="Total Open" v={open.length} s="belum Closed" c="text-amber-700" href={href("status", "open")} />
          <Kpi t="Overdue" v={overdue.length} s="lewat target penyelesaian" c={overdue.length ? "text-rose-600" : "text-slate-900"} href={href("status", "overdue")} tone={overdue.length ? "rose" : undefined} />
          <Kpi t="Closed bulan ini" v={closeBulan.length} s={namaBulan(today.slice(0, 7))} c="text-emerald-700" href={href("status", "closed")} />
          <Kpi t="MC loss tanpa PDCA" v={perlu.length} s={namaBulan(bulanLoss)} c={perlu.length ? "text-orange-600" : "text-slate-900"} href="#perlu" />
        </div>

        <Panel className="mt-5" pad={false}>
          <div className="border-b border-slate-100 px-5 py-4">
            <Suspense>
              <PdcaFilter defs={defs} />
            </Suspense>
          </div>
          <div className="flex items-center justify-between px-5 py-2.5 text-xs text-slate-500">
            <span>
              {list.length} dari {rows.length} masalah
            </span>
            <span className="hidden sm:inline">Urut: Overdue → Prioritas → Target terdekat</span>
          </div>
          {list.length === 0 ? (
            <p className="px-5 pb-8 pt-2 text-sm text-slate-500">Tidak ada masalah untuk filter ini.</p>
          ) : (
            <>
              {/* Desktop: tabel */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-slate-100 bg-slate-50/70 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <th className="py-2 pl-5 pr-2">No.</th>
                      <th className="px-2">MC / 4M</th>
                      <th className="px-2">Masalah & root cause</th>
                      <th className="px-2">PIC</th>
                      <th className="px-2">Target</th>
                      <th className="px-2">Status PDCA</th>
                      <th className="py-2 pl-2 pr-5 text-right">Loss pcs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map(({ m, t, target, over, closed, l }) => (
                      <tr key={m.id} className={`border-b border-slate-100 align-top transition hover:bg-slate-50 ${over ? "bg-rose-50/40" : ""}`}>
                        <td className="py-3 pl-5 pr-2">
                          <a href={`/press/pdca/${m.id}`} className="font-semibold tabular-nums text-slate-900 hover:text-brand-700">
                            #{m.id}
                          </a>
                          <div className="mt-1">
                            <PrioBadge p={m.prioritas} />
                          </div>
                        </td>
                        <td className="px-2 py-3">
                          <div className="font-semibold text-slate-800">{m.mesin_id ? kode.get(m.mesin_id) : "Umum"}</div>
                          <div className="text-xs text-slate-500">{m.kategori_4m ?? "-"}</div>
                        </td>
                        <td className="max-w-[420px] px-2 py-3">
                          <a href={`/press/pdca/${m.id}`} className="line-clamp-1 font-medium text-slate-900 hover:text-brand-700">
                            {m.judul}
                          </a>
                          <div className="line-clamp-1 text-xs text-slate-500">{m.akar_masalah ? `Root cause: ${m.akar_masalah}` : <i>Root cause belum ditemukan</i>}</div>
                        </td>
                        <td className="px-2 py-3 text-slate-700">{m.pic || <span className="text-slate-400">-</span>}</td>
                        <td className={`whitespace-nowrap px-2 py-3 tabular-nums ${over ? "font-semibold text-rose-700" : "text-slate-700"}`}>{target ? ddmmyyyy(target) : <span className="text-slate-400">-</span>}</td>
                        <td className="px-2 py-3">
                          <div className="flex items-center gap-2">
                            <StatusBadge closed={closed} overdue={over} />
                            <Pdca l={l} />
                          </div>
                          {!closed && <div className="mt-1 text-xs text-slate-500">Tahap: {t}{m.siklus > 1 ? ` · siklus ${m.siklus}` : ""}</div>}
                        </td>
                        <td className="py-3 pl-2 pr-5 text-right tabular-nums text-slate-700">{m.dampak_pcs != null ? n0(m.dampak_pcs) : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* HP: kartu */}
              <ul className="grid gap-2 px-3 pb-3 lg:hidden">
                {list.map(({ m, t, target, over, closed, l }) => (
                  <li key={m.id}>
                    <a href={`/press/pdca/${m.id}`} className={`block rounded-xl p-3 ring-1 ${over ? "bg-rose-50/60 ring-rose-200" : "bg-white ring-slate-200"}`}>
                      <div className="flex items-center gap-2 text-xs">
                        <b className="tabular-nums text-slate-900">#{m.id}</b>
                        <PrioBadge p={m.prioritas} />
                        <span className="font-semibold text-slate-700">{m.mesin_id ? kode.get(m.mesin_id) : "Umum"}</span>
                        <span className="text-slate-500">{m.kategori_4m}</span>
                        <span className="ml-auto">
                          <StatusBadge closed={closed} overdue={over} />
                        </span>
                      </div>
                      <div className="mt-1.5 font-medium text-slate-900">{m.judul}</div>
                      <div className="line-clamp-2 text-xs text-slate-500">{m.akar_masalah ? `Root cause: ${m.akar_masalah}` : "Root cause belum ditemukan"}</div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <Pdca l={l} />
                        {!closed && <span>Tahap {t}</span>}
                        <span>PIC {m.pic || "-"}</span>
                        <span className={over ? "font-semibold text-rose-700" : ""}>Target {target ? ddmmyyyy(target) : "-"}</span>
                        {m.dampak_pcs != null && <span>{n0(m.dampak_pcs)} pcs</span>}
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel className="mt-5" title={<span id="perlu">MC loss belum ada PDCA · {namaBulan(bulanLoss)}</span>} sub="Setiap MC yang Loss dalam sebulan wajib punya PDCA. Ganti bulan lewat filter Periode." pad={false}>
          {perlu.length === 0 ? (
            <p className="px-5 pb-5 pt-3 text-sm text-emerald-700">Semua MC loss sudah punya PDCA.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/70 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2 pl-5 pr-2">MC</th>
                    <th className="px-2 text-right">Total loss</th>
                    <th className="px-2 text-right">Downtime</th>
                    <th className="px-2 text-right">Frekuensi</th>
                    <th className="py-2 pl-2 pr-5 text-right" />
                  </tr>
                </thead>
                <tbody>
                  {perlu.slice(0, 8).map(({ r, loss, down, frek }) => (
                    <tr key={r.mesin.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2.5 pl-5 pr-2">
                        <b className="text-slate-900">{r.mesin.kode}</b> <span className="text-xs text-slate-500">{r.type}</span>
                      </td>
                      <td className="px-2 text-right tabular-nums text-rose-700">{nShort(loss)} pcs</td>
                      <td className="px-2 text-right tabular-nums text-slate-700">{down > 0 ? `${n1(down)} jam` : <span className="text-slate-400">-</span>}</td>
                      <td className="px-2 text-right tabular-nums text-slate-700">{frek}× loss</td>
                      <td className="py-2 pl-2 pr-5 text-right">
                        {canEdit && (
                          <a href={`/press/pdca/baru?mesin=${r.mesin.id}&bulan=${bulanLoss}`} className="inline-flex h-8 items-center rounded-lg bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-700">
                            Buat PDCA
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {perlu.length > 8 && (
                <details className="border-t border-slate-100">
                  <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-brand-700 hover:bg-slate-50">Tampilkan {perlu.length - 8} MC lainnya</summary>
                  <table className="w-full min-w-[560px] text-sm">
                    <tbody>
                      {perlu.slice(8).map(({ r, loss, down, frek }) => (
                        <tr key={r.mesin.id} className="border-b border-slate-100 last:border-0">
                          <td className="py-2.5 pl-5 pr-2">
                            <b className="text-slate-900">{r.mesin.kode}</b> <span className="text-xs text-slate-500">{r.type}</span>
                          </td>
                          <td className="px-2 text-right tabular-nums text-rose-700">{nShort(loss)} pcs</td>
                          <td className="px-2 text-right tabular-nums text-slate-700">{down > 0 ? `${n1(down)} jam` : <span className="text-slate-400">-</span>}</td>
                          <td className="px-2 text-right tabular-nums text-slate-700">{frek}× loss</td>
                          <td className="py-2 pl-2 pr-5 text-right">
                            {canEdit && (
                              <a href={`/press/pdca/baru?mesin=${r.mesin.id}&bulan=${bulanLoss}`} className="inline-flex h-8 items-center rounded-lg bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-700">
                                Buat PDCA
                              </a>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              )}
            </div>
          )}
        </Panel>
      </div>
    </AppShell>
  );
}

function Kpi({ t, v, s, c, href, tone }: { t: string; v: number; s: string; c: string; href: string; tone?: "rose" }) {
  return (
    <a href={href} className={`rounded-2xl p-4 shadow-sm ring-1 transition hover:ring-slate-300 ${tone === "rose" ? "bg-rose-50/60 ring-rose-200" : "bg-white ring-slate-200/70"}`}>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t}</div>
      <div className={`mt-1 text-3xl font-semibold tabular-nums ${c}`}>{v}</div>
      <div className="text-xs text-slate-500">{s}</div>
    </a>
  );
}
