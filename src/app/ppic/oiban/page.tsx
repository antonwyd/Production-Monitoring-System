import AppShell from "@/components/AppShell";
import { PpicHeader } from "@/components/ppic/ui";
import StandarPacking from "@/components/ppic/StandarPacking";
import { requirePageRole } from "@/lib/auth";
import { daftarOibanStandar } from "@/lib/oibanStandar";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "PPIC: Standar Packing" };
export const dynamic = "force-dynamic";

export default async function StandarPackingPage() {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const rows = await daftarOibanStandar();
  return (
    <AppShell session={session} active="ppic-oiban">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PpicHeader
          active="oiban"
          title="Standar Packing (pcs per oiban)"
          sub="Dipakai Input Harian Press dan Molding: leader cukup isi lot dan nomor oiban, qty terhitung otomatis."
        />
        <StandarPacking
          awal={rows.map((r) => ({ item: r.item, qty: r.qty }))}
          boleh={bolehEditPlan(session.role)}
        />
      </div>
    </AppShell>
  );
}
