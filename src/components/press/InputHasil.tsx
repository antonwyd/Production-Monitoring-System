"use client";
import { useEffect, useMemo, useState } from "react";
import { KATEGORI_4M, type Hasil, type McStatus, type Mesin, type PlanCell } from "@/lib/press/logic";
import OibanPanel, { type OibanInfo } from "./OibanPanel";
import type { StdOiban } from "@/lib/oibanKunci";
import { n0, parseId, pct } from "./ui";

type Row = {
  mesin: Mesin;
  plan: number;
  type: string;
  operator: string;
  mc: McStatus;
  pcs: string;
  jam: string;
  ot: string;
  penyebab: string;
  m4: string;
  catatan: string;
  kirim: string;
  stok: number;
  /** Sudah ada di database. */
  ada: boolean;
  oleh: string | null;
  pada: string | null;
};
type Stok = { mesin_id: number; sebelum: number; kirim: number };
type Kondisi = "belum" | "tersimpan" | "berubah" | "mati";

const fmtJam = (s: string) => s.replace(/[^\d.,]/g, "");
const jamStd = (m: Mesin) => (m.jam_plan_hari ? String(m.jam_plan_hari).replace(".", ",") : "8");
const jamTxt = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
const isiData = (r: Row) => JSON.stringify([r.type, r.operator, r.mc, r.pcs, r.jam, r.ot, r.penyebab, r.m4, r.catatan, r.kirim]);
const jamWib = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "");

/**
 * Input hasil harian Press: pilih MC di kiri, isi di kanan, simpan per MC.
 * Bisa edit dan hapus data MC yang sudah tersimpan.
 */
export default function InputHasil({ tanggal, mesin, plan, hasil, stok = [], operatorPress = [], stdOiban = {} }: { tanggal: string; mesin: Mesin[]; plan: PlanCell[]; hasil: Hasil[]; revisi: number | null; stok?: Stok[]; operatorPress?: string[]; stdOiban?: StdOiban }) {
  const init = useMemo<Row[]>(
    () =>
      mesin.map((m) => {
        const p = plan.find((x) => x.mesin_id === m.id);
        const h = hasil.find((x) => x.mesin_id === m.id);
        const st = stok.find((x) => x.mesin_id === m.id);
        return {
          mesin: m,
          plan: p?.qty ?? 0,
          type: h?.type ?? p?.type ?? m.type_utama ?? "",
          operator: h?.operator ?? m.operator ?? "",
          mc: h?.mc_status === "mati" ? "mati" : "running",
          pcs: h ? n0(h.pcs_ok) : "",
          jam: jamTxt(h?.jam_jalan),
          ot: h?.jam_ot != null && Number(h.jam_ot) > 0 ? jamTxt(h.jam_ot) : "",
          penyebab: h?.penyebab ?? "",
          m4: h?.kategori_4m ?? "",
          catatan: h?.catatan ?? "",
          kirim: st?.kirim ? n0(st.kirim) : "",
          stok: st?.sebelum ?? 0,
          ada: !!h,
          oleh: h ? (h.diubah_oleh ?? h.diinput_oleh) : null,
          pada: h ? (h.diubah_pada ?? h.diinput_pada ?? null) : null,
        };
      }),
    [mesin, plan, hasil, stok],
  );
  const operators = useMemo(() => [...new Set([...operatorPress, ...mesin.map((m) => m.operator), ...hasil.map((h) => h.operator)].filter((x): x is string => !!x?.trim()))].sort((a, b) => a.localeCompare(b, "id")), [operatorPress, mesin, hasil]);

  const [rows, setRows] = useState(init);
  /** Snapshot terakhir yang tersimpan per MC (untuk tanda "berubah" dan tombol Batal). */
  const [base, setBase] = useState(() => init.map(isiData));
  const firstOpen = () => {
    const i = init.findIndex((r) => !r.ada && r.plan > 0);
    return i >= 0 ? i : 0;
  };
  const [sel, setSel] = useState(firstOpen);
  const [bukaHp, setBukaHp] = useState(false);
  const [filter, setFilter] = useState<"semua" | "belum" | "selesai">("semua");
  const [semuaMc, setSemuaMc] = useState(false);
  const [mode, setMode] = useState<"isi" | "lihat">("isi");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; t: string } | null>(null);
  const [yakinHapus, setYakinHapus] = useState(false);
  const [oiban, setOiban] = useState<Record<number, OibanInfo>>({});

  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const kondisi = (r: Row, i: number): Kondisi => (isiData(r) !== base[i] ? "berubah" : !r.ada ? "belum" : r.mc === "mati" ? "mati" : "tersimpan");
  const view = rows.map((r, i) => {
    const a = parseId(r.pcs);
    const mati = r.mc === "mati";
    const wajib = mati || (a != null && a < r.plan);
    return { r, i, a, mati, wajib, k: kondisi(r, i) };
  });
  const relevan = view.filter((v) => semuaMc || v.r.plan > 0 || v.r.ada || v.k === "berubah" || v.i === sel);
  const daftar = relevan.filter((v) => (filter === "belum" ? v.k === "belum" || v.k === "berubah" : filter === "selesai" ? v.k === "tersimpan" || v.k === "mati" : true));
  const tersembunyi = view.length - relevan.length;
  const berubah = view.filter((v) => v.k === "berubah");
  const selesai = relevan.filter((v) => v.r.ada).length;
  const totPlan = view.reduce((s, v) => s + v.r.plan, 0);
  const tersimpan = base.map((b) => JSON.parse(b) as string[]);
  const totAct = view.reduce((s, v) => s + (v.r.ada ? (parseId(tersimpan[v.i][3]) ?? 0) : 0), 0);
  const nMati = view.filter((v) => v.r.ada && v.mati).length;

  useEffect(() => {
    if (!berubah.length) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [berubah.length]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  function pilih(i: number) {
    setSel(i);
    setBukaHp(true);
    setYakinHapus(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cekLengkap(v: (typeof view)[number]): string | null {
    if (v.a == null && !v.mati) return `${v.r.mesin.kode}: tambah lot & oiban hasil produksi.`;
    if (v.wajib && !v.r.m4) return `${v.r.mesin.kode}: pilih penyebab 4M.`;
    if (v.wajib && !v.r.penyebab.trim()) return `${v.r.mesin.kode}: tulis penyebab ${v.mati ? "MC mati" : "kurang dari plan"}.`;
    return null;
  }

  async function kirimKeServer(list: typeof view) {
    const res = await fetch("/api/press/hasil", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tanggal,
        rows: list.map(({ r, a, mati, wajib }) => ({
          mesin_id: r.mesin.id,
          type: r.type.trim() || null,
          plan: r.plan,
          pcs_ok: Math.round(a ?? 0),
          jam_jalan: mati ? 0 : parseId(r.jam),
          jam_ot: parseId(r.ot),
          operator: r.operator.trim() || null,
          mc_status: r.mc,
          penyebab: wajib ? r.penyebab.trim() || null : null,
          kategori_4m: wajib ? r.m4 || null : null,
          catatan: r.catatan.trim() || null,
        })),
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
  }

  function tandaiTersimpan(idx: number[]) {
    const now = new Date().toISOString();
    setRows((rs) => rs.map((r, j) => (idx.includes(j) ? { ...r, ada: true, pcs: r.pcs || "0", oleh: "Anda", pada: now } : r)));
    setBase((b) => b.map((x, j) => (idx.includes(j) ? isiData({ ...rows[j], pcs: rows[j].pcs || "0" }) : x)));
  }

  async function simpan(lanjut: boolean) {
    const v = view[sel];
    const err = cekLengkap(v);
    if (err) return setToast({ ok: false, t: err });
    setBusy(true);
    try {
      await kirimKeServer([v]);
      tandaiTersimpan([sel]);
      setYakinHapus(false);
      setToast({ ok: true, t: `${v.r.mesin.kode} tersimpan.` });
      if (lanjut) {
        const urut = relevan.map((x) => x.i);
        const next = urut.find((j) => j > sel && !rows[j].ada) ?? urut.find((j) => !rows[j].ada && j !== sel);
        if (next != null) {
          setSel(next);
        } else setBukaHp(false);
      }
    } catch (e) {
      setToast({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  async function simpanSemua() {
    const list = berubah;
    const salah = list.map(cekLengkap).find(Boolean);
    if (salah) return setToast({ ok: false, t: salah });
    setBusy(true);
    try {
      await kirimKeServer(list);
      tandaiTersimpan(list.map((v) => v.i));
      setToast({ ok: true, t: `${list.length} MC tersimpan.` });
    } catch (e) {
      setToast({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  async function hapus() {
    const r = rows[sel];
    setBusy(true);
    try {
      const res = await fetch(`/api/press/hasil?tanggal=${tanggal}&mesin_id=${r.mesin.id}`, { method: "DELETE" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Gagal menghapus.");
      const kosong: Row = { ...r, mc: "running", pcs: "", jam: "", ot: "", penyebab: "", m4: "", catatan: "", kirim: "", ada: false, oleh: null, pada: null, operator: r.mesin.operator ?? r.operator };
      setRows((rs) => rs.map((x, j) => (j === sel ? kosong : x)));
      setBase((b) => b.map((x, j) => (j === sel ? isiData(kosong) : x)));
      setYakinHapus(false);
      setToast({ ok: true, t: `Data ${r.mesin.kode} dihapus.` });
    } catch (e) {
      setToast({ ok: false, t: e instanceof Error ? e.message : "Gagal menghapus." });
    } finally {
      setBusy(false);
    }
  }

  function batal() {
    const asli = init[sel];
    const b = base[sel];
    // kembalikan ke snapshot terakhir yang tersimpan
    const [type, operator, mc, pcs, jam, ot, penyebab, m4, catatan, kirim] = JSON.parse(b) as string[];
    set(sel, { type, operator, mc: mc as McStatus, pcs, jam, ot, penyebab, m4, catatan, kirim, stok: asli.stok });
  }

  const cur = view[sel];
  const r = cur.r;
  const oi = oiban[r.mesin.id];
  // Nomor langkah berurutan sesuai langkah yang tampil.
  const urutan = ["status", "op", ...(r.mc === "running" ? ["out", "oiban"] : []), "jam", ...(cur.wajib ? ["sebab"] : []), "catatan"];
  const no = (k: string) => urutan.indexOf(k) + 1;
  const rasio = r.plan > 0 && cur.a != null ? cur.a / r.plan : null;
  const warnaRasio = rasio == null ? "bg-slate-300" : rasio >= 1 ? "bg-emerald-500" : rasio >= 0.9 ? "bg-amber-500" : "bg-rose-500";

  return (
    <div>
      {/* Progres hari ini */}
      <div className="card mb-4 flex flex-wrap items-center gap-x-8 gap-y-3 p-4 md:p-5">
        <div className="min-w-[220px] flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold text-slate-700">Progres input</span>
            <span className="text-sm tabular-nums text-slate-500">
              <b className="text-lg text-slate-900">{selesai}</b> / {relevan.length} MC
            </span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700 transition-all duration-500" style={{ width: `${relevan.length ? (selesai / relevan.length) * 100 : 0}%` }} />
          </div>
        </div>
        {[
          { t: "Target (kapasitas)", v: n0(totPlan) },
          { t: "Actual tersimpan", v: n0(totAct), s: totPlan ? pct(totAct / totPlan) : "", c: totAct >= totPlan && totPlan ? "text-emerald-700" : "text-slate-900" },
          { t: "MC mati", v: String(nMati), c: nMati ? "text-rose-600" : "text-slate-900" },
        ].map((k) => (
          <div key={k.t}>
            <div className="text-xs font-medium text-slate-500">{k.t}</div>
            <div className={`text-xl font-semibold tabular-nums ${k.c ?? "text-slate-900"}`}>
              {k.v} {k.s && <span className="text-sm font-medium text-slate-400">{k.s}</span>}
            </div>
          </div>
        ))}
      </div>

      <div className="mb-4 inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200">
        {(
          [
            ["isi", "Isi / ubah data"],
            ["lihat", `Lihat hasil input (${selesai} MC)`],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setMode(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${mode === k ? "bg-slate-900 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
            {l}
          </button>
        ))}
      </div>

      {mode === "lihat" && (
        <Rekap
          data={view.filter((v) => v.r.ada).map((v) => ({ v, s: tersimpan[v.i] }))}
          onUbah={(i) => {
            setMode("isi");
            pilih(i);
          }}
        />
      )}

      <div className={`grid grid-cols-1 gap-4 lg:grid-cols-[340px_minmax(0,1fr)] ${mode === "lihat" ? "hidden" : ""}`}>
        {/* ---------------- Daftar MC ---------------- */}
        <aside className={`${bukaHp ? "hidden lg:block" : ""}`}>
          <div className="card overflow-hidden lg:sticky lg:top-4">
            <div className="border-b border-slate-100 p-3">
              <div className="flex rounded-xl bg-slate-100 p-1 text-sm">
                {(
                  [
                    ["semua", "Semua"],
                    ["belum", "Belum"],
                    ["selesai", "Selesai"],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => setFilter(k)} className={`flex-1 rounded-lg px-2 py-1.5 font-semibold transition ${filter === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
                    {l}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                <span />
                {(tersembunyi > 0 || semuaMc) && (
                  <button type="button" onClick={() => setSemuaMc((s) => !s)} className="text-slate-500 hover:text-slate-800">
                    {semuaMc ? "Sembunyikan MC tanpa plan" : `+${tersembunyi} MC tanpa plan`}
                  </button>
                )}
              </div>
            </div>
            <ul className="divide-y divide-slate-100 lg:max-h-[calc(100dvh-260px)] lg:overflow-y-auto">
              {daftar.map((v) => {
                const aktif = v.i === sel;
                const rr = v.a != null && v.r.plan > 0 ? v.a / v.r.plan : null;
                return (
                  <li key={v.r.mesin.id}>
                    <button type="button" onClick={() => pilih(v.i)} className={`group flex w-full items-center gap-3 border-l-[3px] px-3 py-2.5 text-left transition ${aktif ? "border-brand-600 bg-brand-50/70" : "border-transparent hover:bg-slate-50"}`}>
                      <span className={`grid h-8 w-9 shrink-0 place-items-center rounded-lg text-xs font-bold tabular-nums ${aktif ? "bg-brand-600 text-white" : v.k === "mati" ? "bg-rose-100 text-rose-700" : v.k === "tersimpan" ? "bg-emerald-100 text-emerald-700" : v.k === "berubah" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
                        {v.r.mesin.kode.replace(/^MC/i, "")}
                      </span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="flex items-baseline gap-1.5">
                          <b className="text-sm text-slate-900">{v.r.mesin.kode}</b>
                          <span className="truncate text-xs text-slate-500">{v.r.type || "-"}</span>
                        </span>
                        <span className="mt-0.5 block text-xs tabular-nums text-slate-500">
                          {v.a != null ? (
                            <>
                              <b className={rr == null ? "text-slate-800" : rr >= 1 ? "text-emerald-700" : rr >= 0.9 ? "text-amber-700" : "text-rose-700"}>{n0(v.a)}</b>
                              {v.r.plan ? ` / plan ${n0(v.r.plan)}` : ""}
                            </>
                          ) : v.r.plan ? (
                            `plan ${n0(v.r.plan)}`
                          ) : (
                            "tanpa plan"
                          )}
                        </span>
                      </span>
                      <Chip k={v.k} />
                    </button>
                  </li>
                );
              })}
              {!daftar.length && <li className="p-6 text-center text-sm text-slate-400">{filter === "belum" ? "Semua MC sudah diisi 🎉" : "Belum ada MC di sini."}</li>}
            </ul>
            {berubah.length > 1 && (
              <div className="border-t border-slate-100 bg-amber-50/60 p-3">
                <button type="button" disabled={busy} onClick={simpanSemua} className="w-full rounded-xl bg-amber-500 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-50">
                  Simpan semua perubahan ({berubah.length} MC)
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* ---------------- Form MC ---------------- */}
        <section className={`${bukaHp ? "" : "hidden lg:block"}`}>
          <div className="card overflow-hidden">
            {/* Header MC */}
            <div className={`relative px-5 py-4 text-white ${r.mc === "mati" ? "bg-gradient-to-br from-rose-600 to-rose-800" : "bg-gradient-to-br from-slate-800 to-slate-950"}`}>
              <button type="button" onClick={() => setBukaHp(false)} className="mb-2 text-sm font-medium text-white/70 hover:text-white lg:hidden">
                ← Semua MC
              </button>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-white/60">Line {r.mesin.jenis ?? "Press"}</div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold tracking-tight">{r.mesin.kode}</span>
                    <span className="text-base font-medium text-white/70">{r.type || r.mesin.type_utama || ""}</span>
                  </div>
                </div>
                <div className="ml-auto text-right">
                  <div className="text-xs text-white/60">Target hari ini (kapasitas)</div>
                  <div className="text-2xl font-semibold tabular-nums">
                    {r.plan ? n0(r.plan) : "-"}
                    {r.plan ? <span className="ml-1 text-sm font-medium text-white/60">pcs</span> : null}
                  </div>
                </div>
              </div>
              <div className="mt-3 text-xs text-white/70">
                {cur.k === "berubah" ? (
                  <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-semibold text-amber-200">● Ada perubahan, belum disimpan</span>
                ) : r.ada ? (
                  <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 font-semibold text-emerald-200">
                    ✓ Tersimpan{r.pada ? ` ${jamWib(r.pada)}` : ""}
                    {r.oleh ? ` oleh ${r.oleh}` : ""}
                  </span>
                ) : (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 font-semibold">Belum diisi</span>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {/* 1. Status mesin */}
              <Langkah no={no("status")} judul="Status mesin">
                <div className="grid grid-cols-2 gap-2 sm:max-w-md">
                  {(["running", "mati"] as const).map((k) => {
                    const on = r.mc === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => set(sel, k === "mati" ? { mc: k, pcs: r.pcs || "0", jam: "0", m4: r.m4 || "Machine" } : { mc: k, pcs: r.pcs === "0" ? "" : r.pcs, jam: r.jam === "0" ? "" : r.jam })}
                        className={`flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-semibold transition ${on ? (k === "running" ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-rose-500 bg-rose-50 text-rose-700") : "border-slate-200 text-slate-500 hover:border-slate-300"}`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${k === "running" ? "bg-emerald-500" : "bg-rose-500"} ${on && k === "running" ? "animate-pulse" : ""}`} />
                        {k === "running" ? "Running" : "Mati / tidak jalan"}
                      </button>
                    );
                  })}
                </div>
              </Langkah>

              {/* 2. Operator & type */}
              <Langkah no={no("op")} judul="Operator & type">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Operator">
                    <select className="input" value={r.operator} onChange={(e) => set(sel, { operator: e.target.value })}>
                      <option value="">Pilih operator</option>
                      {[...new Set([...operators, r.operator].filter(Boolean))].map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Type yang diproduksi">
                    <input className="input" placeholder="mis. 6203-J" value={r.type} onChange={(e) => set(sel, { type: e.target.value })} />
                  </Field>
                </div>
              </Langkah>

              {/* 3. Output produksi */}
              {r.mc === "running" && (
                <Langkah no={no("out")} judul="Hasil produksi">
                  <div className="flex flex-wrap items-end gap-x-8 gap-y-3 rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200/70">
                    <div>
                      <div className="text-5xl font-bold tracking-tight tabular-nums text-slate-900 sm:text-6xl" aria-live="polite">
                        {cur.a != null ? n0(cur.a) : "0"}
                        <span className="ml-2 text-lg font-medium text-slate-400">pcs</span>
                      </div>
                      <div className="mt-1 text-sm text-slate-500">
                        {oi && oi.n > 0 ? (
                          <>
                            dari <b className="text-slate-700">{oi.n} oiban</b> · {oi.lot} lot
                          </>
                        ) : r.ada && cur.a ? (
                          "Data lama tanpa oiban. Tambah oiban untuk mengganti."
                        ) : (
                          "Dihitung otomatis dari oiban di langkah berikutnya."
                        )}
                      </div>
                    </div>
                    {r.plan > 0 && (
                      <div className="min-w-[240px] flex-1">
                        <div className="flex items-baseline justify-between text-sm">
                          <span className={`font-semibold ${rasio == null ? "text-slate-400" : rasio >= 1 ? "text-emerald-700" : rasio >= 0.9 ? "text-amber-700" : "text-rose-700"}`}>
                            {rasio == null ? "Belum ada hasil" : rasio >= 1 ? `Capai plan · ${pct(rasio)}` : `Kurang ${n0(r.plan - (cur.a ?? 0))} pcs · ${pct(rasio)}`}
                          </span>
                          <span className="tabular-nums text-slate-500">plan {n0(r.plan)}</span>
                        </div>
                        <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full transition-all duration-500 ${warnaRasio}`} style={{ width: `${Math.min(100, (rasio ?? 0) * 100)}%` }} />
                        </div>
                      </div>
                    )}
                  </div>
                </Langkah>
              )}

              {/* 4. Lot & oiban */}
              {r.mc === "running" && (
                <Langkah no={no("oiban")} judul="Lot & oiban" sub="Setiap oiban langsung masuk stok Press.">
                  <OibanPanel
                    key={`${tanggal}|${r.mesin.id}`}
                    tanggal={tanggal}
                    mesinId={r.mesin.id}
                    item={r.type}
                    std={stdOiban}
                    onTotal={(x, awal) => {
                      setOiban((m) => ({ ...m, [r.mesin.id]: x }));
                      if (x.qty > 0) set(sel, { pcs: n0(x.qty) });
                      else if (!awal) set(sel, { pcs: "" });
                    }}
                  />
                </Langkah>
              )}

              {/* 5. Jam kerja & OT */}
              <Langkah no={no("jam")} judul="Jam kerja & overtime">
                <div className="grid gap-4 sm:grid-cols-2">
                  {r.mc === "running" && (
                    <Field label="Jam normal">
                      <JamInput value={r.jam} placeholder={jamStd(r.mesin)} onChange={(v) => set(sel, { jam: v })} pilihan={[jamStd(r.mesin), "7", "6", "4"]} />
                    </Field>
                  )}
                  <Field label="Jam overtime (OT)">
                    <JamInput value={r.ot} placeholder="0" onChange={(v) => set(sel, { ot: v })} pilihan={["0", "1", "2", "3", "4"]} tone="amber" />
                  </Field>
                </div>
                {[0, 6].includes(new Date(`${tanggal}T00:00:00`).getDay()) && (
                  <p className="mt-2 text-xs font-medium text-amber-700">Hari libur: semua jam kerja hari ini dihitung lembur di laporan.</p>
                )}
              </Langkah>

              {/* Penyebab (wajib bila mati / kurang dari plan) */}
              {cur.wajib && (
                <Langkah no={no("sebab")} judul={cur.mati ? "Kenapa mesin mati?" : "Kenapa kurang dari plan?"} wajib>
                  <div className="flex flex-wrap gap-2">
                    {KATEGORI_4M.map((m) => (
                      <button key={m} type="button" onClick={() => set(sel, { m4: m })} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${r.m4 === m ? "bg-brand-600 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                        {m}
                      </button>
                    ))}
                  </div>
                  <textarea rows={2} className={`input mt-3 ${!r.penyebab.trim() ? "ring-1 ring-rose-200" : ""}`} placeholder={cur.mati ? "mis. Dies retak, tunggu perbaikan tool room" : "mis. Ganti dies 2 jam, material telat"} value={r.penyebab} onChange={(e) => set(sel, { penyebab: e.target.value })} />
                  {!r.penyebab.trim() && <p className="mt-1 text-xs font-medium text-rose-600">Penyebab wajib diisi sebelum simpan.</p>}
                </Langkah>
              )}

              {/* 6. Catatan */}
              <Langkah no={no("catatan")} judul="Catatan tambahan" sub="Opsional">
                <textarea rows={2} className="input" placeholder="mis. Ganti dies jam 10, material lot baru" value={r.catatan} onChange={(e) => set(sel, { catatan: e.target.value })} />
              </Langkah>
            </div>

            {/* Aksi */}
            <div className="sticky bottom-16 z-10 flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50/95 px-5 py-3 backdrop-blur lg:bottom-0">
              {r.ada &&
                (yakinHapus ? (
                  <span className="flex items-center gap-2 text-sm">
                    <span className="text-rose-700">Hapus data {r.mesin.kode} tanggal ini?</span>
                    <button type="button" disabled={busy} onClick={hapus} className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700">
                      Ya, hapus
                    </button>
                    <button type="button" onClick={() => setYakinHapus(false)} className="rounded-lg px-2 py-1.5 text-slate-500 hover:text-slate-800">
                      Tidak
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setYakinHapus(true)} className="rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50">
                    Hapus
                  </button>
                ))}
              {cur.k === "berubah" && (
                <button type="button" onClick={batal} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
                  Batalkan perubahan
                </button>
              )}
              <div className="ml-auto flex gap-2">
                <button type="button" disabled={busy || cur.k !== "berubah"} onClick={() => simpan(false)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-40">
                  Simpan
                </button>
                <button type="button" disabled={busy || (cur.k !== "berubah" && r.ada)} onClick={() => simpan(true)} className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-40">
                  {busy ? "Menyimpan..." : r.ada && cur.k !== "berubah" ? "Tersimpan ✓" : "Simpan & lanjut →"}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {toast && (
        <div className="fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8" role="status">
          <div className={`animate-in rounded-2xl px-5 py-3 text-sm font-semibold text-white shadow-2xl ${toast.ok ? "bg-emerald-600" : "bg-rose-600"}`}>
            {toast.ok ? "✓ " : "! "}
            {toast.t}
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ k }: { k: Kondisi }) {
  const m: Record<Kondisi, [string, string]> = {
    belum: ["Belum", "bg-slate-100 text-slate-500"],
    tersimpan: ["✓", "bg-emerald-100 text-emerald-700"],
    berubah: ["Belum simpan", "bg-amber-100 text-amber-800"],
    mati: ["Mati", "bg-rose-100 text-rose-700"],
  };
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${m[k][1]}`}>{m[k][0]}</span>;
}

function Langkah({ no, judul, sub, wajib, children }: { no: number; judul: string; sub?: string; wajib?: boolean; children: React.ReactNode }) {
  return (
    <div className="px-5 py-5 sm:px-6">
      <div className="mb-3 flex items-center gap-2.5">
        <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${wajib ? "bg-rose-600 text-white" : "bg-slate-900 text-white"}`}>{no}</span>
        <h3 className="text-[15px] font-semibold text-slate-900">{judul}</h3>
        {wajib && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-600">wajib</span>}
        {sub && <span className="hidden text-xs text-slate-400 sm:inline">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function JamInput({ value, placeholder, onChange, pilihan, tone }: { value: string; placeholder: string; onChange: (v: string) => void; pilihan: string[]; tone?: "amber" }) {
  const on = tone === "amber" ? "bg-amber-500 text-white" : "bg-slate-900 text-white";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <input inputMode="decimal" className="input w-20 text-right tabular-nums" placeholder={placeholder} value={value} onChange={(e) => onChange(fmtJam(e.target.value))} />
      <span className="mr-1 text-xs text-slate-400">jam</span>
      {[...new Set(pilihan)].map((p) => (
        <button key={p} type="button" onClick={() => onChange(p === "0" ? "" : p)} className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${(value || "0") === p ? on : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
          {p}
        </button>
      ))}
    </div>
  );
}

type RekapItem = { v: { r: Row; i: number; mati: boolean }; s: string[] };
function Rekap({ data, onUbah }: { data: RekapItem[]; onUbah: (i: number) => void }) {
  const num = (x: string) => parseId(x) ?? 0;
  const totPlan = data.reduce((a, d) => a + d.v.r.plan, 0);
  const totAct = data.reduce((a, d) => a + num(d.s[3]), 0);
  const totJam = data.reduce((a, d) => a + num(d.s[4]), 0);
  const totOt = data.reduce((a, d) => a + num(d.s[5]), 0);
  if (!data.length) return <div className="card p-10 text-center text-slate-400">Belum ada data yang disimpan untuk tanggal ini.</div>;
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead>
            <tr className="bg-slate-50/70 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 pl-5">MC</th>
              <th className="px-3">Type</th>
              <th className="px-3">Operator</th>
              <th className="px-3">Status</th>
              <th className="px-3 text-right">Target</th>
              <th className="px-3 text-right">Hasil</th>
              <th className="px-3 text-right">%</th>
              <th className="px-3 text-right">Jam N</th>
              <th className="px-3 text-right">OT</th>
              <th className="px-3">Penyebab</th>
              <th className="px-3">Disimpan</th>
              <th className="py-3 pl-3 pr-5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map(({ v, s }) => {
              const [type, operator, mc, pcs, jam, ot, penyebab, m4] = s;
              const a = num(pcs);
              const rr = v.r.plan ? a / v.r.plan : null;
              return (
                <tr key={v.r.mesin.id} className="hover:bg-slate-50/60">
                  <td className="py-2.5 pl-5 font-semibold text-slate-900">{v.r.mesin.kode}</td>
                  <td className="px-3 text-slate-600">{type || "-"}</td>
                  <td className="px-3 text-slate-600">{operator || <span className="text-slate-300">-</span>}</td>
                  <td className="px-3">
                    {mc === "mati" ? <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">MATI</span> : <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Running</span>}
                  </td>
                  <td className="px-3 text-right tabular-nums text-slate-500">{v.r.plan ? n0(v.r.plan) : "-"}</td>
                  <td className="px-3 text-right font-semibold tabular-nums text-slate-900">{n0(a)}</td>
                  <td className={`px-3 text-right font-semibold tabular-nums ${rr == null ? "text-slate-400" : rr >= 1 ? "text-emerald-700" : "text-rose-600"}`}>{rr == null ? "-" : pct(rr)}</td>
                  <td className="px-3 text-right tabular-nums">{jam || "-"}</td>
                  <td className="px-3 text-right tabular-nums text-amber-700">{ot || "-"}</td>
                  <td className="max-w-[240px] truncate px-3 text-xs text-slate-600" title={penyebab}>
                    {penyebab ? `${m4 ? `[${m4}] ` : ""}${penyebab}` : <span className="text-slate-300">-</span>}
                  </td>
                  <td className="px-3 text-xs text-slate-500">
                    {v.r.oleh ?? "-"}
                    {v.r.pada ? ` · ${jamWib(v.r.pada)}` : ""}
                  </td>
                  <td className="py-2 pl-3 pr-5 text-right">
                    <button type="button" onClick={() => onUbah(v.i)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">
                      Ubah
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-900 text-white">
              <td className="py-3 pl-5 font-semibold" colSpan={4}>
                Total {data.length} MC
              </td>
              <td className="px-3 text-right tabular-nums">{n0(totPlan)}</td>
              <td className="px-3 text-right font-semibold tabular-nums">{n0(totAct)}</td>
              <td className="px-3 text-right font-semibold tabular-nums">{totPlan ? pct(totAct / totPlan) : "-"}</td>
              <td className="px-3 text-right tabular-nums">{n0(totJam)}</td>
              <td className="px-3 text-right tabular-nums">{n0(totOt)}</td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
