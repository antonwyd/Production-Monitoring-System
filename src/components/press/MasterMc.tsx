"use client";
import { useState } from "react";
import type { Mesin } from "@/lib/press/logic";
import { n0 } from "./ui";

type R = { id: number; kode: string; jenis: string; type_utama: string; std: string; jamPlan: string; operator: string; aktif: boolean; dirty: boolean };
const toNum = (s: string) => {
  const t = s.replace(/\./g, "").replace(",", ".").trim();
  return t === "" ? null : Number(t);
};
const JENIS = ["SD", "J", "KT"];

export default function MasterMc({ mesin, jam, operatorPress = [] }: { mesin: Mesin[]; jam: number; operatorPress?: string[] }) {
  const [rows, setRows] = useState<R[]>(
    mesin.map((m) => ({ id: m.id, kode: m.kode, jenis: m.jenis ?? "", type_utama: m.type_utama ?? "", std: m.std_pcs_jam != null ? n0(m.std_pcs_jam) : "", jamPlan: m.jam_plan_hari != null ? String(m.jam_plan_hari).replace(".", ",") : "", operator: m.operator ?? "", aktif: m.aktif, dirty: false })),
  );
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [baru, setBaru] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (i: number, patch: Partial<R>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch, dirty: true } : r)));

  async function post(body: unknown) {
    const res = await fetch("/api/press/master", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error ?? "Gagal.");
    return j;
  }
  async function simpan() {
    setMsg(null);
    setBusy(true);
    try {
      const d = rows.filter((r) => r.dirty);
      for (const r of d) await post({ id: r.id, jenis: r.jenis || null, type_utama: r.type_utama || null, std_pcs_jam: toNum(r.std), jam_plan_hari: r.jamPlan.trim() ? Number(r.jamPlan.replace(",", ".")) || null : null, operator: r.operator.trim() || null, aktif: r.aktif });
      setRows((rs) => rs.map((r) => ({ ...r, dirty: false })));
      setMsg({ ok: true, t: `Tersimpan ${d.length} MC.` });
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal." });
    } finally {
      setBusy(false);
    }
  }
  async function tambah() {
    try {
      const j = await post({ tambah: baru });
      setRows((rs) => [...rs, { id: j.mesin.id, kode: j.mesin.kode, jenis: "", type_utama: "", std: "", jamPlan: "", operator: "", aktif: true, dirty: false }]);
      setBaru("");
      setMsg({ ok: true, t: `${j.mesin.kode} ditambahkan.` });
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal." });
    }
  }
  const nDirty = rows.filter((r) => r.dirty).length;
  const kosong = rows.filter((r) => r.aktif && !toNum(r.std)).length;
  const cell = "w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 outline-none transition hover:border-slate-200 hover:bg-white focus:border-brand-600 focus:bg-white focus:ring-4 focus:ring-brand-100";
  return (
    <div>
      {kosong > 0 && <div className="mb-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200">{kosong} MC aktif belum punya std pcs/jam. Kapasitas MC itu belum bisa dihitung.</div>}
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 pl-5 pr-2">Mesin</th>
              <th className="w-[110px] px-2">Jenis</th>
              <th className="px-2">Type utama</th>
              <th className="w-[140px] px-2 text-right">Std pcs/jam</th>
              <th className="px-2 text-right">Kapasitas/hari</th>
              <th className="w-[120px] px-2 text-right" title="Running time standar per hari kerja (seperti Excel)">Running time/hari</th>
              <th className="w-[170px] px-2">Operator tetap</th>
              <th className="py-2.5 pl-2 pr-5 text-center">Aktif</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const std = toNum(r.std);
              return (
                <tr key={r.id} className={`border-b border-slate-100 last:border-0 ${r.dirty ? "bg-amber-50/60" : ""} ${r.aktif ? "" : "opacity-50"}`}>
                  <td className="py-2 pl-5 pr-2 font-semibold text-slate-900">
                    {r.kode}
                    {r.dirty && <span className="ml-2 text-[10px] font-medium text-amber-700">diubah</span>}
                  </td>
                  <td className="px-2">
                    <select className={cell} value={r.jenis} onChange={(e) => set(i, { jenis: e.target.value })}>
                      <option value="">-</option>
                      {[...new Set([...JENIS, r.jenis].filter(Boolean))].map((j) => (
                        <option key={j}>{j}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2">
                    <input className={cell} value={r.type_utama} onChange={(e) => set(i, { type_utama: e.target.value })} />
                  </td>
                  <td className="px-2">
                    <input inputMode="numeric" className={`${cell} text-right tabular-nums ${!std && r.aktif ? "border-amber-300 bg-amber-50" : ""}`} value={r.std} onChange={(e) => set(i, { std: e.target.value.replace(/[^\d]/g, "") ? Number(e.target.value.replace(/[^\d]/g, "")).toLocaleString("id-ID") : "" })} />
                  </td>
                  <td className="px-2 text-right tabular-nums text-slate-500">{std ? n0(std * jam) : "-"}</td>
                  <td className="px-2">
                    <div className="flex items-center gap-1">
                      <input inputMode="decimal" className={`${cell} text-right tabular-nums`} placeholder={String(jam)} value={r.jamPlan} onChange={(e) => set(i, { jamPlan: e.target.value.replace(/[^\d.,]/g, "") })} />
                      <span className="text-xs text-slate-400">jam</span>
                    </div>
                  </td>
                  <td className="px-2">
                    <select className={cell} value={r.operator} onChange={(e) => set(i, { operator: e.target.value })}>
                      <option value="">Pilih operator</option>
                      {[...new Set([...operatorPress, r.operator].filter(Boolean))].map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pl-2 pr-5 text-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={r.aktif}
                      onClick={() => set(i, { aktif: !r.aktif })}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${r.aktif ? "bg-emerald-500" : "bg-slate-300"}`}
                    >
                      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${r.aktif ? "translate-x-4" : "translate-x-0.5"}`} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex items-center gap-2 border-t border-slate-100 px-5 py-3">
          <input className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100" placeholder="Kode, mis. MC21" value={baru} onChange={(e) => setBaru(e.target.value.toUpperCase())} />
          <button disabled={!baru.trim()} onClick={tambah} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-600 hover:bg-brand-50 disabled:opacity-40">
            + Tambah mesin
          </button>
        </div>
      </div>
      <div className="sticky bottom-16 z-20 mt-4 lg:bottom-4">
        <div className="flex items-center gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl">
          <span className="text-slate-300">{nDirty ? `${nDirty} mesin diubah` : "Tidak ada perubahan"}</span>
          {msg && <span className={msg.ok ? "text-emerald-300" : "text-rose-300"}>{msg.t}</span>}
          <button disabled={!nDirty || busy} onClick={simpan} className="ml-auto rounded-xl bg-brand-600 px-5 py-2 font-semibold hover:bg-brand-700 disabled:opacity-40">
            {busy ? "Menyimpan..." : "Simpan perubahan"}
          </button>
        </div>
      </div>
    </div>
  );
}
