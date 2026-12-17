import type { Status } from "@/lib/press/logic";
import { STATUS_LABEL } from "@/lib/press/logic";

// Warna status PPCIMS: hijau On, biru Over, merah Loss, kuning belum diisi.
export const STATUS_CLS: Record<Status, string> = {
  on: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  over: "bg-blue-100 text-blue-800 ring-blue-300",
  loss: "bg-red-100 text-red-800 ring-red-300",
  belum: "bg-amber-100 text-amber-800 ring-amber-300",
  libur: "bg-slate-100 text-slate-500 ring-slate-200",
};
export const CELL_CLS: Record<Status, string> = {
  on: "bg-emerald-500 text-white",
  over: "bg-blue-500 text-white",
  loss: "bg-red-500 text-white",
  belum: "bg-amber-200 text-amber-900",
  libur: "bg-slate-50 text-slate-300",
};

export function StatusChip({ s }: { s: Status }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${STATUS_CLS[s]}`}>{STATUS_LABEL[s]}</span>;
}

export function PressTabs({ active, canInput }: { active: "dash" | "input" | "plan" | "master"; canInput: boolean }) {
  const tabs = [
    { k: "dash", href: "/press", label: "Plan vs Actual" },
    ...(canInput ? [{ k: "input", href: "/press/input", label: "Input Hasil" }] : []),
    { k: "plan", href: "/press/plan", label: "Plan PPIC" },
    ...(canInput ? [{ k: "master", href: "/press/master", label: "Master MC" }] : []),
  ];
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <a key={t.k} href={t.href} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${active === t.k ? "bg-brand-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
          {t.label}
        </a>
      ))}
    </div>
  );
}

export const n0 = (v: number | null | undefined) => (v == null ? "-" : v.toLocaleString("id-ID", { maximumFractionDigits: 0 }));
export const n1 = (v: number | null | undefined) => (v == null ? "-" : v.toLocaleString("id-ID", { maximumFractionDigits: 1 }));
export const pct = (v: number | null | undefined) => (v == null ? "-" : `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`);
