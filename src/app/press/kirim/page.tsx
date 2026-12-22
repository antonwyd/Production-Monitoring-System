import AppShell from "@/components/AppShell";
import KirimBarrel from "@/components/press/KirimBarrel";
import KirimOiban from "@/components/press/KirimOiban";
import { namaTanggal, PressHeader, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, isValidDate, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataInput } from "@/lib/press/data";
import { oibanStok, oibanTerkirim } from "@/lib/press/oiban";

export const metadata = { title: "Press: Kirim ke Barrel · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressKirimPage({ searchParams }: { searchParams: Promise<{ tanggal?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  const q = (await searchParams).tanggal;
  const today = todayJakarta();
  const tanggal = q && isValidDate(q) && q <= today ? q : today;
  const d = supaReady() ? await dataInput(tanggal) : null;
  const [stok, terkirim] = supaReady() ? await Promise.all([oibanStok(), oibanTerkirim(tanggal)]) : [[], []];
  return (
    <AppShell session={session} active="press-kirim">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PressHeader active="kirim" canInput actions={<Stepper label={namaTanggal(tanggal)} prev={`/press/kirim?tanggal=${addDays(tanggal, -1)}`} next={tanggal < today ? `/press/kirim?tanggal=${addDays(tanggal, 1)}` : null} />} title="Kirim ke Barrel" sub="Hasil produksi masuk stok dulu. Dari stok itulah barang dikirim ke Barrel, dan stok berkurang.">
          
          {tanggal !== today && (
            <a href="/press/kirim" className="text-sm font-medium text-brand-600 hover:underline">
              Ke hari ini
            </a>
          )}
        </PressHeader>
        {d ? (
          <div className="space-y-6">
            <KirimOiban key={tanggal} tanggal={tanggal} stok={stok} terkirim={terkirim} kodeMc={Object.fromEntries(d.mesin.map((m) => [m.id, m.kode]))} />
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
