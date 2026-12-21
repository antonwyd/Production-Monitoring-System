"use client";

/** Bar atas beranda Pilih Modul (tanpa sidebar): logo, nama user, keluar. */
export default function HomeTopBar({ name, role }: { name: string; role: string }) {
  const inisial = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-2.5 lg:px-8">
        <img src="/logo-tki.png" alt="PT. Takai Seiki Indonesia" className="h-8 w-auto sm:h-9" />
        <div className="hidden border-l border-slate-200 pl-3 leading-tight sm:block">
          <div className="text-sm font-bold text-slate-900">Production Monitoring System</div>
          <div className="text-[11px] text-slate-500">PT Takai Seiki Indonesia</div>
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <div className="hidden text-right leading-tight sm:block">
            <div className="text-sm font-semibold text-slate-900">{name}</div>
            <div className="text-[11px] text-slate-500">{role}</div>
          </div>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{inisial}</div>
          <button
            title="Keluar"
            aria-label="Keluar"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-brand-600"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              window.location.href = "/login";
            }}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
