"use client";
import { useMemo, useState } from "react";
import type { LossHari } from "@/lib/press/data";
import { KATEGORI_4M } from "@/lib/press/logic";
import { syaratTutup, tahap, type Catatan, type Masalah } from "@/lib/press/pdca-logic";
import { n0 } from "./ui";

type F = Omit<Masalah, "id" | "proses" | "status" | "ditutup_oleh" | "ditutup_pada" | "dibuat_oleh" | "dibuat_pada" | "diubah_oleh" | "diubah_pada">;
type McOpt = { id: number; kode: string };

const kosong: F = {
  mesin_id: null, judul: "", kategori_4m: null, tanggal_mulai: "", tanggal_akhir: null, downtime_jam: null, dampak_pcs: null,
  why1: null, why2: null, why3: null, why4: null, why5: null, akar_masalah: null, plan_tindakan: null, pic: null, target_selesai: null,
  do_pelaksanaan: null, do_tanggal: null, check_hasil: null, check_efektif: null, act_standar: null,
};
const pick = (m: Partial<Masalah>): F => Object.fromEntries(Object.keys(kosong).map((k) => [k, (m as Record<string, unknown>)[k] ?? (kosong as Record<string, unknown>)[k]])) as F;
const tgl = (s: string) => new Date(s).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

const inp = "w-full rounded-xl border-0 bg-slate-50 px-3 py-2 text-sm text-slate-900 ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-700";
const lbl = "mb-1 block text-xs font-semibold text-slate-600";

export default function PdcaForm({
  masalah, catatan = [], mesin, loss = [], awal, canEdit, canNote, today,
}: { masalah?: Masalah; catatan?: Catatan[]; mesin: McOpt[]; loss?: LossHari[]; awal?: Partial<Masalah>; canEdit: boolean; canNote: boolean; today: string }) {
  const baru = !masalah;
  const [m, setM] = useState<Masalah | undefined>(masalah);
  const [f, setF] = useState<F>(pick(masalah ?? { ...awal }));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [notes, setNotes] = useState<Catatan[]>(catatan);
  const [isi, setIsi] = useState("");
  const [alasan, setAlasan] = useState("");
  const closed = m?.status === "close";
  const ro = !canEdit || closed;
  const set = <K extends keyof F>(k: K, v: F[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setDirty(true);
  };
  const txt = (k: keyof F) => ({
    value: (f[k] as string | null) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, (e.target.value === "" ? null : e.target.value) as never),
    disabled: ro,
  });

  const gabung = useMemo(() => ({ ...(m ?? ({ status: "open" } as Masalah)), ...f }) as Masalah, [m, f]);
  const kurang = syaratTutup(gabung);
  const t = tahap(gabung);
  const whyTerakhir = [f.why1, f.why2, f.why3, f.why4, f.why5].findLastIndex((w) => !!w && w.trim() !== "");

  async function call(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error ?? "Gagal.");
    return j;
  }
  async function run(fn: () => Promise<void>) {
    setMsg(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal." });
    } finally {
      setBusy(false);
    }
  }
  const data = () => ({ ...f, downtime_jam: f.downtime_jam == null ? null : Number(f.downtime_jam), dampak_pcs: f.dampak_pcs == null ? null : Math.round(Number(f.dampak_pcs)) });
  const simpan = () =>
    run(async () => {
      if (baru) {
        const j = await call("/api/press/pdca", data());
        window.location.href = `/press/pdca/${j.id}`;
        return;
      }
      const j = await call(`/api/press/pdca/${m!.id}`, { aksi: "simpan", data: data() });
      setM(j.m);
      setDirty(false);
      setMsg({ ok: true, t: "Tersimpan." });
    });
  const tutup = () =>
    run(async () => {
      if (dirty) await call(`/api/press/pdca/${m!.id}`, { aksi: "simpan", data: data() });
      const j = await call(`/api/press/pdca/${m!.id}`, { aksi: "tutup" });
      setM(j.m);
      setDirty(false);
      setNotes((n) => [...n, { id: Date.now(), masalah_id: m!.id, oleh: "Anda", peran: null, isi: "Status diubah menjadi CLOSE.", waktu: new Date().toISOString() }]);
      setMsg({ ok: true, t: "Masalah sudah CLOSE." });
    });
  const buka = () =>
    run(async () => {
      const j = await call(`/api/press/pdca/${m!.id}`, { aksi: "buka", alasan });
      setM(j.m);
      setNotes((n) => [...n, { id: Date.now(), masalah_id: m!.id, oleh: "Anda", peran: null, isi: `Dibuka lagi (OPEN): ${alasan}`, waktu: new Date().toISOString() }]);
      setAlasan("");
      setMsg({ ok: true, t: "Masalah dibuka lagi (OPEN)." });
    });
  const kirimCatatan = () =>
    run(async () => {
      const j = await call(`/api/press/pdca/${m!.id}`, { aksi: "catatan", isi });
      setNotes((n) => [...n, j.c]);
      setIsi("");
    });

  const telat = !closed && !!f.target_selesai && f.target_selesai < today;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <div className="grid min-w-0 gap-5 xl:col-span-8">
        {/* 1. Masalah */}
        <Card no="1" title="Masalah" sub="Apa yang terjadi, di MC mana, kapan, dan berapa dampaknya.">
          <div className="grid gap-3 sm:grid-cols-6">
            <div className="sm:col-span-6">
              <label className={lbl}>Judul masalah *</label>
              <input className={inp} placeholder="Contoh: Dies MC07 sering retak, MC stop" {...txt("judul")} />
            </div>
            <div className="sm:col-span-2">
              <label className={lbl}>MC</label>
              <select className={inp} value={f.mesin_id ?? ""} disabled={ro} onChange={(e) => set("mesin_id", e.target.value ? Number(e.target.value) : null)}>
                <option value="">— umum —</option>
                {mesin.map((x) => (
                  <option key={x.id} value={x.id}>{x.kode}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className={lbl}>Kategori 4M</label>
              <div className="flex flex-wrap gap-1.5">
                {KATEGORI_4M.map((k) => (
                  <button key={k} type="button" disabled={ro} onClick={() => set("kategori_4m", f.kategori_4m === k ? null : k)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ring-1 transition ${f.kategori_4m === k ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"} disabled:cursor-default`}>
                    {k}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className={lbl}>Mulai terjadi *</label>
              <input type="date" className={inp} {...txt("tanggal_mulai")} />
            </div>
            <div className="sm:col-span-2">
              <label className={lbl}>Sampai</label>
              <input type="date" className={inp} {...txt("tanggal_akhir")} />
            </div>
            <div className="sm:col-span-1">
              <label className={lbl}>Downtime (jam)</label>
              <input inputMode="decimal" className={inp} value={f.downtime_jam ?? ""} disabled={ro} onChange={(e) => set("downtime_jam", e.target.value === "" ? null : (Number(e.target.value.replace(",", ".")) as never))} />
            </div>
            <div className="sm:col-span-1">
              <label className={lbl}>Kurang (pcs)</label>
              <input inputMode="numeric" className={inp} value={f.dampak_pcs ?? ""} disabled={ro} onChange={(e) => set("dampak_pcs", e.target.value === "" ? null : (Number(e.target.value.replace(/\D/g, "")) as never))} />
            </div>
          </div>
          {loss.length > 0 && (
            <details className="mt-4 rounded-xl bg-slate-50 p-3 text-sm" open={baru}>
              <summary className="cursor-pointer font-medium text-slate-700">Hari loss MC ini bulan tersebut ({loss.length} hari, kurang {n0(loss.reduce((a, b) => a + b.kurang, 0))} pcs)</summary>
              <ul className="mt-2 grid gap-1 text-xs">
                {loss.map((l) => (
                  <li key={l.tanggal} className="flex gap-3">
                    <span className="w-20 shrink-0 tabular-nums text-slate-500">{l.tanggal.slice(8)}/{l.tanggal.slice(5, 7)}</span>
                    <span className="w-24 shrink-0 tabular-nums text-rose-600">−{n0(l.kurang)}</span>
                    <span className="w-20 shrink-0 text-slate-500">{l.kategori_4m ?? "-"}</span>
                    <span className="min-w-0 text-slate-700">{l.penyebab ?? <i className="text-slate-400">penyebab kosong</i>}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>

        {/* 2. 5 Why */}
        <Card no="2" title="Analisa 5 Why → akar masalah" sub="Tanya 'kenapa?' terus dari masalah di atas sampai ketemu akar masalahnya.">
          <ol className="relative grid gap-2.5 pl-1">
            {(["why1", "why2", "why3", "why4", "why5"] as const).map((k, i) => (
              <li key={k} className="flex items-start gap-3">
                <span className={`mt-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${f[k] ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 text-xs text-slate-500">{i === 0 ? "Kenapa masalah ini terjadi?" : `Kenapa "${(f[`why${i}` as keyof F] as string | null)?.slice(0, 60) || "jawaban sebelumnya"}"?`}</div>
                  <textarea rows={1} className={`${inp} min-h-[38px] resize-y`} placeholder={`Why ${i + 1}`} {...txt(k)} />
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-amber-800">Akar masalah *</label>
            <textarea rows={2} className={`${inp} bg-white`} placeholder={whyTerakhir >= 0 ? "Biasanya = jawaban Why terakhir" : "Isi setelah 5 Why"} {...txt("akar_masalah")} />
            {!ro && whyTerakhir >= 0 && !f.akar_masalah && (
              <button type="button" onClick={() => set("akar_masalah", [f.why1, f.why2, f.why3, f.why4, f.why5][whyTerakhir])} className="mt-1.5 text-xs font-semibold text-amber-800 underline">
                Pakai jawaban Why {whyTerakhir + 1}
              </button>
            )}
          </div>
        </Card>

        {/* 3. PDCA */}
        <Card no="3" title="Plan – Do – Check – Act" sub="Perbaikan sampai terbukti efektif dan dijadikan standar.">
          <div className="grid gap-4">
            <Step huruf="P" judul="Plan · tindakan perbaikan" ok={!!f.plan_tindakan && !!f.pic && !!f.target_selesai}>
              <textarea rows={3} className={inp} placeholder="Apa yang akan dilakukan untuk menghilangkan akar masalah" {...txt("plan_tindakan")} />
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <div>
                  <label className={lbl}>PIC *</label>
                  <input className={inp} placeholder="Nama penanggung jawab" {...txt("pic")} />
                </div>
                <div>
                  <label className={lbl}>Target selesai *</label>
                  <input type="date" className={`${inp} ${telat ? "ring-rose-400 text-rose-700" : ""}`} {...txt("target_selesai")} />
                  {telat && <div className="mt-1 text-xs font-semibold text-rose-600">Sudah lewat target</div>}
                </div>
              </div>
            </Step>
            <Step huruf="D" judul="Do · pelaksanaan" ok={!!f.do_pelaksanaan}>
              <textarea rows={2} className={inp} placeholder="Apa yang sudah dikerjakan" {...txt("do_pelaksanaan")} />
              <div className="mt-2 max-w-[220px]">
                <label className={lbl}>Tanggal dikerjakan</label>
                <input type="date" className={inp} {...txt("do_tanggal")} />
              </div>
            </Step>
            <Step huruf="C" judul="Check · verifikasi hasil" ok={!!f.check_hasil && f.check_efektif != null}>
              <textarea rows={2} className={inp} placeholder="Hasil setelah perbaikan (data output / NG / downtime sesudahnya)" {...txt("check_hasil")} />
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-xs font-semibold text-slate-600">Perbaikan efektif?</span>
                {[
                  { v: true, l: "Ya, efektif", c: "bg-emerald-600 text-white ring-emerald-600" },
                  { v: false, l: "Belum efektif", c: "bg-rose-600 text-white ring-rose-600" },
                ].map((o) => (
                  <button key={o.l} type="button" disabled={ro} onClick={() => set("check_efektif", f.check_efektif === o.v ? null : o.v)} className={`rounded-lg px-3 py-1.5 font-medium ring-1 ${f.check_efektif === o.v ? o.c : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}>
                    {o.l}
                  </button>
                ))}
              </div>
              {f.check_efektif === false && <p className="mt-2 text-xs text-rose-700">Belum efektif: perbaiki Plan dan Do, lalu cek lagi. Masalah tetap OPEN.</p>}
            </Step>
            <Step huruf="A" judul="Act · standarisasi" ok={!!f.act_standar}>
              <textarea rows={2} className={inp} placeholder="Standar baru supaya tidak terulang (SOP, check sheet, jadwal ganti dies, dll.)" {...txt("act_standar")} />
            </Step>
          </div>
        </Card>
      </div>

      {/* Samping: status + arahan */}
      <aside className="grid min-w-0 content-start gap-5 xl:col-span-4">
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-slate-900">Status</h2>
            {baru ? (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-600">Baru</span>
            ) : closed ? (
              <span className="rounded-full bg-emerald-600 px-3 py-1 text-sm font-bold text-white">CLOSE</span>
            ) : (
              <span className={`rounded-full px-3 py-1 text-sm font-bold text-white ${telat ? "bg-rose-600" : "bg-amber-500"}`}>OPEN</span>
            )}
          </div>
          {!closed && <div className="mt-1 text-sm text-slate-500">Tahap sekarang: <b className="text-slate-800">{t}</b></div>}
          {closed && m?.ditutup_oleh && <div className="mt-1 text-sm text-slate-500">Ditutup {m.ditutup_oleh}{m.ditutup_pada ? ` · ${tgl(m.ditutup_pada)}` : ""}</div>}

          {!closed && (
            <div className="mt-4">
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Syarat Close</div>
              {kurang.length === 0 ? (
                <p className="text-sm text-emerald-700">Semua lengkap. Masalah siap ditutup.</p>
              ) : (
                <ul className="grid gap-1 text-sm">
                  {kurang.map((k) => (
                    <li key={k} className="flex gap-2 text-slate-600">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                      {k}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {!baru && canEdit && !closed && (
            <button type="button" disabled={busy || kurang.length > 0} onClick={tutup} className="mt-4 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">
              Tutup masalah (CLOSE)
            </button>
          )}
          {!baru && canEdit && closed && (
            <div className="mt-4 grid gap-2">
              <input className={inp} placeholder="Alasan buka lagi (mis. masalah terulang)" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
              <button type="button" disabled={busy || !alasan.trim()} onClick={buka} className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50 disabled:opacity-50">
                Buka lagi (OPEN)
              </button>
            </div>
          )}
          {m && (
            <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
              Dibuat {m.dibuat_oleh} · {tgl(m.dibuat_pada)}
              {m.diubah_oleh && m.diubah_pada ? <><br />Diubah {m.diubah_oleh} · {tgl(m.diubah_pada)}</> : null}
            </div>
          )}
        </section>

        {!baru && (
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
            <h2 className="text-[15px] font-semibold text-slate-900">Arahan & catatan</h2>
            <p className="text-xs text-slate-500">Top Management bisa memberi arahan di sini.</p>
            <ul className="mt-3 grid gap-3">
              {notes.length === 0 && <li className="text-sm text-slate-400">Belum ada catatan.</li>}
              {notes.map((c) => (
                <li key={c.id} className="rounded-xl bg-slate-50 px-3 py-2">
                  <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                    <b className="text-slate-800">{c.oleh}</b>
                    {c.peran && <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${c.peran === "Top Management" ? "bg-brand-50 text-brand-700" : "bg-slate-200 text-slate-600"}`}>{c.peran}</span>}
                    <span className="text-slate-400">{tgl(c.waktu)}</span>
                  </div>
                  <div className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{c.isi}</div>
                </li>
              ))}
            </ul>
            {canNote && (
              <div className="mt-3 grid gap-2">
                <textarea rows={2} className={inp} placeholder="Tulis arahan / catatan" value={isi} onChange={(e) => setIsi(e.target.value)} />
                <button type="button" disabled={busy || !isi.trim()} onClick={kirimCatatan} className="justify-self-end rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40">
                  Kirim
                </button>
              </div>
            )}
          </section>
        )}
      </aside>

      {canEdit && !closed && (
        <div className="sticky bottom-16 z-20 xl:col-span-12 lg:bottom-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl backdrop-blur">
            <span className="min-w-0 flex-1">
              {msg ? <span className={msg.ok ? "text-emerald-300" : "text-rose-300"}>{msg.t}</span> : dirty ? <span className="text-amber-200">Ada perubahan belum disimpan</span> : <span className="text-slate-400">{baru ? "Isi minimal judul dan tanggal mulai" : "Semua tersimpan"}</span>}
            </span>
            <button type="button" disabled={busy || (!baru && !dirty) || !f.judul.trim() || !f.tanggal_mulai} onClick={simpan} className="rounded-xl bg-brand-600 px-5 py-2 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-40">
              {busy ? "Menyimpan..." : baru ? "Buat masalah" : dirty ? "Simpan" : "Tersimpan"}
            </button>
          </div>
        </div>
      )}
      {(!canEdit || closed) && msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.t}</p>}
    </div>
  );
}

function Card({ no, title, sub, children }: { no: string; title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-900 text-xs font-bold text-white">{no}</span>
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{sub}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Step({ huruf, judul, ok, children }: { huruf: string; judul: string; ok: boolean; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold ${ok ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500"}`}>{huruf}</span>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 text-sm font-semibold text-slate-800">{judul}</div>
        {children}
      </div>
    </div>
  );
}
