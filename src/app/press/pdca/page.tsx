import AppShell from "@/components/AppShell";
import { geserBulan, n0, namaBulan, nShort, Panel, Pill, PressHeader, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, formatDateId, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, dashboard } from "@/lib/press/data";
import { daysOfMonth } from "@/lib/press/logic";
import { daftarMasalah } from "@/lib/press/pdca";
import { langkah, tahap, terlambat, type Masalah } from "@/lib/press/pdca-logic";

export const metadata = { title: "Press: Masalah & PDCA · PPCIMS" };
export const dynamic = "force-dynamic";

const FILTER = [
  { k: "open", l: "Open" },
  { k: "telat", l: "Lewat target" },
  { k: "close", l: "Close" },
  { k: "semua", l: "Semua" },
] as const;

export default async function PdcaPage({ searchParams }: { searchParams: Promise<{ bulan?: string; f?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = session.role === "leader" || session.role === "admin";
  if (!supaReady())
    return (
      <AppShell session={session} active="press">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const kemarin = addDays(today, -1);
  const bulan = q.bulan && /^\d{4}-\d{2}$/.test(q.bulan) ? q.bulan : kemarin.slice(0, 7);
  const f = (FILTER.find((x) => x.k === q.f)?.k ?? "open") as (typeof FILTER)[number]["k"];
  const days = daysOfMonth(bulan);
  const sd = kemarin < days[0] ? days[0] : kemarin > days.at(-1)! ? days.at(-1)! : kemarin;
  const [semua, mesin, dash] = await Promise.all([daftarMasalah(), daftarMesin(), dashboard(bulan, sd)]);
  const kode = new Map(mesin.map((m) => [m.id, m]));

  const open = semua.filter((m) => m.status === "open");
  const telat = open.filter((m) => terlambat(m, today));
  const closeBulan = semua.filter((m) => m.status === "close" && m.ditutup_pada?.slice(0, 7) === today.slice(0, 7));
  const list = semua.filter((m) => (f === "open" ? m.status === "open" : f === "close" ? m.status === "close" : f === "telat" ? terlambat(m, today) : true));

  // MC yang loss di bulan ini tapi belum punya PDCA yang dimulai di bulan ini.
  const adaPdca = new Set(semua.filter((m) => m.tanggal_mulai.startsWith(bulan) && m.mesin_id).map((m) => m.mesin_id));
  const perluPdca = dash.rows.filter((r) => r.status === "loss" && !adaPdca.has(r.mesin.id)).sort((a, b) => a.actualSd - a.planSd - (b.actualSd - b.planSd));

  return (
    <AppShell session={session} active="press">
      <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 lg:px-8">
        <PressHeader active="pdca" canInput={canEdit} title="Masalah & PDCA" sub="Setiap masalah penyebab loss / downtime dianalisa dengan 5 Why sampai akar masalah, lalu diperbaiki lewat Plan–Do–Check–Act sampai Close.">
          {canEdit && (
            <a href="/press/pdca/baru" className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
              + Masalah baru
            </a>
          )}
        </PressHeader>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { t: "Open", v: open.length, s: "masalah belum selesai", c: "text-rose-600", href: "?f=open" },
            { t: "Lewat target", v: telat.length, s: "open & melewati target selesai", c: telat.length ? "text-rose-700" : "text-slate-900", href: "?f=telat" },
            { t: "Close bulan ini", v: closeBulan.length, s: "sudah terverifikasi efektif", c: "text-emerald-600", href: "?f=close" },
            { t: "MC loss tanpa PDCA", v: perluPdca.length, s: namaBulan(bulan), c: perluPdca.length ? "text-amber-600" : "text-slate-900", href: "#perlu" },
          ].map((k) => (
            <a key={k.t} href={k.href} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 transition hover:ring-slate-300">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{k.t}</div>
              <div className={`mt-1 text-3xl font-semibold tabular-nums ${k.c}`}>{k.v}</div>
              <div className="text-xs text-slate-500">{k.s}</div>
            </a>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
          <Panel
            className="xl:col-span-8"
            pad={false}
            title="Daftar masalah"
            right={
              <div className="flex rounded-xl bg-slate-100 p-1 text-sm">
                {FILTER.map((x) => (
                  <a key={x.k} href={`/press/pdca?f=${x.k}&bulan=${bulan}`} className={`rounded-lg px-3 py-1 font-medium ${f === x.k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
                    {x.l}
                  </a>
                ))}
              </div>
            }
          >
            <div className="mt-3">
              {list.length === 0 ? (
                <p className="px-5 pb-6 text-sm text-slate-500">Tidak ada masalah di filter ini.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border-t border-slate-100">
                  {list.map((m) => (
                    <Item key={m.id} m={m} mc={m.mesin_id ? kode.get(m.mesin_id)?.kode : undefined} today={today} />
                  ))}
                </ul>
              )}
            </div>
          </Panel>

          <Panel
            className="xl:col-span-4"
            title={<span id="perlu">MC loss belum ada PDCA</span>}
            sub="Aturan: setiap MC yang Loss dalam sebulan wajib punya PDCA"
            right={<Stepper label={namaBulan(bulan)} prev={`/press/pdca?f=${f}&bulan=${geserBulan(bulan, -1)}`} next={geserBulan(bulan, 1) <= today.slice(0, 7) ? `/press/pdca?f=${f}&bulan=${geserBulan(bulan, 1)}` : null} />}
          >
            {perluPdca.length === 0 ? (
              <p className="text-sm text-emerald-700">Semua MC loss sudah punya PDCA.</p>
            ) : (
              <ul className="grid gap-2">
                {perluPdca.map((r) => (
                  <li key={r.mesin.id} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900">
                        {r.mesin.kode} <span className="font-normal text-slate-400">{r.type}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        Kurang {nShort(r.planSd - r.actualSd)} pcs · {r.hariLoss} hari loss
                      </div>
                    </div>
                    {canEdit && (
                      <a href={`/press/pdca/baru?mesin=${r.mesin.id}&bulan=${bulan}`} className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-brand-600 shadow-sm ring-1 ring-slate-200 hover:bg-brand-50">
                        Buat PDCA
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}

function Item({ m, mc, today }: { m: Masalah; mc?: string; today: string }) {
  const t = tahap(m);
  const l = langkah(m);
  const late = terlambat(m, today);
  return (
    <li>
      <a href={`/press/pdca/${m.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition hover:bg-slate-50">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex items-center gap-2">
            <span className="text-xs tabular-nums text-slate-400">#{m.id}</span>
            {mc && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">{mc}</span>}
            {m.kategori_4m && <span className="text-xs text-slate-500">{m.kategori_4m}</span>}
          </div>
          <div className="mt-0.5 truncate font-medium text-slate-900">{m.judul}</div>
          <div className="truncate text-xs text-slate-500">{m.akar_masalah ? `Akar: ${m.akar_masalah}` : "Akar masalah belum ditemukan"}</div>
        </div>
        <div className="flex items-center gap-1" title={`Tahap: ${t}`}>
          {(["P", "D", "C", "A"] as const).map((k) => (
            <span key={k} className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${l[k] ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"}`}>
              {k}
            </span>
          ))}
        </div>
        <div className="w-36 text-xs">
          <div className="text-slate-500">PIC {m.pic || "-"}</div>
          <div className={late ? "font-semibold text-rose-600" : "text-slate-500"}>{m.target_selesai ? `Target ${formatDateId(m.target_selesai)}` : "Target belum diisi"}</div>
        </div>
        <div className="w-36 whitespace-nowrap text-right">
          {m.status === "close" ? <Pill tone="emerald">● Close</Pill> : late ? <Pill tone="rose">● Open · telat</Pill> : <Pill tone="amber">● Open · {t}</Pill>}
          {m.dampak_pcs ? <div className="mt-1 text-[11px] text-slate-400">{n0(m.dampak_pcs)} pcs</div> : null}
        </div>
      </a>
    </li>
  );
}
