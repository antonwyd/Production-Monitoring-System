"use client";
import { useState } from "react";
import { n0 } from "./ui";
import { ALASAN_EKSEKUSI, gabungAlasan } from "@/lib/planLapis";

type Preview = { bulan: string; pic: string | null; tanggalRevisi: string | null; warnings: string[]; revisiBaru: number; rows: { mc: string; type: string; total: number; hariKerja: number; adaDiMaster: boolean }[] };

export default function UploadPlan() {
  const [file, setFile] = useState<File | null>(null);
  const [pv, setPv] = useState<Preview | null>(null);
  const [kat, setKat] = useState("");
  const [alasan, setAlasan] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function kirim(preview: boolean) {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("alasan", kat ? gabungAlasan(kat, alasan) : "");
      const res = await fetch(`/api/press/plan${preview ? "?preview=1" : ""}`, { method: "POST", body: fd });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Gagal.");
      if (preview) setPv(j);
      else {
        setMsg({ ok: true, t: `Plan ${j.bulan} tersimpan sebagai ${j.revisi === 0 ? "Plan Awal" : `Eksekusi revisi ${j.revisi}`}.` });
        setPv(null);
        setFile(null);
        setAlasan("");
        setTimeout(() => location.reload(), 900);
      }
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal." });
    } finally {
      setBusy(false);
    }
  }

  const total = pv?.rows.reduce((a, r) => a + r.total, 0) ?? 0;
  const salah = pv?.rows.filter((r) => !r.adaDiMaster) ?? [];
  return (
    <div className="p-4">
      <h2 className="mb-2 font-semibold">Upload plan Excel</h2>
      <p className="mb-3 text-sm text-slate-500">Pakai format PPIC yang biasa (baris per MC, kolom tanggal, baris Plan/Actual). Sampai tanggal 25 bulan sebelumnya upload mengganti Plan Awal. Sesudahnya upload menjadi Eksekusi Plan dan wajib memilih alasan; tanggal yang sudah lewat tidak boleh berubah.</p>
      <input
        type="file"
        accept=".xlsx"
        onChange={(e) => {
          setFile(e.target.files?.[0] ?? null);
          setPv(null);
          setMsg(null);
        }}
        className="mb-3 block text-sm"
      />
      {file && !pv && (
        <button disabled={busy} onClick={() => kirim(true)} className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? "Membaca..." : "Cek isi file"}
        </button>
      )}
      {pv && (
        <div className="mt-2">
          <div className="mb-2 text-sm">
            Bulan <b>{pv.bulan}</b> · {pv.rows.length} MC · total <b>{n0(total)}</b> pcs{pv.pic ? ` · PIC ${pv.pic}` : ""}
            {pv.tanggalRevisi ? ` · tanggal file ${pv.tanggalRevisi}` : ""} · akan disimpan sebagai <b>{pv.revisiBaru === 0 ? "Plan Awal" : `Eksekusi revisi ${pv.revisiBaru}`}</b>
          </div>
          {pv.warnings.length > 0 && (
            <ul className="mb-2 list-disc rounded-lg bg-amber-50 p-2 pl-6 text-xs text-amber-900">
              {pv.warnings.slice(0, 12).map((w) => (
                <li key={w}>{w}</li>
              ))}
              {pv.warnings.length > 12 && <li>... {pv.warnings.length - 12} catatan lain</li>}
            </ul>
          )}
          {salah.length > 0 && <div className="mb-2 rounded-lg bg-red-50 p-2 text-sm text-red-700">MC belum ada di master: {salah.map((r) => r.mc).join(", ")}. Tambahkan dulu di Master MC.</div>}
          <div className="mb-3 max-h-64 overflow-auto rounded border text-sm">
            <table className="w-full">
              <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="p-1.5">MC</th>
                  <th className="p-1.5">Type</th>
                  <th className="p-1.5 text-right">Hari jalan</th>
                  <th className="p-1.5 text-right">Total plan</th>
                </tr>
              </thead>
              <tbody>
                {pv.rows.map((r) => (
                  <tr key={r.mc} className="border-t">
                    <td className="p-1.5">{r.mc}</td>
                    <td className="p-1.5">{r.type}</td>
                    <td className="p-1.5 text-right">{r.hariKerja}</td>
                    <td className="p-1.5 text-right">{n0(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pv.revisiBaru > 0 && (
            <div className="mb-3 grid gap-2 text-sm">
              <span>Alasan perubahan (wajib)</span>
              <div className="flex flex-wrap gap-1.5">
                {ALASAN_EKSEKUSI.map((a) => (
                  <button
                    key={a.k}
                    type="button"
                    title={a.ket}
                    onClick={() => setKat(kat === a.k ? "" : a.k)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${kat === a.k ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-400"}`}
                  >
                    {a.k}
                  </button>
                ))}
              </div>
              <input className="input" placeholder="Catatan, mis. order customer naik 20%" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
            </div>
          )}
          <button
            disabled={busy || salah.length > 0 || (pv.revisiBaru > 0 && !kat)}
            onClick={() => kirim(false)}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Menyimpan..." : "Simpan plan"}
          </button>
        </div>
      )}
      {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.t}</div>}
    </div>
  );
}
