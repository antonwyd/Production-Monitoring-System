import AppShell from "@/components/AppShell";
import StokMolding from "@/components/molding/StokMolding";
import { MoldingHeader } from "@/components/molding/ui";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { stokMolding } from "@/lib/molding/data";

export const metadata = { title: "Molding: Stok & Kirim QA · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function MoldingStokPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const today = todayJakarta();
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) && q <= today.slice(0, 7) ? q : today.slice(0, 7);
  const asOf = bulan === today.slice(0, 7) ? today : `${bulan}-${String(new Date(Date.UTC(Number(bulan.slice(0, 4)), Number(bulan.slice(5)), 0)).getUTCDate()).padStart(2, "0")}`;
  const d = supaReady() ? await stokMolding(bulan) : null;
  const lead = session.role === "leader" || session.role === "admin";
  return (
    <AppShell session={session} active="molding-stok">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <MoldingHeader
          active="stok"
          canInput={lead}
          title="Stok & Kirim ke QA"
          sub="Stok hasil molding per type. Hasil molding menambah stok, kiriman ke QA mengurangi stok."
          actions={<Stepper label={namaBulan(bulan)} prev={`/molding/stok?bulan=${geserBulan(bulan, -1)}`} next={bulan < today.slice(0, 7) ? `/molding/stok?bulan=${geserBulan(bulan, 1)}` : null} />}
        />
        {d ? <StokMolding key={bulan} bulan={bulan} tanggal={asOf} rows={d.rows} kirimBulan={d.kirimBulan} canInput={lead} /> : <div className="card p-6">Database produksi belum disambungkan.</div>}
      </div>
    </AppShell>
  );
}
