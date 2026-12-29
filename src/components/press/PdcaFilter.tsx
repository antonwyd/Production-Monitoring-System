"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Opt = { v: string; l: string };
export type FilterDef = { key: string; label: string; opts: Opt[] };

/** Baris filter: setiap pilihan langsung mengubah URL (bisa dibagikan / di-bookmark). */
export default function PdcaFilter({ defs }: { defs: FilterDef[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const aktif = defs.filter((d) => sp.get(d.key)).length;
  const set = (k: string, v: string) => {
    const q = new URLSearchParams(sp.toString());
    if (v) q.set(k, v);
    else q.delete(k);
    router.push(`${path}?${q.toString()}`, { scroll: false });
  };
  return (
    <div className="flex flex-wrap items-end gap-2">
      {defs.map((d) => (
        <label key={d.key} className="grid min-w-[120px] flex-1 gap-1 sm:flex-none">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{d.label}</span>
          <select
            value={sp.get(d.key) ?? ""}
            onChange={(e) => set(d.key, e.target.value)}
            className={`h-9 rounded-lg border-0 py-0 pl-2.5 pr-8 text-sm ring-1 ring-inset focus:ring-2 focus:ring-brand-600 ${sp.get(d.key) ? "bg-brand-50 font-medium text-brand-700 ring-brand-100" : "bg-white text-slate-700 ring-slate-200"}`}
          >
            {d.opts.map((o) => (
              <option key={o.v} value={o.v}>
                {o.l}
              </option>
            ))}
          </select>
        </label>
      ))}
      {aktif > 0 && (
        <button type="button" onClick={() => router.push(path, { scroll: false })} className="h-9 rounded-lg px-3 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800">
          Reset filter ({aktif})
        </button>
      )}
    </div>
  );
}
