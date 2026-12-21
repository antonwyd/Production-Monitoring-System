"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GrafikHarian, GrafikKumulatif, type Harian } from "./PressDash";
import { n0, pct } from "./ui";

/** Tombol "Grafik" di tabel per mesin: pop-up plan vs actual harian + kumulatif satu MC. */
export default function McGrafik({
  kode,
  type,
  operator,
  planSd,
  actualSd,
  planBulan,
  data,
}: {
  kode: string;
  type: string;
  operator: string | null;
  planSd: number;
  actualSd: number;
  planBulan: number;
  data: Harian[];
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [open]);
  const ach = planSd ? actualSd / planSd : null;
  const tone =
    ach == null
      ? "text-slate-500"
      : ach >= 1
        ? "text-emerald-600"
        : ach >= 0.9
          ? "text-amber-600"
          : "text-rose-600";
  const mati = data.filter((x) => x.mati);
  const kurang = data.filter(
    (x) => !x.mati && x.act != null && x.plan > 0 && x.act < x.plan,
  );
  const tgl = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
        aria-label={`Grafik ${kode}`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </svg>
        Grafik
      </button>
      {open &&
        createPortal(
          <div
            className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`Grafik ${kode}`}
            onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          >
            <div className="max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-t-2xl bg-white text-left shadow-2xl sm:rounded-2xl">
              <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-12 place-items-center rounded-xl bg-slate-900 text-sm font-bold text-white">
                    {kode.replace("MC", "")}
                  </span>
                  <div className="leading-tight">
                    <div className="text-lg font-semibold text-slate-900">
                      {kode} · {type}
                    </div>
                    <div className="text-sm text-slate-500">
                      {operator
                        ? `Operator ${operator}`
                        : "Operator belum diisi"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Tutup"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <div className="grid gap-5 p-5 sm:p-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Result s/d", n0(actualSd), "text-slate-900"],
                    ["Plan s/d", n0(planSd), "text-slate-700"],
                    ["Pencapaian", pct(ach), tone],
                    ["Plan bulan", n0(planBulan), "text-slate-700"],
                  ].map(([l, v, c]) => (
                    <div key={l} className="rounded-xl bg-slate-50 px-4 py-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        {l}
                      </div>
                      <div
                        className={`mt-0.5 text-xl font-bold tabular-nums ${c}`}
                      >
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-800">
                      Plan vs actual per hari
                    </h3>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-0.5 w-4 bg-slate-900" />
                        Plan
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                        Capai
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                        Kurang
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <b className="text-rose-600">M</b>MC mati
                      </span>
                    </div>
                  </div>
                  <GrafikHarian data={data} />
                </div>
                <div>
                  <h3 className="mb-1 text-sm font-semibold text-slate-800">
                    Kumulatif plan vs actual
                  </h3>
                  <GrafikKumulatif data={data} uid={`kum-${kode}`} />
                </div>
                {(mati.length > 0 || kurang.length > 0) && (
                  <div className="rounded-xl border border-slate-200">
                    <div className="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800">
                      Hari mati / di bawah plan
                    </div>
                    <ul className="divide-y divide-slate-100 text-sm">
                      {[...mati, ...kurang]
                        .sort((a, b) => a.d.localeCompare(b.d))
                        .map((x) => (
                          <li
                            key={x.d}
                            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2"
                          >
                            <span className="w-12 font-semibold tabular-nums text-slate-700">
                              {tgl(x.d)}
                            </span>
                            {x.mati ? (
                              <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                                MATI
                              </span>
                            ) : (
                              <span className="tabular-nums text-rose-600">
                                {n0(x.act ?? 0)} / {n0(x.plan)}
                              </span>
                            )}
                            <span className="min-w-0 flex-1 text-slate-500">
                              {x.ket || "Penyebab belum diisi"}
                            </span>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
