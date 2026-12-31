import PageHeader from "@/components/ui/PageHeader";
import type { HariStatus } from "@/lib/barel/logic";

type TabKey = "dash" | "input" | "plan" | "pdca";
const TABS: { k: TabKey; href: string; label: string; who: "all" | "input" | "plan" }[] = [
  { k: "dash", href: "/barel", label: "Dashboard", who: "all" },
  { k: "input", href: "/barel/input", label: "Input Harian", who: "input" },
  { k: "pdca", href: "/barel/pdca", label: "PDCA", who: "all" },
  { k: "plan", href: "/barel/plan", label: "Monthly Production Plan", who: "all" },
];

export function BarelHeader({ active, canInput, canPlan, title, sub, actions, children }: { active: TabKey; canInput: boolean; canPlan: boolean; title: string; sub?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <PageHeader modul="Barrel" title={title} sub={sub} active={active} actions={actions} tabs={TABS.filter((t) => t.who === "all" || (t.who === "input" ? canInput : canPlan)).map((t) => ({ k: t.k, href: t.href, label: t.label }))}>
      {children}
    </PageHeader>
  );
}

export const HARI_CLS: Record<HariStatus, string> = {
  target: "bg-emerald-100 text-emerald-800",
  tidak: "bg-rose-100 text-rose-800",
  belum: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
  libur: "bg-slate-50 text-slate-300",
  nanti: "bg-white text-slate-300 ring-1 ring-inset ring-slate-100",
};
export const HARI_LABEL: Record<HariStatus, string> = { target: "Target", tidak: "Tidak target", belum: "Belum input", libur: "Libur", nanti: "-" };

/** Warna achievement seperti Excel: hijau >= 100%, kuning 90-99%, merah < 90%. */
export const achCls = (v: number | null) => (v == null ? "text-slate-400" : v >= 1 ? "text-emerald-700" : v >= 0.9 ? "text-amber-700" : "text-rose-700");
export const achBar = (v: number | null) => (v == null ? "bg-slate-300" : v >= 1 ? "bg-emerald-500" : v >= 0.9 ? "bg-amber-400" : "bg-rose-500");
