import type { RingkasMc } from "@/lib/press/logic";
import { n0, n1, nShort, pct } from "./ui";

const tgl = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

/** Papan kondisi MC: running / mati di input terakhir, operator, type, actual vs plan hari itu, jam kerja. */
export function McBoard({ rows, sd }: { rows: RingkasMc[]; sd: string }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(168px,1fr))]">
      {rows.map((r) => {
        const t = r.terakhir;
        const hariIni = t?.tanggal === sd;
        const mati = t?.mc === "mati";
        const tanpaPlan = r.planBulan === 0 && !t;
        const p = t && t.plan > 0 ? t.actual / t.plan : null;
        const tone = tanpaPlan
          ? "bg-slate-50 ring-slate-200 text-slate-400"
          : !t
            ? "bg-amber-50/60 ring-amber-200"
            : mati
              ? "bg-rose-50 ring-rose-300"
              : "bg-white ring-emerald-200";
        return (
          <div key={r.mesin.id} className={`relative overflow-hidden rounded-xl p-3 ring-1 ${tone} ${mati ? "mc-mati" : ""}`} title={t?.penyebab ? `Penyebab: ${t.penyebab}` : undefined}>
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm font-bold text-slate-900">{r.mesin.kode}</span>
              {tanpaPlan ? (
                <span className="text-[10px] font-semibold uppercase text-slate-400">Idle</span>
              ) : !t ? (
                <span className="text-[10px] font-semibold uppercase text-amber-700">Belum input</span>
              ) : mati ? (
                <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  Mati
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  Running
                </span>
              )}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">{t?.type ?? r.type ?? "-"}</div>
            <div className="mt-2 flex items-center gap-1.5 text-xs">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2}>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
              </svg>
              <span className={`truncate font-medium ${t?.operator || r.operator ? "text-slate-800" : "text-slate-400"}`}>{t?.operator ?? r.operator ?? "operator -"}</span>
            </div>
            {t && (
              <>
                <div className="mt-2 flex items-baseline justify-between gap-1 whitespace-nowrap">
                  <span className={`text-lg font-bold tabular-nums ${mati ? "text-rose-700" : p == null ? "text-slate-700" : p >= 1 ? "text-emerald-700" : "text-rose-600"}`}>{mati ? "0%" : p == null ? n0(t.actual) : pct(p)}</span>
                  <span className="truncate text-[10px] tabular-nums text-slate-500">
                    {n0(t.actual)} / {n0(t.plan)}
                  </span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${mati ? "bg-rose-500" : p != null && p >= 1 ? "bg-emerald-500" : "bg-rose-400"}`} style={{ width: `${Math.min(100, (p ?? (mati ? 0 : 1)) * 100)}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] tabular-nums text-slate-500">
                  <span>
                    {n1(t.jam ?? 0)} j{t.ot ? <b className="text-amber-700"> +{n1(t.ot)} OT</b> : ""}
                  </span>
                  <span className={hariIni ? "" : "text-amber-700"}>{tgl(t.tanggal)}</span>
                </div>
                {mati && t.penyebab && <div className="mt-1 line-clamp-2 text-[10px] font-medium leading-snug text-rose-700">{t.penyebab}</div>}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Grafik batang per MC: plan vs actual s/d tanggal (horizontal, urut kode MC). */
export function McPlanActualChart({ rows }: { rows: RingkasMc[] }) {
  const data = rows.filter((r) => r.planSd > 0 || r.actualSd > 0);
  const max = Math.max(1, ...data.map((r) => Math.max(r.planSd, r.actualSd)));
  if (!data.length) return <p className="py-6 text-center text-sm text-slate-400">Belum ada data.</p>;
  return (
    <div className="grid gap-2">
      {data.map((r) => {
        const p = r.planSd > 0 ? r.actualSd / r.planSd : null;
        return (
          <div key={r.mesin.id} className="grid grid-cols-[52px_1fr_92px] items-center gap-3 text-xs">
            <span className="font-semibold text-slate-700">
              {r.mesin.kode}
              {r.hariMati > 0 && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-rose-600 align-middle" title={`${r.hariMati} hari MC mati`} />}
            </span>
            <div className="relative h-5">
              <div className="absolute inset-y-0 left-0 rounded bg-slate-200" style={{ width: `${(r.planSd / max) * 100}%` }} title={`Plan ${n0(r.planSd)}`} />
              <div
                className={`anim-bar absolute left-0 top-1 h-3 rounded ${p == null ? "bg-slate-400" : p >= 1 ? "bg-emerald-500" : p >= 0.9 ? "bg-amber-400" : "bg-rose-500"}`}
                style={{ width: `${(r.actualSd / max) * 100}%` }}
                title={`Actual ${n0(r.actualSd)}`}
              />
            </div>
            <span className="text-right tabular-nums">
              <b className={p == null ? "text-slate-600" : p >= 1 ? "text-emerald-700" : "text-rose-600"}>{pct(p)}</b> <span className="text-slate-400">{nShort(r.actualSd)}</span>
            </span>
          </div>
        );
      })}
      <div className="mt-1 flex flex-wrap gap-4 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-5 rounded bg-slate-200" /> Plan s/d
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-emerald-500" /> Actual ≥ plan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-rose-500" /> Actual &lt; plan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-600" /> Pernah mati bulan ini
        </span>
      </div>
    </div>
  );
}

/** Grafik jam kerja MC per mesin: normal + overtime, dibanding jam tersedia (hari plan × jam normal). */
export function McJamChart({ rows, jamHari }: { rows: RingkasMc[]; jamHari: number }) {
  const data = rows.map((r) => ({ r, tersedia: r.hari.filter((h) => h.plan > 0 && h.actual != null).length * Number(r.mesin.jam_plan_hari ?? jamHari) })).filter((x) => x.r.jamNormal + x.r.jamOt > 0 || x.tersedia > 0);
  const max = Math.max(1, ...data.map((x) => Math.max(x.tersedia, x.r.jamNormal + x.r.jamOt)));
  if (!data.length) return <p className="py-6 text-center text-sm text-slate-400">Jam kerja belum diisi.</p>;
  return (
    <div className="grid gap-2">
      {data.map(({ r, tersedia }) => (
        <div key={r.mesin.id} className="grid grid-cols-[52px_1fr_92px] items-center gap-3 text-xs">
          <span className="font-semibold text-slate-700">{r.mesin.kode}</span>
          <div className="relative h-5 rounded bg-slate-50">
            <div className="anim-bar absolute inset-y-1 left-0 flex overflow-hidden rounded" style={{ width: `${((r.jamNormal + r.jamOt) / max) * 100}%` }}>
              <div className="h-full bg-sky-600" style={{ width: `${(r.jamNormal / Math.max(1e-9, r.jamNormal + r.jamOt)) * 100}%` }} title={`Normal ${n1(r.jamNormal)} jam`} />
              <div className="h-full flex-1 bg-amber-400" title={`OT ${n1(r.jamOt)} jam`} />
            </div>
            {tersedia > 0 && <div className="absolute inset-y-0 w-0.5 bg-slate-700" style={{ left: `${(tersedia / max) * 100}%` }} title={`Jam tersedia ${n1(tersedia)}`} />}
          </div>
          <span className="text-right tabular-nums text-slate-600">
            <b className="text-slate-900">{n1(r.jamNormal)}</b>
            {r.jamOt > 0 && <b className="text-amber-700"> +{n1(r.jamOt)}</b>} j
          </span>
        </div>
      ))}
      <div className="mt-1 flex flex-wrap gap-4 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-sky-600" /> Jam normal
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-5 rounded bg-amber-400" /> Overtime
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-0.5 bg-slate-700" /> Jam tersedia (hari ada plan × running time standar MC, default {jamHari} jam)
        </span>
      </div>
    </div>
  );
}
