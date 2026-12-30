"use client";
import { useMemo, useState } from "react";
import { LINE_LABEL, LINES, type Line } from "@/lib/barel/logic";
import { ALASAN_EKSEKUSI, batasPlanAwal, gabungAlasan, labelTanggal, pecahAlasan } from "@/lib/planLapis";
import { n0, parseId } from "@/components/press/ui";

type Hari = { tanggal: string; kerja: boolean };
type Eks = { tanggal: string; line: Line; exec_mc: number; alasan_plan: string | null };
type Sel = { mc: string; kat: string; cat: string };

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const fmt = (v: number) => String(v).replace(".", ",");
const clean = (s: string) => s.replace(/[^\d,]/g, "");

/**
 * Eksekusi Plan Barrel: plan M/c per hari per line yang diubah PPIC selama bulan berjalan.
 * Kosong = ikut Plan Awal. Tanggal lewat & hari ini terkunci (admin boleh koreksi).
 */
export default function EksekusiBarel({
  bulan,
  kal,
  planMc,
  eksekusi,
  today,
  terkunci,
  readOnly,
  isAdmin,
}: {
  bulan: string;
  kal: Hari[];
  planMc: Record<Line, number>;
  eksekusi: Eks[];
  today: string;
  terkunci: boolean;
  readOnly: boolean;
  isAdmin: boolean;
}) {
  const init = useMemo(() => {
    const m: Record<string, Sel> = {};
    for (const e of eksekusi) {
      const a = pecahAlasan(e.alasan_plan);
      m[`${e.tanggal}|${e.line}`] = { mc: fmt(Number(e.exec_mc)), kat: a.k ?? "Lainnya", cat: a.k ? a.catatan : (e.alasan_plan ?? "") };
    }
    return m;
  }, [eksekusi]);
  const [val, setVal] = useState(init);
  const [semua, setSemua] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const kunci = (d: string) => readOnly || (!isAdmin && d <= today);
  const awal = (h: Hari, L: Line) => (h.kerja ? planMc[L] : 0);
  const get = (d: string, L: Line) => val[`${d}|${L}`];
  const nilai = (h: Hari, L: Line) => {
    const v = get(h.tanggal, L);
    return v && v.mc.trim() !== "" ? (parseId(v.mc) ?? 0) : awal(h, L);
  };
  const ubah = (d: string, L: Line, p: Partial<Sel>) =>
    setVal((x) => {
      const cur = x[`${d}|${L}`] ?? { mc: "", kat: "", cat: "" };
      return { ...x, [`${d}|${L}`]: { ...cur, ...p } };
    });
  const kembalikan = (d: string, L: Line) =>
    setVal((x) => {
      const y = { ...x };
      delete y[`${d}|${L}`];
      return y;
    });

  const sig = (m: Record<string, Sel>) =>
    JSON.stringify(
      Object.entries(m)
        .filter(([, v]) => v.mc.trim() !== "")
        .map(([k, v]) => [k, parseId(v.mc), v.kat, v.cat.trim()])
        .sort(),
    );
  const berubahKeys = useMemo(() => {
    const keys = new Set([...Object.keys(init), ...Object.keys(val)]);
    return [...keys].filter((k) => {
      const a = init[k];
      const b = val[k];
      const na = a && a.mc.trim() !== "" ? JSON.stringify([parseId(a.mc), a.kat, a.cat.trim()]) : "";
      const nb = b && b.mc.trim() !== "" ? JSON.stringify([parseId(b.mc), b.kat, b.cat.trim()]) : "";
      return na !== nb;
    });
  }, [init, val]);
  const berubah = sig(val) !== sig(init);

  const tampil = kal.filter((h) => semua || h.kerja || LINES.some((L) => get(h.tanggal, L)?.mc.trim()));
  const tot = (L: Line, f: (h: Hari, L: Line) => number) => kal.reduce((a, h) => a + f(h, L), 0);
  const hariUbah = new Set(
    Object.entries(val)
      .filter(([, v]) => v.mc.trim() !== "")
      .map(([k]) => k.split("|")[0]),
  ).size;
  const besok = kal.find((h) => !kunci(h.tanggal))?.tanggal;

  async function simpan() {
    setMsg(null);
    const items = berubahKeys.map((k) => {
      const [tanggal, line] = k.split("|") as [string, Line];
      const v = val[k];
      const h = kal.find((x) => x.tanggal === tanggal)!;
      const mc = v && v.mc.trim() !== "" ? (parseId(v.mc) ?? 0) : null;
      // Sama dengan Plan Awal = tidak ada eksekusi.
      const exec = mc == null || mc === awal(h, line) ? null : mc;
      return { tanggal, line, exec_mc: exec, alasan: exec == null ? null : gabungAlasan(v.kat, v.cat) };
    });
    const tanpa = items.find((i) => i.exec_mc != null && !val[`${i.tanggal}|${i.line}`]?.kat);
    if (tanpa) return setMsg({ ok: false, t: `Tanggal ${Number(tanpa.tanggal.slice(8))} ${LINE_LABEL[tanpa.line]}: pilih alasan perubahan.` });
    setBusy(true);
    try {
      const res = await fetch("/api/barel/eksekusi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bulan, items }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: `Eksekusi Plan tersimpan (${items.length} perubahan).` });
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-8 mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <span className="h-5 w-1.5 rounded-full bg-amber-500" />
            Eksekusi Plan harian
          </h2>
          <p className="mt-0.5 max-w-3xl text-sm text-slate-500">
            Kalau plan M/c suatu hari berubah (PO, material, mesin, manpower, support), isi di sini dengan alasannya. Kosong = ikut Plan Awal. Target harian Barrel dan PDCA memakai angka Eksekusi.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <input type="checkbox" checked={semua} onChange={(e) => setSemua(e.target.checked)} className="rounded border-slate-300 text-brand-600 focus:ring-brand-600" />
          Tampilkan hari libur
        </label>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className={`col-span-2 rounded-2xl p-4 shadow-sm ring-1 xl:col-span-1 ${terkunci ? "bg-amber-50 ring-amber-200" : "bg-sky-50 ring-sky-200"}`}>
          <div className={`text-[11px] font-bold uppercase tracking-wider ${terkunci ? "text-amber-700" : "text-sky-700"}`}>Plan Awal</div>
          <div className="mt-1 text-lg font-bold text-slate-900">{terkunci ? "Terkunci" : "Masih terbuka"}</div>
          <div className="mt-0.5 text-xs text-slate-600">
            {terkunci ? `Sejak ${labelTanggal(batasPlanAwal(bulan))}. Ubah lewat Eksekusi di bawah.` : `Boleh diganti di atas sampai ${labelTanggal(batasPlanAwal(bulan))}.`}
          </div>
        </div>
        {LINES.map((L) => {
          const a = tot(L, awal);
          const e = tot(L, nilai);
          return (
            <div key={L} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{LINE_LABEL[L]} · M/c sebulan</div>
              <div className={`mt-1 text-2xl font-bold tabular-nums ${e < a ? "text-amber-700" : e > a ? "text-sky-700" : "text-slate-900"}`}>
                {n0(e)} <span className="text-sm font-semibold text-slate-400">M/c</span>
              </div>
              <div className="mt-0.5 text-xs text-slate-500">{e === a ? "sama dengan Plan Awal" : `Plan Awal ${n0(a)} · ${e - a > 0 ? "+" : ""}${n0(e - a)} M/c`}</div>
            </div>
          );
        })}
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Hari diubah</div>
          <div className={`mt-1 text-2xl font-bold tabular-nums ${hariUbah ? "text-amber-700" : "text-slate-900"}`}>
            {hariUbah} <span className="text-sm font-semibold text-slate-400">hari</span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500">{readOnly ? "hanya lihat" : isAdmin ? "admin: semua tanggal bisa dikoreksi" : besok ? `bisa diubah mulai ${labelTanggal(besok)}` : "bulan ini sudah lewat"}</div>
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="border-b border-slate-200 py-2.5 pl-4 pr-2">Tanggal</th>
                {LINES.map((L) => (
                  <th key={L} className="border-b border-slate-200 px-2 py-2.5">
                    {LINE_LABEL[L]} <span className="font-normal normal-case text-slate-400">(awal {n0(planMc[L])} M/c)</span>
                  </th>
                ))}
                <th className="border-b border-slate-200 px-2 py-2.5">Alasan perubahan</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((h) => {
                const k = kunci(h.tanggal);
                const w = dow(h.tanggal);
                const diubah = LINES.filter((L) => nilai(h, L) !== awal(h, L));
                const lineAlasan = diubah[0] ?? null;
                const va = lineAlasan ? get(h.tanggal, lineAlasan) : undefined;
                return (
                  <tr key={h.tanggal} className={`${diubah.length ? "bg-amber-50/60" : k ? "bg-slate-50/70" : ""}`}>
                    <td className="whitespace-nowrap border-b border-slate-100 py-2 pl-4 pr-2">
                      <div className="flex items-center gap-2">
                        <span className={`w-8 text-[11px] font-semibold uppercase ${w === 0 ? "text-rose-500" : w === 6 ? "text-slate-400" : "text-slate-500"}`}>{HARI[w]}</span>
                        <span className={`font-semibold tabular-nums ${k ? "text-slate-400" : "text-slate-900"}`}>{Number(h.tanggal.slice(8))}</span>
                        {!h.kerja && <span className="rounded bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-500">libur</span>}
                        {k && (
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2} aria-label="terkunci">
                            <path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" />
                          </svg>
                        )}
                      </div>
                    </td>
                    {LINES.map((L) => {
                      const v = get(h.tanggal, L);
                      const a = awal(h, L);
                      const n = nilai(h, L);
                      const beda = n !== a;
                      return (
                        <td key={L} className="border-b border-slate-100 px-2 py-1.5">
                          {k ? (
                            <span className={`tabular-nums ${beda ? "font-bold text-amber-800" : "text-slate-500"}`}>
                              {n0(n)} {beda && <span className="text-xs font-normal text-slate-400">(awal {n0(a)})</span>}
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <input
                                inputMode="decimal"
                                value={v?.mc ?? ""}
                                placeholder={n0(a)}
                                onChange={(e) => ubah(h.tanggal, L, { mc: clean(e.target.value) })}
                                className={`w-24 rounded-lg border px-2.5 py-1.5 text-right tabular-nums outline-none transition focus:border-brand-600 focus:ring-4 focus:ring-brand-100 ${beda ? "border-amber-300 bg-amber-50 font-bold text-amber-900" : "border-slate-200 bg-white text-slate-800 placeholder:text-slate-300"}`}
                                aria-label={`Eksekusi ${LINE_LABEL[L]} tanggal ${Number(h.tanggal.slice(8))}`}
                              />
                              {beda ? (
                                <span className="text-xs tabular-nums text-amber-700">
                                  {n - a > 0 ? "+" : ""}
                                  {n0(n - a)}
                                  <button type="button" title="Kembali ke Plan Awal" onClick={() => kembalikan(h.tanggal, L)} className="ml-1.5 rounded px-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                                    ↺
                                  </button>
                                </span>
                              ) : null}
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td className="border-b border-slate-100 px-2 py-1.5">
                      {!lineAlasan ? (
                        <span className="text-xs text-slate-300">-</span>
                      ) : k ? (
                        <span className="text-xs text-slate-600">
                          {va?.kat && <b className="mr-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">{va.kat}</b>}
                          {va?.cat}
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ALASAN_EKSEKUSI.map((a) => {
                            const on = va?.kat === a.k;
                            return (
                              <button
                                key={a.k}
                                type="button"
                                title={a.ket}
                                onClick={() => LINES.filter((L) => nilai(h, L) !== awal(h, L)).forEach((L) => ubah(h.tanggal, L, { kat: on ? "" : a.k }))}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 transition ${on ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-400"}`}
                              >
                                {a.k}
                              </button>
                            );
                          })}
                          <input
                            value={va?.cat ?? ""}
                            onChange={(e) => LINES.filter((L) => nilai(h, L) !== awal(h, L)).forEach((L) => ubah(h.tanggal, L, { cat: e.target.value }))}
                            placeholder="catatan"
                            className="min-w-[140px] flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {!readOnly && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl">
            <div className="leading-tight">
              <div className="font-semibold">{berubahKeys.length ? `${berubahKeys.length} perubahan belum disimpan` : "Tidak ada perubahan"}</div>
              <div className="text-xs text-slate-400">Setiap hari yang diubah wajib punya alasan.</div>
            </div>
            {msg && <span className={msg.ok ? "text-emerald-300" : "text-rose-300"}>{msg.t}</span>}
            <button disabled={busy || !berubah} onClick={simpan} className="ml-auto rounded-xl bg-brand-600 px-5 py-2 font-semibold hover:bg-brand-700 disabled:opacity-40">
              {busy ? "Menyimpan..." : "Simpan Eksekusi Plan"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
