import type { Status } from "@/lib/press/logic";
import { STATUS_LABEL } from "@/lib/press/logic";

// Sistem tampilan Press (PPCIMS). Satu palet status dipakai di semua halaman:
// hijau = On Target (tepat 100%), biru = Over, merah = Loss, kuning = belum diisi, ungu = plan > kapasitas.
export const STATUS_DOT: Record<Status, string> = {
  on: "bg-emerald-500",
  over: "bg-sky-500",
  loss: "bg-rose-500",
  belum: "bg-amber-400",
  libur: "bg-slate-300",
};
export const STATUS_TEXT: Record<Status, string> = {
  on: "text-emerald-700",
  over: "text-sky-700",
  loss: "text-rose-700",
  belum: "text-amber-700",
  libur: "text-slate-400",
};
export const STATUS_CLS: Record<Status, string> = {
  on: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  over: "bg-sky-50 text-sky-700 ring-sky-200",
  loss: "bg-rose-50 text-rose-700 ring-rose-200",
  belum: "bg-amber-50 text-amber-800 ring-amber-200",
  libur: "bg-slate-50 text-slate-500 ring-slate-200",
};
/** Warna sel heatmap: lembut, makin pekat makin jauh dari 100%. */
export function heatCls(s: Status, pctVal: number | null): string {
  if (s === "on") return "bg-emerald-100 text-emerald-800";
  if (s === "over") return "bg-sky-100 text-sky-800";
  if (s === "loss") return pctVal != null && pctVal < 0.85 ? "bg-rose-300 text-rose-950" : "bg-rose-100 text-rose-800";
  if (s === "belum") return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200";
  return "bg-transparent text-slate-300";
}
// Dipakai halaman lama; dibiarkan sebagai alias.
export const CELL_CLS = STATUS_CLS;

export function StatusChip({ s, label }: { s: Status; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${STATUS_CLS[s]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[s]}`} />
      {label ?? STATUS_LABEL[s]}
    </span>
  );
}

type TabKey = "dash" | "input" | "kirim" | "stok" | "plan" | "pdca" | "master";
const TABS: { k: TabKey; href: string; label: string; who: "all" | "leader" }[] = [
  { k: "dash", href: "/press", label: "Plan vs Actual", who: "all" },
  { k: "input", href: "/press/input", label: "Input Hasil", who: "leader" },
  { k: "kirim", href: "/press/kirim", label: "Kirim ke Barrel", who: "leader" },
  { k: "stok", href: "/press/stok", label: "Stok", who: "all" },
  { k: "plan", href: "/press/plan", label: "Plan PPIC", who: "all" },
  { k: "pdca", href: "/press/pdca", label: "Masalah & PDCA", who: "all" },
  { k: "master", href: "/press/master", label: "Master MC", who: "leader" },
];

/** Kepala halaman Press: judul, keterangan singkat, tab segmented. */
export function PressHeader({ active, canInput, title, sub, children }: { active: TabKey; canInput: boolean; title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 max-w-full">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">Press · PPCIMS</div>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
        </div>
        <nav className="flex max-w-full overflow-x-auto rounded-xl bg-slate-200/60 p-1 text-sm lg:hidden" aria-label="Menu Press">
          {TABS.filter((t) => t.who === "all" || canInput).map((t) => (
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

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI_PANJANG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const namaBulan = (bulan: string) => `${BULAN[Number(bulan.slice(5, 7)) - 1]} ${bulan.slice(0, 4)}`;
export const namaTanggal = (d: string) => `${HARI_PANJANG[new Date(`${d}T00:00:00Z`).getUTCDay()]}, ${Number(d.slice(8))} ${BULAN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
export function geserBulan(bulan: string, n: number) {
  const [y, m] = bulan.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Navigasi ‹ bulan › berupa tautan (tanpa tombol "Tampilkan"). */
export function Stepper({ label, prev, next }: { label: string; prev: string | null; next: string | null }) {
  const btn = "grid h-9 w-9 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900";
  return (
    <div className="inline-flex items-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
      {prev ? (
        <a href={prev} className={btn} aria-label="Sebelumnya">
          ‹
        </a>
      ) : (
        <span className={`${btn} opacity-30`}>‹</span>
      )}
      <span className="min-w-[150px] px-2 text-center text-sm font-semibold text-slate-800">{label}</span>
      {next ? (
        <a href={next} className={btn} aria-label="Berikutnya">
          ›
        </a>
      ) : (
        <span className={`${btn} opacity-30`}>›</span>
      )}
    </div>
  );
}

export function Pill({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "brand" | "purple" | "amber" | "emerald" | "rose" }) {
  const c = {
    slate: "bg-white text-slate-600 ring-slate-200",
    brand: "bg-brand-50 text-brand-700 ring-brand-100",
    purple: "bg-purple-50 text-purple-700 ring-purple-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    rose: "bg-rose-50 text-rose-700 ring-rose-200",
  }[tone];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${c}`}>{children}</span>;
}

export function Panel({ title, sub, right, children, className = "", pad = true }: { title?: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`rounded-2xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04),0_8px_24px_-12px_rgb(15_23_42/0.12)] ring-1 ring-slate-200/70 ${className}`}>
      {(title || right) && (
        <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-4">
          <div>
            {title && <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>}
            {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      <div className={pad ? "p-5" : "pt-3"}>{children}</div>
    </section>
  );
}

/** Bar tipis actual vs plan; garis 100% di ujung. */
export function Meter({ ratio, s }: { ratio: number | null; s: Status }) {
  const w = ratio == null ? 0 : Math.min(ratio, 1.1) / 1.1;
  return (
    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`absolute inset-y-0 left-0 rounded-full ${STATUS_DOT[s]}`} style={{ width: `${w * 100}%` }} />
      <div className="absolute inset-y-0 w-px bg-slate-400" style={{ left: `${(1 / 1.1) * 100}%` }} />
    </div>
  );
}

export const n0 = (v: number | null | undefined) => (v == null ? "-" : v.toLocaleString("id-ID", { maximumFractionDigits: 0 }));
export const n1 = (v: number | null | undefined) => (v == null ? "-" : v.toLocaleString("id-ID", { maximumFractionDigits: 1 }));
export const pct = (v: number | null | undefined) => (v == null ? "-" : `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`);
/** Angka ringkas: 25,5 jt / 120 rb. */
export const nShort = (v: number) =>
  Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 2 })} jt` : Math.abs(v) >= 1e4 ? `${(v / 1e3).toLocaleString("id-ID", { maximumFractionDigits: 1 })} rb` : n0(v);
/** "24.000" -> 24000; kosong -> null. */
export const parseId = (s: string) => {
  const t = s.replace(/\./g, "").replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
};
/** Tampilkan digit dengan titik ribuan saat mengetik. */
export const fmtDigits = (s: string) => {
  const d = s.replace(/[^\d]/g, "");
  return d ? Number(d).toLocaleString("id-ID") : "";
};
