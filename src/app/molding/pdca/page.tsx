import AppShell from "@/components/AppShell";
import { Kartu } from "@/components/molding/InputMolding";
import { MoldingHeader } from "@/components/molding/ui";
import { n0, namaBulan, pct } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, dashboard } from "@/lib/molding/data";
import { daysOfMonth } from "@/lib/press/logic";
import { daftarMasalah } from "@/lib/press/pdca";
import { tahap, targetAkhir, terlambat } from "@/lib/press/pdca-logic";

export const metadata = { title: "Molding: Masalah & PDCA · PPCIMS" };
export const dynamic = "force-dynamic";

const tgl = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

export default async function MoldingPdcaPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = session.role === "leader" || session.role === "admin";
  if (!supaReady())
    return (
      <AppShell session={session} active="molding-pdca">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const today = todayJakarta();
  const status = (await searchParams).status ?? "semua";
  const kemarin = addDays(today, -1);
  const bulan = kemarin.slice(0, 7);
  const days = daysOfMonth(bulan);
  const [semua, mesin, dash] = await Promise.all([daftarMasalah("molding"), daftarMesin(), dashboard(bulan, kemarin < days[0] ? days[0] : kemarin)]);
  const kode = new Map(mesin.map((m) => [m.id, m.kode]));
  const rows = semua.map((m) => {
    const t = tahap(m, m.tindakan);
    const target = targetAkhir(m, m.tindakan);
    return { m, t, target, over: terlambat({ ...m, target_selesai: target }, today, m.tindakan), closed: m.status === "close" };
  });
  const open = rows.filter((r) => !r.closed);
  const overdue = rows.filter((r) => r.over);
  const list = rows.filter((r) => (status === "open" ? !r.closed : status === "close" ? r.closed : status === "overdue" ? r.over : true));
  const adaPdca = new Set(open.map((r) => r.m.mesin_id).filter(Boolean));
  const loss = dash.rows.filter((r) => r.hariLoss > 0 || r.hariMati > 0).sort((a, b) => b.planSd - b.actualSd - (a.planSd - a.actualSd));
  const tabs = [
    { k: "semua", t: `Semua (${rows.length})` },
    { k: "open", t: `Open (${open.length})` },
    { k: "overdue", t: `Terlambat (${overdue.length})` },
    { k: "close", t: `Close (${rows.length - open.length})` },
  ];

  return (
    <AppShell session={session} active="molding-pdca">
      <div className="w-full px-4 pb-10 pt-6 lg:px-6">
        <MoldingHeader
          active="pdca"
          canInput={canEdit}
          title="Masalah & PDCA"
          sub="Masalah MC Molding yang di bawah plan atau mati, ditindaklanjuti dengan PDCA sampai Close."
          actions={
            canEdit && (
              <a href="/molding/pdca/baru" className="btn-primary h-10 px-4 text-sm">
                + Buat PDCA baru
              </a>
            )
          }
        />
        <div className="grid gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Kartu label="PDCA open" v={`${open.length}`} sub={rows.length ? `${pct((rows.length - open.length) / rows.length)} sudah close` : "belum ada kasus"} tone={open.length ? "amber" : "emerald"} />
            <Kartu label="Terlambat" v={`${overdue.length}`} sub="lewat target selesai" tone={overdue.length ? "rose" : "emerald"} />
            <Kartu label={`MC loss ${namaBulan(bulan)}`} v={`${loss.length}`} sub={`${loss.filter((r) => !adaPdca.has(r.mesin.id)).length} belum punya PDCA open`} tone={loss.length ? "amber" : "emerald"} />
          </div>

          {loss.length > 0 && (
            <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
              <header className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-semibold text-slate-900">Perlu ditindaklanjuti</h2>
                <p className="text-sm text-slate-500">MC dengan hari di bawah plan atau mati bulan ini (s/d kemarin).</p>
              </header>
              <ul className="divide-y divide-slate-100">
                {loss.map((r) => (
                  <li key={r.mesin.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                    <span className="w-14 font-mono font-semibold text-slate-900">{r.mesin.kode}</span>
                    <span className="min-w-0 flex-1 text-slate-600">
                      {r.hariLoss} hari di bawah plan{r.hariMati ? ` · ${r.hariMati} hari mati` : ""} · kurang <b className="text-rose-700">{n0(Math.max(0, r.planSd - r.actualSd))}</b> pcs
                    </span>
                    {adaPdca.has(r.mesin.id) ? (
                      <span className="text-xs font-medium text-emerald-700">PDCA open sudah ada</span>
                    ) : (
                      canEdit && (
                        <a href={`/molding/pdca/baru?mesin=${r.mesin.id}&bulan=${bulan}`} className="text-sm font-medium text-brand-600 hover:underline">
                          + Buat PDCA
                        </a>
                      )
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Daftar kasus</h2>
              <nav className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 text-sm">
                {tabs.map((x) => (
                  <a key={x.k} href={`/molding/pdca${x.k === "semua" ? "" : `?status=${x.k}`}`} className={`rounded-lg px-3 py-1.5 font-medium ${status === x.k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
                    {x.t}
                  </a>
                ))}
              </nav>
            </header>
            {list.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">Belum ada kasus.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {list.map((r) => (
                  <li key={r.m.id}>
                    <a href={`/molding/pdca/${r.m.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm hover:bg-slate-50">
                      <span className="w-12 font-mono text-xs text-slate-400">#{r.m.id}</span>
                      <span className="w-14 font-mono font-semibold text-slate-900">{r.m.mesin_id ? kode.get(r.m.mesin_id) : "-"}</span>
                      <span className="min-w-0 flex-1 font-medium text-slate-800">{r.m.judul}</span>
                      <span className="text-xs text-slate-500">
                        {tgl(r.m.tanggal_mulai)}
                        {r.target ? ` · target ${tgl(r.target)}` : ""}
                        {r.m.pic ? ` · ${r.m.pic}` : ""}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${r.closed ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : r.over ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>{r.closed ? "Close" : r.over ? `${r.t} · terlambat` : r.t}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
