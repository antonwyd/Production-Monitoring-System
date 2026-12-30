import AppShell from "@/components/AppShell";
import InputBarel from "@/components/barel/InputBarel";
import { BarelHeader } from "@/components/barel/ui";
import { namaTanggal, Pill, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, isValidDate, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataInput } from "@/lib/barel/data";

export const metadata = { title: "Barrel: Input Harian" };
export const dynamic = "force-dynamic";

export default async function BarelInputPage({ searchParams }: { searchParams: Promise<{ tanggal?: string; line?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  const sp = await searchParams;
  const q = sp.tanggal;
  const awalLine = sp.line === "jiki" ? "jiki" : sp.line === "kakei" ? "kakei" : undefined;
  const today = todayJakarta();
  const tanggal = q && isValidDate(q) && q <= today ? q : today;
  const d = supaReady() ? await dataInput(tanggal) : null;
  const sudah = d?.hasil.length ? d.hasil.map((h) => h.diubah_oleh ?? h.diinput_oleh)[0] : null;
  return (
    <AppShell session={session} active="barel-input">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        {d ? (
          <InputBarel
            key={tanggal}
            awalLine={awalLine}
            stepper={<Stepper label={namaTanggal(tanggal)} prev={`/barel/input?tanggal=${addDays(tanggal, -1)}`} next={tanggal < today ? `/barel/input?tanggal=${addDays(tanggal, 1)}` : null} />}
            badges={
              <>
                {tanggal !== today && (
                  <a href="/barel/input" className="text-sm font-medium text-brand-600 hover:underline">
                    Ke hari ini
                  </a>
                )}
                {d && !d.adaSetting && <Pill tone="amber">Plan bulan ini belum diisi</Pill>}
                {d && d.adaSetting && !d.kerja && <Pill tone="slate">Hari libur (semua M/c dihitung tanpa plan)</Pill>}
                {sudah && <Pill tone="emerald">Sudah diinput · {sudah}</Pill>}
              </>
            }
            menit={d.menit}
            tanggal={tanggal}
            types={d.types}
            hasil={d.hasil}
            harian={d.harian}
            plan={d.plan}
            dipakai={d.dipakai}
            sebelum={d.sebelum}
          />
        ) : (
          <>
            <BarelHeader active="input" canInput canPlan title="Input Harian Barrel" />
            <div className="card p-6">Database produksi belum disambungkan.</div>
          </>
        )}
      </div>
    </AppShell>
  );
}
