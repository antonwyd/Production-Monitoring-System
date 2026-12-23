import AppShell from "@/components/AppShell";
import KirimBarrel from "@/components/press/KirimBarrel";
import KirimOiban from "@/components/press/KirimOiban";
import { n0, namaTanggal, PressHeader, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, isValidDate, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataInput } from "@/lib/press/data";
import { oibanStok, oibanTerkirim } from "@/lib/press/oiban";

export const metadata = { title: "Press: Kirim ke Barrel · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressKirimPage({ searchParams }: { searchParams: Promise<{ tanggal?: string; tab?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  const sp = await searchParams;
  const q = sp.tanggal;
  const today = todayJakarta();
  const tanggal = q && isValidDate(q) && q <= today ? q : today;
  const d = supaReady() ? await dataInput(tanggal) : null;
  const [stok, terkirim] = supaReady() ? await Promise.all([oibanStok(), oibanTerkirim(tanggal)]) : [[], []];
  // Ringkasan: stok Press (semua MC) sesudah kiriman tanggal ini, kiriman tanggal ini, sisa stok tanpa oiban.
  const hasilHari = new Map((d?.hasil ?? []).map((h) => [h.mesin_id, h.pcs_ok ?? 0]));
  const stokTotal = (d?.stok ?? []).reduce((a, s) => a + s.sebelum + (hasilHari.get(s.mesin_id) ?? 0) - s.kirim, 0);
  const kirimHari = (d?.stok ?? []).reduce((a, s) => a + s.kirim, 0);
  const oibanSiap = stok.filter((o) => o.tanggal <= tanggal);
  const qtyOiban = oibanSiap.reduce((a, o) => a + o.qty, 0);
  const qtyKirimOiban = terkirim.reduce((a, o) => a + o.qty, 0);
  const lama = Math.max(0, stokTotal - qtyOiban);
  return (
    <AppShell session={session} active="press-kirim">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PressHeader active="kirim" canInput actions={<><Stepper label={namaTanggal(tanggal)} prev={`/press/kirim?tanggal=${addDays(tanggal, -1)}`} next={tanggal < today ? `/press/kirim?tanggal=${addDays(tanggal, 1)}` : null} /><a href={`/press/kirim?tanggal=${tanggal}&tab=pilih`} className="btn-primary h-10 px-4 text-sm">Buat pengiriman</a></>} title="Kirim ke Barrel" sub="Hasil produksi masuk stok dulu. Dari stok itulah barang dikirim ke Barrel, dan stok berkurang.">
          
          {tanggal !== today && (
            <a href="/press/kirim" className="text-sm font-medium text-brand-600 hover:underline">
              Ke hari ini
            </a>
          )}
        </PressHeader>
        {d ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Kartu t="Siap kirim (stok Press)" v={n0(stokTotal)} unit="pcs" c="text-slate-900" s={`${n0(oibanSiap.length)} oiban · ${n0(qtyOiban)} pcs tercatat per oiban`} />
              <Kartu t={tanggal === today ? "Dikirim hari ini" : `Dikirim ${namaTanggal(tanggal)}`} badge={terkirim.length ? `${terkirim.length} oiban` : undefined} v={n0(kirimHari)} unit="pcs" c={kirimHari ? "text-violet-700" : "text-slate-900"} s={qtyKirimOiban < kirimHari ? `${n0(qtyKirimOiban)} pcs per oiban · ${n0(kirimHari - qtyKirimOiban)} pcs tanpa oiban` : kirimHari ? "Semua kiriman tercatat per oiban" : "Belum ada kiriman"} />
              <Kartu t="Stok lama tanpa oiban" v={n0(lama)} unit="pcs" c={lama ? "text-amber-700" : "text-slate-900"} s={lama ? "Dari Excel; kirim lewat bagian paling bawah" : "Semua stok sudah tercatat per oiban"} />
            </div>
            <KirimOiban tabAwal={sp.tab === "pilih" ? "pilih" : sp.tab === "riwayat" ? "riwayat" : undefined} key={`${tanggal}-${sp.tab ?? ""}`} tanggal={tanggal} stok={stok} terkirim={terkirim} kodeMc={Object.fromEntries(d.mesin.map((m) => [m.id, m.kode]))} />
            <details className="group">
              <summary className="cursor-pointer list-none text-sm font-semibold text-slate-600 hover:text-slate-900">
                <span className="mr-1 inline-block transition group-open:rotate-90">›</span> Kirim per MC tanpa oiban (stok lama dari Excel)
              </summary>
              <div className="mt-3">
                <KirimBarrel key={tanggal} tanggal={tanggal} mesin={d.mesin} hasil={d.hasil} stok={d.stok} />
              </div>
            </details>
          </div>
        ) : (
          <div className="card p-6">Database produksi belum disambungkan.</div>
        )}
      </div>
    </AppShell>
  );
}

function Kartu({ t, v, unit, s, c, badge }: { t: string; v: string; unit: string; s: string; c: string; badge?: string }) {
  return (
    <article className="flex flex-col justify-between gap-2 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <header className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t}</span>
        {badge && <span className="whitespace-nowrap rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200">{badge}</span>}
      </header>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-3xl font-semibold tabular-nums ${c}`}>{v}</span>
        <span className="text-sm text-slate-500">{unit}</span>
      </div>
      <span className="line-clamp-1 text-sm text-slate-500">{s}</span>
    </article>
  );
}
