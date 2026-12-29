/** Kepala halaman standar modul produksi: label modul, judul, keterangan, aksi di kanan.
 *  Tab antar-halaman hanya tampil di HP/tablet (di desktop sudah ada sidebar). */
export type HeaderTab = { k: string; href: string | null; label: string };

export default function PageHeader({ modul, title, sub, tabs, active, actions, children }: { modul: string; title: string; sub?: React.ReactNode; tabs?: HeaderTab[]; active?: string; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-3xl">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">{modul}</div>
          <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight text-slate-900">{title}</h1>
          {sub && <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{sub}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {tabs && tabs.length > 0 && (
        <nav className="mt-4 flex max-w-full overflow-x-auto rounded-xl bg-slate-200/60 p-1 text-sm lg:hidden" aria-label={`Menu ${modul}`}>
          {tabs.map((t) =>
            t.href ? (
              <a
                key={t.k}
                href={t.href}
                aria-current={active === t.k ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${active === t.k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                {t.label}
              </a>
            ) : (
              <span key={t.k} className="cursor-default whitespace-nowrap rounded-lg px-3 py-1.5 font-medium text-slate-400">
                {t.label}
              </span>
            ),
          )}
        </nav>
      )}
      {children && <div className="mt-4 flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
