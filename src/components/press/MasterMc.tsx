"use client";
import { useState } from "react";
import type { Mesin } from "@/lib/press/logic";

type R = { id: number; kode: string; jenis: string; type_utama: string; std: string; berat: string; aktif: boolean; dirty: boolean };
const toNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

export default function MasterMc({ mesin, jam }: { mesin: Mesin[]; jam: number }) {
  const [rows, setRows] = useState<R[]>(
    mesin.map((m) => ({ id: m.id, kode: m.kode, jenis: m.jenis ?? "", type_utama: m.type_utama ?? "", std: m.std_pcs_jam?.toString() ?? "", berat: m.berat_pcs_gram?.toString() ?? "", aktif: m.aktif, dirty: false })),
  );
  const [msg, setMsg] = useState("");
  const [baru, setBaru] = useState("");
  const set = (i: number, patch: Partial<R>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch, dirty: true } : r)));

  async function post(body: unknown) {
    const res = await fetch("/api/press/master", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error ?? "Gagal.");
    return j;
  }
  async function simpan() {
    setMsg("");
    try {
      const d = rows.filter((r) => r.dirty);
      for (const r of d) await post({ id: r.id, jenis: r.jenis || null, type_utama: r.type_utama || null, std_pcs_jam: toNum(r.std), berat_pcs_gram: toNum(r.berat), aktif: r.aktif });
      setRows((rs) => rs.map((r) => ({ ...r, dirty: false })));
      setMsg(`Tersimpan ${d.length} MC.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Gagal.");
    }
  }
  async function tambah() {
    try {
      const j = await post({ tambah: baru });
      setRows((rs) => [...rs, { id: j.mesin.id, kode: j.mesin.kode, jenis: "", type_utama: "", std: "", berat: "", aktif: true, dirty: false }]);
      setBaru("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Gagal.");
    }
  }
  const dirty = rows.some((r) => r.dirty);
  return (
    <div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="p-2">MC</th>
              <th className="p-2">Jenis</th>
              <th className="p-2">Type utama</th>
              <th className="p-2">Std pcs/jam</th>
              <th className="p-2 text-right">Kapasitas/hari ({jam} jam)</th>
              <th className="p-2">Berat/pcs (gram)</th>
              <th className="p-2">Aktif</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const std = toNum(r.std);
              return (
                <tr key={r.id} className={`border-t ${r.dirty ? "bg-amber-50" : ""}`}>
                  <td className="p-2 font-semibold">{r.kode}</td>
                  <td className="p-2">
                    <input className="w-16 rounded border px-1.5 py-1" value={r.jenis} onChange={(e) => set(i, { jenis: e.target.value })} />
                  </td>
                  <td className="p-2">
                    <input className="w-28 rounded border px-1.5 py-1" value={r.type_utama} onChange={(e) => set(i, { type_utama: e.target.value })} />
                  </td>
                  <td className="p-2">
                    <input inputMode="decimal" className="w-24 rounded border px-1.5 py-1" value={r.std} onChange={(e) => set(i, { std: e.target.value })} />
                  </td>
                  <td className="p-2 text-right">{std ? (std * jam).toLocaleString("id-ID") : "-"}</td>
                  <td className="p-2">
                    <input inputMode="decimal" className="w-20 rounded border px-1.5 py-1" value={r.berat} onChange={(e) => set(i, { berat: e.target.value })} />
                  </td>
                  <td className="p-2">
                    <input type="checkbox" checked={r.aktif} onChange={(e) => set(i, { aktif: e.target.checked })} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button disabled={!dirty} onClick={simpan} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
          Simpan perubahan
        </button>
        <input className="w-28 rounded-lg border px-2 py-2 text-sm" placeholder="MC21" value={baru} onChange={(e) => setBaru(e.target.value)} />
        <button disabled={!baru.trim()} onClick={tambah} className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-40">
          + Tambah MC
        </button>
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </div>
    </div>
  );
}
