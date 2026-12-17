"use client";
import { useMemo, useState } from "react";
import { capacityHari, daysOfMonth, type Mesin, type PlanCell } from "@/lib/press/logic";
import { n0 } from "./ui";

type Baris = { mesin: Mesin; type: string; q: Record<string, string> };
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const num = (s: string | undefined) => {
  const v = Number((s ?? "").replace(/[.\s]/g, "").replace(",", "."));
  return Number.isFinite(v) && v > 0 ? v : 0;
};

/** Grid plan PPIC: baris = MC, kolom = tanggal. Simpan = revisi baru (0 = Original Plan). */
export default function PlanManual({ bulan, jam, mesin, cells, revisiBerlaku }: { bulan: string; jam: number; mesin: Mesin[]; cells: PlanCell[]; revisiBerlaku: number | null }) {
  const days = useMemo(() => daysOfMonth(bulan), [bulan]);
  const init = useMemo<Baris[]>(
    () =>
      mesin.map((m) => {
        const mine = cells.filter((c) => c.mesin_id === m.id);
        const q: Record<string, string> = {};
        for (const c of mine) q[c.tanggal] = String(c.qty);
        return { mesin: m, type: mine.find((c) => c.type)?.type ?? m.type_utama ?? "", q };
      }),
    [mesin, cells],
  );
  const [rows, setRows] = useState(init);
  const [cepat, setCepat] = useState<Record<number, string>>({});
  const [alasan, setAlasan] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const revisiBaru = revisiBerlaku == null ? 0 : revisiBerlaku + 1;
  const berubah = JSON.stringify(rows.map((r) => [r.type, r.q])) !== JSON.stringify(init.map((r) => [r.type, r.q]));

  const setCell = (i: number, d: string, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, q: { ...r.q, [d]: v.replace(/[^\d]/g, "") } } : r)));
  const setType = (i: number, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, type: v } : r)));
  function isiCepat(i: number, mode: "kerja" | "semua" | "kosong") {
    const v = mode === "kosong" ? "" : String(num(cepat[rows[i].mesin.id]) || "");
    if (mode !== "kosong" && !v) return;
    setRows((rs) =>
      rs.map((r, j) => {
        if (j !== i) return r;
        const q = { ...r.q };
        for (const d of days) if (mode !== "kerja" || (dow(d) >= 1 && dow(d) <= 5)) q[d] = v;
        return { ...r, q };
      }),
    );
  }

  const totalHari = days.map((d) => rows.reduce((a, r) => a + num(r.q[d]), 0));
  const totalAll = totalHari.reduce((a, b) => a + b, 0);
  const capIssue = rows.reduce((a, r) => {
    const cap = capacityHari(r.mesin.std_pcs_jam, jam);
    return a + (cap == null ? 0 : days.filter((d) => num(r.q[d]) > cap).length);
  }, 0);

  async function simpan() {
    setMsg(null);
    if (totalAll <= 0) return setMsg({ ok: false, t: "Plan masih kosong." });
    if (revisiBaru > 0 && !alasan.trim()) return setMsg({ ok: false, t: "Isi alasan revisi dulu." });
    setBusy(true);
    try {
      const res = await fetch("/api/press/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bulan,
          alasan,
          rows: rows.map((r) => ({ mesin_id: r.mesin.id, type: r.type.trim() || null, harian: Object.fromEntries(days.map((d) => [d, num(r.q[d])]).filter(([, v]) => (v as number) > 0)) })),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: `Plan ${bulan} tersimpan sebagai ${j.revisi === 0 ? "Original Plan" : `revisi ${j.revisi}`}.` });
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card mb-5 p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Input plan {bulan}</h2>
        <div className="text-sm text-slate-600">
          Total <b>{n0(totalAll)}</b> pcs
          {capIssue > 0 && <span className="ml-2 rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800">{capIssue} sel melebihi kapasitas</span>}
        </div>
      </div>
      <p className="mb-3 text-xs text-slate-500">
        Ketik qty per MC per tanggal, atau isi cepat: ketik qty per hari lalu klik <b>Sen–Jum</b> / <b>Semua</b>. Sel ungu = plan melebihi kapasitas (std pcs/jam × {jam} jam). Simpan pertama di bulan ini = Original Plan; simpan berikutnya = revisi dan wajib ada alasan. Plan lama tetap tersimpan.
      </p>
      <div className="max-h-[70vh] overflow-auto rounded border">
        <table className="border-separate border-spacing-0 text-xs">
          <thead className="sticky top-0 z-20 bg-slate-50 text-slate-500">
            <tr>
              <th className="sticky left-0 z-30 min-w-[64px] border-b bg-slate-50 p-1.5 text-left">MC</th>
              <th className="sticky left-[64px] z-30 min-w-[110px] border-b bg-slate-50 p-1.5 text-left">Type</th>
              <th className="min-w-[180px] border-b p-1.5 text-left">Isi cepat (pcs/hari)</th>
              <th className="border-b p-1.5 text-right">Kapasitas/hari</th>
              <th className="border-b p-1.5 text-right">Total</th>
              {days.map((d) => (
                <th key={d} className={`min-w-[62px] border-b p-1 text-center ${dow(d) % 6 === 0 ? "bg-slate-100 text-red-500" : ""}`}>
                  <div className="font-semibold text-slate-700">{Number(d.slice(8))}</div>
                  <div>{HARI[dow(d)]}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const cap = capacityHari(r.mesin.std_pcs_jam, jam);
              const tot = days.reduce((a, d) => a + num(r.q[d]), 0);
              return (
                <tr key={r.mesin.id}>
                  <td className="sticky left-0 z-10 border-b bg-white p-1.5 font-semibold">
                    {r.mesin.kode}
                    {r.mesin.jenis && <span className="ml-1 font-normal text-slate-400">{r.mesin.jenis}</span>}
                  </td>
                  <td className="sticky left-[64px] z-10 border-b bg-white p-1">
                    <input value={r.type} onChange={(e) => setType(i, e.target.value)} className="w-[100px] rounded border px-1 py-1" placeholder="625 HD1" />
                  </td>
                  <td className="border-b p-1">
                    <div className="flex items-center gap-1">
                      <input inputMode="numeric" value={cepat[r.mesin.id] ?? ""} onChange={(e) => setCepat((c) => ({ ...c, [r.mesin.id]: e.target.value.replace(/[^\d]/g, "") }))} className="w-[70px] rounded border px-1 py-1 text-right" placeholder="qty" />
                      <button type="button" onClick={() => isiCepat(i, "kerja")} className="rounded bg-slate-100 px-1.5 py-1 hover:bg-slate-200">Sen–Jum</button>
                      <button type="button" onClick={() => isiCepat(i, "semua")} className="rounded bg-slate-100 px-1.5 py-1 hover:bg-slate-200">Semua</button>
                      <button type="button" onClick={() => isiCepat(i, "kosong")} className="rounded px-1 py-1 text-slate-400 hover:text-red-600" title="Kosongkan baris">✕</button>
                    </div>
                  </td>
                  <td className="border-b p-1.5 text-right text-slate-500">{cap == null ? <span title="Isi std pcs/jam di Master MC">-</span> : n0(cap)}</td>
                  <td className="border-b p-1.5 text-right font-semibold">{n0(tot)}</td>
                  {days.map((d) => {
                    const v = num(r.q[d]);
                    const over = cap != null && v > cap;
                    return (
                      <td key={d} className={`border-b p-0.5 ${dow(d) % 6 === 0 ? "bg-slate-50" : ""}`}>
                        <input
                          inputMode="numeric"
                          value={r.q[d] ?? ""}
                          onChange={(e) => setCell(i, d, e.target.value)}
                          className={`w-[60px] rounded border px-1 py-1 text-right ${over ? "border-purple-400 bg-purple-100 text-purple-900" : v > 0 ? "bg-white" : "bg-transparent"}`}
                          title={over ? `Melebihi kapasitas ${n0(cap)}` : undefined}
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot className="sticky bottom-0 z-20 bg-slate-50 font-semibold">
            <tr>
              <td className="sticky left-0 z-30 bg-slate-50 p-1.5" colSpan={2}>
                Total per hari
              </td>
              <td />
              <td />
              <td className="p-1.5 text-right">{n0(totalAll)}</td>
              {totalHari.map((t, k) => (
                <td key={days[k]} className="p-1 text-right">
                  {t ? n0(t) : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        {revisiBaru > 0 && (
          <label className="flex min-w-[280px] flex-1 flex-col gap-1 text-sm">
            Alasan revisi (wajib)
            <input className="input" placeholder="mis. order customer naik, material terlambat, MC rusak" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
          </label>
        )}
        <button disabled={busy || !berubah} onClick={simpan} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? "Menyimpan..." : revisiBaru === 0 ? "Simpan sebagai Original Plan" : `Simpan sebagai revisi ${revisiBaru}`}
        </button>
        {!berubah && revisiBerlaku != null && <span className="text-xs text-slate-500">Ubah angka dulu untuk membuat revisi.</span>}
      </div>
      {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.t}</div>}
    </div>
  );
}
