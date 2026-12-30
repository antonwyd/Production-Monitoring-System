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
  awalLine,
}: {
  awalLine?: Line;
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
  const [line, setLine] = useState<Line>(awalLine ?? "kakei");
  const [cells, setCells] = useState(init.cells);
  const [cat, setCat] = useState(init.cat);
  const [saved, setSaved] = useState(JSON.stringify(init));
  // Matriks per line: semua type yang biasa dipakai langsung tampil, isi M/c normal & lembur dengan tombol − / +.
  const [extra, setExtra] = useState<Record<Line, number[]>>({ kakei: [], jiki: [] });
  // Type yang disilang (tidak diproduksi hari ini) disembunyikan dari tabel; bisa ditambah lagi.
  const [sembunyi, setSembunyi] = useState<Record<Line, number[]>>({ kakei: [], jiki: [] });
  const [saring, setSaring] = useState<"semua" | "terisi" | "kosong">("semua");
  // Urutan baris dikunci: hanya type yang sudah tersimpan yang naik ke atas, bukan saat angkanya sedang diketik
  // (baris yang meloncat bikin salah pencet). Urutan diperbarui setelah Simpan.
  const terisiDari = (cs: typeof init.cells) =>
    Object.fromEntries(LINES.map((L) => [L, new Set(types.filter((t) => num(cs[L][t.id].reg) + num(cs[L][t.id].ot) > 0).map((t) => t.id))])) as Record<Line, Set<number>>;
  const [atas, setAtas] = useState(() => terisiDari(init.cells));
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
  async function simpan(): Promise<boolean> {
    setMsg(null);
    for (const L of LINES) {
      const x = cat[L];
      const kosong = types.filter((t) => num(cells[L][t.id].reg) + num(cells[L][t.id].ot) > 0 && !(qtyOf(t, L) ?? 0));
      if (kosong.length) {
        setMsg({ ok: false, t: `${LINE_LABEL[L]}: QTY per M/c belum diisi di Master untuk ${kosong.map((t) => `${t.type} ${t.d}`).join(", ")}.` });
        return false;
      }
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
      setAtas(terisiDari(cells));
      const pd = LINES.filter((L) => H[L].pdcaKurang).map((L) => LINE_LABEL[L]);
      const ms = LINES.filter((L) => H[L].tidak && cat[L].sebab === "Masalah").map((L) => LINE_LABEL[L]);
      setMsg({
        ok: true,
        t: `Tersimpan.${pd.length ? ` ${pd.join(" & ")} tidak target: pilih sebabnya di bawah.` : ""}${ms.length ? ` ${ms.join(" & ")} ada masalah: tekan "Simpan & buat PDCA".` : ""}`,
      });
      return true;
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message });
      return false;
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

  // Baris matriks: type yang biasa dipakai di line ini + yang sudah terisi + yang ditambah manual.
  const tampil = types.filter((t) => adaIsi(t) || extra[line].includes(t.id) || (pakai.has(t.id) && !sembunyi[line].includes(t.id)));
  const lain = types.filter((t) => !tampil.includes(t));
  // Yang sudah diisi tampil paling atas, lalu sisanya; bisa disaring & dicari.
  const q = cari.trim().toLowerCase();
  const urutan = (t: TypeRow) => {
    const i = dipakai[line].indexOf(t.id);
    return i < 0 ? 999 : i;
  };
  const baris = [...tampil]
    .sort((a, b) => Number(atas[line].has(b.id)) - Number(atas[line].has(a.id)) || urutan(a) - urutan(b))
    .filter((t) => (saring === "semua" ? true : saring === "terisi" ? adaIsi(t) : !adaIsi(t)))
    .filter((t) => !q || `${t.type} ${t.d}`.toLowerCase().includes(q));
  const nTerisi = tampil.filter(adaIsi).length;
  const hapusBaris = (id: number) => {
    setCells((c) => ({ ...c, [line]: { ...c[line], [id]: { reg: "", ot: "" } } }));
    setSembunyi((x) => ({ ...x, [line]: [...x[line].filter((i) => i !== id), id] }));
    setExtra((x) => ({ ...x, [line]: x[line].filter((i) => i !== id) }));
  };
  const tambahType = (id: number) => {
    setExtra((x) => ({ ...x, [line]: [...x[line].filter((i) => i !== id), id] }));
    setSembunyi((x) => ({ ...x, [line]: x[line].filter((i) => i !== id) }));
  };
  const step = (id: number, k: keyof Cell, d: number) => setCell(id, k, String(Math.max(0, Math.min(999, num(cells[line][id][k]) + d))).replace(/^0$/, ""));
  const reset = () => setCells((c) => ({ ...c, [line]: Object.fromEntries(Object.keys(c[line]).map((k) => [k, { reg: "", ot: "" }])) }));
  const lostTotal = H.kakei.diisi || H.jiki.diisi ? W.kakei.lost + W.jiki.lost : null;

  const SaveBtn = ({ cls }: { cls: string }) => (
    <button type="button" disabled={busy || !berubah} onClick={() => void simpan()} className={`btn-primary disabled:opacity-50 ${cls}`}>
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
            <a href={`/barel?bulan=${tanggal.slice(0, 7)}&rk=${line}#rincian`} className="btn-secondary h-10">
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
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        {LINES.map((L) => {
          const x = H[L];
          return (
            <button
              key={L}
              type="button"
              onClick={() => setLine(L)}
              className={`rounded-2xl bg-white p-3.5 text-left shadow-sm ring-1 transition hover:ring-slate-300 sm:p-5 ${line === L ? "ring-2 ring-brand-600/50" : "ring-slate-200/70"}`}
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
                <span className="text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">{n0(x.pcs)}</span>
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
              {cat[L].ubah && cat[L].exec_mc.trim() !== "" && (
                <div className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-900 ring-1 ring-amber-200">
                  Plan diubah PPIC: {n0(plan[L].mc)} → <b>{n0(x.execMc)} M/c</b>
                  {cat[L].alasan_plan ? ` · ${cat[L].alasan_plan}` : ""}
                </div>
              )}
              {x.pdcaKurang && <div className="mt-2 text-xs font-semibold text-amber-700">Tidak target: pilih sebabnya ↓</div>}
            </button>
          );
        })}
        <div className="col-span-2 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/70 sm:p-5 md:col-span-1">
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

      {/* TABEL INPUT (gaya spreadsheet): semua type line ini, yang terisi di atas */}
      <section id="form-barel" className="scroll-mt-4 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Proses Barrel" className="inline-flex gap-1 rounded-lg bg-slate-200/60 p-1">
              {LINES.map((L) => (
                <button
                  key={L}
                  role="tab"
                  aria-selected={line === L}
                  type="button"
                  onClick={() => setLine(L)}
                  className={`h-9 rounded-md px-3 text-sm font-semibold transition ${line === L ? (L === "kakei" ? "bg-brand-700 text-white" : "bg-teal-700 text-white") : "text-slate-600 hover:bg-white"}`}
                >
                  {LINE_LABEL[L]} <span className="ml-1 font-mono text-xs opacity-80">{n0(H[L].mcReg + H[L].mcOt)} M/c</span>
                </button>
              ))}
            </div>
            <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari part / type…" aria-label="Cari part atau type" className="h-9 w-48 rounded-lg border border-slate-200 bg-white px-3 text-sm" />
            <div className="inline-flex gap-1">
              {(
                [
                  ["semua", "Semua"],
                  ["terisi", `Terisi (${nTerisi})`],
                  ["kosong", "Kosong"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setSaring(k)} className={`h-9 rounded-full px-3 text-xs font-semibold ${saring === k ? "bg-slate-800 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {bisaSalin && prev && (
              <button type="button" onClick={salin} className="btn-secondary h-9 text-sm text-brand-700">
                Salin M/c normal dari {Number(prev.tanggal.slice(8))}/{Number(prev.tanggal.slice(5, 7))}
              </button>
            )}
            {lain.length > 0 && (
              <select
                aria-label="Tambah type"
                value=""
                onChange={(e) => e.target.value && tambahType(Number(e.target.value))}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm font-semibold text-brand-700"
              >
                <option value="">+ Tambah type</option>
                {lain.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.type} {t.d}
                  </option>
                ))}
              </select>
            )}
            <button type="button" onClick={reset} className="btn-secondary h-9 text-sm hover:text-rose-700">
              Reset
            </button>
          </div>
        </div>

        <div className="max-h-[min(60vh,560px)] overflow-auto overscroll-contain">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="sticky top-0 z-10 shadow-[0_1px_0_#e2e8f0]">
              <tr className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-4 py-2 text-left font-semibold">Part / type</th>
                <th className="px-3 py-2 text-right font-semibold">Qty / M/c</th>
                <th className="px-3 py-2 text-center font-semibold">M/c normal</th>
                <th className="px-3 py-2 text-center font-semibold text-amber-700">M/c lembur</th>
                <th className="px-3 py-2 text-center font-semibold">Kondisi</th>
                <th className="px-3 py-2 text-right font-semibold">Total M/c</th>
                <th className="px-3 py-2 text-right font-semibold">Output pcs</th>
                <th className="px-4 py-2 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {baris.map((t) => {
                const qy = qtyOf(t, line) ?? 0;
                const cl = cells[line][t.id];
                const reg = num(cl.reg);
                const ot = num(cl.ot);
                const mc = reg + ot;
                return (
                  <tr key={t.id} className={mc ? "bg-white" : "bg-slate-50/40"}>
                    <td className="px-4 py-2">
                      <span className="font-semibold text-slate-900">{t.type}</span> <span className="text-slate-500">{t.d}</span>
                    </td>
                    <td className={`px-3 py-2 text-right font-mono tabular-nums ${qy ? "text-slate-500" : "font-semibold text-rose-600"}`}>{qy ? n0(qy) : "belum ada"}</td>
                    <td className="px-3 py-2 text-center">
                      <Stepper label="Normal" value={cl.reg} onStep={(d) => step(t.id, "reg", d)} onChange={(v) => setCell(t.id, "reg", v)} nama={`${t.type} ${t.d}`} />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <Stepper label="Lembur" ot value={cl.ot} onStep={(d) => step(t.id, "ot", d)} onChange={(v) => setCell(t.id, "ot", v)} nama={`${t.type} ${t.d}`} />
                    </td>
                    <td className="px-3 py-2 text-center">
                      {!mc ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">Kosong</span>
                      ) : ot ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{reg ? "Normal + OT" : "OT"}</span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">Normal</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900">{mc ? n0(mc) : "–"}</td>
                    <td className={`px-3 py-2 text-right font-mono font-semibold tabular-nums ${mc ? "text-brand-700" : "text-slate-300"}`}>{n0(mc * qy)}</td>
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => hapusBaris(t.id)}
                        title="Tidak diproduksi hari ini: hapus dari tabel"
                        aria-label={`Hapus ${t.type} ${t.d} dari tabel`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-lg text-slate-400 ring-1 ring-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:ring-rose-200"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!baris.length && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    {tampil.length ? "Tidak ada type yang cocok dengan filter." : "Belum ada type untuk line ini. Pilih di + Tambah type."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3">
          <span className="text-xs text-slate-500">Yang sudah diisi di atas. × = type tidak diproduksi hari ini (bisa ditambah lagi lewat + Tambah type).</span>
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-sm text-slate-500">
              {LINE_LABEL[line]}: <b className="font-mono tabular-nums text-slate-900">{n0(h.mcReg + h.mcOt)} M/c · {n0(h.pcs)} pcs</b>
            </span>
            <SaveBtn cls="hidden h-10 lg:inline-flex" />
          </div>
        </div>
      </section>

      {h.tidak ? (
        <section id="sebab" className="scroll-mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-rose-200">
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
              <button
                type="button"
                disabled={busy || !c.masalah.trim()}
                onClick={async () => {
                  if (!berubah || (await simpan())) location.href = `/barel/pdca/baru?line=${line}&tanggal=${tanggal}`;
                }}
                className="mt-3 inline-flex h-10 items-center gap-1 rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? "Menyimpan…" : berubah ? "Simpan & buat PDCA (4M, 5 Why) →" : "Buat PDCA (4M, 5 Why) →"}
              </button>
            </div>
          )}
        </section>
      ) : null}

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

/** Tombol − angka + untuk M/c (ringkas untuk tabel). */
function Stepper({ label, value, onStep, onChange, nama, ot }: { label: string; value: string; onStep: (d: number) => void; onChange: (v: string) => void; nama: string; ot?: boolean }) {
  const isi = (parseId(value) ?? 0) > 0;
  const btn = `flex h-8 w-8 items-center justify-center rounded-md bg-white text-base font-semibold text-slate-700 ring-1 ring-slate-200 transition active:scale-95 disabled:opacity-40 ${ot ? "hover:bg-amber-500 hover:text-white" : "hover:bg-brand-700 hover:text-white"}`;
  return (
    <div role="group" aria-label={`M/c ${label.toLowerCase()} ${nama}`} className={`inline-flex items-center gap-1 rounded-lg p-0.5 ring-1 ${ot && isi ? "bg-amber-50 ring-amber-300" : "bg-slate-100 ring-slate-200"}`}>
      <button type="button" aria-label={`Kurangi ${label.toLowerCase()} ${nama}`} disabled={!isi} onClick={() => onStep(-1)} className={btn}>
        −
      </button>
      <input aria-label={`M/c ${label.toLowerCase()} ${nama}`} inputMode="numeric" value={value} placeholder="0" onChange={(e) => onChange(e.target.value)} className="h-8 w-12 bg-transparent text-center font-mono text-base font-bold tabular-nums text-slate-900 outline-none placeholder:text-slate-400" />
      <button type="button" aria-label={`Tambah ${label.toLowerCase()} ${nama}`} onClick={() => onStep(1)} className={btn}>
        +
      </button>
    </div>
  );
}
