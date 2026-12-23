import AppShell from "@/components/AppShell";
import DeckPage from "@/components/deck/DeckPage";
import { requirePageRole } from "@/lib/auth";
import { laporanBarelQuery } from "@/lib/barel/laporan";
import { supaReady } from "@/lib/db/supa";
import { deckBarel } from "@/lib/deck/barel";

export const metadata = { title: "Barrel: Presentasi · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function BarelPresentasiPage({ searchParams }: { searchParams: Promise<{ bulan?: string; sd?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = new URLSearchParams(Object.entries(await searchParams).filter((e): e is [string, string] => typeof e[1] === "string"));
  if (!supaReady())
    return (
      <AppShell session={session} active="barel">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const { r, pdca } = await laporanBarelQuery(q);
  const qs = `bulan=${r.bulan}&sd=${r.sd}`;
  return (
    <AppShell session={session} active="barel">
      <DeckPage d={deckBarel(r, pdca)} modul="Barrel" back={`/barel?${qs}`} unduh={`/api/barel/presentasi.pptx?${qs}`} />
    </AppShell>
  );
}
