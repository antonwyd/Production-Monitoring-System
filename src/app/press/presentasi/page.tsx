import AppShell from "@/components/AppShell";
import DeckPage from "@/components/deck/DeckPage";
import { requirePageRole } from "@/lib/auth";
import { supaReady } from "@/lib/db/supa";
import { deckPress } from "@/lib/deck/press";
import { laporanPress, periodePress } from "@/lib/press/laporan";

export const metadata = { title: "Press: Presentasi · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressPresentasiPage({ searchParams }: { searchParams: Promise<{ bulan?: string; sd?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = await searchParams;
  const { bulan, sd } = periodePress(new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => typeof e[1] === "string")));
  return (
    <AppShell session={session} active="press">
      {supaReady() ? <DeckPage d={deckPress(await laporanPress(bulan, sd))} modul="Press" back={`/press?bulan=${bulan}&sd=${sd}`} unduh={`/api/press/presentasi.pptx?bulan=${bulan}&sd=${sd}`} /> : <div className="p-6">Database produksi belum disambungkan.</div>}
    </AppShell>
  );
}
