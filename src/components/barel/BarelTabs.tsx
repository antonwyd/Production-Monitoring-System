"use client";
import { type ReactNode, useState } from "react";

export type BarelTab = { key: string; label: string; node: ReactNode };

/** Satu kartu dengan tab untuk tabel rincian (per hari, rekap type, rekap part). */
export default function BarelTabs({ title, sub, tabs, awal }: { title: string; sub: string; tabs: BarelTab[]; awal?: string }) {
  const [aktif, setAktif] = useState(awal && tabs.some((t) => t.key === awal) ? awal : tabs[0]?.key);
  return (
    <section id="rincian" className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500">{sub}</p>
        </div>
        <div role="tablist" aria-label={title} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={aktif === t.key}
              onClick={() => setAktif(t.key)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${aktif === t.key ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tabs.map((t) => (
        <div key={t.key} role="tabpanel" hidden={aktif !== t.key}>
          {t.node}
        </div>
      ))}
    </section>
  );
}
