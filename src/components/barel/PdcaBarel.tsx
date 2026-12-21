"use client";
import { useState } from "react";
import { KATEGORI_4M, LINE_LABEL, pdcaStatus, type Harian, type Line } from "@/lib/barel/logic";
import { n0, pct } from "@/components/press/ui";
import { PdcaChip } from "./ui";

export type PdcaItem = { tanggal: string; line: Line; execMc: number; mcReg: number; achExec: number | null; alasan: string | null; x: Harian | null };
type F = { kategori_4m: string; masalah: string; akar_masalah: string; tindakan: string; pic: string; target_selesai: string; hasil_cek: string; tgl_cek: string; standarisasi: string };
const toF = (x: Harian | null): F => ({
  kategori_4m: x?.kategori_4m ?? "",
  masalah: x?.masalah ?? "",
  akar_masalah: x?.akar_masalah ?? "",
  tindakan: x?.tindakan ?? "",
  pic: x?.pic ?? "",
  target_selesai: x?.target_selesai ?? "",
  hasil_cek: x?.hasil_cek ?? "",
  tgl_cek: x?.tgl_cek ?? "",
  standarisasi: x?.standarisasi ?? "",
});
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const tglPanjang = (d: string) => `${HARI[new Date(`${d}T00:00:00Z`).getUTCDay()]} ${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

export default function PdcaBarel({ items, canEdit }: { items: PdcaItem[]; canEdit: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [data, setData] = useState(() => Object.fromEntries(items.map((i) => [`${i.tanggal}|${i.line}`, toF(i.x)])) as Record<string, F>);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ k: string; ok: boolean; t: string } | null>(null);
  const [filter, setFilter] = useState<"semua" | "belum" | "open" | "close">("semua");
  const st = (k: string) => {
    const f = data[k];
    return pdcaStatus({ kategori_4m: f.kategori_4m || null, masalah: f.masalah, tindakan: f.tindakan, hasil_cek: f.hasil_cek || null });
  };
  const list = items.filter((i) => filter === "semua" || st(`${i.tanggal}|${i.line}`) === filter);

  async function simpan(i: PdcaItem) {
    const k = `${i.tanggal}|${i.line}`;
    const f = data[k];
    setBusy(true);
    setMsg(null);
    try {
      const n = (s: string) => s.trim() || null;
      const r = await fetch("/api/barel/pdca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal: i.tanggal,
          line: i.line,
          kategori_4m: f.kategori_4m || null,
          masalah: n(f.masalah),
          akar_masalah: n(f.akar_masalah),
          tindakan: n(f.tindakan),
          pic: n(f.pic),
          target_selesai: f.target_selesai || null,
          hasil_cek: f.hasil_cek || null,
          tgl_cek: f.tgl_cek || null,
          standarisasi: n(f.standarisasi),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Gagal menyimpan.");
      setMsg({ k, ok: true, t: "Tersimpan." });
    } catch (e) {
      setMsg({ k, ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const cnt = { semua: items.length, belum: 0, open: 0, close: 0 };
  for (const i of items) cnt[st(`${i.tanggal}|${i.line}`)]++;
  const txt = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[15px] focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50";
  const lbl = "mb-1 block text-xs font-semibold text-slate-600";

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap gap-2">
        {(["semua", "belum", "open", "close"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 text-sm ring-1 ${filter === k ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-700 ring-slate-200"}`}>
            {{ semua: "Semua", belum: "Belum diisi", open: "Open", close: "Close" }[k]} <b>{cnt[k]}</b>
          </button>
        ))}
      </div>
      {!list.length && <div className="card p-6 text-sm text-slate-500">Tidak ada hari tidak target{filter !== "semua" ? " dengan status ini" : ""}.</div>}
      {list.map((i) => {
        const k = `${i.tanggal}|${i.line}`;
        const f = data[k];
        const set = (p: Partial<F>) => setData((d) => ({ ...d, [k]: { ...d[k], ...p } }));
        const buka = open === k;
        return (
          <section key={k} className="card overflow-hidden">
            <button type="button" onClick={() => setOpen(buka ? null : k)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left">
              <span className="w-24 font-semibold text-slate-900">{tglPanjang(i.tanggal)}</span>
              <span className="w-24 text-sm text-slate-600">{LINE_LABEL[i.line]}</span>
              <span className="text-sm tabular-nums text-rose-700">
                {n0(i.mcReg)} / {n0(i.execMc)} M/c · {pct(i.achExec)}
              </span>
              {i.alasan && <span className="text-xs text-purple-700">Plan diubah: {i.alasan}</span>}
              <span className="min-w-0 flex-1 truncate text-sm text-slate-500">{f.masalah}</span>
              <PdcaChip s={st(k)} />
            </button>
            {buka && (
              <div className="grid gap-3 border-t border-slate-100 p-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={lbl}>P · Kategori 4M</label>
                  <div className="flex flex-wrap gap-1.5">
                    {KATEGORI_4M.map((m) => (
                      <button key={m} type="button" disabled={!canEdit} onClick={() => set({ kategori_4m: f.kategori_4m === m ? "" : m })} className={`rounded-full px-3 py-1.5 text-sm ring-1 ${f.kategori_4m === m ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-700 ring-slate-300"}`}>
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className={lbl}>P · Masalah (apa yang terjadi)</label>
                  <textarea rows={2} disabled={!canEdit} className={txt} value={f.masalah} onChange={(e) => set({ masalah: e.target.value })} />
                </div>
                <div>
                  <label className={lbl}>P · Akar masalah (why-why)</label>
                  <textarea rows={2} disabled={!canEdit} className={txt} value={f.akar_masalah} onChange={(e) => set({ akar_masalah: e.target.value })} />
                </div>
                <div>
                  <label className={lbl}>D · Tindakan perbaikan</label>
                  <textarea rows={2} disabled={!canEdit} className={txt} value={f.tindakan} onChange={(e) => set({ tindakan: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={lbl}>PIC</label>
                    <input disabled={!canEdit} className={txt} value={f.pic} onChange={(e) => set({ pic: e.target.value })} />
                  </div>
                  <div>
                    <label className={lbl}>Target selesai</label>
                    <input type="date" disabled={!canEdit} className={txt} value={f.target_selesai} onChange={(e) => set({ target_selesai: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={lbl}>C · Hasil cek</label>
                    <select disabled={!canEdit} className={txt} value={f.hasil_cek} onChange={(e) => set({ hasil_cek: e.target.value })}>
                      <option value="">Belum dicek</option>
                      <option>Efektif</option>
                      <option>Belum efektif</option>
                    </select>
                  </div>
                  <div>
                    <label className={lbl}>Tgl cek</label>
                    <input type="date" disabled={!canEdit} className={txt} value={f.tgl_cek} onChange={(e) => set({ tgl_cek: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className={lbl}>A · Standarisasi / tindak lanjut</label>
                  <textarea rows={2} disabled={!canEdit} className={txt} value={f.standarisasi} onChange={(e) => set({ standarisasi: e.target.value })} />
                </div>
                {canEdit && (
                  <div className="flex items-center gap-3 sm:col-span-2">
                    <button type="button" disabled={busy} onClick={() => simpan(i)} className="btn-primary px-4 py-2 text-sm disabled:opacity-50">
                      {busy ? "Menyimpan…" : "Simpan PDCA"}
                    </button>
                    <span className="text-xs text-slate-500">Close otomatis bila hasil cek = Efektif.</span>
                    {msg?.k === k && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.t}</span>}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
