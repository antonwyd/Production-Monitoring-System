"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LossHari } from "@/lib/press/data";
import { KATEGORI_4M } from "@/lib/press/logic";
import {
  ddmmyyyy, kurangLangkah, langkahAktif, perubahan, PRIORITAS, STATUS_TINDAKAN, STEPS, syaratTutup, tahap, TAHAP_INFO, targetAkhir, terlambat, WHYS,
  type Catatan, type Hak, type Masalah, type StepKey, type Tindakan,
} from "@/lib/press/pdca-logic";
import DateField from "./DateField";
import { PrioBadge, StatusBadge } from "./pdcaUi";
import { n0, n1 } from "./ui";

type F = Omit<Masalah, "id" | "proses" | "status" | "ditutup_oleh" | "ditutup_pada" | "dibuat_oleh" | "dibuat_pada" | "diubah_oleh" | "diubah_pada" | "plan_tindakan" | "target_selesai" | "plan_disetujui_oleh" | "plan_disetujui_pada" | "siklus">;
type McOpt = { id: number; kode: string };

const KOSONG: F = {
  mesin_id: null, line: null, judul: "", kategori_4m: null, prioritas: "Medium", tanggal_mulai: "", tanggal_akhir: null, downtime_jam: null, dampak_pcs: null, pic: null,
  why1: null, why2: null, why3: null, why4: null, why5: null, akar_masalah: null,
  do_pelaksanaan: null, do_tanggal: null, do_bukti: null,
  check_sebelum: null, check_sesudah: null, check_nilai_sebelum: null, check_nilai_sesudah: null, check_satuan: null, check_hasil: null, check_efektif: null,
  act_standar: null, act_sop: null, act_pencegahan: null,
};
const pick = (m: Partial<Masalah>): F => Object.fromEntries(Object.keys(KOSONG).map((k) => [k, (m as Record<string, unknown>)[k] ?? (KOSONG as Record<string, unknown>)[k]])) as F;
export const waktu = (s: string) => {
  const d = new Date(s);
  const p = (n: number) => String(n).padStart(2, "0");
  const j = new Date(d.getTime() + 7 * 3600e3);
  return `${p(j.getUTCDate())}/${p(j.getUTCMonth() + 1)}/${j.getUTCFullYear()} ${p(j.getUTCHours())}:${p(j.getUTCMinutes())}`;
};
const inp = "w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-slate-900 ring-1 ring-inset ring-slate-200 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-600 disabled:bg-slate-50 disabled:text-slate-700";
const lbl = "mb-1 block text-xs font-semibold text-slate-600";
const btnPri = "inline-flex h-10 items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40";
const btnSec = "inline-flex h-10 items-center justify-center rounded-lg bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-40";

type Save = { s: "idle" } | { s: "saving" } | { s: "saved"; at: string } | { s: "error"; t: string };

export default function PdcaWorkspace(props: {
  masalah?: Masalah; tindakan?: Tindakan[]; catatan?: Catatan[]; mesin: McOpt[]; loss?: LossHari[]; awal?: Partial<Masalah>; hak: Hak; today: string; stepAwal?: StepKey;
  /** Section pemilik PDCA. Barrel memakai line (Kakeishiki/Jiki) sebagai pengganti MC. */
  proses?: "press" | "barel" | "molding";
}) {
  const { mesin, loss = [], hak, today } = props;
  const proses = props.proses ?? "press";
  const isBarel = proses === "barel";
  const baru = !props.masalah;
  const [m, setM] = useState<Masalah | undefined>(props.masalah);
  const [tin, setTin] = useState<Tindakan[]>(props.tindakan ?? []);
  const [cat, setCat] = useState<Catatan[]>(props.catatan ?? []);
  const [f, setF] = useState<F>(pick(props.masalah ?? props.awal ?? {}));
  const [save, setSave] = useState<Save>({ s: "idle" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const closed = m?.status === "close";
  const ro = !hak.edit || closed;

  const gab = useMemo(() => ({ ...(m ?? ({ status: "open", siklus: 1, plan_disetujui_oleh: null, target_selesai: null } as unknown as Masalah)), ...f }) as Masalah, [m, f]);
  const kurang = kurangLangkah(gab, tin);
  const t = tahap(gab, tin);
  const aktif = langkahAktif(gab, tin);
  const target = m ? targetAkhir(m, tin) : null;
  const over = m ? terlambat({ ...m, target_selesai: target }, today, tin) : false;
  const [step, setStep] = useState<StepKey>(baru ? "identifikasi" : (props.stepAwal ?? aktif));

  // ---------- simpan ----------
  const apply = (j: { m?: Masalah; tindakan?: Tindakan[]; catatan?: Catatan[] }) => {
    if (j.m) setM(j.m);
    if (j.tindakan) setTin(j.tindakan);
    if (j.catatan) setCat(j.catatan);
  };
  const call = useCallback(async (body: unknown) => {
    const res = await fetch(`/api/press/pdca/${m?.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
    return j;
  }, [m?.id]);

  const pending = useRef<Partial<F>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const data = pending.current;
    if (!Object.keys(data).length || !m) return;
    pending.current = {};
    setSave({ s: "saving" });
    try {
      const j = await call({ aksi: "simpan", data });
      if (j.m) setM(j.m);
      if (j.tindakan) setTin(j.tindakan);
      if (j.catatan) setCat(j.catatan);
      setSave({ s: "saved", at: new Date().toISOString() });
    } catch (e) {
      pending.current = { ...data, ...pending.current };
      setSave({ s: "error", t: e instanceof Error ? e.message : "Gagal menyimpan." });
    }
  }, [call, m]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  const set = <K extends keyof F>(k: K, v: F[K]) => {
    const val = (typeof v === "string" && v === "" ? null : v) as F[K];
    setF((x) => ({ ...x, [k]: k === "judul" ? (v ?? "") : val }));
    if (baru) return;
    pending.current[k] = (k === "judul" ? v : val) as never;
    if (k === "judul" && String(v).trim().length < 3) return; // judul tidak boleh kosong di database
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 900);
    setSave({ s: "saving" });
  };
  const txt = (k: keyof F) => ({ value: (f[k] as string | null) ?? "", disabled: ro, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value as never) });

  async function aksi(body: unknown, after?: () => void) {
    setErr(null);
    setBusy(true);
    try {
      await flush();
      apply(await call(body));
      after?.();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal.");
    } finally {
      setBusy(false);
    }
  }
  async function buat() {
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch("/api/press/pdca", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, proses }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Gagal membuat masalah.");
      window.location.href = `/${proses}/pdca/${j.id}?step=why`;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal.");
      setBusy(false);
    }
  }
  const idx = STEPS.findIndex((s) => s.key === step);
  const ke = async (s: StepKey) => {
    await flush();
    setErr(null);
    setStep(s);
    if (typeof window !== "undefined") {
      const u = new URL(window.location.href);
      u.searchParams.set("step", s);
      window.history.replaceState(null, "", u);
      document.getElementById("langkah")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const kodeMc = isBarel ? (f.line === "kakei" ? "Kakeishiki" : f.line === "jiki" ? "Jiki" : undefined) : mesin.find((x) => x.id === f.mesin_id)?.kode;
  const arahan = cat.filter((c) => c.jenis === "arahan");
  const histori = cat.filter((c) => c.jenis !== "arahan");

  return (
    <div className="grid grid-cols-1 gap-5">
      {/* Ringkasan masalah */}
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 sm:p-5">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {m && <b className="tabular-nums text-slate-500">#{m.id}</b>}
              <PrioBadge p={f.prioritas} />
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">{kodeMc ?? "Umum"}</span>
              {f.kategori_4m && <span className="text-slate-500">{f.kategori_4m}</span>}
              {m && m.siklus > 1 && <span className="rounded-md bg-violet-50 px-1.5 py-0.5 font-semibold text-violet-700 ring-1 ring-violet-200">Siklus PDCA ke-{m.siklus}</span>}
            </div>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{f.judul || "Masalah baru"}</h1>
            {f.akar_masalah && <p className="mt-0.5 line-clamp-2 text-sm text-slate-600"><span className="font-semibold text-amber-800">Root cause:</span> {f.akar_masalah}</p>}
          </div>
          {!baru && (
            <div className="flex w-full items-center gap-3 border-t border-slate-100 pt-2 sm:block sm:w-auto sm:border-0 sm:pt-0 sm:text-right">
              <StatusBadge closed={!!closed} overdue={over} size="lg" />
              <div className="min-w-0 sm:mt-1">
                <div className="text-sm font-semibold text-slate-800">Tahap: {t}</div>
                <div className="max-w-[260px] text-xs text-slate-500">{TAHAP_INFO[t]}</div>
              </div>
            </div>
          )}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
          <Info k="PIC utama" v={f.pic || "-"} />
          <Info k="Target selesai" v={target ? ddmmyyyy(target) : "-"} warn={over} />
          <Info k="Mulai terjadi" v={f.tanggal_mulai ? ddmmyyyy(f.tanggal_mulai) : "-"} />
          <Info k="Total loss" v={f.dampak_pcs != null ? `${n0(f.dampak_pcs)} pcs` : "-"} />
          <Info k="Downtime" v={f.downtime_jam != null ? `${n1(f.downtime_jam)} jam` : "-"} />
          <Info k="Action plan" v={tin.length ? `${tin.filter((x) => x.status === "Selesai").length}/${tin.length} selesai` : "-"} />
        </dl>
      </section>

      {/* Progress langkah */}
      <nav id="langkah" aria-label="Langkah PDCA" className="-mx-4 scroll-mt-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ol className="flex min-w-max gap-1.5 sm:grid sm:min-w-0 sm:grid-cols-8">
          {STEPS.map((s, i) => {
            const done = s.key === "close" ? closed : kurang[s.key].length === 0;
            const cur = s.key === aktif && !closed;
            const sel = s.key === step;
            const off = baru && s.key !== "identifikasi";
            return (
              <li key={s.key}>
                <button
                  type="button"
                  disabled={off}
                  onClick={() => ke(s.key)}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition sm:flex-col sm:items-start sm:gap-1 ${sel ? "bg-white shadow-sm ring-2 ring-brand-600" : "bg-white/60 ring-1 ring-slate-200 hover:bg-white"} disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${done ? "bg-emerald-500 text-white" : cur ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"}`}>{done ? "✓" : i + 1}</span>
                  <span>
                    <span className={`block font-semibold ${sel ? "text-slate-900" : "text-slate-700"}`}>{s.label}</span>
                    <span className={`block text-[10px] ${done ? "text-emerald-700" : cur ? "text-brand-700" : "text-slate-400"}`}>{done ? "Selesai" : cur ? "Dikerjakan" : "Belum"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Langkah yang dipilih */}
        <section className="min-w-0 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 xl:col-span-8">
          <header className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3.5">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-900 text-xs font-bold text-white">{idx + 1}</span>
            <h2 className="text-base font-semibold text-slate-900">{STEPS[idx].label}</h2>
            <span className="ml-auto">
              <SaveInfo save={save} baru={baru} ro={ro} onRetry={flush} />
            </span>
          </header>

          <div className="grid gap-4 px-5 py-5">
            {step === "identifikasi" && (
              <>
                <Field l="Judul masalah *">
                  <input className={`${inp} h-10`} placeholder={isBarel ? "Contoh: Barrel MC 3 bocor, mesin stop 3 jam" : "Contoh: Punch dies MC07 patah, MC stop"} {...txt("judul")} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  {isBarel ? (
                    <Field l="Line">
                      <select className={`${inp} h-10`} value={f.line ?? ""} disabled={ro} onChange={(e) => set("line", e.target.value || null)}>
                        <option value="">Umum (semua line)</option>
                        <option value="kakei">Kakeishiki</option>
                        <option value="jiki">Jiki</option>
                      </select>
                    </Field>
                  ) : (
                  <Field l="MC">
                    <select className={`${inp} h-10`} value={f.mesin_id ?? ""} disabled={ro} onChange={(e) => set("mesin_id", e.target.value ? Number(e.target.value) : null)}>
                      <option value="">Umum (tidak per MC)</option>
                      {mesin.map((x) => (
                        <option key={x.id} value={x.id}>{x.kode}</option>
                      ))}
                    </select>
                  </Field>
                  )}
                  <Field l="PIC utama *">
                    <input className={`${inp} h-10`} placeholder="Penanggung jawab masalah" {...txt("pic")} />
                  </Field>
                </div>
                <Field l="Kategori 4M *">
                  <Chips opts={KATEGORI_4M} val={f.kategori_4m} ro={ro} onPick={(v) => set("kategori_4m", v)} />
                </Field>
                <Field l="Prioritas">
                  <Chips opts={PRIORITAS} val={f.prioritas} ro={ro} onPick={(v) => v && set("prioritas", v as F["prioritas"])} />
                  <p className="mt-1 text-xs text-slate-500">Critical = MC stop / dampak ke customer. High = loss besar & berulang. Medium = loss sedang. Low = kecil / sekali terjadi.</p>
                </Field>
                <div className="grid gap-4 sm:grid-cols-4">
                  <Field l="Mulai terjadi *">
                    <DateField value={f.tanggal_mulai || null} disabled={ro} onChange={(v) => set("tanggal_mulai", v ?? "")} />
                  </Field>
                  <Field l="Sampai">
                    <DateField value={f.tanggal_akhir} disabled={ro} onChange={(v) => set("tanggal_akhir", v)} />
                  </Field>
                  <Field l="Downtime (jam)">
                    <NumField value={f.downtime_jam} disabled={ro} onChange={(v) => set("downtime_jam", v)} />
                  </Field>
                  <Field l="Total loss (pcs)">
                    <NumField value={f.dampak_pcs} int disabled={ro} onChange={(v) => set("dampak_pcs", v)} />
                  </Field>
                </div>
                {loss.length > 0 && <LossTable loss={loss} unit={isBarel ? "line" : "MC"} />}
              </>
            )}

            {step === "why" && (
              <>
                <p className="text-sm text-slate-600">Tanyakan <b>“kenapa?”</b> berulang-ulang. Setiap jawaban menjadi pertanyaan berikutnya, sampai ketemu penyebab yang bisa diperbaiki.</p>
                <ol className="grid grid-cols-1 gap-3">
                  {WHYS.map((k, i) => {
                    const prev = i === 0 ? f.judul : (f[WHYS[i - 1]] as string | null);
                    return (
                      <li key={k} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                        <div className="flex items-start gap-3">
                          <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${f[k] ? "bg-brand-600 text-white" : "bg-white text-slate-500 ring-1 ring-slate-300"}`}>{i + 1}</span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Why {i + 1}</div>
                            <div className="mb-2 text-sm text-slate-700">
                              Kenapa <span className="font-medium text-slate-900">“{prev?.trim() || (i === 0 ? "masalah ini" : `jawaban Why ${i}`)}”</span> terjadi?
                            </div>
                            <textarea rows={2} className={`${inp} resize-y`} placeholder={`Jawaban Why ${i + 1}`} {...txt(k)} />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {(() => {
                  const isi = WHYS.map((k) => !!f[k]?.trim());
                  const loncat = isi.findIndex((x, i) => !x && isi.slice(i + 1).some(Boolean));
                  return loncat >= 0 ? <Note tone="amber">Why {loncat + 1} masih kosong padahal Why sesudahnya sudah diisi. Isi berurutan supaya rantai sebabnya jelas.</Note> : null;
                })()}
              </>
            )}

            {step === "akar" && (
              <>
                <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Rantai 5 Why</div>
                  <ol className="grid gap-1.5 text-sm">
                    <li className="text-slate-500">Masalah: <span className="text-slate-800">{f.judul}</span></li>
                    {WHYS.map((k, i) => (
                      <li key={k} className="flex gap-2">
                        <span className="w-14 shrink-0 font-semibold text-slate-500">Why {i + 1}</span>
                        <span className={f[k] ? "text-slate-800" : "italic text-slate-400"}>{(f[k] as string | null) || "belum diisi"}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="rounded-xl bg-amber-50 p-4 ring-2 ring-amber-300">
                  <label className="mb-1 block text-sm font-bold text-amber-900">Root cause (akar masalah) *</label>
                  <p className="mb-2 text-xs text-amber-800">Penyebab paling dasar yang kalau diperbaiki, masalah tidak terulang. Biasanya terlihat dari Why terakhir.</p>
                  <textarea rows={3} className={inp} placeholder="Tulis root cause" {...txt("akar_masalah")} />
                </div>
              </>
            )}

            {step === "plan" && (
              <PlanStep m={m} tin={tin} ro={ro} hak={hak} busy={busy} today={today} kurangPlan={kurang.plan} kurangSebelum={[...kurang.identifikasi, ...kurang.why, ...kurang.akar]} aksi={aksi} setSave={setSave} call={call} apply={apply} />
            )}

            {step === "do" && (
              <>
                <TindakanStatus tin={tin} ro={ro || !m?.plan_disetujui_oleh} today={today} onSet={(tid, status) => aksi({ aksi: "tindakan_ubah", tid, data: { status } })} />
                {!m?.plan_disetujui_oleh && <Note tone="amber">Plan belum disetujui. Setujui Plan dulu di langkah Plan.</Note>}
                <Field l="Realisasi tindakan *">
                  <textarea rows={3} className={inp} placeholder="Apa yang sudah dikerjakan, oleh siapa, hasil langsungnya" {...txt("do_pelaksanaan")} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field l="Tanggal pelaksanaan *">
                    <DateField value={f.do_tanggal} disabled={ro} onChange={(v) => set("do_tanggal", v)} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field l="Bukti pelaksanaan">
                      <input className={`${inp} h-10`} placeholder="Link foto / dokumen, atau no. form" {...txt("do_bukti")} />
                    </Field>
                  </div>
                </div>
              </>
            )}

            {step === "check" && (
              <>
                <p className="text-sm text-slate-600">Bandingkan data <b>sebelum</b> dan <b>sesudah</b> perbaikan dengan ukuran yang sama (mis. pcs/hari, jam downtime/minggu, % NG).</p>
                <Field l="Satuan ukuran">
                  <input className={`${inp} h-10 max-w-xs`} placeholder="mis. pcs/hari" {...txt("check_satuan")} />
                </Field>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                    <div className="mb-2 text-sm font-semibold text-slate-800">Sebelum perbaikan</div>
                    <Field l={`Nilai${f.check_satuan ? ` (${f.check_satuan})` : ""}`}>
                      <NumField value={f.check_nilai_sebelum} disabled={ro} onChange={(v) => set("check_nilai_sebelum", v)} />
                    </Field>
                    <div className="mt-2">
                      <Field l="Kondisi *">
                        <textarea rows={2} className={inp} placeholder="mis. rata-rata 4 kali punch patah / minggu" {...txt("check_sebelum")} />
                      </Field>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                    <div className="mb-2 text-sm font-semibold text-slate-800">Sesudah perbaikan</div>
                    <Field l={`Nilai${f.check_satuan ? ` (${f.check_satuan})` : ""}`}>
                      <NumField value={f.check_nilai_sesudah} disabled={ro} onChange={(v) => set("check_nilai_sesudah", v)} />
                    </Field>
                    <div className="mt-2">
                      <Field l="Kondisi *">
                        <textarea rows={2} className={inp} placeholder="mis. 0 kejadian selama 2 minggu" {...txt("check_sesudah")} />
                      </Field>
                    </div>
                  </div>
                </div>
                <Perubahan a={f.check_nilai_sebelum} b={f.check_nilai_sesudah} satuan={f.check_satuan} />
                <Field l="Hasil verifikasi *">
                  <textarea rows={2} className={inp} placeholder="Kesimpulan: target tercapai / belum, dicek oleh siapa, periode data" {...txt("check_hasil")} />
                </Field>
                <CheckEfektif f={f} ro={ro} busy={busy} onEfektif={() => set("check_efektif", true)} onBelum={() => aksi({ aksi: "simpan", data: { check_sebelum: f.check_sebelum, check_sesudah: f.check_sesudah, check_hasil: f.check_hasil, check_satuan: f.check_satuan, check_efektif: false } }, () => { setF((x) => ({ ...x, do_pelaksanaan: null, do_tanggal: null, do_bukti: null, check_sebelum: null, check_sesudah: null, check_nilai_sebelum: null, check_nilai_sesudah: null, check_hasil: null, check_efektif: null, act_standar: null, act_sop: null, act_pencegahan: null })); setStep("plan"); })} />
              </>
            )}

            {step === "act" && (
              <>
                {f.check_efektif !== true && <Note tone="amber">Act diisi setelah Check menyatakan perbaikan efektif.</Note>}
                <Field l="Standarisasi *">
                  <textarea rows={3} className={inp} placeholder="Cara kerja baru yang dijadikan standar (check sheet, jadwal ganti dies, parameter setting, dll.)" {...txt("act_standar")} />
                </Field>
                <Field l="Revisi SOP / WI (jika ada)">
                  <input className={`${inp} h-10`} placeholder="mis. WI-PRS-012 rev.3, tanggal berlaku" {...txt("act_sop")} />
                </Field>
                <Field l="Pencegahan agar tidak berulang *">
                  <textarea rows={2} className={inp} placeholder="mis. diterapkan juga ke MC lain yang sejenis, training operator" {...txt("act_pencegahan")} />
                </Field>
              </>
            )}

            {step === "close" && <CloseStep m={m} gab={gab} tin={tin} hak={hak} busy={busy} aksi={aksi} />}

            {err && <Note tone="rose">{err}</Note>}
            {step !== "close" && kurang[step].length > 0 && !baru && !closed && (
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200/70">
                <b className="text-slate-700">Belum lengkap:</b> {kurang[step].join(" · ")}
              </div>
            )}
          </div>

          <footer className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3.5">
            {idx > 0 && !baru && (
              <button type="button" className={btnSec} onClick={() => ke(STEPS[idx - 1].key)}>
                ← {STEPS[idx - 1].label}
              </button>
            )}
            <span className="flex-1" />
            {baru && (f.judul.trim().length < 3 || !f.tanggal_mulai) && (
              <span className="text-xs font-medium text-amber-700">
                {f.judul.trim().length < 3 ? "Judul masalah minimal 3 huruf (contoh: MC 3 bocor)" : "Isi tanggal mulai terjadi"}
              </span>
            )}
            {baru ? (
              <button type="button" className={btnPri} disabled={busy || f.judul.trim().length < 3 || !f.tanggal_mulai} onClick={buat}>
                {busy ? "Menyimpan..." : "Simpan & lanjut ke 5 Why →"}
              </button>
            ) : (
              idx < STEPS.length - 1 && (
                <button type="button" className={btnPri} disabled={busy} onClick={() => ke(STEPS[idx + 1].key)}>
                  {ro ? "" : "Simpan & "}lanjut: {STEPS[idx + 1].label} →
                </button>
              )
            )}
          </footer>
        </section>

        {/* Samping: arahan + histori */}
        <aside className="grid min-w-0 content-start gap-5 xl:col-span-4">
          {!baru && <Arahan list={arahan} hak={hak} busy={busy} aksi={aksi} />}
          {!baru && <Histori list={histori} m={m!} hak={hak} busy={busy} aksi={aksi} />}
          {baru && (
            <section className="rounded-2xl bg-white p-5 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200/70">
              <h2 className="mb-2 text-[15px] font-semibold text-slate-900">Alur PDCA</h2>
              <ol className="grid list-decimal gap-1 pl-4">
                <li>Identifikasi masalah (langkah ini)</li>
                <li>Analisa 5 Why</li>
                <li>Root cause</li>
                <li>Plan: action plan + PIC + target, lalu disetujui</li>
                <li>Do: kerjakan & catat bukti</li>
                <li>Check: bandingkan sebelum vs sesudah</li>
                <li>Act: standarisasi & pencegahan</li>
                <li>Close: disetujui Top Management</li>
              </ol>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

// ---------------- bagian-bagian ----------------

function Info({ k, v, warn }: { k: string; v: string; warn?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{k}</dt>
      <dd className={`truncate font-medium tabular-nums ${warn ? "text-rose-700" : "text-slate-800"}`}>
        {v}
        {warn ? " · lewat" : ""}
      </dd>
    </div>
  );
}
function Field({ l, children }: { l: string; children: React.ReactNode }) {
  return (
    <div>
      <label className={lbl}>{l}</label>
      {children}
    </div>
  );
}
function Note({ tone, children }: { tone: "amber" | "rose" | "emerald" | "slate"; children: React.ReactNode }) {
  const c = { amber: "bg-amber-50 text-amber-900 ring-amber-200", rose: "bg-rose-50 text-rose-800 ring-rose-200", emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200", slate: "bg-slate-50 text-slate-700 ring-slate-200" }[tone];
  return <div className={`rounded-lg px-3 py-2 text-sm ring-1 ${c}`}>{children}</div>;
}
function Chips<T extends string>({ opts, val, ro, onPick }: { opts: readonly T[]; val: string | null; ro: boolean; onPick: (v: T | null) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {opts.map((o) => (
        <button key={o} type="button" disabled={ro} aria-pressed={val === o} onClick={() => onPick(val === o ? null : o)} className={`h-9 rounded-lg px-3 text-sm font-medium ring-1 transition ${val === o ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"} disabled:cursor-default`}>
          {val === o ? "✓ " : ""}
          {o}
        </button>
      ))}
    </div>
  );
}
function NumField({ value, onChange, disabled, int }: { value: number | null; onChange: (v: number | null) => void; disabled?: boolean; int?: boolean }) {
  const fmt = (v: number | null) => (v == null ? "" : int ? v.toLocaleString("id-ID") : String(v).replace(".", ","));
  const [s, setS] = useState(fmt(value));
  useEffect(() => setS((cur) => (parse(cur) === value ? cur : fmt(value))), [value]); // eslint-disable-line react-hooks/exhaustive-deps
  function parse(t: string): number | null {
    const x = int ? t.replace(/\D/g, "") : t.replace(/\./g, "").replace(",", ".");
    if (x.trim() === "") return null;
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return (
    <input
      inputMode={int ? "numeric" : "decimal"}
      className={`${inp} h-10 tabular-nums`}
      disabled={disabled}
      value={s}
      onChange={(e) => {
        setS(e.target.value);
        const n = parse(e.target.value);
        if (e.target.value.trim() === "" || n != null) onChange(n);
      }}
      onBlur={() => setS(fmt(parse(s)))}
    />
  );
}
function SaveInfo({ save, baru, ro, onRetry }: { save: Save; baru: boolean; ro: boolean; onRetry: () => void }) {
  if (baru) return <span className="text-xs text-slate-500">Belum tersimpan</span>;
  if (ro) return <span className="text-xs text-slate-400">Hanya lihat</span>;
  if (save.s === "saving") return <span className="text-xs text-slate-500">Menyimpan...</span>;
  if (save.s === "saved") return <span className="text-xs text-emerald-700">✓ Tersimpan otomatis {waktu(save.at).slice(11)}</span>;
  if (save.s === "error")
    return (
      <span className="text-xs text-rose-700">
        Gagal menyimpan: {save.t}{" "}
        <button type="button" onClick={onRetry} className="font-semibold underline">
          Coba lagi
        </button>
      </span>
    );
  return <span className="text-xs text-slate-400">Perubahan tersimpan otomatis</span>;
}
function LossTable({ loss, unit = "MC" }: { loss: LossHari[]; unit?: string }) {
  return (
    <details className="rounded-xl bg-slate-50 p-3 text-sm ring-1 ring-slate-200/70">
      <summary className="cursor-pointer font-medium text-slate-700">
        Data loss harian {unit} ini ({loss.length} hari, kurang {n0(loss.reduce((a, b) => a + b.kurang, 0))} pcs)
      </summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[460px] text-xs">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="py-1 pr-2">Tanggal</th>
              <th className="px-2 text-right">Kurang</th>
              <th className="px-2 text-right">Downtime</th>
              <th className="px-2">4M</th>
              <th className="pl-2">Penyebab (input harian)</th>
            </tr>
          </thead>
          <tbody>
            {loss.map((l) => (
              <tr key={l.tanggal} className="border-t border-slate-200/70">
                <td className="py-1 pr-2 tabular-nums text-slate-600">{ddmmyyyy(l.tanggal)}</td>
                <td className="px-2 text-right tabular-nums text-rose-700">−{n0(l.kurang)}</td>
                <td className="px-2 text-right tabular-nums text-slate-600">{l.downtime_jam != null ? `${n1(l.downtime_jam)} j` : "-"}</td>
                <td className="px-2 text-slate-600">{l.kategori_4m ?? "-"}</td>
                <td className="pl-2 text-slate-800">{l.penyebab ?? <i className="text-slate-400">kosong</i>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

type AksiFn = (body: unknown, after?: () => void) => Promise<void>;

function PlanStep({ m, tin, ro, hak, busy, today, kurangPlan, kurangSebelum, aksi, setSave, call, apply }: {
  m?: Masalah; tin: Tindakan[]; ro: boolean; hak: Hak; busy: boolean; today: string; kurangPlan: string[]; kurangSebelum: string[]; aksi: AksiFn;
  setSave: (s: Save) => void; call: (b: unknown) => Promise<{ m?: Masalah; tindakan?: Tindakan[]; catatan?: Catatan[] }>; apply: (j: { m?: Masalah; tindakan?: Tindakan[]; catatan?: Catatan[] }) => void;
}) {
  const [baru, setBaru] = useState({ tindakan: "", pic: "", target: null as string | null, bukti: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const approved = !!m?.plan_disetujui_oleh;
  const bisaSetuju = kurangSebelum.length === 0 && kurangPlan.filter((k) => k !== "Plan belum disetujui").length === 0;
  const simpanRow = async (tid: number, data: Partial<Tindakan>) => {
    setSave({ s: "saving" });
    try {
      apply(await call({ aksi: "tindakan_ubah", tid, data }));
      setSave({ s: "saved", at: new Date().toISOString() });
    } catch (e) {
      setSave({ s: "error", t: e instanceof Error ? e.message : "Gagal." });
    }
  };
  return (
    <>
      <p className="text-sm text-slate-600">Satu masalah boleh punya beberapa tindakan. Setiap tindakan wajib punya PIC dan target selesai.</p>
      {tin.length === 0 && <Note tone="slate">Belum ada action plan. Tambahkan di bawah.</Note>}
      <ol className="grid grid-cols-1 gap-3">
        {tin.map((t, i) => (
          <TindakanRow key={t.id} no={i + 1} t={t} ro={ro} today={today} bolehHapus={!approved} onSave={(d) => simpanRow(t.id, d)} onHapus={() => aksi({ aksi: "tindakan_hapus", tid: t.id })} />
        ))}
      </ol>
      {!ro && (
        <div className="rounded-xl border-2 border-dashed border-slate-200 p-3">
          <div className="mb-2 text-sm font-semibold text-slate-800">Tambah tindakan</div>
          <textarea rows={2} className={inp} placeholder="Tindakan perbaikan untuk menghilangkan root cause" value={baru.tindakan} onChange={(e) => setBaru({ ...baru, tindakan: e.target.value })} />
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <input className={`${inp} h-10`} placeholder="PIC" value={baru.pic} onChange={(e) => setBaru({ ...baru, pic: e.target.value })} />
            <DateField value={baru.target} onChange={(v) => setBaru({ ...baru, target: v })} />
            <input className={`${inp} h-10`} placeholder="Bukti / lampiran (opsional)" value={baru.bukti} onChange={(e) => setBaru({ ...baru, bukti: e.target.value })} />
          </div>
          {msg && <p className="mt-2 text-xs text-rose-700">{msg}</p>}
          <button
            type="button"
            className={`${btnSec} mt-2`}
            disabled={busy || baru.tindakan.trim().length < 3}
            onClick={() => {
              if (!baru.pic.trim() || !baru.target) {
                setMsg("Isi PIC dan target selesai.");
                return;
              }
              setMsg(null);
              aksi({ aksi: "tindakan_tambah", data: { tindakan: baru.tindakan, pic: baru.pic, target: baru.target, bukti: baru.bukti || null } }, () => setBaru({ tindakan: "", pic: "", target: null, bukti: "" }));
            }}
          >
            + Tambah tindakan
          </button>
        </div>
      )}
      <div className={`rounded-xl p-3 ring-1 ${approved ? "bg-emerald-50 ring-emerald-200" : "bg-slate-50 ring-slate-200"}`}>
        {approved ? (
          <p className="text-sm text-emerald-800">
            ✓ Plan disetujui oleh <b>{m!.plan_disetujui_oleh}</b> pada {m!.plan_disetujui_pada ? waktu(m!.plan_disetujui_pada) : "-"}.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 text-sm text-slate-700">
              <b>Persetujuan Plan.</b> Setelah disetujui, status pindah ke <b>Do</b>.
              {!bisaSetuju && <span className="block text-xs text-slate-500">Lengkapi dulu: {[...kurangSebelum, ...kurangPlan.filter((k) => k !== "Plan belum disetujui")].join(" · ")}</span>}
            </p>
            {hak.setujuiPlan && m?.status !== "close" ? (
              <button type="button" className={btnPri} disabled={busy || !bisaSetuju} onClick={() => aksi({ aksi: "setujui_plan" })}>
                Setujui Plan
              </button>
            ) : (
              <span className="text-xs text-slate-500">Menunggu persetujuan Section Head / Top Management</span>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function TindakanRow({ no, t, ro, today, bolehHapus, onSave, onHapus }: { no: number; t: Tindakan; ro: boolean; today: string; bolehHapus: boolean; onSave: (d: Partial<Tindakan>) => Promise<void>; onHapus: () => void }) {
  const [d, setD] = useState({ tindakan: t.tindakan, pic: t.pic ?? "", bukti: t.bukti ?? "" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ubah = (k: "tindakan" | "pic" | "bukti", v: string) => {
    setD((x) => ({ ...x, [k]: v }));
    if (k === "tindakan" && v.trim().length < 3) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onSave({ [k]: v.trim() === "" ? null : v }), 900);
  };
  const telat = t.status !== "Selesai" && !!t.target && t.target < today;
  return (
    <li className={`rounded-xl p-3 ring-1 ${telat ? "bg-rose-50/50 ring-rose-200" : "bg-slate-50 ring-slate-200/70"}`}>
      <div className="flex items-start gap-3">
        <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-xs font-bold text-slate-700 ring-1 ring-slate-200">{no}</span>
        <div className="grid min-w-0 flex-1 gap-2">
          <textarea rows={2} className={inp} disabled={ro} value={d.tindakan} onChange={(e) => ubah("tindakan", e.target.value)} />
          <div className="grid gap-2 sm:grid-cols-4">
            <div>
              <label className={lbl}>PIC *</label>
              <input className={`${inp} h-10`} disabled={ro} value={d.pic} onChange={(e) => ubah("pic", e.target.value)} />
            </div>
            <div>
              <label className={lbl}>Target *</label>
              <DateField value={t.target} disabled={ro} invalid={telat} onChange={(v) => onSave({ target: v })} />
            </div>
            <div>
              <label className={lbl}>Status</label>
              <select className={`${inp} h-10`} disabled={ro} value={t.status} onChange={(e) => onSave({ status: e.target.value as Tindakan["status"] })}>
                {STATUS_TINDAKAN.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={lbl}>Bukti</label>
              <input className={`${inp} h-10`} disabled={ro} placeholder="Link / no. dokumen" value={d.bukti} onChange={(e) => ubah("bukti", e.target.value)} />
            </div>
          </div>
          {telat && <div className="text-xs font-semibold text-rose-700">⚠ Lewat target {ddmmyyyy(t.target)}</div>}
        </div>
        {!ro && bolehHapus && (
          <button type="button" onClick={onHapus} className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-rose-50 hover:text-rose-700" aria-label={`Hapus tindakan ${no}`}>
            Hapus
          </button>
        )}
      </div>
    </li>
  );
}

function TindakanStatus({ tin, ro, today, onSet }: { tin: Tindakan[]; ro: boolean; today: string; onSet: (tid: number, s: Tindakan["status"]) => void }) {
  if (!tin.length) return <Note tone="amber">Belum ada action plan.</Note>;
  return (
    <div>
      <div className={lbl}>Status action plan</div>
      <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
        {tin.map((t, i) => {
          const telat = t.status !== "Selesai" && !!t.target && t.target < today;
          return (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
              <span className="w-5 text-xs font-bold text-slate-400">{i + 1}</span>
              <span className="min-w-0 flex-1 text-slate-800">{t.tindakan}</span>
              <span className="text-xs text-slate-500">{t.pic}</span>
              <span className={`text-xs tabular-nums ${telat ? "font-semibold text-rose-700" : "text-slate-500"}`}>{ddmmyyyy(t.target)}</span>
              <div className="flex rounded-lg bg-slate-100 p-0.5">
                {STATUS_TINDAKAN.map((s) => (
                  <button key={s} type="button" disabled={ro} onClick={() => s !== t.status && onSet(t.id, s)} className={`rounded-md px-2 py-1 text-xs font-medium ${t.status === s ? (s === "Selesai" ? "bg-emerald-600 text-white" : "bg-white text-slate-900 shadow-sm") : "text-slate-500"} disabled:cursor-default`}>
                    {s}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Perubahan({ a, b, satuan }: { a: number | null; b: number | null; satuan: string | null }) {
  const p = perubahan(a, b);
  if (a == null || b == null) return <p className="text-xs text-slate-500">Isi nilai sebelum dan sesudah untuk melihat perubahannya.</p>;
  const naik = b > a;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <div className="text-sm text-slate-600">
        {n1(a)} → <b className="text-slate-900">{n1(b)}</b> {satuan ?? ""}
      </div>
      <div className={`rounded-lg px-2 py-1 text-sm font-semibold tabular-nums ${naik ? "bg-sky-50 text-sky-800" : b < a ? "bg-violet-50 text-violet-800" : "bg-slate-100 text-slate-600"}`}>
        {naik ? "▲" : b < a ? "▼" : "="} {n1(Math.abs(b - a))} {satuan ?? ""}
        {p != null ? ` (${naik ? "+" : b < a ? "−" : ""}${Math.abs(p * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%)` : ""}
      </div>
      <span className="text-xs text-slate-500">Naik/turun mana yang lebih baik tergantung ukurannya (output: naik lebih baik; downtime/NG: turun lebih baik).</span>
    </div>
  );
}

function CheckEfektif({ f, ro, busy, onEfektif, onBelum }: { f: F; ro: boolean; busy: boolean; onEfektif: () => void; onBelum: () => void }) {
  const [konfirmasi, setK] = useState(false);
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
      <div className="mb-2 text-sm font-semibold text-slate-800">Apakah perbaikan efektif? *</div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ro} aria-pressed={f.check_efektif === true} onClick={onEfektif} className={`h-10 rounded-lg px-4 text-sm font-semibold ring-1 ${f.check_efektif === true ? "bg-emerald-600 text-white ring-emerald-600" : "bg-white text-emerald-700 ring-emerald-200 hover:bg-emerald-50"}`}>
          ✓ Efektif
        </button>
        <button type="button" disabled={ro || busy} onClick={() => setK(true)} className="h-10 rounded-lg bg-white px-4 text-sm font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50">
          ✕ Belum efektif
        </button>
      </div>
      {konfirmasi && (
        <div className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-rose-200">
          <p>
            Masalah akan <b>kembali ke tahap Plan</b> (siklus PDCA baru). Isi Do, Check, dan Act sekarang disimpan ke histori lalu dikosongkan. Persetujuan Plan dibatalkan. Tambahkan tindakan perbaikan baru.
          </p>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={busy || !f.check_hasil} onClick={() => { setK(false); onBelum(); }} className="h-9 rounded-lg bg-rose-600 px-3 text-sm font-semibold text-white disabled:opacity-40">
              Ya, ulangi dari Plan
            </button>
            <button type="button" onClick={() => setK(false)} className="h-9 rounded-lg bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
              Batal
            </button>
          </div>
          {!f.check_hasil && <p className="mt-1 text-xs">Isi hasil verifikasi dulu supaya tercatat di histori.</p>}
        </div>
      )}
    </div>
  );
}

function CloseStep({ m, gab, tin, hak, busy, aksi }: { m?: Masalah; gab: Masalah; tin: Tindakan[]; hak: Hak; busy: boolean; aksi: AksiFn }) {
  const [alasan, setAlasan] = useState("");
  const syarat = syaratTutup(gab, tin);
  if (m?.status === "close")
    return (
      <div className="grid grid-cols-1 gap-3">
        <Note tone="emerald">
          ✓ Masalah <b>Closed</b>. Disetujui oleh <b>{m.ditutup_oleh}</b>
          {m.ditutup_pada ? ` pada ${waktu(m.ditutup_pada)}` : ""}.
        </Note>
        {(hak.edit || hak.close) && (
          <div className="grid gap-2 sm:flex">
            <input className={`${inp} h-10 flex-1`} placeholder="Alasan membuka lagi (mis. masalah terulang)" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
            <button type="button" className={btnSec} disabled={busy || !alasan.trim()} onClick={() => aksi({ aksi: "buka", alasan }, () => setAlasan(""))}>
              Buka lagi
            </button>
          </div>
        )}
      </div>
    );
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className={lbl}>Syarat Close</div>
      <ul className="grid gap-1.5 text-sm">
        {(
          [
            ["Identifikasi masalah lengkap", "identifikasi"],
            ["5 Why lengkap", "why"],
            ["Root cause terisi", "akar"],
            ["Action plan lengkap & disetujui", "plan"],
            ["Semua tindakan Selesai + realisasi", "do"],
            ["Check: sebelum/sesudah + efektif", "check"],
            ["Act: standarisasi + pencegahan", "act"],
          ] as const
        ).map(([l, k]) => {
          const ok = kurangLangkah(gab, tin)[k].length === 0;
          return (
            <li key={k} className="flex items-center gap-2">
              <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold ${ok ? "bg-emerald-500 text-white" : "bg-rose-100 text-rose-700"}`}>{ok ? "✓" : "✕"}</span>
              <span className={ok ? "text-slate-700" : "text-slate-900"}>{l}</span>
              {!ok && <span className="text-xs text-rose-700">belum</span>}
            </li>
          );
        })}
      </ul>
      {syarat.length === 0 ? (
        hak.close ? (
          <button type="button" className="inline-flex h-11 items-center justify-center rounded-lg bg-emerald-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40" disabled={busy} onClick={() => aksi({ aksi: "tutup" })}>
            ✓ Setujui & Close masalah
          </button>
        ) : (
          <Note tone="amber">Semua syarat lengkap. Menunggu persetujuan Close dari Top Management.</Note>
        )
      ) : (
        <Note tone="slate">Close hanya bisa setelah semua syarat di atas lengkap.</Note>
      )}
    </div>
  );
}

function Arahan({ list, hak, busy, aksi }: { list: Catatan[]; hak: Hak; busy: boolean; aksi: AksiFn }) {
  const [isi, setIsi] = useState("");
  const [jab, setJab] = useState("");
  const [tl, setTl] = useState<Record<number, string>>({});
  const belum = list.filter((c) => c.tindak_lanjut !== "Sudah").length;
  return (
    <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
      <header className="flex items-center gap-2 border-b border-slate-100 px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-slate-900">Arahan Top Management</h2>
        {belum > 0 && <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{belum} belum ditindaklanjuti</span>}
      </header>
      <ul className="grid gap-3 px-5 py-4">
        {list.length === 0 && <li className="text-sm text-slate-400">Belum ada arahan.</li>}
        {list.map((c) => (
          <li key={c.id} className="rounded-xl bg-brand-50/40 p-3 ring-1 ring-brand-100">
            <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
              <b className="text-sm text-slate-900">{c.oleh}</b>
              <span className="text-slate-600">{c.jabatan || c.peran}</span>
              <span className="ml-auto tabular-nums text-slate-400">{waktu(c.waktu)}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{c.isi}</p>
            {c.tindak_lanjut === "Sudah" ? (
              <div className="mt-2 rounded-lg bg-white p-2 text-xs ring-1 ring-emerald-200">
                <span className="font-semibold text-emerald-700">✓ Sudah ditindaklanjuti</span>
                <span className="text-slate-500"> · {c.tindak_lanjut_oleh} · {c.tindak_lanjut_pada ? waktu(c.tindak_lanjut_pada) : ""}</span>
                <p className="mt-0.5 whitespace-pre-wrap text-slate-700">{c.tindak_lanjut_isi}</p>
              </div>
            ) : (
              <div className="mt-2">
                <span className="text-xs font-semibold text-amber-700">● Belum ditindaklanjuti</span>
                {hak.edit && (
                  <div className="mt-1.5 flex gap-2">
                    <input className={`${inp} h-9`} placeholder="Tindak lanjut PIC" value={tl[c.id] ?? ""} onChange={(e) => setTl({ ...tl, [c.id]: e.target.value })} />
                    <button type="button" disabled={busy || !(tl[c.id] ?? "").trim()} onClick={() => aksi({ aksi: "tindak_lanjut", cid: c.id, isi: tl[c.id] }, () => setTl({ ...tl, [c.id]: "" }))} className="h-9 shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white disabled:opacity-40">
                      Simpan
                    </button>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {hak.arahan && (
        <div className="grid gap-2 border-t border-slate-100 px-5 py-4">
          <textarea rows={2} className={inp} placeholder="Tulis arahan untuk PIC" value={isi} onChange={(e) => setIsi(e.target.value)} />
          <div className="flex gap-2">
            <input className={`${inp} h-10`} placeholder="Jabatan (mis. General Manager)" value={jab} onChange={(e) => setJab(e.target.value)} />
            <button type="button" className={btnPri} disabled={busy || !isi.trim()} onClick={() => aksi({ aksi: "catatan", isi, arahan: true, jabatan: jab || null }, () => setIsi(""))}>
              Kirim arahan
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Histori({ list, m, hak, busy, aksi }: { list: Catatan[]; m: Masalah; hak: Hak; busy: boolean; aksi: AksiFn }) {
  const [isi, setIsi] = useState("");
  const [semua, setSemua] = useState(false);
  const urut = [...list].reverse();
  const tampil = semua ? urut : urut.slice(0, 6);
  return (
    <section className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
      <header className="border-b border-slate-100 px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-slate-900">Histori & catatan</h2>
        <p className="text-xs text-slate-500">Dibuat {m.dibuat_oleh} · {waktu(m.dibuat_pada)}</p>
      </header>
      <ol className="relative grid gap-3 px-5 py-4">
        {tampil.length === 0 && <li className="text-sm text-slate-400">Belum ada histori.</li>}
        {tampil.map((c) => (
          <li key={c.id} className="flex gap-3">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${c.jenis === "status" ? "bg-brand-600" : "bg-slate-400"}`} />
            <div className="min-w-0 text-sm">
              <div className={c.jenis === "status" ? "font-medium text-slate-800" : "whitespace-pre-wrap text-slate-700"}>{c.isi}</div>
              <div className="text-xs text-slate-400">
                {c.oleh}
                {c.peran ? ` (${c.peran})` : ""} · {waktu(c.waktu)}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {urut.length > 6 && (
        <button type="button" onClick={() => setSemua(!semua)} className="mx-5 mb-3 text-xs font-semibold text-brand-700 hover:underline">
          {semua ? "Tampilkan lebih sedikit" : `Tampilkan semua (${urut.length})`}
        </button>
      )}
      {hak.catatan && !hak.arahan && (
        <div className="flex gap-2 border-t border-slate-100 px-5 py-3">
          <input className={`${inp} h-10`} placeholder="Tambah catatan" value={isi} onChange={(e) => setIsi(e.target.value)} />
          <button type="button" disabled={busy || !isi.trim()} onClick={() => aksi({ aksi: "catatan", isi }, () => setIsi(""))} className="h-10 shrink-0 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white disabled:opacity-40">
            Kirim
          </button>
        </div>
      )}
    </section>
  );
}
