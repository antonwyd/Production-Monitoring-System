import type { HariStatus, PdcaStatus } from "@/lib/barel/logic";

type TabKey = "dash" | "input" | "plan" | "pdca";
const TABS: { k: TabKey; href: string; label: string; who: "all" | "input" | "plan" }[] = [
  { k: "dash", href: "/barel", label: "Dashboard", who: "all" },
  { k: "input", href: "/barel/input", label: "Input Harian", who: "input" },
  { k: "pdca", href: "/barel/pdca", label: "PDCA", who: "all" },
  { k: "plan", href: "/barel/plan", label: "Plan & Master", who: "plan" },
];

export function BarelHeader({ active, canInput, canPlan, title, sub, children }: { active: TabKey; canInput: boolean; canPlan: boolean; title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 max-w-full">
          <a href="/section" className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 hover:underline">
            Section · Barrel
          </a>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
        </div>
        <nav className="flex max-w-full overflow-x-auto rounded-xl bg-slate-200/60 p-1 text-sm" aria-label="Menu Barrel">
          {TABS.filter((t) => t.who === "all" || (t.who === "input" ? canInput : canPlan)).map((t) => (
            <a
              key={t.k}
              href={t.href}
              aria-current={active === t.k ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${active === t.k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {t.label}
            </a>
          ))}
        </nav>
      </div>
      {children && <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>}
    </header>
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

export const PDCA_CLS: Record<PdcaStatus, string> = {
  belum: "bg-amber-50 text-amber-800 ring-amber-200",
  open: "bg-sky-50 text-sky-700 ring-sky-200",
  close: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};
export const PDCA_LABEL: Record<PdcaStatus, string> = { belum: "Belum diisi", open: "Open", close: "Close" };

export function PdcaChip({ s }: { s: PdcaStatus }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${PDCA_CLS[s]}`}>{PDCA_LABEL[s]}</span>;
}

/** Warna achievement seperti Excel: hijau >= 100%, kuning 90-99%, merah < 90%. */
export const achCls = (v: number | null) => (v == null ? "text-slate-400" : v >= 1 ? "text-emerald-700" : v >= 0.9 ? "text-amber-700" : "text-rose-700");
export const achBar = (v: number | null) => (v == null ? "bg-slate-300" : v >= 1 ? "bg-emerald-500" : v >= 0.9 ? "bg-amber-400" : "bg-rose-500");
