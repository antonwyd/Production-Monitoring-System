import AppShell from "@/components/AppShell";
import InputHasil from "@/components/press/InputHasil";
import { namaTanggal, Pill, PressHeader, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, isValidDate, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataInput } from "@/lib/press/data";
import { daftarOperatorPress } from "@/lib/press/operator";

export const metadata = { title: "Press: Input Hasil · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressInputPage({ searchParams }: { searchParams: Promise<{ tanggal?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  const q = (await searchParams).tanggal;
  const today = todayJakarta();
  const tanggal = q && isValidDate(q) && q <= today ? q : today;
  const [d, operatorPress] = await Promise.all([supaReady() ? dataInput(tanggal) : null, daftarOperatorPress()]);
  return (
    <AppShell session={session} active="press-input">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PressHeader active="input" canInput actions={<Stepper label={namaTanggal(tanggal)} prev={`/press/input?tanggal=${addDays(tanggal, -1)}`} next={tanggal < today ? `/press/input?tanggal=${addDays(tanggal, 1)}` : null} />} title="Input Hasil Harian" sub="Pilih MC di kiri, isi hasilnya, lalu Simpan. Data yang sudah tersimpan bisa diubah atau dihapus kapan saja.">
          
          {tanggal !== today && (
            <a href="/press/input" className="text-sm font-medium text-brand-600 hover:underline">
              Ke hari ini
            </a>
          )}
          {d && (d.revisi == null ? <Pill tone="amber">Plan bulan ini belum diisi PPIC</Pill> : <Pill tone="brand">Plan: {d.revisi === 0 ? "Awal" : `eksekusi rev ${d.revisi}`}</Pill>)}
        </PressHeader>
        {d ? <InputHasil key={tanggal} tanggal={tanggal} operatorPress={operatorPress} {...d} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
