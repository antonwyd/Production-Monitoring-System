"use client";
import { useMemo, useState } from "react";
import { dow, LINE_LABEL, LINES, type Line, type PlanType, type Setting, type TypeRow } from "@/lib/barel/logic";
import { fmtDigits, n0, parseId } from "@/components/press/ui";

type S = { plan_pcs: string; plan_mc_hari: string; kap_mc_hari: string; mc_per_jam: string; jam_normal: string };
type Hari = { tanggal: string; kerja: boolean; override: boolean; ket: string | null };
const HARI1 = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const fmt = (v: number | null | undefined, dec = false) => (v == null ? "" : dec ? String(v).replace(".", ",") : n0(v));
const val = (s: string) => parseId(s);

export default function PlanBarel({
  bulan,
  types,
  setting,
  plan,
  kal,
  dariBulan,
}: {
  bulan: string;
  types: TypeRow[];
  setting: Setting[];
  plan: PlanType[];
  kal: Hari[];
  dariBulan: string | null;
}) {
  const init = useMemo(() => {
    const s = {} as Record<Line, S>;
    for (const L of LINES) {
      const x = setting.find((y) => y.line === L);
      s[L] = { plan_pcs: fmt(x?.plan_pcs), plan_mc_hari: fmt(x?.plan_mc_hari, true), kap_mc_hari: fmt(x?.kap_mc_hari, true), mc_per_jam: fmt(x?.mc_per_jam, true), jam_normal: fmt(x?.jam_normal, true) };
    }
    const t = Object.fromEntries(
      types.map((ty) => [
        ty.id,
        {
          qk: fmt(ty.qty_kakei),
          qj: fmt(ty.qty_jiki),
          pk: fmt(plan.find((p) => p.type_id === ty.id && p.line === "kakei")?.plan_pcs),
          pj: fmt(plan.find((p) => p.type_id === ty.id && p.line === "jiki")?.plan_pcs),
          aktif: ty.aktif,
        },
      ]),
    ) as Record<number, { qk: string; qj: string; pk: string; pj: string; aktif: boolean }>;
    const k = Object.fromEntries(kal.map((h) => [h.tanggal, h.override ? (h.kerja ? "Kerja" : "Libur") : "Default"])) as Record<string, "Kerja" | "Libur" | "Default">;
    return { s, t, k };
  }, [types, setting, plan, kal]);
  const [s, setS] = useState(init.s);
  const [t, setT] = useState(init.t);
  const [k, setK] = useState(init.k);
  const [saved, setSaved] = useState(JSON.stringify(init));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [baru, setBaru] = useState({ type: "", d: "D1" });
  const berubah = JSON.stringify({ s, t, k }) !== saved || !!dariBulan;

  const isKerja = (h: Hari) => (k[h.tanggal] === "Default" ? (dow(h.tanggal) === 0 || dow(h.tanggal) === 6 ? false : true) : k[h.tanggal] === "Kerja");
  const hk = kal.filter(isKerja).length;
  const totPlanType = (L: Line) => types.reduce((a, ty) => a + (val(L === "kakei" ? t[ty.id].pk : t[ty.id].pj) ?? 0), 0);

  async function simpan() {
    setMsg(null);
    setBusy(true);
    try {
      const body = {
        bulan,
        setting: LINES.map((L) => ({
          line: L,
          plan_pcs: val(s[L].plan_pcs) ?? 0,
          plan_mc_hari: val(s[L].plan_mc_hari) ?? 0,
          kap_mc_hari: val(s[L].kap_mc_hari),
          mc_per_jam: val(s[L].mc_per_jam),
          jam_normal: val(s[L].jam_normal),
        })),
        planType: types.flatMap((ty) =>
          LINES.map((L) => ({ line: L, type_id: ty.id, plan_pcs: val(L === "kakei" ? t[ty.id].pk : t[ty.id].pj) ?? 0 })),
        ),
        qty: types
          .filter((ty) => {
            const x = t[ty.id];
            return val(x.qk) !== ty.qty_kakei || val(x.qj) !== ty.qty_jiki || x.aktif !== ty.aktif;
          })
          .map((ty) => ({ id: ty.id, qty_kakei: val(t[ty.id].qk), qty_jiki: val(t[ty.id].qj), aktif: t[ty.id].aktif })),
        kalender: kal.map((h) => ({ tanggal: h.tanggal, status: k[h.tanggal], keterangan: null })),
      };
      const r = await fetch("/api/barel/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Gagal menyimpan.");
      setSaved(JSON.stringify({ s, t, k }));
      setMsg({ ok: true, t: "Tersimpan." });
      if (dariBulan || body.qty.length) setTimeout(() => location.reload(), 600);
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function tambah() {
    setMsg(null);
    const r = await fetch("/api/barel/type", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(baru) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setMsg({ ok: false, t: j.error || "Gagal menambah type." });
    location.reload();
  }

  const inp = "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";
  const lbl = "text-xs text-slate-500";
  const dec = (x: string) => x.replace(/[^\d,]/g, "");
  const F: { k: keyof S; l: string; dig?: boolean }[] = [
    { k: "plan_pcs", l: "Plan bulanan (pcs)", dig: true },
    { k: "plan_mc_hari", l: "Plan M/c per hari" },
    { k: "kap_mc_hari", l: "Kapasitas M/c per hari" },
    { k: "mc_per_jam", l: "M/c per jam" },
    { k: "jam_normal", l: "Jam normal sebulan" },
  ];

  return (
    <div className="grid gap-5 pb-24">
      {dariBulan && <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">Bulan ini belum ada plan. Angka di bawah disalin dari {dariBulan}; periksa lalu klik Simpan.</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {LINES.map((L) => {
          const plan = val(s[L].plan_pcs) ?? 0;
          const selisih = plan - totPlanType(L);
          return (
            <section key={L} className="card p-5">
              <div className="text-sm font-semibold text-slate-900">{LINE_LABEL[L]}</div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                {F.map((f) => (
                  <label key={f.k} className="grid grid-cols-1 gap-1">
                    <span className={lbl}>{f.l}</span>
                    <input inputMode="decimal" className={inp} value={s[L][f.k]} onChange={(e) => setS((x) => ({ ...x, [L]: { ...x[L], [f.k]: f.dig ? fmtDigits(e.target.value) : dec(e.target.value) } }))} />
                  </label>
                ))}
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
                <div>
                  <dt className={lbl}>Hari kerja</dt>
                  <dd className="font-semibold tabular-nums">{hk}</dd>
                </div>
                <div>
                  <dt className={lbl}>Plan harian</dt>
                  <dd className="font-semibold tabular-nums">{n0(hk ? plan / hk : 0)}</dd>
                </div>
                <div>
                  <dt className={lbl}>Selisih vs plan per type</dt>
                  <dd className={`font-semibold tabular-nums ${Math.abs(selisih) > 0.5 ? "text-amber-700" : "text-emerald-700"}`}>{n0(selisih)}</dd>
                </div>
              </dl>
            </section>
          );
        })}
      </div>

      <section className="card p-5">
        <div className="text-sm font-semibold text-slate-900">Kalender kerja</div>
        <p className="mt-0.5 text-xs text-slate-500">Sabtu dan Minggu otomatis libur. Klik tanggal untuk mengubah (misalnya libur nasional atau masuk hari Sabtu).</p>
        <div className="mt-3 grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(16,minmax(0,1fr))]">
          {kal.map((h) => {
            const kerja = isKerja(h);
            const ov = k[h.tanggal] !== "Default";
            return (
              <button
                key={h.tanggal}
                type="button"
                title={ov ? "Diubah manual (klik untuk kembali ke default)" : "Default"}
                onClick={() =>
                  setK((x) => {
                    const def = dow(h.tanggal) === 0 || dow(h.tanggal) === 6 ? "Libur" : "Kerja";
                    const cur = x[h.tanggal];
                    return { ...x, [h.tanggal]: cur === "Default" ? (def === "Kerja" ? "Libur" : "Kerja") : "Default" };
                  })
                }
                className={`rounded-lg px-1 py-1.5 text-center text-xs ring-1 ring-inset ${kerja ? "bg-white text-slate-800 ring-slate-200" : "bg-slate-100 text-slate-400 ring-slate-200"} ${ov ? "outline outline-2 outline-brand-400" : ""}`}
              >
                <div className="text-[10px]">{HARI1[dow(h.tanggal)]}</div>
                <div className="font-semibold">{Number(h.tanggal.slice(8))}</div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-4">
          <div>
            <div className="text-sm font-semibold text-slate-900">Daftar type, QTY per M/c dan plan per type</div>
            <p className="mt-0.5 text-xs text-slate-500">QTY per M/c dipakai untuk menghitung actual pcs. Baris merah = QTY belum diisi untuk line itu.</p>
          </div>
          <div className="flex items-center gap-2">
            <input className="w-36 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" placeholder="Type baru, mis. 627-J" value={baru.type} onChange={(e) => setBaru({ ...baru, type: e.target.value })} />
            <select className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={baru.d} onChange={(e) => setBaru({ ...baru, d: e.target.value })}>
              <option>D1</option>
              <option>D2</option>
            </select>
            <button type="button" className="btn-secondary px-3 py-1.5 text-sm" disabled={baru.type.trim().length < 2} onClick={tambah}>
              Tambah
            </button>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-y border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2 pl-5 pr-2">Type</th>
                <th className="px-2">D</th>
                <th className="px-2 text-right">QTY/M/c Kakei</th>
                <th className="px-2 text-right">QTY/M/c Jiki</th>
                <th className="px-2 text-right">Plan Kakei (pcs)</th>
                <th className="px-2 text-right">Plan Jiki (pcs)</th>
                <th className="py-2 pl-2 pr-5 text-center">Aktif</th>
              </tr>
            </thead>
            <tbody>
              {types.map((ty) => {
                const x = t[ty.id];
                const set = (p: Partial<typeof x>) => setT((o) => ({ ...o, [ty.id]: { ...o[ty.id], ...p } }));
                return (
                  <tr key={ty.id} className={`border-b border-slate-50 ${x.aktif ? "" : "opacity-50"}`}>
                    <td className="whitespace-nowrap py-1.5 pl-5 pr-2 font-medium text-slate-800">{ty.type}</td>
                    <td className="px-2 text-slate-500">{ty.d}</td>
                    {(["qk", "qj", "pk", "pj"] as const).map((f) => (
                      <td key={f} className="px-2 py-1">
                        <input inputMode="numeric" className={`${inp} ${(f === "qk" || f === "qj") && !x[f] ? "border-rose-200 bg-rose-50/60" : ""}`} value={x[f]} onChange={(e) => set({ [f]: fmtDigits(e.target.value) })} />
                      </td>
                    ))}
                    <td className="py-1 pl-2 pr-5 text-center">
                      <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={x.aktif} onChange={(e) => set({ aktif: e.target.checked })} />
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-slate-50/60 font-semibold">
                <td className="py-2 pl-5" colSpan={4}>
                  Total plan per type
                </td>
                <td className="px-2 text-right tabular-nums">{n0(totPlanType("kakei"))}</td>
                <td className="px-2 text-right tabular-nums">{n0(totPlanType("jiki"))}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-[var(--sb-w)]">
        <div className="mx-auto flex max-w-[1240px] items-center gap-3">
          <div className="min-w-0 flex-1 text-sm">{msg ? <span className={msg.ok ? "text-emerald-700" : "text-rose-700"}>{msg.t}</span> : <span className="text-slate-500">Perubahan plan tercatat di riwayat (siapa dan kapan).</span>}</div>
          <button type="button" disabled={busy || !berubah} onClick={simpan} className="btn-primary min-w-[120px] disabled:opacity-50">
            {busy ? "Menyimpan…" : berubah ? "Simpan" : "Tersimpan"}
          </button>
        </div>
      </div>
    </div>
  );
}
