"use client";
import { useMemo, useState } from "react";
import { KATEGORI_4M, ngKg, statusOf, STATUS_LABEL, type Hasil, type Mesin, type PlanCell, type Status } from "@/lib/press/logic";
import { fmtDigits, n0, n1, parseId, pct, STATUS_DOT, STATUS_TEXT } from "./ui";

type Row = { mesin: Mesin; plan: number; type: string; pcs: string; kg: string; jam: string; penyebab: string; m4: string; catatan: string; ada: boolean };

const fmtKg = (s: string) => s.replace(/[^\d.,]/g, "");

export default function InputHasil({ tanggal, mesin, plan, hasil }: { tanggal: string; mesin: Mesin[]; plan: PlanCell[]; hasil: Hasil[]; revisi: number | null }) {
  const init = useMemo<Row[]>(
    () =>
      mesin.map((m) => {
        const p = plan.find((x) => x.mesin_id === m.id);
        const h = hasil.find((x) => x.mesin_id === m.id);
        return {
          mesin: m,
          plan: p?.qty ?? 0,
          type: h?.type ?? p?.type ?? m.type_utama ?? "",
          pcs: h ? n0(h.pcs_ok) : "",
          kg: h?.material_kg != null ? String(h.material_kg).replace(".", ",") : "",
          jam: h?.jam_jalan != null ? String(h.jam_jalan).replace(".", ",") : "",
          penyebab: h?.penyebab ?? "",
          m4: h?.kategori_4m ?? "",
          catatan: h?.catatan ?? "",
          ada: !!h,
        };
      }),
    [mesin, plan, hasil],
  );
  const [rows, setRows] = useState(init);
  const [saved, setSaved] = useState(JSON.stringify(init));
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [semua, setSemua] = useState(false);
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const view = rows.map((r, i) => {
    const a = parseId(r.pcs);
    const st: Status = a == null ? (r.plan > 0 ? "belum" : "libur") : statusOf(r.plan, a);
    const wajib = a != null && a !== r.plan;
    return { r, i, a, st, wajib, kurang: wajib && (!r.penyebab.trim() || !r.m4), ng: a != null ? ngKg(parseId(r.kg), a, r.mesin.berat_pcs_gram) : null };
  });
  const tampil = semua ? view : view.filter((v) => v.r.plan > 0 || v.r.pcs.trim() !== "");
  const disembunyikan = view.length - tampil.length;
  const isi = view.filter((v) => v.a != null);
  const kurang = view.filter((v) => v.kurang);
  const totPlan = view.reduce((a, v) => a + v.r.plan, 0);
  const totAct = isi.reduce((a, v) => a + (v.a ?? 0), 0);
  const cnt = { on: isi.filter((v) => v.st === "on").length, over: isi.filter((v) => v.st === "over").length, loss: isi.filter((v) => v.st === "loss").length, belum: view.filter((v) => v.st === "belum").length };
  const berubah = JSON.stringify(rows) !== saved;

  function samaPlan() {
    setRows((rs) => rs.map((r) => (r.plan > 0 && r.pcs.trim() === "" ? { ...r, pcs: n0(r.plan), jam: r.jam || "8" } : r)));
  }

  async function simpan() {
    setMsg(null);
    if (!isi.length) return setMsg({ ok: false, t: "Belum ada hasil yang diisi." });
    if (kurang.length) return setMsg({ ok: false, t: `Lengkapi 4M dan penyebab untuk ${kurang.map((v) => v.r.mesin.kode).join(", ")}.` });
    setBusy(true);
    try {
      const res = await fetch("/api/press/hasil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal,
          rows: isi.map(({ r, a }) => ({
            mesin_id: r.mesin.id,
            type: r.type || null,
            plan: r.plan,
            pcs_ok: Math.round(a ?? 0),
            material_kg: parseId(r.kg),
            jam_jalan: parseId(r.jam),
            penyebab: a !== r.plan ? r.penyebab || null : null,
            kategori_4m: a !== r.plan ? r.m4 || null : null,
            catatan: r.catatan || null,
          })),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      const next = rows.map((r) => (r.pcs.trim() ? { ...r, ada: true } : r));
      setRows(next);
      setSaved(JSON.stringify(next));
      setMsg({ ok: true, t: `Tersimpan ${j.saved} MC.` });
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  const inp = "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right tabular-nums outline-none transition hover:border-slate-300 focus:border-brand-600 focus:ring-4 focus:ring-brand-100";
  return (
    <div>
      {/* Ringkasan hari ini */}
      <div className="mb-4 grid grid-cols-3 gap-2 md:grid-cols-5 md:gap-3">
        {[
          { t: "Plan hari ini", v: n0(totPlan), s: `${view.filter((v) => v.r.plan > 0).length} MC jalan` },
          { t: "Actual", v: n0(totAct), s: totPlan ? `${pct(totAct / totPlan)} dari plan` : "-" },
          { t: "On / Over", v: `${cnt.on} / ${cnt.over}`, s: "MC", c: "text-emerald-700" },
          { t: "Loss", v: String(cnt.loss), s: "MC", c: cnt.loss ? "text-rose-600" : "" },
          { t: "Belum diisi", v: String(cnt.belum), s: kurang.length ? `${kurang.length} penyebab kurang` : "MC", c: cnt.belum ? "text-amber-600" : "" },
        ].map((k) => (
          <div key={k.t} className={`rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200/70 md:p-4`}>
            <div className="text-xs font-medium text-slate-500">{k.t}</div>
            <div className={`mt-1 text-lg font-semibold tabular-nums md:text-2xl ${k.c ?? "text-slate-900"}`}>{k.v}</div>
            <div className="text-xs text-slate-500">{k.s}</div>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={samaPlan} className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
          Isi yang kosong = plan
        </button>
        <span className="text-xs text-slate-500">Cepat untuk MC yang tepat 100%. Sisanya ubah angkanya.</span>
        {disembunyikan > 0 || semua ? (
          <button type="button" onClick={() => setSemua((s) => !s)} className="ml-auto text-sm font-medium text-slate-500 hover:text-slate-800">
            {semua ? "Sembunyikan MC tanpa plan" : `Tampilkan ${disembunyikan} MC tanpa plan`}
          </button>
        ) : null}
      </div>

      {/* Desktop */}
      <div className="hidden overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 lg:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 pl-5 pr-2">Mesin</th>
              <th className="px-2 text-right">Plan</th>
              <th className="w-[130px] px-2">Pcs OK</th>
              <th className="w-[100px] px-2">Material kg</th>
              <th className="w-[80px] px-2">Jam jalan</th>
              <th className="px-2">Hasil</th>
              <th className="w-[140px] px-2">4M</th>
              <th className="py-2.5 pl-2 pr-5">Penyebab</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map(({ r, i, a, st, wajib, ng }) => (
              <tr key={r.mesin.id} className="border-b border-slate-100 last:border-0">
                <td className="relative py-2.5 pl-5 pr-2">
                  <span className={`absolute inset-y-2 left-0 w-1 rounded-r ${STATUS_DOT[st]}`} />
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
                <td className="px-2 text-right tabular-nums text-slate-600">{r.plan ? n0(r.plan) : <span className="text-slate-300">-</span>}</td>
                <td className="px-2">
                  <div className="flex items-center gap-1">
                    <input inputMode="numeric" className={inp} value={r.pcs} placeholder={r.plan ? n0(r.plan) : ""} onChange={(e) => set(i, { pcs: fmtDigits(e.target.value) })} aria-label={`Pcs OK ${r.mesin.kode}`} />
                    {r.plan > 0 && r.pcs === "" && (
                      <button type="button" title="Isi sama dengan plan" onClick={() => set(i, { pcs: n0(r.plan), jam: r.jam || "8" })} className="shrink-0 rounded-md px-1.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                        =
                      </button>
                    )}
                  </div>
                </td>
                <td className="px-2">
                  <input inputMode="decimal" className={inp} value={r.kg} onChange={(e) => set(i, { kg: fmtKg(e.target.value) })} aria-label={`Material kg ${r.mesin.kode}`} />
                </td>
                <td className="px-2">
                  <input inputMode="decimal" className={inp} value={r.jam} onChange={(e) => set(i, { jam: fmtKg(e.target.value) })} aria-label={`Jam jalan ${r.mesin.kode}`} />
                </td>
                <td className="px-2">
                  {a != null ? (
                    <div className="leading-tight">
                      <div className={`font-semibold ${STATUS_TEXT[st]}`}>{r.plan ? pct(a / r.plan) : STATUS_LABEL[st]}</div>
                      <div className="text-[11px] text-slate-400">{ng != null ? `NG ${n1(ng)} kg` : r.plan ? STATUS_LABEL[st] : ""}</div>
                    </div>
                  ) : (
                    <span className={`text-xs ${STATUS_TEXT[st]}`}>{r.plan ? "Belum diisi" : "Tidak ada plan"}</span>
                  )}
                </td>
                <td className="px-2">
                  {wajib ? (
                    <select
                      className={`w-full rounded-lg border bg-white px-2 py-1.5 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100 ${r.m4 ? "border-slate-200" : "border-rose-300"}`}
                      value={r.m4}
                      onChange={(e) => set(i, { m4: e.target.value })}
                    >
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
                      placeholder={st === "over" ? "Kenapa lebih dari plan?" : "Kenapa kurang dari plan?"}
                      className={`w-full rounded-lg border bg-white px-2.5 py-1.5 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100 ${r.penyebab.trim() ? "border-slate-200" : "border-rose-300"}`}
                      value={r.penyebab}
                      onChange={(e) => set(i, { penyebab: e.target.value })}
                    />
                  ) : (
                    <span className="text-xs text-slate-300">{a != null ? "Tepat plan, tidak perlu penyebab" : ""}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* HP */}
      <div className="grid grid-cols-1 gap-3 lg:hidden">
        {tampil.map(({ r, i, a, st, wajib, ng }) => (
          <div key={r.mesin.id} className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
            <span className={`absolute inset-y-0 left-0 w-1 ${STATUS_DOT[st]}`} />
            <div className="mb-3 flex items-baseline gap-2">
              <b className="text-slate-900">{r.mesin.kode}</b>
              <span className="text-sm text-slate-500">{r.type}</span>
              <span className="ml-auto text-sm text-slate-500">
                Plan <b className="text-slate-800">{n0(r.plan)}</b>
              </span>
            </div>
            <div className="grid grid-cols-[1.4fr_1fr_0.8fr] gap-2 text-xs text-slate-500">
              <label>
                Pcs OK
                <input inputMode="numeric" className={`${inp} mt-1 text-base`} value={r.pcs} onChange={(e) => set(i, { pcs: fmtDigits(e.target.value) })} />
              </label>
              <label>
                Material kg
                <input inputMode="decimal" className={`${inp} mt-1 text-base`} value={r.kg} onChange={(e) => set(i, { kg: fmtKg(e.target.value) })} />
              </label>
              <label>
                Jam
                <input inputMode="decimal" className={`${inp} mt-1 text-base`} value={r.jam} onChange={(e) => set(i, { jam: fmtKg(e.target.value) })} />
              </label>
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs">
              {a != null ? (
                <span className={`font-semibold ${STATUS_TEXT[st]}`}>
                  {r.plan ? pct(a / r.plan) : ""} · {STATUS_LABEL[st]}
                </span>
              ) : r.plan ? (
                <button type="button" onClick={() => set(i, { pcs: n0(r.plan), jam: r.jam || "8" })} className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">
                  Isi = plan
                </button>
              ) : null}
              {ng != null && <span className="text-slate-500">NG {n1(ng)} kg</span>}
            </div>
            {wajib && (
              <div className="mt-3 grid gap-2">
                <select className="input text-sm" value={r.m4} onChange={(e) => set(i, { m4: e.target.value })} aria-invalid={!r.m4}>
                  <option value="">Kategori 4M (wajib)</option>
                  {KATEGORI_4M.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <input className="input text-sm" placeholder="Penyebab (wajib)" aria-invalid={!r.penyebab.trim()} value={r.penyebab} onChange={(e) => set(i, { penyebab: e.target.value })} />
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
