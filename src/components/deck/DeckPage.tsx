import PageHeader from "@/components/ui/PageHeader";
import type { Deck } from "@/lib/deck/types";
import DeckPreview from "./DeckPreview";

/** Halaman pratinjau presentasi: lihat semua slide dulu, lalu unduh PowerPoint. */
export default function DeckPage({ d, modul, back, unduh }: { d: Deck; modul: string; back: string; unduh: string }) {
  return (
    <div className="w-full px-4 pb-16 pt-6 lg:px-8">
      <PageHeader
        modul={modul}
        title={`Presentasi ${d.periode}`}
        sub={`${d.slides.length} slide · pratinjau sama dengan file PowerPoint. Grafik di PowerPoint bisa diedit.`}
        actions={
          <>
            <a href={back} className="btn-secondary h-10 px-4 text-sm">
              Kembali
            </a>
            <a href={unduh} className="btn-primary h-10 px-4 text-sm">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
              </svg>
              Unduh PowerPoint
            </a>
          </>
        }
      />
      <div className="mx-auto max-w-[1180px]">
        <DeckPreview d={d} />
        <div className="mt-10 flex justify-center">
          <a href={unduh} className="btn-primary h-11 px-6">
            Unduh PowerPoint ({d.slides.length} slide)
          </a>
        </div>
      </div>
    </div>
  );
}
