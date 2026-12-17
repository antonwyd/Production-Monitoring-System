import type { Prioritas, Tahap } from "@/lib/press/pdca-logic";

/** Status utama dengan teks + ikon (tidak hanya warna). */
export function StatusBadge({ closed, overdue, size = "sm" }: { closed: boolean; overdue: boolean; size?: "sm" | "lg" }) {
  const pad = size === "lg" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs";
  if (closed) return <span className={`inline-flex items-center gap-1 rounded-full bg-emerald-600 font-semibold text-white ${pad}`}>✓ Closed</span>;
  if (overdue) return <span className={`inline-flex items-center gap-1 rounded-full bg-rose-600 font-semibold text-white ${pad}`}>⚠ Overdue</span>;
  return <span className={`inline-flex items-center gap-1 rounded-full bg-amber-50 font-semibold text-amber-800 ring-1 ring-amber-300 ${pad}`}>● Open</span>;
}

const PRI: Record<Prioritas, string> = {
  Critical: "bg-rose-600 text-white",
  High: "bg-orange-100 text-orange-800 ring-1 ring-orange-200",
  Medium: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  Low: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};
export function PrioBadge({ p }: { p: Prioritas }) {
  return <span className={`inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${PRI[p] ?? PRI.Medium}`}>{p}</span>;
}

export function TahapText({ t }: { t: Tahap }) {
  return <span className="text-xs font-medium text-slate-600">Tahap: {t}</span>;
}

export function Pdca({ l }: { l: { P: boolean; D: boolean; C: boolean; A: boolean } }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`P ${l.P ? "selesai" : "belum"}, D ${l.D ? "selesai" : "belum"}, C ${l.C ? "selesai" : "belum"}, A ${l.A ? "selesai" : "belum"}`}>
      {(["P", "D", "C", "A"] as const).map((k) => (
        <span key={k} className={`grid h-5 w-5 place-items-center rounded text-[10px] font-bold ${l[k] ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"}`}>
          {k}
        </span>
      ))}
    </span>
  );
}
