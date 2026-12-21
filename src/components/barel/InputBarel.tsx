"use client";
import { useMemo, useState } from "react";
import { ALASAN_PLAN, LINE_LABEL, LINES, qtyOf, type Harian, type HasilRow, type Line, type TypeRow } from "@/lib/barel/logic";
import { n0, parseId, pct } from "@/components/press/ui";
import { achCls } from "./ui";

type Cell = { reg: string; ot: string };
type Catatan = {
  sebab: "" | "Other job" | "Masalah";
  ubah: boolean;
  exec_mc: string;
  alasan_plan: string;
  kategori_4m: string;
  masalah: string;
  akar_masalah: string;
  tindakan: string;
  pic: string;
  target_selesai: string;
  other_jobs: string;
  stop_jam: string;
  status_line: string;
  safety: string;
  // tidak diubah di layar ini, tetap dikirim apa adanya
  hasil_cek: string | null;
  tgl_cek: string | null;
  standarisasi: string | null;
};

const num = (s: string) => {
  const v = parseId(s);
  return v == null || v < 0 ? 0 : v;
};
const str = (v: number | null | undefined) => (v == null || v === 0 ? "" : String(v).replace(".", ","));
const clean = (s: string) => s.replace(/[^\d,]/g, "");

function initCatatan(h: Harian | undefined): Catatan {
  return {
    sebab: h?.sebab ?? "",
    ubah: h?.exec_mc != null,
    exec_mc: h?.exec_mc != null ? String(h.exec_mc) : "",
    alasan_plan: h?.alasan_plan ?? "",
    kategori_4m: h?.kategori_4m ?? "",
    masalah: h?.masalah ?? "",
    akar_masalah: h?.akar_masalah ?? "",
    tindakan: h?.tindakan ?? "",
    pic: h?.pic ?? "",
    target_selesai: h?.target_selesai ?? "",
    other_jobs: h?.other_jobs ?? "",
    stop_jam: h?.stop_jam != null ? String(h.stop_jam).replace(".", ",") : "",
    status_line: h?.status_line ?? "",
    safety: h?.safety ?? "",
    hasil_cek: h?.hasil_cek ?? null,
    tgl_cek: h?.tgl_cek ?? null,
    standarisasi: h?.standarisasi ?? null,
  };
}

export default function InputBarel({
  tanggal,
  types,
  hasil,
  harian,
  plan,
  dipakai,
  sebelum,
}: {
  dipakai: Record<Line, number[]>;
  sebelum: Record<Line, { tanggal: string; rows: { type_id: number; mc_reg: number }[] } | null>;
  tanggal: string;
  types: TypeRow[];
  hasil: (HasilRow & { diinput_oleh: string; diubah_oleh: string | null })[];
  harian: Harian[];
  plan: Record<Line, { mc: number; pcs: number }>;
}) {
  const init = useMemo(() => {
    const cells = {} as Record<Line, Record<number, Cell>>;
    const cat = {} as Record<Line, Catatan>;
    for (const line of LINES) {
      cells[line] = {};
      for (const t of types) {
        const h = hasil.find((x) => x.line === line && x.type_id === t.id);
        cells[line][t.id] = { reg: str(h?.mc_reg), ot: str(h?.mc_ot) };
      }
      cat[line] = initCatatan(harian.find((x) => x.line === line));
    }
    return { cells, cat };
  }, [types, hasil, harian]);
  const [line, setLine] = useState<Line>("kakei");
  const [cells, setCells] = useState(init.cells);
  const [cat, setCat] = useState(init.cat);
  const [saved, setSaved] = useState(JSON.stringify(init));
  const [semua, setSemua] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const setCell = (id: number, k: keyof Cell, v: string) => setCells((c) => ({ ...c, [line]: { ...c[line], [id]: { ...c[line][id], [k]: clean(v) } } }));
  const setC = (patch: Partial<Catatan>) => setCat((c) => ({ ...c, [line]: { ...c[line], ...patch } }));
  const berubah = JSON.stringify({ cells, cat }) !== saved;

  const hitung = (L: Line) => {
    let mcReg = 0,
      mcOt = 0,
      pcs = 0;
    for (const t of types) {
      const c = cells[L][t.id];
      const q = qtyOf(t, L) ?? 0;
      mcReg += num(c.reg);
      mcOt += num(c.ot);
      pcs += (num(c.reg) + num(c.ot)) * q;
    }
    const c = cat[L];
    const execMc = c.ubah && c.exec_mc.trim() !== "" ? num(c.exec_mc) : plan[L].mc;
    const execPcs = c.ubah && plan[L].mc > 0 ? (execMc * plan[L].pcs) / plan[L].mc : plan[L].pcs;
    const diisi = mcReg + mcOt > 0;
    const tidak = diisi && mcReg < execMc;
    // Hari tidak target wajib diberi sebab: Other job (jelaskan) atau Masalah (lalu dibuat PDCA).
    const pdcaKurang = tidak && (!c.sebab || (c.sebab === "Other job" ? !c.other_jobs.trim() : !c.masalah.trim()));
    return { mcReg, mcOt, pcs, execMc, execPcs, diisi, tidak, pdcaKurang, ach: execPcs > 0 ? pcs / execPcs : null };
  };
  const H = { kakei: hitung("kakei"), jiki: hitung("jiki") };
  const h = H[line];
  const c = cat[line];

  const pakai = new Set(dipakai[line]);
  const adaIsi = (t: TypeRow) => num(cells[line][t.id].reg) + num(cells[line][t.id].ot) > 0;
  // Utama = type yang ada plan bulan ini / dipakai 31 hari terakhir; type lain dilipat supaya daftar pendek.
  const utama = types.filter((t) => pakai.has(t.id) || adaIsi(t));
  const daftar = semua || !utama.length ? types : utama;
  const tersembunyi = types.length - utama.length;
  const prev = sebelum[line];
  const bisaSalin = !!prev && prev.rows.some((r) => r.mc_reg > 0 && cells[line][r.type_id] && cells[line][r.type_id].reg.trim() === "");
  function salin() {
    if (!prev) return;
    setCells((c) => {
      const L = { ...c[line] };
      for (const r of prev.rows) if (L[r.type_id] && L[r.type_id].reg.trim() === "" && r.mc_reg > 0) L[r.type_id] = { ...L[r.type_id], reg: str(r.mc_reg) };
      return { ...c, [line]: L };
    });
  }
  function nextField(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const all = Array.from(document.querySelectorAll<HTMLInputElement>("input[data-mc]"));
    const i = all.indexOf(e.currentTarget);
    (all[i + 2] ?? all[i + 1])?.focus();
  }
  const ratioMc = h.execMc > 0 ? h.mcReg / h.execMc : null;
  // Kelompokkan D1/D2 per type supaya mirip baris di Excel.
  const grup: { type: string; rows: TypeRow[] }[] = [];
  for (const t of daftar) {
    const g = grup.at(-1);
    if (g && g.type === t.type) g.rows.push(t);
    else grup.push({ type: t.type, rows: [t] });
  }

  async function simpan() {
    setMsg(null);
    for (const L of LINES) {
      const x = cat[L];
      if (x.ubah && x.exec_mc.trim() !== "" && !x.alasan_plan) return setMsg({ ok: false, t: `${LINE_LABEL[L]}: plan hari ini diubah, pilih alasannya.` });
      const kosong = types.filter((t) => num(cells[L][t.id].reg) + num(cells[L][t.id].ot) > 0 && !(qtyOf(t, L) ?? 0));
      if (kosong.length) return setMsg({ ok: false, t: `${LINE_LABEL[L]}: QTY per M/c belum diisi di Master untuk ${kosong.map((t) => `${t.type} ${t.d}`).join(", ")}.` });
    }
    setBusy(true);
    try {
      const body = {
        tanggal,
        lines: LINES.map((L) => {
          const x = cat[L];
          const t = (s: string) => s.trim() || null;
          return {
            line: L,
            rows: types.map((ty) => ({ type_id: ty.id, mc_reg: num(cells[L][ty.id].reg), mc_ot: num(cells[L][ty.id].ot) })),
            harian: {
              exec_mc: x.ubah && x.exec_mc.trim() !== "" ? num(x.exec_mc) : null,
              alasan_plan: x.ubah && x.exec_mc.trim() !== "" ? x.alasan_plan || null : null,
              kategori_4m: x.kategori_4m || null,
              masalah: t(x.masalah),
              akar_masalah: t(x.akar_masalah),
              tindakan: t(x.tindakan),
              pic: t(x.pic),
              target_selesai: x.target_selesai || null,
              hasil_cek: x.hasil_cek,
              tgl_cek: x.tgl_cek,
              standarisasi: x.standarisasi,
              other_jobs: t(x.other_jobs),
              stop_jam: x.stop_jam.trim() === "" ? null : num(x.stop_jam),
              status_line: t(x.status_line),
              safety: t(x.safety),
              sebab: H[L].tidak ? x.sebab || null : null,
            },
          };
        }),
      };
      const r = await fetch("/api/barel/input", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Gagal menyimpan.");
      setSaved(JSON.stringify({ cells, cat }));
      const pd = LINES.filter((L) => H[L].pdcaKurang).map((L) => LINE_LABEL[L]);
      const ms = LINES.filter((L) => H[L].tidak && cat[L].sebab === "Masalah").map((L) => LINE_LABEL[L]);
      setMsg({
        ok: true,
        t: `Tersimpan.${pd.length ? ` ${pd.join(" & ")} tidak target: pilih sebabnya.` : ""}${ms.length ? ` ${ms.join(" & ")} ada masalah: buat PDCA di menu PDCA.` : ""}`,
      });
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const inp = "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-right text-base tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";
  const txt = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[15px] focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";
  const lbl = "mb-1 block text-xs font-semibold text-slate-600";

  return (
    <div className="grid gap-4 pb-24">
      {/* pilih line */}
      <div className="grid grid-cols-2 gap-2">
        {LINES.map((L) => (
          <button
            key={L}
            type="button"
            onClick={() => setLine(L)}
            className={`rounded-2xl px-4 py-3 text-left ring-1 transition ${line === L ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-800 ring-slate-200 hover:ring-slate-300"}`}
          >
            <div className="text-sm font-semibold">{LINE_LABEL[L]}</div>
            <div className={`mt-0.5 text-xs ${line === L ? "text-white/80" : "text-slate-500"}`}>
              {H[L].diisi ? `${n0(H[L].mcReg)}${H[L].mcOt ? ` + ${n0(H[L].mcOt)} OT` : ""} M/c · ${pct(H[L].ach)}` : "Belum diisi"}
              {H[L].pdcaKurang && " · isi sebab"}
            </div>
          </button>
        ))}
      </div>

      {/* plan hari ini */}
      <section className="card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Plan hari ini · {LINE_LABEL[line]}</div>
            <div className="mt-0.5 text-lg font-semibold text-slate-900">
              {n0(plan[line].mc)} M/c <span className="text-sm font-normal text-slate-500">· {n0(plan[line].pcs)} pcs</span>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={c.ubah} onChange={(e) => setC({ ubah: e.target.checked })} />
            Plan hari ini diubah
          </label>
        </div>
        {c.ubah && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className={lbl}>Exec Plan (M/c)</label>
              <input inputMode="decimal" className={inp} value={c.exec_mc} onChange={(e) => setC({ exec_mc: clean(e.target.value) })} placeholder={String(plan[line].mc)} />
            </div>
            <div className="sm:col-span-2">
              <label className={lbl}>Alasan perubahan</label>
              <select className={txt} value={c.alasan_plan} onChange={(e) => setC({ alasan_plan: e.target.value })}>
                <option value="">Pilih alasan…</option>
                {ALASAN_PLAN.map((a) => (
                  <option key={a.k} value={a.k}>
                    {a.k} · {a.ket}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </section>

      {/* tabel M/c */}
      <section className="card">
        <div className="sticky top-[57px] z-20 rounded-t-[inherit] lg:top-0 border-b border-slate-100 bg-white/95 px-4 pb-3 pt-3 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-slate-900">Jumlah M/c per type · {LINE_LABEL[line]}</div>
            {bisaSalin && prev && (
              <button type="button" onClick={salin} className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-100 hover:bg-brand-100">
                Salin M/c dari {Number(prev.tanggal.slice(8))}/{Number(prev.tanggal.slice(5, 7))}
              </button>
            )}
          </div>
          <div className="mt-2 flex items-center gap-3">
            <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div className={`absolute inset-y-0 left-0 rounded-full transition-all ${ratioMc == null ? "bg-slate-300" : ratioMc >= 1 ? "bg-emerald-500" : "bg-brand-600"}`} style={{ width: `${Math.min(1, ratioMc ?? 0) * 100}%` }} />
            </div>
            <div className="shrink-0 text-sm tabular-nums">
              <b className={ratioMc != null && ratioMc >= 1 ? "text-emerald-700" : "text-slate-900"}>{n0(h.mcReg)}</b>
              <span className="text-slate-400"> / {n0(h.execMc)} M/c</span>
              {h.mcOt > 0 && <span className="text-amber-700"> +{n0(h.mcOt)} OT</span>}
            </div>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {n0(h.pcs)} pcs dari plan {n0(h.execPcs)} pcs{h.diisi && <span className={`ml-1 font-semibold ${achCls(h.ach)}`}>({pct(h.ach)})</span>}
          </div>
        </div>
        <div className="grid grid-cols-[1fr_72px_72px] gap-x-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 sm:grid-cols-[1fr_110px_110px_120px]">
          <span>Type</span>
          <span className="text-right">Reguler</span>
          <span className="text-right text-amber-700">Lembur</span>
          <span className="hidden text-right sm:block">pcs</span>
        </div>
        <div className="divide-y divide-slate-100">
          {grup.map((g) => (
            <div key={g.type} className="px-4 py-1.5">
              {g.rows.map((t, i) => {
                const q = qtyOf(t, line) ?? 0;
                const cl = cells[line][t.id];
                const pcs = (num(cl.reg) + num(cl.ot)) * q;
                const isi = pcs > 0 || num(cl.reg) + num(cl.ot) > 0;
                return (
                  <div key={t.id} className={`-mx-2 grid grid-cols-[1fr_72px_72px] items-center gap-x-2 rounded-lg px-2 py-1 sm:grid-cols-[1fr_110px_110px_120px] ${isi ? "bg-emerald-50/50" : ""}`}>
                    <div className="min-w-0">
                      <div className="truncate text-[15px] text-slate-900">
                        {i === 0 ? <span className="font-semibold">{t.type}</span> : <span className="text-slate-300">{t.type}</span>} <span className="font-medium text-slate-500">{t.d}</span>
                      </div>
                      <div className={`truncate text-xs ${q ? "text-slate-400" : "text-rose-600"}`}>
                        {q ? `${n0(q)}/M/c` : "QTY belum diisi"}
                        {pcs > 0 && <span className="font-medium text-slate-600 sm:hidden"> · {n0(pcs)} pcs</span>}
                      </div>
                    </div>
                    <input data-mc enterKeyHint="next" onKeyDown={nextField} inputMode="decimal" aria-label={`${t.type} ${t.d} reguler`} className={inp} value={cl.reg} onChange={(e) => setCell(t.id, "reg", e.target.value)} />
                    <input data-mc enterKeyHint="next" onKeyDown={nextField} inputMode="decimal" aria-label={`${t.type} ${t.d} lembur`} className={`${inp} border-amber-200 bg-amber-50/40`} value={cl.ot} onChange={(e) => setCell(t.id, "ot", e.target.value)} />
                    <div className="hidden text-right text-sm tabular-nums text-slate-700 sm:block">{pcs ? n0(pcs) : ""}</div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {tersembunyi > 0 && (
          <button type="button" onClick={() => setSemua(!semua)} className="w-full border-t border-slate-100 px-4 py-3 text-center text-sm font-medium text-brand-600 hover:bg-slate-50">
            {semua ? "Tampilkan type yang biasa dipakai saja" : `Type lain (${tersembunyi}) · tidak ada plan / tidak dipakai 31 hari terakhir`}
          </button>
        )}
      </section>

      {/* Sebab tidak target: Other job atau Masalah */}
      {h.tidak && (
        <section className="card border-l-4 border-rose-400 p-4">
          <div className="text-sm font-semibold text-rose-800">
            Tidak target: {n0(h.mcReg)} dari {n0(h.execMc)} M/c. Apa sebabnya?
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-md">
            {(["Other job", "Masalah"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setC({ sebab: c.sebab === k ? "" : k })}
                className={`rounded-xl px-3 py-2.5 text-left text-sm ring-1 transition ${c.sebab === k ? (k === "Masalah" ? "bg-rose-600 text-white ring-rose-600" : "bg-amber-500 text-white ring-amber-500") : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}
              >
                <div className="font-semibold">{k}</div>
                <div className={`text-xs ${c.sebab === k ? "text-white/80" : "text-slate-500"}`}>{k === "Other job" ? "Operator/M/c dipakai pekerjaan lain" : "Ada problem, wajib PDCA"}</div>
              </button>
            ))}
          </div>
          {c.sebab === "Other job" && (
            <div className="mt-3">
              <label className={lbl}>Other job apa? *</label>
              <input className={txt} placeholder="Contoh: support QA sortir 2 orang" value={c.other_jobs} onChange={(e) => setC({ other_jobs: e.target.value })} />
            </div>
          )}
          {c.sebab === "Masalah" && (
            <div className="mt-3">
              <label className={lbl}>Masalah singkat *</label>
              <input className={txt} placeholder="Contoh: Barrel MC 3 bocor, stop 3 jam" value={c.masalah} onChange={(e) => setC({ masalah: e.target.value })} />
              <p className="mt-1.5 text-xs text-slate-500">
                Setelah disimpan, uraikan masalahnya di{" "}
                <a className="font-semibold text-brand-600 underline" href={`/barel/pdca/baru?line=${line}&tanggal=${tanggal}`}>
                  PDCA
                </a>{" "}
                (4M, 5 Why, action plan, sampai Close).
              </p>
            </div>
          )}
        </section>
      )}

      {/* catatan harian */}
      <section className="card p-4">
        <div className="text-sm font-semibold text-slate-900">Catatan harian · {LINE_LABEL[line]}</div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={lbl}>Stop time (jam)</label>
            <input inputMode="decimal" className={txt} value={c.stop_jam} onChange={(e) => setC({ stop_jam: clean(e.target.value) })} />
          </div>
          <div>
            <label className={lbl}>Status</label>
            <input className={txt} value={c.status_line} onChange={(e) => setC({ status_line: e.target.value })} />
          </div>
          <div>
            <label className={lbl}>Safety</label>
            <input className={txt} value={c.safety} onChange={(e) => setC({ safety: e.target.value })} />
          </div>
        </div>
      </section>

      {/* bar simpan */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-[var(--sb-w)]">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 text-sm">
            {LINES.map((L) => (
              <span key={L} className={`mr-4 whitespace-nowrap ${L === line ? "" : "hidden sm:inline"}`}>
                <span className="text-slate-500">{LINE_LABEL[L]}</span> <span className="font-semibold tabular-nums text-slate-900">{n0(H[L].pcs)}</span>
                <span className="text-slate-400"> / {n0(H[L].execPcs)}</span> <span className={`font-semibold ${achCls(H[L].ach)}`}>{H[L].diisi ? pct(H[L].ach) : ""}</span>
              </span>
            ))}
            {msg && <div className={`mt-1 text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.t}</div>}
          </div>
          <button type="button" disabled={busy || !berubah} onClick={simpan} className="btn-primary min-w-[120px] disabled:opacity-50">
            {busy ? "Menyimpan…" : berubah ? "Simpan" : "Tersimpan"}
          </button>
        </div>
      </div>
    </div>
  );
}
