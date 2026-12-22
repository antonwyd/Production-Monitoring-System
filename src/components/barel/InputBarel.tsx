"use client";
import { useMemo, useState } from "react";
import { ALASAN_PLAN, LINE_LABEL, LINES, qtyOf, type Harian, type HasilRow, type Line, type TypeRow } from "@/lib/barel/logic";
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
  const [fType, setFType] = useState("");
  const [fKond, setFKond] = useState<keyof Cell>("reg");
  const [fMc, setFMc] = useState("");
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
  const fT = types.find((t) => String(t.id) === fType);
  const fQty = fT ? (qtyOf(fT, line) ?? 0) : 0;
  const fAda = fT ? cells[line][fT.id][fKond] : "";
  const fPcs = num(fMc) * fQty;
  function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (!fT) return setMsg({ ok: false, t: "Pilih part / type dulu." });
    setCell(fT.id, fKond, fMc);
    setFMc("");
  }
  function edit(L: Line, t: TypeRow, k: keyof Cell) {
    setLine(L);
    setFType(String(t.id));
    setFKond(k);
    setFMc(cells[L][t.id][k]);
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
              <div className="text-xs text-slate-500">Isi jumlah M/c per part. Pcs dihitung otomatis dari QTY per M/c di Master.</div>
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
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="f-type" className={lbl}>
                    Part / Type
                  </label>
                  <select id="f-type" className={txt} value={fType} onChange={(e) => setFType(e.target.value)}>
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
                </div>
                <div>
                  <span className={lbl}>Kondisi kerja</span>
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                    {(["reg", "ot"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFKond(k)}
                        className={`rounded-lg py-2 text-sm font-semibold transition ${fKond === k ? (k === "ot" ? "bg-amber-500 text-white shadow-sm" : "bg-white text-slate-900 shadow-sm") : "text-slate-500 hover:text-slate-800"}`}
                      >
                        {k === "reg" ? "Normal" : "OT (lembur)"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className={lbl}>Jumlah mesin (M/c)</span>
                  <Spin
                    aria="Jumlah M/c"
                    value={fMc}
                    onChange={(v) => setFMc(clean(v))}
                    onStep={(d) =>
                      setFMc((s) => {
                        const v = Math.max(0, num(s) + d);
                        return v ? String(v) : "";
                      })
                    }
                    label="0"
                    amber={fKond === "ot"}
                  />
                </div>
                <div>
                  <span className={lbl}>Output (pcs)</span>
                  <div className="flex h-11 items-center justify-end rounded-xl bg-slate-50 px-3.5 text-base font-bold tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200">
                    {fPcs ? n0(fPcs) : <span className="text-slate-300">otomatis</span>}
                  </div>
                  <div className={`mt-1 text-xs tabular-nums ${fT && !fQty ? "font-semibold text-rose-600" : "text-slate-400"}`}>
                    {fT ? (fQty ? `${n0(fQty)} pcs / M/c` : "QTY belum diisi di Master") : "M/c × QTY per M/c"}
                  </div>
                </div>
              </div>
              {fT && fAda && (
                <div className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-900 ring-1 ring-inset ring-sky-100">
                  Sudah ada {fAda} M/c {fKond === "ot" ? "lembur" : "normal"} untuk type ini. Simpan ke log akan menggantinya.
                </div>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                {bisaSalin && prev && (
                  <button type="button" onClick={salin} className="mr-auto text-xs font-semibold text-brand-700 hover:underline">
                    Salin M/c normal dari {Number(prev.tanggal.slice(8))}/{Number(prev.tanggal.slice(5, 7))}
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary h-10"
                  onClick={() => {
                    setFType("");
                    setFMc("");
                    setFKond("reg");
                  }}
                >
                  Reset
                </button>
                <button type="submit" className="btn-primary h-10" disabled={!fT || fMc.trim() === ""}>
                  {fAda ? "Perbarui log" : "Tambah ke log"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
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
                  <input
                    inputMode="decimal"
                    className={`${txt} text-right text-lg font-bold tabular-nums`}
                    value={c.exec_mc}
                    onChange={(e) => setC({ exec_mc: clean(e.target.value) })}
                    placeholder={String(plan[line].mc)}
                  />
                </div>
                <div>
                  <label className={lbl}>Alasan perubahan</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALASAN_PLAN.map((a) => (
                      <button
                        key={a.k}
                        type="button"
                        title={a.ket}
                        onClick={() => setC({ alasan_plan: c.alasan_plan === a.k ? "" : a.k })}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${c.alasan_plan === a.k ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-400"}`}
                      >
                        {a.k}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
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

/** Input angka M/c dengan tombol − / + (besar, enak di HP). */
function Spin({
  value,
  onChange,
  onStep,
  onKeyDown,
  aria,
  label,
  amber,
}: {
  value: string;
  onChange: (v: string) => void;
  onStep: (d: number) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  aria: string;
  label: string;
  amber?: boolean;
}) {
  const isi = value.trim() !== "" && value !== "0";
  const btn = `grid h-full w-9 shrink-0 place-items-center text-lg font-semibold transition active:scale-90 ${amber ? "text-amber-700 hover:bg-amber-100" : "text-slate-500 hover:bg-slate-100"}`;
  return (
    <div
      className={`flex h-11 items-stretch overflow-hidden rounded-xl border bg-white shadow-sm transition focus-within:ring-4 ${amber ? "border-amber-200 focus-within:border-amber-400 focus-within:ring-amber-100" : "border-slate-200 focus-within:border-brand-500 focus-within:ring-brand-100"} ${isi ? (amber ? "bg-amber-50" : "border-emerald-300") : ""}`}
    >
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
