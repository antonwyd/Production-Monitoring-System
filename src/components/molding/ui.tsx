import PageHeader from "@/components/ui/PageHeader";

export type MoldingTab = "dash" | "input" | "stok" | "plan" | "pdca" | "laporan" | "master";
const TABS: { k: MoldingTab; href: string; label: string; who: "all" | "leader" }[] = [
  { k: "dash", href: "/molding", label: "Plan vs Actual", who: "all" },
  { k: "input", href: "/molding/input", label: "Input Hasil", who: "leader" },
  { k: "stok", href: "/molding/stok", label: "Stok & Kirim QA", who: "all" },
  { k: "plan", href: "/molding/plan", label: "Monthly Production Plan", who: "all" },
  { k: "pdca", href: "/molding/pdca", label: "Masalah & PDCA", who: "all" },
  { k: "laporan", href: "/molding/laporan", label: "Laporan", who: "all" },
  { k: "master", href: "/molding/master", label: "Type per MC", who: "leader" },
];

/** Kepala halaman Molding (pola sama dengan Press). */
export function MoldingHeader({ active, canInput, title, sub, actions, children }: { active: MoldingTab; canInput: boolean; title: string; sub?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <PageHeader modul="Molding" title={title} sub={sub} active={active} actions={actions} tabs={TABS.filter((t) => t.who === "all" || canInput).map((t) => ({ k: t.k, href: t.href, label: t.label }))}>
      {children}
    </PageHeader>
  );
}
