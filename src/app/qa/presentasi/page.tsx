import AppShell from "@/components/AppShell";
import DeckPage from "@/components/deck/DeckPage";
import { requirePageRole } from "@/lib/auth";
import { deckQa } from "@/lib/deck/qa";
import { laporanQa } from "@/lib/deck/qaLaporan";

export const metadata = { title: "QA: Presentasi · QA Production" };
export const dynamic = "force-dynamic";

export default async function QaPresentasiPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin"]);
  const r = await laporanQa((await searchParams).month);
  return (
    <AppShell session={session} active="production-report">
      <DeckPage d={deckQa(r)} modul="QA" back={`/production-report/rekap?month=${r.month}`} unduh={`/api/qa/presentasi.pptx?month=${r.month}`} />
    </AppShell>
  );
}
