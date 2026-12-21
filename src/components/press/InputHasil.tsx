"use client";
import { useMemo, useState } from "react";
import { KATEGORI_4M, statusOf, STATUS_LABEL, type Hasil, type McStatus, type Mesin, type PlanCell, type Status } from "@/lib/press/logic";
import { fmtDigits, n0, parseId, pct, STATUS_DOT, STATUS_TEXT } from "./ui";

type Row = { mesin: Mesin; plan: number; type: string; operator: string; mc: McStatus; pcs: string; jam: string; ot: string; penyebab: string; m4: string; catatan: string; ada: boolean; kirim: string; stok: number };

const fmtJam = (s: string) => s.replace(/[^\d.,]/g, "");
const JAM_NORMAL = "8";
/** Running time standar MC per hari (master), default 8 jam. */
const jamStd = (m: Mesin) => (m.jam_plan_hari ? String(m.jam_plan_hari).replace(".", ",") : JAM_NORMAL);

/** Input hasil harian Press per MC: type, operator, status MC (running / mati), qty, jam kerja normal + OT. */
export default function InputHasil({ tanggal, mesin, plan, hasil, stok = [] }: { tanggal: string; mesin: Mesin[]; plan: PlanCell[]; hasil: Hasil[]; revisi: number | null; stok?: { mesin_id: number; sebelum: number; kirim: number }[] }) {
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
          jam: h?.jam_jalan != null ? String(h.jam_jalan).replace(".", ",") : "",
          ot: h?.jam_ot != null && Number(h.jam_ot) > 0 ? String(h.jam_ot).replace(".", ",") : "",
          penyebab: h?.penyebab ?? "",
          m4: h?.kategori_4m ?? "",
          catatan: h?.catatan ?? "",
          ada: !!h,
          kirim: st?.kirim ? n0(st.kirim) : "",
          stok: st?.sebelum ?? 0,
        };
      }),
    [mesin, plan, hasil, stok],
  );
  const operators = useMemo(() => [...new Set([...mesin.map((m) => m.operator), ...hasil.map((h) => h.operator)].filter((x): x is string => !!x?.trim()))].sort(), [mesin, hasil]);
  const [rows, setRows] = useState(init);
  const [saved, setSaved] = useState(JSON.stringify(init));
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [semua, setSemua] = useState(false);
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const view = rows.map((r, i) => {
    const mati = r.mc === "mati";
    const a = mati ? (parseId(r.pcs) ?? 0) : parseId(r.pcs);
    const st: Status = a == null ? (r.plan > 0 ? "belum" : "libur") : statusOf(r.plan, a);
    const wajib = mati || (a != null && a !== r.plan);
    const k = parseId(r.kirim) ?? 0;
    /** Stok akhir hari ini = stok kemarin + result - kirim ke Barrel. */
    const stokAkhir = r.stok + (a ?? 0) - k;
    return { r, i, a, st, mati, wajib, k, stokAkhir, kurang: wajib && (!r.penyebab.trim() || !r.m4) };
  });
  const tampil = semua ? view : view.filter((v) => v.r.plan > 0 || v.r.pcs.trim() !== "" || v.mati || v.r.ada || v.k > 0);
  const disembunyikan = view.length - tampil.length;
  const isi = view.filter((v) => v.a != null);
  const kurang = view.filter((v) => v.kurang);
  const totPlan = view.reduce((a, v) => a + v.r.plan, 0);
  const totAct = isi.reduce((a, v) => a + (v.a ?? 0), 0);
  const nRun = isi.filter((v) => !v.mati).length;
  const nMati = view.filter((v) => v.mati).length;
  const nBelum = view.filter((v) => v.st === "belum").length;
  const jamN = isi.reduce((a, v) => a + (parseId(v.r.jam) ?? 0), 0);
  const jamOt = isi.reduce((a, v) => a + (parseId(v.r.ot) ?? 0), 0);
  const totKirim = view.reduce((a, v) => a + v.k, 0);
  const minus = view.filter((v) => v.stokAkhir < 0);
  const kirimBerubah = rows.some((r, i) => r.kirim !== init[i]?.kirim);
  const berubah = JSON.stringify(rows) !== saved;

  function samaPlan() {
    setRows((rs) => rs.map((r) => (r.plan > 0 && r.pcs.trim() === "" && r.mc === "running" ? { ...r, pcs: n0(r.plan), jam: r.jam || jamStd(r.mesin) } : r)));
  }
  function setMc(i: number, mc: McStatus) {
    const r = rows[i];
    set(i, mc === "mati" ? { mc, pcs: r.pcs || "0", jam: r.jam || "0", m4: r.m4 || "Machine" } : { mc, pcs: r.pcs === "0" ? "" : r.pcs, jam: r.jam === "0" ? "" : r.jam });
  }

  async function simpan() {
    setMsg(null);
    if (!isi.length && !kirimBerubah) return setMsg({ ok: false, t: "Belum ada hasil atau kirim ke Barrel yang diisi." });
    if (kurang.length) return setMsg({ ok: false, t: `Lengkapi 4M dan penyebab untuk ${kurang.map((v) => v.r.mesin.kode).join(", ")}.` });
    setBusy(true);
    try {
      const res = await fetch("/api/press/hasil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal,
          rows: isi.map(({ r, a, wajib }) => ({
            mesin_id: r.mesin.id,
            type: r.type || null,
            plan: r.plan,
            pcs_ok: Math.round(a ?? 0),
            jam_jalan: parseId(r.jam),
            jam_ot: parseId(r.ot),
            operator: r.operator || null,
            mc_status: r.mc,
            penyebab: wajib ? r.penyebab || null : null,
            kategori_4m: wajib ? r.m4 || null : null,
            catatan: r.catatan || null,
          })),
          kirim: rows.map((r) => ({ mesin_id: r.mesin.id, type: r.type || null, qty: Math.round(parseId(r.kirim) ?? 0) })),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      const next = rows.map((r) => (r.pcs.trim() ? { ...r, ada: true } : r));
      setRows(next);
      setSaved(JSON.stringify(next));
      setMsg({ ok: true, t: `Tersimpan ${j.saved} MC${j.kirim ? ` · kirim ke Barrel ${j.kirim} MC` : ""}.` });
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  const inp = "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right tabular-nums outline-none transition hover:border-slate-300 focus:border-brand-600 focus:ring-4 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-400";
  const txt = "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 outline-none transition hover:border-slate-300 focus:border-brand-600 focus:ring-4 focus:ring-brand-100";

  const McToggle = ({ i, mc, size = "sm" }: { i: number; mc: McStatus; size?: "sm" | "lg" }) => (
    <div className={`inline-flex rounded-lg bg-slate-100 p-0.5 ${size === "lg" ? "text-sm" : "text-xs"}`} role="radiogroup" aria-label="Status MC">
      {(["running", "mati"] as const).map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={mc === k}
          onClick={() => setMc(i, k)}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition ${mc === k ? (k === "running" ? "bg-emerald-600 text-white shadow-sm" : "bg-rose-600 text-white shadow-sm") : "text-slate-500 hover:text-slate-800"}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${mc === k ? "bg-white" : k === "running" ? "bg-emerald-500" : "bg-rose-500"} ${mc === k && k === "running" ? "animate-pulse" : ""}`} />
          {k === "running" ? "Running" : "Mati"}
        </button>
      ))}
    </div>
  );

  return (
    <div>
      <datalist id="press-operator">
        {operators.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>

      {/* Ringkasan hari ini */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 md:gap-3 xl:grid-cols-7">
        {[
          { t: "Plan hari ini", v: n0(totPlan), s: `${view.filter((v) => v.r.plan > 0).length} MC ada plan` },
          { t: "Actual", v: n0(totAct), s: totPlan ? `${pct(totAct / totPlan)} dari plan` : "-", c: totPlan && totAct < totPlan ? "text-rose-600" : "text-slate-900" },
          { t: "MC running", v: String(nRun), s: "MC jalan", c: "text-emerald-700", dot: "bg-emerald-500 animate-pulse" },
          { t: "MC mati", v: String(nMati), s: nMati ? "wajib penyebab" : "semua jalan", c: nMati ? "text-rose-600" : "text-slate-900", dot: "bg-rose-500" },
          { t: "Jam kerja MC", v: `${n0(jamN)} jam`, s: jamOt ? `OT ${jamOt.toLocaleString("id-ID")} jam` : "tanpa OT", c: "text-slate-900" },
          { t: "Kirim ke Barrel", v: n0(totKirim), s: minus.length ? `stok minus: ${minus.map((v) => v.r.mesin.kode).join(", ")}` : `${view.filter((v) => v.k > 0).length} MC kirim`, c: minus.length ? "text-rose-600" : "text-violet-700", dot: "bg-violet-500" },
          { t: "Belum diisi", v: String(nBelum), s: kurang.length ? `${kurang.length} penyebab kurang` : "MC", c: nBelum ? "text-amber-600" : "text-slate-900" },
        ].map((k) => (
          <div key={k.t} className="card p-3 md:p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              {k.dot && <span className={`h-2 w-2 rounded-full ${k.dot}`} />}
              {k.t}
            </div>
            <div className={`mt-1 text-lg font-semibold tabular-nums md:text-2xl ${k.c ?? "text-slate-900"}`}>{k.v}</div>
            <div className="text-xs text-slate-500">{k.s}</div>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={samaPlan} className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
          Isi yang kosong = plan
        </button>
        <span className="text-xs text-slate-500">Qty = plan dan jam = running time standar MC (Master MC) untuk MC yang running. Sisanya ubah angkanya.</span>
        {disembunyikan > 0 || semua ? (
          <button type="button" onClick={() => setSemua((s) => !s)} className="ml-auto text-sm font-medium text-slate-500 hover:text-slate-800">
            {semua ? "Sembunyikan MC tanpa plan" : `Tampilkan ${disembunyikan} MC tanpa plan`}
          </button>
        ) : null}
      </div>

      {/* Desktop */}
      <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 lg:block">
        <table className="w-full min-w-[1320px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 pl-5 pr-2">Mesin · type</th>
              <th className="w-[170px] px-2">Operator</th>
              <th className="w-[150px] px-2">Status MC</th>
              <th className="px-2 text-right">Plan</th>
              <th className="w-[130px] px-2">Qty (pcs)</th>
              <th className="w-[78px] px-2">Jam normal</th>
              <th className="w-[70px] px-2">Jam OT</th>
              <th className="px-2">Hasil</th>
              <th className="w-[130px] px-2" title="Out to Barrel: mengurangi stok Press">Kirim ke Barrel</th>
              <th className="w-[130px] px-2">4M</th>
              <th className="py-2.5 pl-2 pr-5">Penyebab</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map(({ r, i, a, st, mati, wajib, k, stokAkhir }) => (
              <tr key={r.mesin.id} className={`border-b border-slate-100 last:border-0 ${mati ? "bg-rose-50/50" : ""}`}>
                <td className="relative py-2.5 pl-5 pr-2">
                  <span className={`absolute inset-y-2 left-0 w-1 rounded-r ${mati ? "bg-rose-600" : STATUS_DOT[st]}`} />
                  <div className="font-semibold text-slate-900">
                    {r.mesin.kode} <span className="text-xs font-normal text-slate-400">{r.mesin.jenis ?? ""}</span>
                  </div>
                  <input
                    value={r.type}
                    onChange={(e) => set(i, { type: e.target.value })}
                    className="-ml-1 w-28 rounded border border-transparent px-1 text-xs text-slate-500 hover:border-slate-200 focus:border-brand-600 focus:outline-none"
                    aria-label={`Type ${r.mesin.kode}`}
                  />
                </td>
                <td className="px-2">
                  <input list="press-operator" className={txt} placeholder="Nama operator" value={r.operator} onChange={(e) => set(i, { operator: e.target.value })} aria-label={`Operator ${r.mesin.kode}`} />
                </td>
                <td className="px-2">
                  <McToggle i={i} mc={r.mc} />
                </td>
                <td className="px-2 text-right tabular-nums text-slate-600">{r.plan ? n0(r.plan) : <span className="text-slate-300">-</span>}</td>
                <td className="px-2">
                  <div className="flex items-center gap-1">
                    <input inputMode="numeric" className={inp} value={r.pcs} placeholder={r.plan && !mati ? n0(r.plan) : ""} onChange={(e) => set(i, { pcs: fmtDigits(e.target.value) })} aria-label={`Qty ${r.mesin.kode}`} />
                    {r.plan > 0 && r.pcs === "" && !mati && (
                      <button type="button" title="Isi sama dengan plan" onClick={() => set(i, { pcs: n0(r.plan), jam: r.jam || jamStd(r.mesin) })} className="shrink-0 rounded-md px-1.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                        =
                      </button>
                    )}
                  </div>
                </td>
                <td className="px-2">
                  <input inputMode="decimal" className={inp} value={r.jam} placeholder={mati ? "0" : jamStd(r.mesin)} onChange={(e) => set(i, { jam: fmtJam(e.target.value) })} aria-label={`Jam normal ${r.mesin.kode}`} />
                </td>
                <td className="px-2">
                  <input inputMode="decimal" className={`${inp} ${parseId(r.ot) ? "border-amber-300 text-amber-800" : ""}`} value={r.ot} placeholder="0" onChange={(e) => set(i, { ot: fmtJam(e.target.value) })} aria-label={`Jam OT ${r.mesin.kode}`} />
                </td>
                <td className="px-2">
                  {mati ? (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-rose-700">MC mati</span>
                  ) : a != null ? (
                    <div className="leading-tight">
                      <div className={`font-semibold ${STATUS_TEXT[st]}`}>{r.plan ? pct(a / r.plan) : STATUS_LABEL[st]}</div>
                      <div className="text-[11px] text-slate-400">{r.plan ? STATUS_LABEL[st] : ""}</div>
                    </div>
                  ) : (
                    <span className={`text-xs ${STATUS_TEXT[st]}`}>{r.plan ? "Belum diisi" : "Tidak ada plan"}</span>
                  )}
                </td>
                <td className="px-2">
                  <input inputMode="numeric" className={`${inp} ${k ? "border-violet-300 text-violet-800" : ""}`} value={r.kirim} placeholder="0" onChange={(e) => set(i, { kirim: fmtDigits(e.target.value) })} aria-label={`Kirim ke Barrel ${r.mesin.kode}`} />
                  <div className={`mt-0.5 text-right text-[11px] tabular-nums ${stokAkhir < 0 ? "font-semibold text-rose-600" : "text-slate-400"}`} title="Stok kemarin + qty hari ini - kirim">
                    Stok {n0(stokAkhir)}
                  </div>
                </td>
                <td className="px-2">
                  {wajib ? (
                    <select className={`w-full rounded-lg border bg-white px-2 py-1.5 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100 ${r.m4 ? "border-slate-200" : "border-rose-300"}`} value={r.m4} onChange={(e) => set(i, { m4: e.target.value })}>
                      <option value="">Pilih 4M</option>
                      {KATEGORI_4M.map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
                <td className="py-2.5 pl-2 pr-5">
                  {wajib ? (
                    <input
                      placeholder={mati ? "Kenapa MC mati?" : st === "over" ? "Kenapa lebih dari plan?" : "Kenapa kurang dari plan?"}
                      className={`${txt} ${r.penyebab.trim() ? "" : "border-rose-300"}`}
                      value={r.penyebab}
                      onChange={(e) => set(i, { penyebab: e.target.value })}
                    />
                  ) : (
                    <span className="text-xs text-slate-300">{a != null ? "Tepat plan" : ""}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* HP */}
      <div className="grid grid-cols-1 gap-3 lg:hidden">
        {tampil.map(({ r, i, a, st, mati, wajib, k, stokAkhir }) => (
          <div key={r.mesin.id} className={`relative overflow-hidden rounded-2xl p-4 shadow-sm ring-1 ${mati ? "bg-rose-50 ring-rose-200" : "bg-white ring-slate-200/70"}`}>
            <span className={`absolute inset-y-0 left-0 w-1 ${mati ? "bg-rose-600" : STATUS_DOT[st]}`} />
            <div className="mb-3 flex items-center gap-2">
              <b className="text-slate-900">{r.mesin.kode}</b>
              <span className="truncate text-sm text-slate-500">{r.type}</span>
              <span className="ml-auto shrink-0">
                <McToggle i={i} mc={r.mc} />
              </span>
            </div>
            <label className="mb-2 block text-xs text-slate-500">
              Operator
              <input list="press-operator" className={`${txt} mt-1 text-base`} value={r.operator} onChange={(e) => set(i, { operator: e.target.value })} />
            </label>
            <div className="grid grid-cols-[1.5fr_1fr_1fr] gap-2 text-xs text-slate-500">
              <label>
                Qty · plan {n0(r.plan)}
                <input inputMode="numeric" className={`${inp} mt-1 text-base`} value={r.pcs} onChange={(e) => set(i, { pcs: fmtDigits(e.target.value) })} />
              </label>
              <label>
                Jam normal
                <input inputMode="decimal" className={`${inp} mt-1 text-base`} value={r.jam} placeholder={jamStd(r.mesin)} onChange={(e) => set(i, { jam: fmtJam(e.target.value) })} />
              </label>
              <label>
                Jam OT
                <input inputMode="decimal" className={`${inp} mt-1 text-base`} value={r.ot} placeholder="0" onChange={(e) => set(i, { ot: fmtJam(e.target.value) })} />
              </label>
            </div>
            <label className="mt-2 block text-xs text-slate-500">
              Kirim ke Barrel <span className={stokAkhir < 0 ? "font-semibold text-rose-600" : ""}>· stok {n0(stokAkhir)}</span>
              <input inputMode="numeric" className={`${inp} mt-1 text-base ${k ? "border-violet-300 text-violet-800" : ""}`} value={r.kirim} placeholder="0" onChange={(e) => set(i, { kirim: fmtDigits(e.target.value) })} />
            </label>
            <div className="mt-2 flex items-center gap-2 text-xs">
              {mati ? (
                <span className="font-bold uppercase text-rose-700">MC mati</span>
              ) : a != null ? (
                <span className={`font-semibold ${STATUS_TEXT[st]}`}>
                  {r.plan ? pct(a / r.plan) : ""} · {STATUS_LABEL[st]}
                </span>
              ) : r.plan ? (
                <button type="button" onClick={() => set(i, { pcs: n0(r.plan), jam: r.jam || jamStd(r.mesin) })} className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">
                  Isi = plan
                </button>
              ) : null}
            </div>
            {wajib && (
              <div className="mt-3 grid gap-2">
                <select className="input text-sm" value={r.m4} onChange={(e) => set(i, { m4: e.target.value })} aria-invalid={!r.m4}>
                  <option value="">Kategori 4M (wajib)</option>
                  {KATEGORI_4M.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <input className="input text-sm" placeholder={mati ? "Kenapa MC mati? (wajib)" : "Penyebab (wajib)"} aria-invalid={!r.penyebab.trim()} value={r.penyebab} onChange={(e) => set(i, { penyebab: e.target.value })} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Bar simpan */}
      <div className="sticky bottom-16 z-20 mt-4 lg:bottom-4">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl backdrop-blur">
          <span className="text-slate-300">
            {isi.length} MC terisi
            {nMati > 0 && <span className="ml-2 text-rose-300">· {nMati} mati</span>}
            {kurang.length > 0 && <span className="ml-2 text-amber-300">· {kurang.length} perlu penyebab</span>}
          </span>
          {msg && <span className={msg.ok ? "text-emerald-300" : "text-rose-300"}>{msg.t}</span>}
          <button disabled={busy || !berubah} onClick={simpan} className="ml-auto rounded-xl bg-brand-600 px-5 py-2 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-40">
            {busy ? "Menyimpan..." : berubah ? "Simpan" : "Tersimpan"}
          </button>
        </div>
      </div>
    </div>
  );
}
