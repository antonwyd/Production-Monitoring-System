"use client";
import { useMemo, useState } from "react";
import type { TypeMc } from "@/lib/molding/logic";
import type { Mesin } from "@/lib/press/logic";

const tgl = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * Type aktif per MC Molding. Ganti type = baris riwayat baru dengan tanggal mulai berlaku;
 * input harian otomatis memakai type yang berlaku pada tanggalnya.
 */
export default function TypeMcPanel({ mesin, riwayat, types, hariIni }: { mesin: Mesin[]; riwayat: TypeMc[]; types: string[]; hariIni: string }) {
  const [buka, setBuka] = useState<number | null>(null);
  const [type, setType] = useState("");
  const [lain, setLain] = useState(false);
  const [mulai, setMulai] = useState(hariIni);
  const [catatan, setCatatan] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const semuaType = useMemo(() => [...new Set([...types, ...riwayat.map((r) => r.type)])], [types, riwayat]);
  const per = useMemo(
    () =>
      mesin.map((m) => {
        const rw = riwayat.filter((r) => r.mesin_id === m.id).sort((a, b) => (a.berlaku_mulai < b.berlaku_mulai ? 1 : -1));
        const aktif = rw.find((r) => r.berlaku_mulai <= hariIni) ?? null;
        const nanti = rw.filter((r) => r.berlaku_mulai > hariIni).at(-1) ?? null;
        return { m, rw, aktif, nanti };
      }),
    [mesin, riwayat, hariIni],
  );
  const belum = per.filter((p) => !p.aktif).length;

  function mulaiGanti(id: number) {
    setBuka(buka === id ? null : id);
    setType("");
    setLain(false);
    setMulai(hariIni);
    setCatatan("");
    setMsg(null);
  }

  async function simpan(mesinId: number) {
    if (!type.trim()) return setMsg({ ok: false, t: "Isi type dulu." });
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/molding/type", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mesin_id: mesinId, berlaku_mulai: mulai, type: type.trim(), catatan: catatan.trim() || null }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: "Tersimpan." });
      setTimeout(() => location.reload(), 500);
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  async function hapus(mesinId: number, berlaku: string) {
    if (!confirm(`Hapus riwayat type mulai ${tgl(berlaku)}?`)) return;
    const res = await fetch(`/api/molding/type?mesin_id=${mesinId}&berlaku_mulai=${berlaku}`, { method: "DELETE" });
    if (res.ok) location.reload();
  }

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kartu label="MC Molding" v={`${mesin.length}`} sub={`${mesin[0]?.kode ?? "-"} sampai ${mesin.at(-1)?.kode ?? "-"}`} />
        <Kartu label="Sudah ada type" v={`${mesin.length - belum}`} sub={belum ? `${belum} MC belum diisi` : "Semua MC sudah punya type"} tone={belum ? "amber" : "emerald"} />
        <Kartu label="Type berbeda" v={`${new Set(per.map((p) => p.aktif?.type).filter(Boolean)).size}`} sub="dijalankan hari ini" />
      </div>

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Type aktif per MC</h2>
            <p className="text-sm text-slate-500">Klik Ganti type saat MC pindah ke type lain. Input harian otomatis memakai type yang berlaku pada tanggalnya.</p>
          </div>
        </header>
        <div className="divide-y divide-slate-100">
          {per.map(({ m, rw, aktif, nanti }) => (
            <div key={m.id} className="px-5 py-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="w-24 shrink-0">
                  <span className="block font-mono text-sm font-semibold text-slate-900">{m.kode}</span>
                  {m.jenis && <span className="block text-xs text-slate-400">{m.jenis}</span>}
                </span>
                <div className="min-w-0 flex-1">
                  {aktif ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-sm font-semibold text-white">{aktif.type}</span>
                      <span className="text-xs text-slate-500">sejak {tgl(aktif.berlaku_mulai)}</span>
                    </div>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">Belum ada type</span>
                  )}
                  {nanti && (
                    <div className="mt-1 text-xs text-sky-700">
                      Mulai {tgl(nanti.berlaku_mulai)} ganti ke <b>{nanti.type}</b>
                    </div>
                  )}
                </div>
                {rw.length > 0 && <span className="text-xs text-slate-400">{rw.length} riwayat</span>}
                <button type="button" onClick={() => mulaiGanti(m.id)} className="h-9 rounded-lg bg-white px-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
                  {buka === m.id ? "Tutup" : aktif ? "Ganti type" : "Isi type"}
                </button>
              </div>
              {buka === m.id && (
                <div className="mt-3 grid gap-4 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200 lg:grid-cols-2">
                  <div className="grid gap-3">
                    <label className="grid gap-1 text-sm">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Type part</span>
                      <select
                        value={lain ? "__lain" : type}
                        onChange={(e) => (e.target.value === "__lain" ? (setLain(true), setType("")) : (setLain(false), setType(e.target.value)))}
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm"
                      >
                        <option value="">Pilih type…</option>
                        {semuaType.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                        <option value="__lain">+ Type baru (belum ada di daftar)</option>
                      </select>
                      {lain && (
                        <input
                          autoFocus
                          value={type}
                          onChange={(e) => setType(e.target.value.toUpperCase())}
                          placeholder="ketik type baru"
                          className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm"
                        />
                      )}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="grid gap-1 text-sm">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Berlaku mulai</span>
                        <input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" />
                      </label>
                      <label className="grid gap-1 text-sm">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Catatan</span>
                        <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="opsional" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" />
                      </label>
                    </div>
                    <div className="flex items-center gap-3">
                      <button type="button" disabled={busy} onClick={() => simpan(m.id)} className="h-10 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                        {busy ? "Menyimpan…" : "Simpan type"}
                      </button>
                      {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.t}</span>}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Riwayat {m.kode}</div>
                    {rw.length === 0 ? (
                      <p className="text-sm text-slate-500">Belum ada riwayat.</p>
                    ) : (
                      <ol className="grid gap-1.5 text-sm">
                        {rw.map((r) => (
                          <li key={r.berlaku_mulai} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                            <span>
                              <b className="font-mono">{r.type}</b> <span className="text-slate-500">mulai {tgl(r.berlaku_mulai)}</span>
                              {r.catatan && <span className="block text-xs text-slate-500">{r.catatan}</span>}
                              <span className="block text-xs text-slate-400">oleh {r.diinput_oleh}</span>
                            </span>
                            <button type="button" onClick={() => hapus(m.id, r.berlaku_mulai)} className="text-xs font-medium text-rose-600 hover:underline">
                              Hapus
                            </button>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Kartu({ label, v, sub, tone }: { label: string; v: string; sub: string; tone?: "amber" | "emerald" }) {
  const c = tone === "amber" ? "text-amber-700" : tone === "emerald" ? "text-emerald-700" : "text-slate-500";
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">{v}</div>
      <div className={`mt-1 text-sm ${c}`}>{sub}</div>
    </div>
  );
}
