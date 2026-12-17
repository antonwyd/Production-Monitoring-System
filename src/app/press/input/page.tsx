import AppShell from "@/components/AppShell";
import InputHasil from "@/components/press/InputHasil";
import { PressTabs } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, isValidDate, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataInput } from "@/lib/press/data";

export const metadata = { title: "Press: Input Hasil · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressInputPage({ searchParams }: { searchParams: Promise<{ tanggal?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  const q = (await searchParams).tanggal;
  const today = todayJakarta();
  const tanggal = q && isValidDate(q) && q <= today ? q : today;
  const d = supaReady() ? await dataInput(tanggal) : null;
  return (
    <AppShell session={session} active="press-input">
      <div className="mx-auto max-w-[1400px] p-4 lg:p-6">
        <h1 className="mb-1 text-xl font-semibold">Press · Input Hasil Harian</h1>
        <p className="mb-3 text-sm text-slate-500">Diisi leader Press setiap hari (1 shift, 8 jam).</p>
        <PressTabs active="input" canInput />
        <form className="mb-4 flex items-center gap-2 text-sm">
          <a className="rounded-lg border px-3 py-1.5" href={`/press/input?tanggal=${addDays(tanggal, -1)}`}>‹</a>
          <input type="date" name="tanggal" max={today} defaultValue={tanggal} className="rounded-lg border px-2 py-1.5" />
          {tanggal < today && <a className="rounded-lg border px-3 py-1.5" href={`/press/input?tanggal=${addDays(tanggal, 1)}`}>›</a>}
          <button className="rounded-lg bg-slate-800 px-3 py-1.5 font-semibold text-white">Buka</button>
        </form>
        {d ? <InputHasil key={tanggal} tanggal={tanggal} {...d} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
