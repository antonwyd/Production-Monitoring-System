import AppShell from "@/components/AppShell";
import { BarelHeader } from "@/components/barel/ui";
import { Pdca, PrioBadge, StatusBadge } from "@/components/press/pdcaUi";
import { geserBulan, n0, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { dashboard } from "@/lib/barel/data";
import { LINE_LABEL, LINES, masalahHari, tidakStatus, type Line } from "@/lib/barel/logic";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMasalah } from "@/lib/press/pdca";
import { ddmmyyyy, langkah, tahap, targetAkhir, terlambat } from "@/lib/press/pdca-logic";

export const metadata = { title: "Barrel: PDCA" };
export const dynamic = "force-dynamic";

const tgl = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export default async function BarelPdcaPage({ searchParams }: { searchParams: Promise<{ bulan?: string; status?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = session.role === "leader" || session.role === "admin";
  const q = await searchParams;
  const today = todayJakarta();
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : addDays(today, -1).slice(0, 7);
  const fStatus = q.status === "open" || q.status === "close" ? q.status : "";

  if (!supaReady())
    return (
      <AppShell session={session} active="barel-pdca">
        <div className="w-full px-4 pb-10 pt-6 lg:px-6">
          <div className="card p-6">Database produksi belum disambungkan.</div>
        </div>
      </AppShell>
    );

  const [semua, d] = await Promise.all([daftarMasalah("barel"), dashboard(bulan, today)]);
  const rows = semua.map((m) => {
    const target = targetAkhir(m, m.tindakan);
    return { m, t: tahap(m, m.tindakan), target, over: terlambat({ ...m, target_selesai: target }, today, m.tindakan), closed: m.status === "close", l: langkah(m, m.tindakan) };
  });
  const open = rows.filter((r) => !r.closed);
  const closeBln = rows.filter((r) => r.closed && r.m.ditutup_pada?.slice(0, 7) === today.slice(0, 7));
  const list = rows
    .filter((r) => (fStatus === "open" ? !r.closed : fStatus === "close" ? r.closed : true))
    .sort((a, b) => Number(a.closed) - Number(b.closed) || Number(b.over) - Number(a.over) || b.m.id - a.m.id);

  // Hari tidak target bulan ini yang masih perlu tindakan.
  const hm = new Map(d.harian.map((h) => [`${h.tanggal}|${h.line}`, h]));
  const tidak = LINES.flatMap((L) =>
    d.lines[L].hari
      .filter((h) => h.status === "tidak")
      .map((h) => {
        const x = hm.get(`${h.tanggal}|${L}`);
        return { L, h, x, s: tidakStatus(x, masalahHari(h.tanggal, L, d.masalah)) };
      }),
  ).sort((a, b) => b.h.tanggal.localeCompare(a.h.tanggal));
  const perluPdca = tidak.filter((t) => t.s === "belum");
  const perluSebab = tidak.filter((t) => t.s === "sebab");

  const tab = (k: string, label: string, n: number) => {
    const p = new URLSearchParams({ bulan, ...(k && { status: k }) });
    const on = fStatus === k;
    return (
      <a key={k} href={`/barel/pdca?${p}`} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${on ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
        {label} <span className={on ? "text-white/70" : "text-slate-400"}>{n}</span>
      </a>
    );
  };

  return (
    <AppShell session={session} active="barel-pdca">
      <div className="w-full px-4 pb-10 pt-6 lg:px-6">
        <BarelHeader active="pdca" canInput={canEdit} canPlan={canEdit || session.role === "ppic"} title="PDCA Barrel" sub="Setiap masalah dianalisa dengan 4M dan 5 Why sampai ada hasil, lalu di-Close oleh manager.">
          <Stepper label={namaBulan(bulan)} prev={`/barel/pdca?bulan=${geserBulan(bulan, -1)}`} next={`/barel/pdca?bulan=${geserBulan(bulan, 1)}`} />
          {canEdit && (
            <a href="/barel/pdca/baru" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
              + Input masalah
            </a>
          )}
        </BarelHeader>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi t="PDCA Open" v={open.length} s="belum Close" c={open.length ? "text-amber-700" : "text-slate-900"} />
          <Kpi t="Close bulan ini" v={closeBln.length} s={namaBulan(today.slice(0, 7))} c="text-emerald-700" />
          <Kpi t="Masalah belum PDCA" v={perluPdca.length} s={`hari, ${namaBulan(bulan)}`} c={perluPdca.length ? "text-rose-600" : "text-slate-900"} />
          <Kpi t="Sebab belum diisi" v={perluSebab.length} s={`hari, ${namaBulan(bulan)}`} c={perluSebab.length ? "text-orange-600" : "text-slate-900"} />
        </div>

        {(perluPdca.length > 0 || perluSebab.length > 0) && (
          <section className="card mt-5 p-4 lg:p-5">
            <h2 className="text-base font-semibold text-slate-900">Perlu ditindaklanjuti</h2>
            <p className="text-sm text-slate-500">Hari tidak target di {namaBulan(bulan)} yang belum punya PDCA atau belum diisi sebabnya.</p>
            <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
              {[...perluPdca, ...perluSebab].map(({ L, h, x, s }) => (
                <li key={`${h.tanggal}${L}`} className={`flex items-center gap-3 rounded-xl p-3 ring-1 ${s === "belum" ? "bg-rose-50/60 ring-rose-200" : "bg-orange-50/60 ring-orange-200"}`}>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900">
                      {tgl(h.tanggal)} · {LINE_LABEL[L as Line]}
                    </div>
                    <div className="truncate text-xs text-slate-600">
                      {n0(h.mcReg)} dari {n0(h.execMc)} M/c{s === "belum" && x?.masalah ? ` · ${x.masalah}` : ""}
                    </div>
                  </div>
                  {canEdit &&
                    (s === "belum" ? (
                      <a href={`/barel/pdca/baru?line=${L}&tanggal=${h.tanggal}`} className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700">
                        Buat PDCA
                      </a>
                    ) : (
                      <a href={`/barel/input?tanggal=${h.tanggal}`} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-orange-700 ring-1 ring-orange-300 hover:bg-orange-50">
                        Isi sebab
                      </a>
                    ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card mt-5">
          <div className="flex flex-wrap items-center gap-2 px-4 pb-2 pt-4 lg:px-5">
            <h2 className="mr-auto text-base font-semibold text-slate-900">Daftar masalah</h2>
            <div className="flex gap-1 rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200">
              {tab("", "Semua", rows.length)}
              {tab("open", "Open", open.length)}
              {tab("close", "Close", rows.length - open.length)}
            </div>
          </div>
          {list.length === 0 ? (
            <p className="px-5 pb-8 pt-2 text-sm text-slate-500">Belum ada masalah{fStatus ? " untuk filter ini" : ""}. {canEdit && "Klik “+ Input masalah” untuk mencatat masalah baru."}</p>
          ) : (
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {list.map(({ m, t, target, over, closed, l }) => (
                <li key={m.id}>
                  <a href={`/barel/pdca/${m.id}`} className={`grid grid-cols-1 gap-2 px-4 py-3 transition hover:bg-slate-50 lg:grid-cols-[minmax(0,1fr)_150px_130px_190px] lg:items-center lg:px-5 ${over ? "bg-rose-50/40" : ""}`}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <b className="tabular-nums text-slate-900">#{m.id}</b>
                        <PrioBadge p={m.prioritas} />
                        <span className="font-semibold text-slate-700">{m.line ? LINE_LABEL[m.line as Line] ?? m.line : "Umum"}</span>
                        {m.kategori_4m && <span className="text-slate-500">· {m.kategori_4m}</span>}
                      </div>
                      <div className="mt-1 truncate font-medium text-slate-900">{m.judul}</div>
                      <div className="truncate text-xs text-slate-500">{m.akar_masalah ? `Root cause: ${m.akar_masalah}` : "Root cause belum ditemukan"}</div>
                    </div>
                    <div className="text-xs text-slate-600">
                      <div className="tabular-nums">
                        {ddmmyyyy(m.tanggal_mulai)}
                        {m.tanggal_akhir && m.tanggal_akhir !== m.tanggal_mulai ? ` – ${ddmmyyyy(m.tanggal_akhir)}` : ""}
                      </div>
                      {m.dampak_pcs != null && <div className="tabular-nums text-slate-500">Loss {n0(m.dampak_pcs)} pcs</div>}
                    </div>
                    <div className="text-xs text-slate-600">
                      <div>PIC {m.pic || "-"}</div>
                      <div className={over ? "font-semibold text-rose-700" : "text-slate-500"}>Target {target ? ddmmyyyy(target) : "-"}</div>
                    </div>
                    <div className="flex items-center gap-2 lg:justify-end">
                      <Pdca l={l} />
                      <div className="text-right">
                        <StatusBadge closed={closed} overdue={over} />
                        {!closed && <div className="mt-0.5 text-[11px] text-slate-500">Tahap {t}</div>}
                      </div>
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function Kpi({ t, v, s, c }: { t: string; v: number; s: string; c: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium text-slate-500">{t}</div>
      <div className={`mt-1 text-3xl font-semibold tabular-nums ${c}`}>{v}</div>
      <div className="text-xs text-slate-500">{s}</div>
    </div>
  );
}
