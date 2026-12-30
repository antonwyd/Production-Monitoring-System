import AppShell from "@/components/AppShell";
import InputMolding from "@/components/molding/InputMolding";
import { MoldingHeader } from "@/components/molding/ui";
import { namaTanggal, Pill, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, isValidDate, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataInput } from "@/lib/molding/data";
import { daftarOperatorMolding } from "@/lib/molding/operator";
import { petaOibanStandar } from "@/lib/oibanStandar";

export const metadata = { title: "Molding: Input Hasil · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function MoldingInputPage({ searchParams }: { searchParams: Promise<{ tanggal?: string }> }) {
  const session = await requirePageRole(["leader", "admin"]);
  const q = (await searchParams).tanggal;
  const today = todayJakarta();
  const tanggal = q && isValidDate(q) && q <= today ? q : today;
  const [d, opMaster, stdOiban] = await Promise.all([supaReady() ? dataInput(tanggal) : null, daftarOperatorMolding(), petaOibanStandar()]);
  const tanpaType = d ? d.typeAktif.filter((t) => !t.type).length : 0;
  const operators = d ? [...new Set([...opMaster, ...d.mesin.map((m) => m.operator), ...d.hasil.map((h) => h.operator)].filter((x): x is string => !!x?.trim()))].sort((a, b) => a.localeCompare(b, "id")) : opMaster;
  return (
    <AppShell session={session} active="molding-input">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <MoldingHeader
          active="input"
          canInput
          title="Input Hasil Harian"
          sub="Pilih MC, isi qty, lalu Simpan. Type otomatis dari Type per MC; hari ganti type isi 2 baris supaya qty masuk ke type yang benar."
          actions={<Stepper label={namaTanggal(tanggal)} prev={`/molding/input?tanggal=${addDays(tanggal, -1)}`} next={tanggal < today ? `/molding/input?tanggal=${addDays(tanggal, 1)}` : null} />}
        >
          {tanggal !== today && (
            <a href="/molding/input" className="text-sm font-medium text-brand-600 hover:underline">
              Ke hari ini
            </a>
          )}
          {d && (d.revisi == null ? <Pill tone="amber">Plan bulan ini belum diisi PPIC</Pill> : <Pill tone="brand">Plan: {d.revisi === 0 ? "Original" : `revisi ${d.revisi}`}</Pill>)}
          {tanpaType > 0 && (
            <a href="/molding/master">
              <Pill tone="amber">{tanpaType} MC belum punya type, isi di Type per MC</Pill>
            </a>
          )}
        </MoldingHeader>
        {d ? <InputMolding key={tanggal} tanggal={tanggal} mesin={d.mesin} plan={d.plan} hasil={d.hasil} typeAktif={d.typeAktif} types={d.types} operators={operators} stdOiban={stdOiban} oiban={d.oiban} lotTerakhir={d.lotTerakhir} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
