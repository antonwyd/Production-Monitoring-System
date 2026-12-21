"use client";
import { useMemo, useState } from "react";
import { ALASAN_PLAN, LINE_LABEL, LINES, qtyOf, type Harian, type HasilRow, type Line, type TypeRow } from "@/lib/barel/logic";
import { n0, parseId, pct } from "@/components/press/ui";
import { achCls } from "./ui";
import { Toast } from "@/components/Motion";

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
  const [cari, setCari] = useState("");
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


  const txt = "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[15px] shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100";
  const lbl = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500";
  const q = cari.trim().toLowerCase();
  const tampil = q ? grup.filter((g) => g.type.toLowerCase().includes(q)) : grup;
  const nIsi = types.filter((t) => num(cells[line][t.id].reg) + num(cells[line][t.id].ot) > 0).length;
  const kurangMc = Math.max(0, h.execMc - h.mcReg);
  const tgl = new Date(`${tanggal}T00:00:00Z`);
  const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const BLN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const ubahMc = (id: number, k: keyof Cell, d: number) => {
    const v = Math.max(0, num(cells[line][id][k]) + d);
    setCell(id, k, v ? String(v) : "");
  };

  return (
    <div className="grid gap-5 pb-28 lg:pb-10">
      {msg && <Toast kind={msg.ok ? "ok" : "err"} title={msg.ok ? "Laporan tersimpan" : "Belum bisa disimpan"} text={msg.t.replace(/^Tersimpan\.\s*/, "") || undefined} onClose={() => setMsg(null)} />}

      {/* HERO: tanggal, pilih line, progres hari ini */}
      <section className="anim-in relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#7a1216] via-brand-700 to-[#b4262b] p-5 text-white shadow-xl shadow-brand-900/20 sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-black/10 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">Laporan harian Barrel</div>
            <div className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              {HARI[tgl.getUTCDay()]}, {tgl.getUTCDate()} {BLN[tgl.getUTCMonth()]}
            </div>
            <div className="mt-0.5 text-sm text-white/75">
              {nIsi} type terisi · plan {n0(h.execMc)} M/c · {n0(h.execPcs)} pcs{c.ubah && c.exec_mc ? " (diubah)" : ""}
            </div>
          </div>
          {/* pilih line */}
          <div className="flex rounded-2xl bg-black/20 p-1 ring-1 ring-white/15 backdrop-blur">
            {LINES.map((L) => (
              <button
                key={L}
                type="button"
                onClick={() => setLine(L)}
                className={`relative rounded-xl px-4 py-2 text-left transition ${line === L ? "bg-white text-brand-700 shadow-lg" : "text-white/80 hover:text-white"}`}
              >
                <div className="text-sm font-bold">{LINE_LABEL[L]}</div>
                <div className={`text-[11px] tabular-nums ${line === L ? "text-slate-500" : "text-white/60"}`}>{H[L].diisi ? `${n0(H[L].mcReg)} M/c · ${pct(H[L].ach)}` : "belum diisi"}</div>
                {H[L].pdcaKurang && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-amber-400 ring-2 ring-brand-700" title="Sebab tidak target belum diisi" />}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mt-5 grid items-center gap-5 sm:grid-cols-[auto_1fr]">
          <Ring v={ratioMc} label={`${n0(h.mcReg)}`} sub={`dari ${n0(h.execMc)} M/c`} />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat k="M/c normal" v={n0(h.mcReg)} s={h.diisi ? (kurangMc ? `kurang ${n0(kurangMc)} M/c` : "✓ capai plan") : "belum diisi"} warn={h.diisi && kurangMc > 0} />
            <Stat k="M/c lembur" v={h.mcOt ? `+${n0(h.mcOt)}` : "0"} s="overtime" amber={h.mcOt > 0} />
            <Stat k="Actual pcs" v={n0(h.pcs)} s={`plan ${n0(h.execPcs)}`} />
            <Stat k="Achievement" v={h.diisi ? pct(h.ach) : "–"} s={h.diisi ? (h.tidak ? "tidak target" : "target") : "pcs ÷ plan"} warn={h.tidak} good={h.diisi && !h.tidak} />
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* DAFTAR TYPE */}
        <section className="card anim-in overflow-hidden">
          <div className="sticky top-[57px] z-20 flex flex-wrap items-center gap-2 border-b border-slate-100 bg-white/95 px-4 py-3 backdrop-blur lg:top-0">
            <div className="mr-auto">
              <div className="text-base font-bold text-slate-900">Jumlah M/c per type</div>
              <div className="text-xs text-slate-500">Ketik angka atau pakai tombol − / +. Enter = pindah ke kolom berikutnya.</div>
            </div>
            <div className="relative">
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M21 21l-4.3-4.3M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z" />
              </svg>
              <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari type…" className="h-9 w-36 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-100 sm:w-44" />
            </div>
            {bisaSalin && prev && (
              <button type="button" onClick={salin} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-50 px-3 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-100 transition hover:bg-brand-100">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M8 8h11v11H8zM5 16V5h11" />
                </svg>
                Salin dari {Number(prev.tanggal.slice(8))}/{Number(prev.tanggal.slice(5, 7))}
              </button>
            )}
          </div>
          <div className="hidden grid-cols-[minmax(0,1fr)_170px_170px_110px] gap-x-3 bg-slate-50/80 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 sm:grid">
            <span>Type</span>
            <span className="text-center">Reguler (M/c)</span>
            <span className="text-center text-amber-700">Lembur (M/c)</span>
            <span className="text-right">pcs</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {tampil.map((g) => (
              <li key={g.type} className="px-3 py-2 sm:px-4">
                {g.rows.map((t, i) => {
                  const qty = qtyOf(t, line) ?? 0;
                  const cl = cells[line][t.id];
                  const pcs = (num(cl.reg) + num(cl.ot)) * qty;
                  const isi = num(cl.reg) + num(cl.ot) > 0;
                  return (
                    <div key={t.id} className={`group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl px-3 py-2 transition sm:grid-cols-[minmax(0,1fr)_170px_170px_110px] ${isi ? "bg-emerald-50/70 ring-1 ring-emerald-100" : "hover:bg-slate-50"}`}>
                      {isi && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-full bg-emerald-500" />}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`truncate text-[15px] ${i === 0 ? "font-bold text-slate-900" : "font-medium text-slate-400"}`}>{t.type}</span>
                          <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${t.d === "D1" ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-700"}`}>{t.d}</span>
                        </div>
                        <div className={`text-xs tabular-nums ${qty ? "text-slate-400" : "font-semibold text-rose-600"}`}>{qty ? `${n0(qty)} pcs / M/c` : "QTY belum diisi di Master"}</div>
                      </div>
                      <div className="text-right text-sm font-bold tabular-nums text-emerald-700 sm:hidden">{pcs ? n0(pcs) : ""}</div>
                      <div className="col-span-2 grid grid-cols-2 gap-2 sm:contents">
                        <Spin aria={`${t.type} ${t.d} reguler`} value={cl.reg} onChange={(v) => setCell(t.id, "reg", v)} onStep={(d) => ubahMc(t.id, "reg", d)} onKeyDown={nextField} label="Reguler" />
                        <Spin aria={`${t.type} ${t.d} lembur`} value={cl.ot} onChange={(v) => setCell(t.id, "ot", v)} onStep={(d) => ubahMc(t.id, "ot", d)} onKeyDown={nextField} label="Lembur" amber />
                      </div>
                      <div className="hidden text-right text-[15px] font-bold tabular-nums text-slate-900 sm:block">{pcs ? n0(pcs) : <span className="text-slate-300">–</span>}</div>
                    </div>
                  );
                })}
              </li>
            ))}
            {!tampil.length && <li className="px-5 py-10 text-center text-sm text-slate-400">Type “{cari}” tidak ditemukan.</li>}
          </ul>
          {tersembunyi > 0 && !q && (
            <button type="button" onClick={() => setSemua(!semua)} className="flex w-full items-center justify-center gap-2 border-t border-slate-100 px-4 py-3.5 text-sm font-semibold text-brand-600 transition hover:bg-brand-50/50">
              {semua ? "▲ Tampilkan type yang biasa dipakai saja" : `▼ Tampilkan ${tersembunyi} type lain`}
            </button>
          )}
        </section>

        {/* PANEL KANAN */}
        <aside className="grid gap-5 lg:sticky lg:top-4">
          {/* plan hari ini */}
          <section className="card anim-in p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className={lbl}>Plan hari ini · {LINE_LABEL[line]}</div>
                <div className="text-2xl font-bold tabular-nums text-slate-900">
                  {n0(plan[line].mc)} <span className="text-sm font-semibold text-slate-500">M/c</span>
                </div>
                <div className="text-xs tabular-nums text-slate-500">{n0(plan[line].pcs)} pcs</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={c.ubah}
                onClick={() => setC({ ubah: !c.ubah })}
                className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <span className={`relative h-6 w-11 rounded-full transition ${c.ubah ? "bg-brand-600" : "bg-slate-300"}`}>
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${c.ubah ? "left-[22px]" : "left-0.5"}`} />
                </span>
                Plan diubah
              </button>
            </div>
            {c.ubah && (
              <div className="anim-in mt-4 grid gap-3">
                <div>
                  <label className={lbl}>Exec plan (M/c)</label>
                  <input inputMode="decimal" className={`${txt} text-right text-lg font-bold tabular-nums`} value={c.exec_mc} onChange={(e) => setC({ exec_mc: clean(e.target.value) })} placeholder={String(plan[line].mc)} />
                </div>
                <div>
                  <label className={lbl}>Alasan perubahan</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALASAN_PLAN.map((a) => (
                      <button key={a.k} type="button" title={a.ket} onClick={() => setC({ alasan_plan: c.alasan_plan === a.k ? "" : a.k })} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${c.alasan_plan === a.k ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-400"}`}>
                        {a.k}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* sebab tidak target */}
          {h.tidak && (
            <section className="anim-in overflow-hidden rounded-2xl border border-rose-200 bg-gradient-to-b from-rose-50 to-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-600 text-white shadow-md shadow-rose-600/30">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                    <path d="M12 8v5M12 17h.01" />
                    <circle cx="12" cy="12" r="9" />
                  </svg>
                </span>
                <div>
                  <div className="font-bold text-rose-900">Tidak target</div>
                  <div className="text-sm text-rose-800/80">
                    Kurang {n0(kurangMc)} M/c dari plan. Apa sebabnya?
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {(["Other job", "Masalah"] as const).map((k) => {
                  const on = c.sebab === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setC({ sebab: on ? "" : k })}
                      className={`rounded-2xl p-3 text-left ring-1 transition ${on ? (k === "Masalah" ? "bg-rose-600 text-white shadow-lg shadow-rose-600/25 ring-rose-600" : "bg-amber-500 text-white shadow-lg shadow-amber-500/25 ring-amber-500") : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-400"}`}
                    >
                      <div className="text-lg">{k === "Other job" ? "🔁" : "⚠️"}</div>
                      <div className="mt-1 text-sm font-bold">{k}</div>
                      <div className={`text-[11px] leading-snug ${on ? "text-white/85" : "text-slate-500"}`}>{k === "Other job" ? "M/c atau operator dipakai pekerjaan lain" : "Ada problem, wajib dibuat PDCA"}</div>
                    </button>
                  );
                })}
              </div>
              {c.sebab === "Other job" && (
                <div className="anim-in mt-3">
                  <label className={lbl}>Other job apa? *</label>
                  <input className={txt} placeholder="Contoh: support QA sortir 2 orang" value={c.other_jobs} onChange={(e) => setC({ other_jobs: e.target.value })} />
                </div>
              )}
              {c.sebab === "Masalah" && (
                <div className="anim-in mt-3">
                  <label className={lbl}>Masalah singkat *</label>
                  <input className={txt} placeholder="Contoh: Barrel MC 3 bocor, stop 3 jam" value={c.masalah} onChange={(e) => setC({ masalah: e.target.value })} />
                  <a href={`/barel/pdca/baru?line=${line}&tanggal=${tanggal}`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline">
                    Simpan dulu, lalu buat PDCA (4M, 5 Why) →
                  </a>
                </div>
              )}
            </section>
          )}

          {/* catatan harian */}
          <section className="card anim-in p-5">
            <div className="text-sm font-bold text-slate-900">Catatan harian</div>
            <div className="mt-3 grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Stop time (jam)</label>
                  <input inputMode="decimal" className={txt} value={c.stop_jam} onChange={(e) => setC({ stop_jam: clean(e.target.value) })} placeholder="0" />
                </div>
                <div>
                  <label className={lbl}>Status line</label>
                  <input className={txt} value={c.status_line} onChange={(e) => setC({ status_line: e.target.value })} placeholder="Normal" />
                </div>
              </div>
              <div>
                <label className={lbl}>Safety</label>
                <input className={txt} value={c.safety} onChange={(e) => setC({ safety: e.target.value })} placeholder="Tidak ada kejadian" />
              </div>
            </div>
          </section>

          {/* simpan (desktop) */}
          <section className="card anim-in hidden p-5 lg:block">
            <Ringkas H={H} />
            <button type="button" disabled={busy || !berubah} onClick={simpan} className="btn-primary mt-4 h-12 w-full text-base disabled:opacity-50">
              {busy ? <span className="spinner" /> : null}
              {busy ? "Menyimpan…" : berubah ? "Simpan laporan" : "✓ Tersimpan"}
            </button>
            {berubah && !busy && <div className="mt-2 text-center text-xs text-amber-700">Ada perubahan yang belum disimpan</div>}
          </section>
        </aside>
      </div>

      {/* bar simpan (HP) */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.25)] backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <Ringkas H={H} compact />
          </div>
          <button type="button" disabled={busy || !berubah} onClick={simpan} className="btn-primary h-12 min-w-[128px] disabled:opacity-50">
            {busy ? "Menyimpan…" : berubah ? "Simpan" : "✓ Tersimpan"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Cincin progres M/c normal vs plan. */
function Ring({ v, label, sub }: { v: number | null; label: string; sub: string }) {
  const r = 46;
  const C = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, v ?? 0));
  const col = v == null ? "#ffffff55" : v >= 1 ? "#34d399" : v >= 0.9 ? "#fbbf24" : "#fda4af";
  return (
    <div className="relative mx-auto h-32 w-32 shrink-0">
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="10" />
        <circle cx="55" cy="55" r={r} fill="none" stroke={col} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} style={{ transition: "stroke-dashoffset .6s cubic-bezier(.2,.7,.2,1), stroke .3s" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-3xl font-bold leading-none tabular-nums">{label}</div>
          <div className="mt-1 text-[11px] text-white/70">{sub}</div>
          <div className="text-xs font-bold tabular-nums" style={{ color: col }}>
            {v == null ? "" : `${Math.round(v * 100)}%`}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ k, v, s, warn, good, amber }: { k: string; v: string; s: string; warn?: boolean; good?: boolean; amber?: boolean }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3.5 py-3 ring-1 ring-white/15 backdrop-blur-sm">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-white/65">{k}</div>
      <div className={`mt-0.5 text-xl font-bold tabular-nums ${amber ? "text-amber-300" : ""}`}>{v}</div>
      <div className={`text-[11px] font-medium ${warn ? "text-rose-200" : good ? "text-emerald-300" : "text-white/60"}`}>{s}</div>
    </div>
  );
}

/** Input angka M/c dengan tombol − / + (besar, enak di HP). */
function Spin({ value, onChange, onStep, onKeyDown, aria, label, amber }: { value: string; onChange: (v: string) => void; onStep: (d: number) => void; onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void; aria: string; label: string; amber?: boolean }) {
  const isi = value.trim() !== "" && value !== "0";
  const btn = `grid h-full w-9 shrink-0 place-items-center text-lg font-semibold transition active:scale-90 ${amber ? "text-amber-700 hover:bg-amber-100" : "text-slate-500 hover:bg-slate-100"}`;
  return (
    <div className={`flex h-11 items-stretch overflow-hidden rounded-xl border bg-white shadow-sm transition focus-within:ring-4 ${amber ? "border-amber-200 focus-within:border-amber-400 focus-within:ring-amber-100" : "border-slate-200 focus-within:border-brand-500 focus-within:ring-brand-100"} ${isi ? (amber ? "bg-amber-50" : "border-emerald-300") : ""}`}>
      <button type="button" tabIndex={-1} aria-label={`Kurangi ${aria}`} className={btn} onClick={() => onStep(-1)}>
        −
      </button>
      <input
        data-mc
        enterKeyHint="next"
        onKeyDown={onKeyDown}
        inputMode="decimal"
        aria-label={aria}
        placeholder={label}
        className={`min-w-0 flex-1 bg-transparent text-center text-base font-bold tabular-nums outline-none placeholder:text-[11px] placeholder:font-medium placeholder:text-slate-300 sm:placeholder:text-transparent ${amber ? "text-amber-800" : "text-slate-900"}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
      />
      <button type="button" tabIndex={-1} aria-label={`Tambah ${aria}`} className={btn} onClick={() => onStep(1)}>
        +
      </button>
    </div>
  );
}

/** Ringkasan kedua line untuk bar simpan. */
function Ringkas({ H, compact }: { H: Record<Line, { mcReg: number; execMc: number; pcs: number; ach: number | null; diisi: boolean; tidak: boolean }>; compact?: boolean }) {
  return (
    <div className={compact ? "flex gap-4 text-xs" : "grid gap-3"}>
      {LINES.map((L) => {
        const x = H[L];
        const r = x.execMc > 0 ? Math.min(1, x.mcReg / x.execMc) : 0;
        return (
          <div key={L} className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className={`font-semibold text-slate-700 ${compact ? "" : "text-sm"}`}>{LINE_LABEL[L]}</span>
              <span className={`font-bold tabular-nums ${x.diisi ? achCls(x.ach) : "text-slate-400"}`}>{x.diisi ? pct(x.ach) : "–"}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full transition-all duration-500 ${!x.diisi ? "bg-slate-300" : x.tidak ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${r * 100}%` }} />
            </div>
            {!compact && (
              <div className="mt-1 text-xs tabular-nums text-slate-500">
                {n0(x.mcReg)} / {n0(x.execMc)} M/c · {n0(x.pcs)} pcs
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
