"use client";
import { useMemo, useState } from "react";
import { KATEGORI_4M, ngKg, statusOf, type Hasil, type Mesin, type PlanCell } from "@/lib/press/logic";
import { CELL_CLS, n0, n1, StatusChip } from "./ui";

type Row = { mesin: Mesin; plan: number; type: string; pcs: string; kg: string; jam: string; penyebab: string; m4: string; catatan: string; ada: boolean };

const toNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

export default function InputHasil({ tanggal, mesin, plan, hasil, revisi }: { tanggal: string; mesin: Mesin[]; plan: PlanCell[]; hasil: Hasil[]; revisi: number | null }) {
  const init = useMemo<Row[]>(
    () =>
      mesin.map((m) => {
        const p = plan.find((x) => x.mesin_id === m.id);
        const h = hasil.find((x) => x.mesin_id === m.id);
        return {
          mesin: m,
          plan: p?.qty ?? 0,
          type: h?.type ?? p?.type ?? m.type_utama ?? "",
          pcs: h ? String(h.pcs_ok) : "",
          kg: h?.material_kg != null ? String(h.material_kg) : "",
          jam: h?.jam_jalan != null ? String(h.jam_jalan) : "",
          penyebab: h?.penyebab ?? "",
          m4: h?.kategori_4m ?? "",
          catatan: h?.catatan ?? "",
          ada: !!h,
        };
      }),
    [mesin, plan, hasil],
  );
  const [rows, setRows] = useState(init);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (i: number, k: keyof Row, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const isi = rows.filter((r) => r.pcs.trim() !== "");
  const perluPenyebab = (r: Row) => {
    const a = toNum(r.pcs);
    return a != null && a !== r.plan && !(r.plan === 0 && a === 0);
  };
  const kurang = isi.filter((r) => perluPenyebab(r) && !r.penyebab.trim());

  async function simpan() {
    setMsg(null);
    if (!isi.length) return setMsg({ ok: false, t: "Belum ada hasil yang diisi." });
    if (kurang.length) return setMsg({ ok: false, t: `Isi penyebab untuk ${kurang.map((r) => r.mesin.kode).join(", ")} (hasil tidak sama dengan plan).` });
    setBusy(true);
    try {
      const res = await fetch("/api/press/hasil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal,
          rows: isi.map((r) => ({
            mesin_id: r.mesin.id,
            type: r.type || null,
            plan: r.plan,
            pcs_ok: Math.round(toNum(r.pcs) ?? 0),
            material_kg: toNum(r.kg),
            jam_jalan: toNum(r.jam),
            penyebab: r.penyebab || null,
            kategori_4m: r.m4 || null,
            catatan: r.catatan || null,
          })),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: `Tersimpan ${j.saved} MC.` });
      setRows((rs) => rs.map((r) => (r.pcs.trim() ? { ...r, ada: true } : r)));
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-3 text-sm text-slate-600">
        {revisi == null ? "Plan bulan ini belum diupload PPIC; hasil tetap bisa diinput." : `Plan dari revisi ${revisi}.`} Isi pcs barang jadi (OK), material masuk (kg), dan jam jalan. Penyebab wajib bila hasil tidak sama dengan plan.
      </div>
      <div className="grid gap-3 lg:hidden">
        {rows.map((r, i) => {
          const a = toNum(r.pcs);
          const st = statusOf(r.plan, a);
          const ng = a != null ? ngKg(toNum(r.kg), a, r.mesin.berat_pcs_gram) : null;
          return (
            <div key={r.mesin.id} className="card p-3">
              <div className="mb-2 flex items-center gap-2">
                <b>{r.mesin.kode}</b>
                <span className="text-sm text-slate-500">{r.type}</span>
                <span className="ml-auto text-sm">Plan {n0(r.plan)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <label>
                  Pcs OK
                  <input inputMode="numeric" className="input" value={r.pcs} onChange={(e) => set(i, "pcs", e.target.value)} />
                </label>
                <label>
                  Material kg
                  <input inputMode="decimal" className="input" value={r.kg} onChange={(e) => set(i, "kg", e.target.value)} />
                </label>
                <label>
                  Jam jalan
                  <input inputMode="decimal" className="input" value={r.jam} onChange={(e) => set(i, "jam", e.target.value)} />
                </label>
              </div>
              {r.pcs.trim() !== "" && (
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <StatusChip s={st} />
                  {ng != null && <span>NG {n1(ng)} kg</span>}
                </div>
              )}
              {perluPenyebab(r) && (
                <div className="mt-2 grid gap-2 text-xs">
                  <select className="input" value={r.m4} onChange={(e) => set(i, "m4", e.target.value)}>
                    <option value="">Kategori 4M (pilih)</option>
                    {KATEGORI_4M.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                  <input className="input" placeholder="Penyebab (wajib)" aria-invalid={!r.penyebab.trim()} value={r.penyebab} onChange={(e) => set(i, "penyebab", e.target.value)} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="card hidden overflow-x-auto lg:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="p-2">MC</th>
              <th className="p-2">Type</th>
              <th className="p-2 text-right">Plan</th>
              <th className="p-2">Pcs OK</th>
              <th className="p-2">Material kg</th>
              <th className="p-2">Jam jalan</th>
              <th className="p-2">Status</th>
              <th className="p-2">NG kg</th>
              <th className="p-2">4M</th>
              <th className="p-2">Penyebab</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const a = toNum(r.pcs);
              const st = statusOf(r.plan, a);
              const ng = a != null ? ngKg(toNum(r.kg), a, r.mesin.berat_pcs_gram) : null;
              const wajib = perluPenyebab(r);
              return (
                <tr key={r.mesin.id} className="border-t">
                  <td className="p-2 font-semibold">{r.mesin.kode}</td>
                  <td className="p-2">
                    <input className="w-24 rounded border px-1.5 py-1" value={r.type} onChange={(e) => set(i, "type", e.target.value)} />
                  </td>
                  <td className="p-2 text-right">{n0(r.plan)}</td>
                  <td className="p-2">
                    <input inputMode="numeric" className="w-24 rounded border px-1.5 py-1" value={r.pcs} onChange={(e) => set(i, "pcs", e.target.value)} />
                  </td>
                  <td className="p-2">
                    <input inputMode="decimal" className="w-20 rounded border px-1.5 py-1" value={r.kg} onChange={(e) => set(i, "kg", e.target.value)} />
                  </td>
                  <td className="p-2">
                    <input inputMode="decimal" className="w-16 rounded border px-1.5 py-1" value={r.jam} onChange={(e) => set(i, "jam", e.target.value)} />
                  </td>
                  <td className="p-2">{r.pcs.trim() !== "" ? <StatusChip s={st} /> : <span className={`rounded px-1.5 text-xs ${CELL_CLS[r.plan ? "belum" : "libur"]}`}>{r.plan ? "belum" : "-"}</span>}</td>
                  <td className="p-2">{n1(ng)}</td>
                  <td className="p-2">
                    <select disabled={!wajib} className="rounded border px-1 py-1 disabled:opacity-40" value={r.m4} onChange={(e) => set(i, "m4", e.target.value)}>
                      <option value="">-</option>
                      {KATEGORI_4M.map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      disabled={!wajib}
                      placeholder={wajib ? "wajib diisi" : ""}
                      className={`w-56 rounded border px-1.5 py-1 disabled:opacity-40 ${wajib && !r.penyebab.trim() ? "border-red-400" : ""}`}
                      value={r.penyebab}
                      onChange={(e) => set(i, "penyebab", e.target.value)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="sticky bottom-20 mt-4 flex items-center gap-3 lg:bottom-4">
        <button disabled={busy} onClick={simpan} className="rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white shadow disabled:opacity-50">
          {busy ? "Menyimpan..." : `Simpan (${isi.length} MC)`}
        </button>
        {msg && <span className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.t}</span>}
      </div>
    </div>
  );
}
