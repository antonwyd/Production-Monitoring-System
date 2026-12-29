import PageHeader from "@/components/ui/PageHeader";
type TabKey = "ringkasan" | "induk" | "press" | "barel" | "molding" | "qa";

const TABS: { k: TabKey | "qa"; href: string | null; label: string }[] = [
  { k: "ringkasan", href: "/ppic", label: "Ringkasan" },
  { k: "induk", href: "/ppic/induk", label: "Plan Induk" },
  { k: "press", href: "/ppic/press", label: "Plan Press" },
  { k: "barel", href: "/ppic/barel", label: "Plan Barrel" },
  { k: "molding", href: "/ppic/molding", label: "Plan Molding" },
  { k: "qa", href: "/ppic/qa", label: "Plan QA" },
];

/** Header modul PPIC: judul + tab antar plan section (HP saja). */
export function PpicHeader({ active, title, sub, bulan, actions, children }: { active: TabKey; title: string; sub?: React.ReactNode; bulan?: string; actions?: React.ReactNode; children?: React.ReactNode }) {
  const q = bulan ? `?bulan=${bulan}` : "";
  return (
    <PageHeader modul="PPIC" title={title} sub={sub} active={active} actions={actions} tabs={TABS.map((t) => ({ k: t.k, href: t.href ? `${t.href}${q}` : null, label: t.label }))}>
      {children}
    </PageHeader>
  );
}

/** Banner kecil: siapa yang boleh mengubah plan. */
export function AksesPlan({ canEdit }: { canEdit: boolean }) {
  return canEdit ? (
    <div className="mb-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 ring-1 ring-emerald-200">
      <span aria-hidden>✎</span>
      <span>Anda bisa mengubah plan. Section produksi hanya bisa melihat plan ini.</span>
    </div>
  ) : (
    <div className="mb-4 flex items-start gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-600 ring-1 ring-slate-200">
      <span aria-hidden>👁</span>
      <span>Hanya lihat. Plan diinput dan diubah oleh PPIC.</span>
    </div>
  );
}
