"use client";
import { useMemo, useState } from "react";
import { LINE_LABEL, LINES, qtyOf, type Harian, type HasilRow, type Line, type TypeRow } from "@/lib/barel/logic";
import { n0, parseId, pct } from "@/components/press/ui";
import { achCls, BarelHeader } from "./ui";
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
  menit,
  stepper,
  badges,
}: {
  menit: Record<Line, { mpm: number | null; hari: number; loss: number }>;
  stepper: React.ReactNode;
  badges: React.ReactNode;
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
  // Form seperti QA: beberapa baris type (M/c normal + lembur) sekali tambah ke log.
  type FRow = { type: string; reg: string; ot: string };
  const kosongRow = (): FRow => ({ type: "", reg: "", ot: "" });
  const [fRows, setFRows] = useState<FRow[]>([kosongRow()]);
  const setFRow = (i: number, p: Partial<FRow>) => setFRows((x) => x.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const [filter, setFilter] = useState<"semua" | Line>("semua");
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
  async function simpan() {
    setMsg(null);
    for (const L of LINES) {
      const x = cat[L];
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
  const kurangMc = Math.max(0, h.execMc - h.mcReg);
  const tglPendek = `${Number(tanggal.slice(8))}/${Number(tanggal.slice(5, 7))}`;

  // Menit jalan & lost time per line: rumus sama dengan dashboard (menit kerja − prepare/5S − M/c normal × menit per M/c).
  const waktu = (L: Line) => {
    const m = menit[L];
    const jalan = m.mpm ? H[L].mcReg * m.mpm : 0;
    const lost = H[L].diisi && m.mpm && plan[L].mc > 0 ? Math.max(0, Math.round(m.hari - m.loss - jalan)) : 0;
    return { jalan: Math.round(jalan), lost, loss: m.loss, hari: m.hari };
  };
  const W = { kakei: waktu("kakei"), jiki: waktu("jiki") };

  // Form "Tambah ke log": mengisi sel M/c yang sama dengan tabel lama (reguler / lembur per type).
  const opsi = types.filter((t) => pakai.has(t.id) || adaIsi(t));
  const lain = types.filter((t) => !opsi.includes(t));
  const fIsi = fRows.filter((r) => r.type && (r.reg.trim() !== "" || r.ot.trim() !== ""));
  const fDobel = fRows.filter((r, i) => r.type && fRows.findIndex((x) => x.type === r.type) !== i).length > 0;
  const fTot = fIsi.reduce((a, r) => {
    const t = types.find((x) => String(x.id) === r.type);
    return a + (num(r.reg) + num(r.ot)) * (t ? (qtyOf(t, line) ?? 0) : 0);
  }, 0);
  function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (!fIsi.length) return setMsg({ ok: false, t: "Pilih type dan isi jumlah M/c dulu." });
    if (fDobel) return setMsg({ ok: false, t: "Ada type yang dipilih dua kali." });
    for (const r of fIsi) {
      const id = Number(r.type);
      if (r.reg.trim() !== "") setCell(id, "reg", r.reg);
      if (r.ot.trim() !== "") setCell(id, "ot", r.ot);
    }
    setFRows([kosongRow()]);
  }
  function edit(L: Line, t: TypeRow, _k: keyof Cell) {
    setLine(L);
    setFRows([{ type: String(t.id), reg: cells[L][t.id].reg, ot: cells[L][t.id].ot }]);
    document.getElementById("form-barel")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const hapus = (L: Line, id: number, k: keyof Cell) => setCells((c) => ({ ...c, [L]: { ...c[L], [id]: { ...c[L][id], [k]: "" } } }));

  // Log = semua sel yang terisi, kedua line.
  const log = LINES.flatMap((L) =>
    types.flatMap((t) =>
      (["reg", "ot"] as const)
        .filter((k) => num(cells[L][t.id][k]) > 0)
        .map((k) => {
          const mc = num(cells[L][t.id][k]);
          const q = qtyOf(t, L) ?? 0;
          return { L, t, k, mc, q, pcs: mc * q };
        }),
    ),
  ).filter((r) => filter === "semua" || r.L === filter);
  const totMc = log.reduce((a, r) => a + r.mc, 0);
  const totPcs = log.reduce((a, r) => a + r.pcs, 0);
  const lostTotal = H.kakei.diisi || H.jiki.diisi ? W.kakei.lost + W.jiki.lost : null;

  const SaveBtn = ({ cls }: { cls: string }) => (
    <button type="button" disabled={busy || !berubah} onClick={simpan} className={`btn-primary disabled:opacity-50 ${cls}`}>
      {busy ? <span className="spinner" /> : null}
      {busy ? "Menyimpan…" : berubah ? "Simpan laporan" : "✓ Tersimpan"}
    </button>
  );

  return (
    <div className="grid gap-5 lg:pb-10">
      <BarelHeader
        active="input"
        canInput
        canPlan
        title="Input Harian Barrel"
        actions={
          <>
            {stepper}
            <a href="/barel#rincian" className="btn-secondary h-10">
              Riwayat
            </a>
            <SaveBtn cls="hidden h-10 lg:inline-flex" />
          </>
        }
      >
        {badges}
        {berubah && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">Ada perubahan yang belum disimpan</span>}
      </BarelHeader>
      {msg && <Toast kind={msg.ok ? "ok" : "err"} title={msg.ok ? "Laporan tersimpan" : "Belum bisa disimpan"} text={msg.t.replace(/^Tersimpan\.\s*/, "") || undefined} onClose={() => setMsg(null)} />}

      {/* RINGKASAN HARI INI */}
      <section className="grid gap-4 md:grid-cols-3">
        {LINES.map((L) => {
          const x = H[L];
          return (
            <button
              key={L}
              type="button"
              onClick={() => setLine(L)}
              className={`rounded-2xl bg-white p-5 text-left shadow-sm ring-1 transition hover:ring-slate-300 ${line === L ? "ring-2 ring-brand-600/50" : "ring-slate-200/70"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {LINE_LABEL[L]} ({tglPendek})
                </span>
                {x.diisi ? (
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${x.tidak ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>{pct(x.ach)}</span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">Belum diisi</span>
                )}
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tabular-nums text-slate-900">{n0(x.pcs)}</span>
                <span className="text-sm text-slate-500">pcs</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${!x.diisi ? "bg-slate-300" : x.tidak ? "bg-rose-500" : "bg-emerald-500"}`}
                  style={{ width: `${x.execMc > 0 ? Math.min(100, (x.mcReg / x.execMc) * 100) : 0}%` }}
                />
              </div>
              <div className="mt-1.5 text-xs tabular-nums text-slate-500">
                {n0(x.mcReg)} / {n0(x.execMc)} M/c · {x.mcOt ? <span className="font-semibold text-amber-700">+{n0(x.mcOt)} M/c OT</span> : `plan ${n0(x.execPcs)} pcs`}
              </div>
              {x.pdcaKurang && <div className="mt-2 text-xs font-semibold text-amber-700">Tidak target: pilih sebabnya ↓</div>}
            </button>
          );
        })}
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Waktu jalan & lost time</span>
            {lostTotal != null && (
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${lostTotal > 0 ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>{n0(lostTotal)} mnt lost</span>
            )}
          </div>
          <div className="mt-3 grid gap-2.5">
            {LINES.map((L) => (
              <div key={L} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-slate-700">{LINE_LABEL[L]}</span>
                <span className="tabular-nums text-slate-500">
                  jalan <b className="text-slate-900">{H[L].diisi ? n0(W[L].jalan) : "–"}</b> · lost <b className={W[L].lost > 0 ? "text-rose-700" : "text-slate-900"}>{H[L].diisi ? n0(W[L].lost) : "–"}</b> mnt
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 text-xs text-slate-500">
            Standar {n0(W.kakei.hari)} mnt/hari · prepare + 5S {n0(W.kakei.loss)} / {n0(W.jiki.loss)} mnt
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-12">
        <div className="grid gap-5 xl:col-span-5">
          {/* FORM */}
          <section id="form-barel" className="scroll-mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
            <div className="border-b border-slate-100 pb-3">
              <div className="text-base font-bold text-slate-900">Tambah catatan produksi</div>
              <div className="text-xs text-slate-500">Isi jumlah M/c normal dan lembur per type, bisa beberapa type sekaligus. Pcs dihitung otomatis dari QTY per M/c di Master.</div>
            </div>
            <form onSubmit={tambah} className="mt-4 grid gap-4">
              <div>
                <span className={lbl}>Proses Barrel</span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  {LINES.map((L) => (
                    <button
                      key={L}
                      type="button"
                      onClick={() => setLine(L)}
                      className={`rounded-lg py-2 text-sm font-semibold transition ${line === L ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                    >
                      {LINE_LABEL[L]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3">
                {fRows.map((r, i) => {
                  const t = types.find((x) => String(x.id) === r.type);
                  const q = t ? (qtyOf(t, line) ?? 0) : 0;
                  const pcs = (num(r.reg) + num(r.ot)) * q;
                  const ada = t ? [cells[line][t.id].reg && `${cells[line][t.id].reg} normal`, cells[line][t.id].ot && `${cells[line][t.id].ot} lembur`].filter(Boolean).join(" · ") : "";
                  return (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_2rem] items-start gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                      <div className="col-span-3">
                        <select aria-label={`Type baris ${i + 1}`} className={txt} value={r.type} onChange={(e) => setFRow(i, { type: e.target.value })}>
                          <option value="">Pilih type…</option>
                          <optgroup label="Biasa dipakai">
                            {opsi.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.type} {t.d}
                              </option>
                            ))}
                          </optgroup>
                          {lain.length > 0 && (
                            <optgroup label="Type lain">
                              {lain.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.type} {t.d}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                        {ada && <div className="mt-1 text-[11px] text-sky-700">Di log: {ada} M/c (akan diganti)</div>}
                      </div>
                      <div className="flex h-11 items-center justify-end">
                        {fRows.length > 1 && (
                          <button type="button" aria-label={`Hapus baris ${i + 1}`} onClick={() => setFRows((x) => x.filter((_, k) => k !== i))} className="rounded-lg px-2 text-sm font-semibold text-rose-600 hover:bg-rose-50">
                            ✕
                          </button>
                        )}
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Normal</span>
                        <input aria-label={`M/c normal baris ${i + 1}`} inputMode="numeric" className={`${txt} text-right tabular-nums`} placeholder="0" value={r.reg} onChange={(e) => setFRow(i, { reg: clean(e.target.value) })} />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-amber-700">Lembur</span>
                        <input aria-label={`M/c lembur baris ${i + 1}`} inputMode="numeric" className={`${txt} text-right tabular-nums`} placeholder="0" value={r.ot} onChange={(e) => setFRow(i, { ot: clean(e.target.value) })} />
                      </label>
                      <div className="col-span-2 text-right">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pcs</span>
                        <div className="flex h-11 items-center justify-end rounded-xl bg-slate-50 px-3 text-sm font-bold tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200">{pcs ? n0(pcs) : <span className="text-slate-300">otomatis</span>}</div>
                        <div className={`mt-1 text-[11px] tabular-nums ${t && !q ? "font-semibold text-rose-600" : "text-slate-400"}`}>{t ? (q ? `${n0(q)} pcs / M/c` : "QTY belum di Master") : ""}</div>
                      </div>
                    </div>
                  );
                })}
                <button type="button" onClick={() => setFRows((x) => [...x, kosongRow()])} className="justify-self-start rounded-lg px-2 py-1 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                  + Tambah type
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                {bisaSalin && prev && (
                  <button type="button" onClick={salin} className="mr-auto text-xs font-semibold text-brand-700 hover:underline">
                    Salin M/c normal dari {Number(prev.tanggal.slice(8))}/{Number(prev.tanggal.slice(5, 7))}
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary h-10"
                  onClick={() => setFRows([kosongRow()])}
                >
                  Reset
                </button>
                <button type="submit" className="btn-primary h-10" disabled={!fIsi.length || fDobel}>
                  {fIsi.length ? `Tambah ${fIsi.length} type ke log · ${n0(fTot)} pcs` : "Tambah ke log"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className={lbl}>Plan Awal hari ini · {LINE_LABEL[line]}</div>
                <div className="text-2xl font-bold tabular-nums text-slate-900">
                  {n0(plan[line].mc)} <span className="text-sm font-semibold text-slate-500">M/c</span>
                </div>
                <div className="text-xs tabular-nums text-slate-500">{n0(plan[line].pcs)} pcs</div>
              </div>
              {c.ubah && c.exec_mc.trim() !== "" ? (
                <div className="text-right">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Eksekusi PPIC</div>
                  <div className="text-2xl font-bold tabular-nums text-amber-700">
                    {n0(h.execMc)} <span className="text-sm font-semibold">M/c</span>
                  </div>
                  <div className="text-xs tabular-nums text-slate-500">{n0(h.execPcs)} pcs</div>
                </div>
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">Sesuai Plan Awal</span>
              )}
            </div>
            {c.ubah && c.exec_mc.trim() !== "" && (
              <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
                Plan hari ini diubah PPIC{c.alasan_plan ? <> · alasan: <b>{c.alasan_plan}</b></> : null}. Target hari ini memakai angka Eksekusi.
              </div>
            )}
            <p className="mt-3 text-[11px] text-slate-400">Plan dan perubahannya diisi PPIC di modul PPIC. Leader cukup mengisi hasil.</p>
          </section>

          {h.tidak ? (
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-rose-200">
              <div className="flex items-center justify-between gap-2">
                <div className={lbl}>Sebab tidak target · {LINE_LABEL[line]}</div>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800">kurang {n0(kurangMc)} M/c</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(["Other job", "Masalah"] as const).map((k) => {
                  const on = c.sebab === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setC({ sebab: on ? "" : k })}
                      className={`rounded-xl p-3 text-left ring-1 transition ${on ? (k === "Masalah" ? "bg-rose-600 text-white ring-rose-600" : "bg-amber-500 text-white ring-amber-500") : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-400"}`}
                    >
                      <div className="text-sm font-bold">{k}</div>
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
          ) : (
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
              <div className={lbl}>Status · {LINE_LABEL[line]}</div>
              <div className={`text-lg font-bold ${h.diisi ? "text-emerald-700" : "text-slate-400"}`}>{h.diisi ? "✓ Target tercapai" : "Belum ada input"}</div>
              <div className="mt-1 text-xs text-slate-500">Target bila M/c normal ≥ plan M/c. Kalau tidak target, di sini muncul pilihan sebab (Other job / Masalah).</div>
            </section>
          )}

          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
            <div className={lbl}>Catatan harian · {LINE_LABEL[line]}</div>
            <div className="grid gap-3">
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
        </div>

        {/* LOG HARI INI */}
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-slate-900">Log input {tglPendek}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700">{log.length} baris</span>
              </div>
              <div className="text-xs text-slate-500">Hasil Barrel yang sudah dicatat untuk tanggal ini. Tekan Simpan laporan setelah selesai.</div>
            </div>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {(["semua", ...LINES] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${filter === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                >
                  {f === "semua" ? "Semua" : LINE_LABEL[f]}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Part / Type</th>
                  <th className="px-2 py-2.5">Proses</th>
                  <th className="px-2 py-2.5">Kondisi</th>
                  <th className="px-2 py-2.5 text-right">M/c</th>
                  <th className="px-2 py-2.5 text-right">Output pcs</th>
                  <th className="px-5 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {log.map((r) => (
                  <tr key={`${r.L}-${r.t.id}-${r.k}`} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-2.5">
                      <div className="font-semibold text-slate-900">
                        {r.t.type} <span className="text-slate-500">{r.t.d}</span>
                      </div>
                      <div className={`text-xs tabular-nums ${r.q ? "text-slate-400" : "font-semibold text-rose-600"}`}>{r.q ? `${n0(r.q)} pcs / M/c` : "QTY belum diisi di Master"}</div>
                    </td>
                    <td className="px-2 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.L === "kakei" ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-700"}`}>{LINE_LABEL[r.L]}</span>
                    </td>
                    <td className="px-2 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.k === "ot" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{r.k === "ot" ? "OT" : "Normal"}</span>
                    </td>
                    <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-slate-900">{n0(r.mc)}</td>
                    <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-slate-900">{n0(r.pcs)}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-right">
                      <button type="button" onClick={() => edit(r.L, r.t, r.k)} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                        Ubah
                      </button>
                      <button type="button" onClick={() => hapus(r.L, r.t.id, r.k)} aria-label={`Hapus ${r.t.type} ${r.t.d}`} className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
                {!log.length && (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">
                      Belum ada input{filter !== "semua" ? ` ${LINE_LABEL[filter]}` : ""}. Pilih type di form lalu tekan Tambah ke log.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3 text-sm text-slate-600">
            <span>
              Total tampil: <b className="tabular-nums text-slate-900">{n0(totMc)} M/c</b> · <b className="tabular-nums text-slate-900">{n0(totPcs)} pcs</b>
            </span>
            {!berubah && log.length > 0 && <span className="text-xs font-semibold text-emerald-700">✓ Tersimpan</span>}
          </div>
        </section>
      </div>

      {/* bar simpan (HP) */}
      <div className="sticky bottom-16 z-30 -mx-4 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.25)] backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <Ringkas H={H} compact />
          </div>
          <SaveBtn cls="h-12 min-w-[128px]" />
        </div>
      </div>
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
