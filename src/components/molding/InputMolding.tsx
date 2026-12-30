"use client";
import { useMemo, useState } from "react";
import type { HasilMolding } from "@/lib/molding/logic";
import { KATEGORI_4M, type Mesin, type PlanCell } from "@/lib/press/logic";
import { fmtDigits, n0, parseId, pct } from "@/components/press/ui";
import { qtyStandar, type StdOiban } from "@/lib/oibanKunci";

type Baris = { type: string; pcs: string; jam: string; ot: string; ada: boolean; ob?: string };
type Form = { baris: Baris[]; mc: "running" | "mati"; operator: string; penyebab: string; m4: string; catatan: string };
type TypeAktif = { mesin_id: number; type: string | null; sebelumnya: string | null };

const jamTxt = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
const jamNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
const sig = (f: Form) => JSON.stringify(f);

/**
 * Input hasil harian Molding. Normal: 1 baris per MC dengan type aktif (otomatis dari Type per MC).
 * Hari ganti type: tambah baris type kedua supaya qty tiap type tercatat ke type yang benar.
 */
export default function InputMolding({
  tanggal,
  mesin,
  plan,
  hasil,
  typeAktif,
  types = [],
  operators = [],
  stdOiban = {},
}: {
  tanggal: string;
  mesin: Mesin[];
  plan: PlanCell[];
  hasil: HasilMolding[];
  typeAktif: TypeAktif[];
  types?: string[];
  operators?: string[];
  stdOiban?: StdOiban;
}) {
  const init = useMemo(() => {
    const m = new Map<number, Form>();
    for (const x of mesin) {
      const hs = hasil.filter((h) => h.mesin_id === x.id);
      const ta = typeAktif.find((t) => t.mesin_id === x.id);
      const p = plan.find((c) => c.mesin_id === x.id);
      const baris: Baris[] = hs.length
        ? hs.map((h) => ({ type: h.type ?? "", pcs: n0(Number(h.pcs_ok)), jam: jamTxt(h.jam_jalan), ot: h.jam_ot ? jamTxt(h.jam_ot) : "", ada: true }))
        : [{ type: ta?.type ?? p?.type ?? "", pcs: "", jam: "8", ot: "", ada: false }];
      const h0 = hs[0];
      m.set(x.id, {
        baris,
        mc: hs.length && hs.every((h) => h.mc_status === "mati") ? "mati" : "running",
        operator: h0?.operator ?? x.operator ?? "",
        penyebab: h0?.penyebab ?? "",
        m4: h0?.kategori_4m ?? "",
        catatan: h0?.catatan ?? "",
      });
    }
    return m;
  }, [mesin, hasil, typeAktif, plan]);

  const [forms, setForms] = useState(init);
  const [base, setBase] = useState(() => new Map([...init].map(([k, v]) => [k, sig(v)])));
  const [sel, setSel] = useState(() => mesin.find((m) => !hasil.some((h) => h.mesin_id === m.id) && (plan.find((p) => p.mesin_id === m.id)?.qty ?? 0) > 0)?.id ?? mesin[0]?.id);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [tersimpan, setTersimpan] = useState(() => new Set(hasil.map((h) => h.mesin_id)));

  const planOf = (id: number) => plan.find((p) => p.mesin_id === id)?.qty ?? 0;
  const totalOf = (f: Form) => f.baris.reduce((s, b) => s + (parseId(b.pcs) ?? 0), 0);
  const kondisi = (id: number) => {
    const f = forms.get(id)!;
    if (base.get(id) !== sig(f)) return "berubah";
    if (!tersimpan.has(id)) return "belum";
    return f.mc === "mati" ? "mati" : "tersimpan";
  };
  const m = mesin.find((x) => x.id === sel);
  const f = m ? forms.get(m.id)! : null;
  const ta = m ? typeAktif.find((t) => t.mesin_id === m.id) : null;
  const set = (patch: Partial<Form>) => m && setForms((s) => new Map(s).set(m.id, { ...s.get(m.id)!, ...patch }));
  const setBaris = (i: number, patch: Partial<Baris>) => f && set({ baris: f.baris.map((b, j) => (j === i ? { ...b, ...patch } : b)) });

  const jmlSimpan = tersimpan.size;
  const sumPlan = mesin.reduce((s, x) => s + planOf(x.id), 0);
  const sumAct = hasil.length || tersimpan.size ? mesin.reduce((s, x) => s + (tersimpan.has(x.id) ? totalOf(forms.get(x.id)!) : 0), 0) : 0;
  const mati = mesin.filter((x) => tersimpan.has(x.id) && forms.get(x.id)!.mc === "mati").length;

  async function simpan() {
    if (!m || !f) return;
    setMsg(null);
    const total = totalOf(f);
    const p = planOf(m.id);
    if (f.baris.some((b) => !b.type.trim())) return setMsg({ ok: false, t: "Type wajib diisi di setiap baris." });
    if (new Set(f.baris.map((b) => b.type.trim().toUpperCase())).size !== f.baris.length) return setMsg({ ok: false, t: "Type tidak boleh sama di 2 baris." });
    if ((f.mc === "mati" || total < p) && !f.penyebab.trim()) return setMsg({ ok: false, t: f.mc === "mati" ? "MC mati: isi penyebab dan 4M." : "Hasil di bawah plan: isi penyebabnya." });
    setBusy(true);
    try {
      const rows = f.baris.map((b) => ({
        mesin_id: m.id,
        type: b.type.trim().toUpperCase(),
        plan: p,
        pcs_ok: f.mc === "mati" ? 0 : (parseId(b.pcs) ?? 0),
        jam_jalan: f.mc === "mati" ? 0 : jamNum(b.jam),
        jam_ot: f.mc === "mati" ? 0 : jamNum(b.ot),
        operator: f.operator.trim() || null,
        mc_status: f.mc,
        penyebab: f.penyebab.trim() || null,
        kategori_4m: (f.m4 || null) as (typeof KATEGORI_4M)[number] | null,
        catatan: f.catatan.trim() || null,
      }));
      // Baris type yang dihapus dari form tapi sudah ada di database: hapus dulu.
      const lama = init
        .get(m.id)!
        .baris.filter((b) => b.ada)
        .map((b) => b.type);
      for (const t of lama.filter((t) => !rows.some((r) => r.type === t))) await fetch(`/api/molding/hasil?tanggal=${tanggal}&mesin_id=${m.id}&type=${encodeURIComponent(t)}`, { method: "DELETE" });
      const res = await fetch("/api/molding/hasil", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tanggal, rows }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      const baru = { ...f, baris: f.baris.map((b) => ({ ...b, type: b.type.trim().toUpperCase(), ada: true })) };
      setForms((s) => new Map(s).set(m.id, baru));
      setBase((s) => new Map(s).set(m.id, sig(baru)));
      setTersimpan((s) => new Set(s).add(m.id));
      setMsg({ ok: true, t: `${m.kode} tersimpan.` });
      const next = mesin.find((x) => x.id !== m.id && !tersimpan.has(x.id) && planOf(x.id) > 0);
      if (next) setTimeout(() => setSel(next.id), 600);
    } catch (e) {
      setMsg({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  }

  async function hapus() {
    if (!m || !confirm(`Hapus semua hasil ${m.kode} tanggal ini?`)) return;
    setBusy(true);
    const res = await fetch(`/api/molding/hasil?tanggal=${tanggal}&mesin_id=${m.id}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) location.reload();
  }

  const KCLS = { belum: "bg-amber-400", tersimpan: "bg-emerald-500", berubah: "bg-sky-500", mati: "bg-rose-500 animate-pulse" } as const;
  const KTXT = { belum: "Belum diisi", tersimpan: "Tersimpan", berubah: "Belum disimpan", mati: "MC mati" } as const;

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kartu
          label="MC sudah diisi"
          v={`${jmlSimpan} / ${mesin.length}`}
          sub={jmlSimpan < mesin.length ? `${mesin.length - jmlSimpan} MC belum` : "Semua MC sudah diisi"}
          tone={jmlSimpan < mesin.length ? "amber" : "emerald"}
        />
        <Kartu label="Plan hari ini" v={n0(sumPlan)} sub="pcs dari PPIC" />
        <Kartu label="Hasil tersimpan" v={n0(sumAct)} sub={sumPlan ? `${pct(sumAct / sumPlan)} dari plan` : "plan belum ada"} tone={sumPlan && sumAct >= sumPlan ? "emerald" : undefined} />
        <Kartu label="MC mati" v={`${mati}`} sub={mati ? "lihat penyebab di daftar" : "tidak ada"} tone={mati ? "rose" : "emerald"} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 xl:col-span-4">
          <header className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Pilih MC</h2>
            <p className="text-sm text-slate-500">Type otomatis dari Type per MC.</p>
          </header>
          <ul className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto">
            {mesin.map((x) => {
              const k = kondisi(x.id);
              const fx = forms.get(x.id)!;
              const p = planOf(x.id);
              return (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() => (setSel(x.id), setMsg(null))}
                    className={`flex w-full items-center gap-3 px-5 py-3 text-left transition ${sel === x.id ? "bg-slate-50 shadow-[inset_3px_0_0_0_var(--color-brand-600)]" : "hover:bg-slate-50/60"}`}
                  >
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${KCLS[k]}`} title={KTXT[k]} />
                    <span className="w-16 shrink-0">
                      <span className="block font-mono text-sm font-semibold text-slate-900">{x.kode}</span>
                      {x.jenis && <span className="block text-[11px] leading-tight text-slate-400">{x.jenis}</span>}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-600">{fx.baris.map((b) => b.type || "?").join(" + ")}</span>
                    <span className="text-right text-xs tabular-nums text-slate-500">
                      {tersimpan.has(x.id) ? <b className="text-slate-900">{n0(totalOf(fx))}</b> : "-"}
                      <span className="block">plan {p ? n0(p) : "-"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {m && f && (
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70 xl:col-span-8">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Hasil {m.kode}
                  {m.jenis && <span className="ml-1 font-normal normal-case tracking-normal text-slate-400">· mesin {m.jenis}</span>}
                </div>
                <h2 className="text-xl font-semibold text-slate-900">Plan {n0(planOf(m.id))} pcs</h2>
                <p className="text-sm text-slate-500">
                  Type aktif: <b className="font-mono text-slate-800">{ta?.type ?? "belum diisi"}</b>
                  {ta?.sebelumnya && ta.sebelumnya !== ta.type && (
                    <span className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 ring-1 ring-sky-200">ganti type dari {ta.sebelumnya} hari ini</span>
                  )}
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Kondisi MC">
                {(["running", "mati"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => set({ mc: v })}
                    className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${f.mc === v ? (v === "mati" ? "bg-rose-600 text-white shadow-sm" : "bg-white text-slate-900 shadow-sm") : "text-slate-500"}`}
                  >
                    {v === "running" ? "Running" : "Mati"}
                  </button>
                ))}
              </div>
            </header>

            {f.mc === "running" && (
              <div className="mt-4 grid gap-3">
                {f.baris.map((b, i) => (
                  <div key={i} className="grid grid-cols-2 items-end gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 sm:grid-cols-[1.4fr_1fr_0.6fr_0.6fr_auto]">
                    <Field label={f.baris.length > 1 ? `Type ${i + 1}` : "Type"}>
                      <input
                        list="molding-type-list"
                        value={b.type}
                        onChange={(e) => setBaris(i, { type: e.target.value.toUpperCase() })}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm"
                      />
                    </Field>
                    <Field label="Qty OK (pcs)">
                      <input
                        inputMode="numeric"
                        value={b.pcs}
                        onChange={(e) => setBaris(i, { pcs: fmtDigits(e.target.value), ob: "" })}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-right text-sm font-semibold tabular-nums"
                        placeholder="0"
                      />
                      {(() => {
                        const sq = qtyStandar(stdOiban, b.type);
                        if (!sq) return <span className="mt-1 block text-[11px] text-slate-400">Standar packing belum ada</span>;
                        return (
                          <span className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <input
                              inputMode="numeric"
                              aria-label="Jumlah oiban"
                              value={b.ob ?? ""}
                              onChange={(e) => {
                                const ob = e.target.value.replace(/[^\d]/g, "");
                                setBaris(i, { ob, pcs: ob ? n0(Number(ob) * sq) : "" });
                              }}
                              className="h-7 w-14 rounded-md border border-slate-300 bg-white px-2 text-right text-xs tabular-nums"
                              placeholder="0"
                            />
                            oiban × {n0(sq)}
                          </span>
                        );
                      })()}
                    </Field>
                    <Field label="Jam normal">
                      <input
                        inputMode="decimal"
                        value={b.jam}
                        onChange={(e) => setBaris(i, { jam: e.target.value.replace(/[^\d.,]/g, "") })}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-right text-sm tabular-nums"
                      />
                    </Field>
                    <Field label="Jam OT">
                      <input
                        inputMode="decimal"
                        value={b.ot}
                        onChange={(e) => setBaris(i, { ot: e.target.value.replace(/[^\d.,]/g, "") })}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-right text-sm tabular-nums"
                        placeholder="0"
                      />
                      <div className="mt-1 flex gap-1">
                        {["0", "1", "2", "3"].map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setBaris(i, { ot: p === "0" ? "" : p })}
                            className={`rounded-md px-2 py-0.5 text-xs font-semibold ${(b.ot || "0") === p ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                      {[0, 6].includes(new Date(`${tanggal}T00:00:00`).getDay()) && (
                        <p className="mt-1 text-[11px] font-medium text-amber-700">Hari libur: semua jam dihitung lembur.</p>
                      )}
                    </Field>
                    {f.baris.length > 1 ? (
                      <button type="button" onClick={() => set({ baris: f.baris.filter((_, j) => j !== i) })} className="h-10 rounded-lg px-3 text-sm font-medium text-rose-600 hover:bg-rose-50">
                        Hapus
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {f.baris.length < 3 && (
                    <button
                      type="button"
                      onClick={() => set({ baris: [...f.baris, { type: f.baris.some((b) => b.type === ta?.type) ? (ta?.sebelumnya ?? "") : (ta?.type ?? ""), pcs: "", jam: "", ot: "", ada: false }] })}
                      className="text-sm font-medium text-brand-600 hover:underline"
                    >
                      + Tambah type (hari ganti type)
                    </button>
                  )}
                  <span className="text-sm text-slate-600">
                    Total <b className="tabular-nums text-slate-900">{n0(totalOf(f))}</b> pcs
                    {planOf(m.id) > 0 && <span className={`ml-2 font-semibold ${totalOf(f) >= planOf(m.id) ? "text-emerald-700" : "text-amber-700"}`}>{pct(totalOf(f) / planOf(m.id))}</span>}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Operator">
                <input list="molding-operator-list" value={f.operator} onChange={(e) => set({ operator: e.target.value })} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" />
              </Field>
              {(f.mc === "mati" || totalOf(f) < planOf(m.id)) && (
                <Field label="Kategori 4M">
                  <select value={f.m4} onChange={(e) => set({ m4: e.target.value })} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
                    <option value="">Pilih</option>
                    {KATEGORI_4M.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </Field>
              )}
              {(f.mc === "mati" || totalOf(f) < planOf(m.id)) && (
                <div className="sm:col-span-2">
                  <Field label={f.mc === "mati" ? "Penyebab MC mati (wajib)" : "Penyebab di bawah plan (wajib)"}>
                    <textarea value={f.penyebab} onChange={(e) => set({ penyebab: e.target.value })} rows={2} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
                  </Field>
                </div>
              )}
              <div className="sm:col-span-2">
                <Field label="Catatan">
                  <input value={f.catatan} onChange={(e) => set({ catatan: e.target.value })} placeholder="opsional" className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" />
                </Field>
              </div>
            </div>

            <footer className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
              <button type="button" disabled={busy} onClick={simpan} className="h-10 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                {busy ? "Menyimpan…" : tersimpan.has(m.id) ? "Simpan perubahan" : "Simpan"}
              </button>
              {base.get(m.id) !== sig(f) && (
                <button type="button" onClick={() => set(JSON.parse(base.get(m.id)!))} className="h-10 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100">
                  Batal
                </button>
              )}
              {tersimpan.has(m.id) && (
                <button type="button" disabled={busy} onClick={hapus} className="ml-auto h-10 rounded-lg px-3 text-sm font-medium text-rose-600 hover:bg-rose-50">
                  Hapus hasil {m.kode}
                </button>
              )}
              {msg && <span className={`w-full text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.t}</span>}
            </footer>
          </section>
        )}
      </div>

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <header className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Hasil tersimpan hari ini</h2>
          <p className="text-sm text-slate-500">Satu baris per MC per type.</p>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-2.5">MC</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Kondisi</th>
                <th className="px-3 py-2.5 text-right">Plan</th>
                <th className="px-3 py-2.5 text-right">Hasil</th>
                <th className="px-3 py-2.5 text-right">Jam N / OT</th>
                <th className="px-5 py-2.5">Operator / penyebab</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mesin
                .filter((x) => tersimpan.has(x.id))
                .flatMap((x) => {
                  const fx = forms.get(x.id)!;
                  return fx.baris.map((b, i) => (
                    <tr key={`${x.id}-${i}`} className={fx.mc === "mati" ? "bg-rose-50/40" : ""}>
                      <td className="px-5 py-2.5 font-mono font-semibold">{i === 0 ? x.kode : ""}</td>
                      <td className="px-3 py-2.5 font-mono">{b.type}</td>
                      <td className="px-3 py-2.5">{fx.mc === "mati" ? <span className="font-medium text-rose-700">Mati</span> : <span className="text-emerald-700">Running</span>}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{i === 0 ? n0(planOf(x.id)) : ""}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{n0(parseId(b.pcs) ?? 0)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {b.jam || "0"} / {b.ot || "0"}
                      </td>
                      <td className="px-5 py-2.5 text-slate-600">{i === 0 ? [fx.operator, fx.penyebab].filter(Boolean).join(" · ") || "-" : ""}</td>
                    </tr>
                  ));
                })}
              {tersimpan.size === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-6 text-center text-slate-500">
                    Belum ada hasil untuk tanggal ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <datalist id="molding-type-list">
        {[...new Set([...types, ...typeAktif.flatMap((t) => [t.type, t.sebelumnya]).filter((x): x is string => !!x)])].map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <datalist id="molding-operator-list">
        {operators.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      {children}
    </label>
  );
}

export function Kartu({ label, v, sub, tone }: { label: string; v: string; sub: string; tone?: "amber" | "emerald" | "rose" }) {
  const c = tone === "amber" ? "text-amber-700" : tone === "emerald" ? "text-emerald-700" : tone === "rose" ? "text-rose-700" : "text-slate-500";
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{v}</div>
      <div className={`mt-1 text-sm ${c}`}>{sub}</div>
    </div>
  );
}
