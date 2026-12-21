type TabKey = "ringkasan" | "press" | "barel";

const TABS: { k: TabKey | "qa"; href: string | null; label: string }[] = [
  { k: "ringkasan", href: "/ppic", label: "Ringkasan" },
  { k: "press", href: "/ppic/press", label: "Plan Press" },
  { k: "barel", href: "/ppic/barel", label: "Plan Barrel" },
  { k: "qa", href: null, label: "Plan QA · segera" },
];

/** Header modul PPIC: judul + tab antar plan section. */
export function PpicHeader({ active, title, sub, bulan, children }: { active: TabKey; title: string; sub?: React.ReactNode; bulan?: string; children?: React.ReactNode }) {
  const q = bulan ? `?bulan=${bulan}` : "";
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 max-w-full">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">PPIC · Planning</div>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
        </div>
        <nav className="flex max-w-full overflow-x-auto rounded-xl bg-slate-200/60 p-1 text-sm" aria-label="Menu PPIC">
          {TABS.map((t) =>
            t.href ? (
              <a
                key={t.k}
                href={`${t.href}${q}`}
                aria-current={active === t.k ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${active === t.k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                {t.label}
              </a>
            ) : (
              <span key={t.k} className="cursor-default whitespace-nowrap rounded-lg px-3 py-1.5 font-medium text-slate-400" title="Tahap berikutnya">
                {t.label}
              </span>
            ),
          )}
        </nav>
      </div>
      {children && <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>}
    </header>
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
