"use client";
import { useState } from "react";
import type {
  BarisManpower,
  LaporanManpower,
  Nilai,
} from "@/lib/ppic/manpower";

export type IsianBaris = {
  k: string;
  nama: string;
  modul: boolean;
  nilai: Record<string, string>;
  otomatis: Record<string, string>;
};

const f0 = (v: number | null | undefined) =>
  v == null ? "–" : Math.round(v).toLocaleString("id-ID");
const fj = (v: number | null | undefined) =>
  v == null ? "–" : `${Math.round(v).toLocaleString("id-ID")} H`;
const fp = (v: number | null | undefined) =>
  v == null ? "–" : `${Math.round(v * 100)}%`;
const warna = (v: number | null) =>
  v == null
    ? "text-slate-400"
    : v >= 1
      ? "text-emerald-700"
      : v >= 0.9
        ? "text-amber-600"
        : "text-rose-700";
const asal = (n: Nilai) =>
  n.asal === "rumus"
    ? "italic text-slate-500"
    : n.asal === "input"
      ? "text-sky-800"
      : "";

const TH =
  "border-b border-slate-200 px-2 py-1.5 text-right text-[10.5px] font-semibold uppercase tracking-wide text-slate-500 print:px-1 print:text-[8px]";
const TD = "px-2 py-1.5 text-right tabular-nums print:px-1 print:py-0.5";

function Sel({
  children,
  cls = "",
}: {
  children: React.ReactNode;
  cls?: string;
}) {
  return <td className={`${TD} ${cls}`}>{children}</td>;
}

export default function ManpowerLaporan({
  L,
  bulan,
  canEdit,
  isian,
}: {
  L: LaporanManpower;
  bulan: string;
  canEdit: boolean;
  isian: IsianBaris[];
}) {
  const [ubah, setUbah] = useState(false);
  const t = L.total;
  return (
    <div>
      {canEdit && (
        <div className="no-print mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            Angka <span className="text-sky-800">biru</span> = isian PPIC,{" "}
            <span className="italic">miring</span> = rumus (jam normal =
            operator × {L.hariKerja} hari kerja × 8 jam; lembur plan = plan pcs
            ÷ pcs/jam actual bulan lalu − jam normal), hitam = otomatis dari
            data section.
          </p>
          <button
            type="button"
            onClick={() => setUbah((v) => !v)}
            className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
          >
            {ubah ? "Tutup isian" : "Isi operator & jam"}
          </button>
        </div>
      )}
      {ubah && (
        <FormIsian bulan={bulan} isian={isian} hariKerja={L.hariKerja} />
      )}
      <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200 print:overflow-visible">
        <table className="w-full min-w-[1500px] text-xs print:min-w-0 print:text-[8px]">
          <thead className="bg-slate-50">
            <tr>
              <th rowSpan={2} className={`${TH} text-left`}>
                Section
              </th>
              <th
                colSpan={9}
                className="border-b border-l border-slate-200 bg-slate-100 px-2 py-1 text-center text-[11px] font-bold text-slate-700"
              >
                Plan
              </th>
              <th
                colSpan={13}
                className="border-b border-l border-slate-200 bg-brand-50 px-2 py-1 text-center text-[11px] font-bold text-brand-800"
              >
                Actual
              </th>
            </tr>
            <tr>
              {[
                "MC",
                "Operator",
                "Produksi (pcs)",
                "Jam normal",
                "Normal / org",
                "Lembur",
                "Total jam",
                "Total / org",
                "Pcs / jam",
              ].map((h, i) => (
                <th
                  key={`p${h}`}
                  className={`${TH} ${i === 0 ? "border-l" : ""}`}
                >
                  {h}
                </th>
              ))}
              {[
                "MC",
                "Operator",
                "Produksi (pcs)",
                "% plan bulan",
                "Gap (pcs)",
                "Jam normal",
                "Normal / org",
                "Lembur",
                "Total jam",
                "% jam plan",
                "Total / org",
                "Pcs / jam",
                "vs plan",
              ].map((h, i) => (
                <th
                  key={`a${h}`}
                  className={`${TH} ${i === 0 ? "border-l" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {L.rows.map((r: BarisManpower) => (
              <tr key={r.k} className="hover:bg-slate-50/60">
                <td className="px-2 py-1.5 text-left font-semibold text-slate-800 print:px-1">
                  {r.nama}
                  {r.catatan && (
                    <div className="text-[10px] font-normal text-slate-500">
                      {r.catatan}
                    </div>
                  )}
                </td>
                <Sel cls={`border-l border-slate-100 ${asal(r.plan.mc)}`}>
                  {f0(r.plan.mc.v)}
                </Sel>
                <Sel cls={asal(r.plan.operator)}>{f0(r.plan.operator.v)}</Sel>
                <Sel cls="font-semibold">{f0(r.plan.pcs.v)}</Sel>
                <Sel cls={asal(r.plan.jamNormal)}>{fj(r.plan.jamNormal.v)}</Sel>
                <Sel>
                  {fj(
                    r.plan.operator.v
                      ? (r.plan.jamNormal.v ?? 0) / r.plan.operator.v
                      : null,
                  )}
                </Sel>
                <Sel cls={asal(r.plan.jamOt)}>{fj(r.plan.jamOt.v)}</Sel>
                <Sel>{fj(r.plan.jamTotal)}</Sel>
                <Sel>{fj(r.plan.jamPerOrang)}</Sel>
                <Sel cls="font-semibold">{f0(r.plan.produktivitas)}</Sel>
                <Sel cls={`border-l border-slate-100 ${asal(r.act.mc)}`}>
                  {f0(r.act.mc.v)}
                </Sel>
                <Sel cls={asal(r.act.operator)}>{f0(r.act.operator.v)}</Sel>
                <Sel cls={`font-semibold ${asal(r.act.pcs)}`}>
                  {f0(r.act.pcs.v)}
                </Sel>
                <Sel cls={`font-bold ${warna(r.act.ach)}`}>{fp(r.act.ach)}</Sel>
                <Sel
                  cls={
                    r.act.gap != null && r.act.gap < 0
                      ? "text-rose-700"
                      : "text-slate-600"
                  }
                >
                  {r.act.gap == null
                    ? "–"
                    : `${r.act.gap > 0 ? "+" : ""}${f0(r.act.gap)}`}
                </Sel>
                <Sel cls={asal(r.act.jamNormal)}>{fj(r.act.jamNormal.v)}</Sel>
                <Sel>
                  {fj(
                    r.act.operator.v
                      ? (r.act.jamNormal.v ?? 0) / r.act.operator.v
                      : null,
                  )}
                </Sel>
                <Sel cls={asal(r.act.jamOt)}>{fj(r.act.jamOt.v)}</Sel>
                <Sel>{fj(r.act.jamTotal)}</Sel>
                <Sel>{fp(r.act.pakaiJam)}</Sel>
                <Sel>{fj(r.act.jamPerOrang)}</Sel>
                <Sel cls="font-semibold">{f0(r.act.produktivitas)}</Sel>
                <Sel cls={`font-semibold ${warna(r.act.produktivitasVsPlan)}`}>
                  {fp(r.act.produktivitasVsPlan)}
                </Sel>
              </tr>
            ))}
            {!L.rows.length && (
              <tr>
                <td colSpan={23} className="py-8 text-center text-slate-400">
                  Belum ada Monthly Production Plan atau data bulan ini.
                </td>
              </tr>
            )}
          </tbody>
          {L.rows.length > 0 && (
            <tfoot className="bg-slate-50 font-semibold">
              <tr>
                <td className="px-2 py-1.5 text-left">Total</td>
                <Sel cls="border-l border-slate-100">{f0(t.planMc)}</Sel>
                <Sel>{f0(t.planOperator)}</Sel>
                <Sel cls="text-slate-400">·</Sel>
                <Sel>{fj(t.planJamNormal)}</Sel>
                <Sel>–</Sel>
                <Sel>{fj(t.planJamOt)}</Sel>
                <Sel>{fj(t.planJamTotal)}</Sel>
                <Sel>–</Sel>
                <Sel cls="text-slate-400">·</Sel>
                <Sel cls="border-l border-slate-100">{f0(t.actMc)}</Sel>
                <Sel>{f0(t.actOperator)}</Sel>
                <Sel cls="text-slate-400">·</Sel>
                <Sel cls="text-slate-400">·</Sel>
                <Sel cls="text-slate-400">·</Sel>
                <Sel>{fj(t.actJamNormal)}</Sel>
                <Sel>–</Sel>
                <Sel>{fj(t.actJamOt)}</Sel>
                <Sel>{fj(t.actJamTotal)}</Sel>
                <Sel>
                  {fp(
                    t.planJamTotal && t.actJamTotal != null
                      ? t.actJamTotal / t.planJamTotal
                      : null,
                  )}
                </Sel>
                <Sel>–</Sel>
                <Sel cls="text-slate-400">·</Sel>
                <Sel cls="text-slate-400">·</Sel>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

const KOL: { k: string; l: string; act?: boolean; pcs?: boolean }[] = [
  { k: "plan_mc", l: "Plan MC" },
  { k: "plan_operator", l: "Plan operator" },
  { k: "plan_jam_normal", l: "Plan jam normal" },
  { k: "plan_jam_ot", l: "Plan lembur" },
  { k: "act_mc", l: "Act MC", act: true },
  { k: "act_operator", l: "Act operator", act: true },
  { k: "act_jam_normal", l: "Act jam normal", act: true },
  { k: "act_jam_ot", l: "Act lembur", act: true },
  { k: "act_pcs", l: "Act pcs", act: true, pcs: true },
];

function FormIsian({
  bulan,
  isian,
  hariKerja,
}: {
  bulan: string;
  isian: IsianBaris[];
  hariKerja: number;
}) {
  const [data, setData] = useState(isian.map((r) => ({ ...r.nilai })));
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);
  const awal = isian.map((r) => JSON.stringify(r.nilai));
  const berubah = data.map((d, i) => JSON.stringify(d) !== awal[i]);
  const n = berubah.filter(Boolean).length;
  const set = (i: number, k: string, v: string) =>
    setData((d) => d.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const simpan = async () => {
    setBusy(true);
    setPesan(null);
    try {
      const rows = isian
        .map((r, i) => ({ baris: r.k, ...data[i] }))
        .filter((_, i) => berubah[i]);
      const res = await fetch("/api/ppic/manpower", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bulan, rows }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Gagal menyimpan.");
      setPesan({ ok: true, t: `${j.baris} section tersimpan. Memuat ulang…` });
      setTimeout(() => location.reload(), 700);
    } catch (e) {
      setPesan({
        ok: false,
        t: e instanceof Error ? e.message : "Gagal menyimpan.",
      });
      setBusy(false);
    }
  };
  const inp =
    "w-20 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-right text-xs tabular-nums outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50";
  return (
    <div className="no-print mb-4 rounded-xl bg-white p-3 ring-1 ring-brand-200">
      <p className="mb-2 text-xs text-slate-600">
        Kosongkan kolom untuk memakai angka otomatis (abu-abu). Jam = total jam
        orang sebulan. Plan jam normal kosong = operator × {hariKerja} hari
        kerja × 8 jam. Plan lembur kosong = plan pcs ÷ pcs/jam actual bulan lalu
        − jam normal. Act lembur kosong = dari input harian (QA: menit lembur,
        Barrel: M/c lembur ÷ M/c per jam, Press/Molding: jam OT mesin). Act pcs
        hanya untuk section yang belum punya modul input.
      </p>
      <div className="overflow-x-auto">
        <table className="text-xs">
          <thead>
            <tr className="text-[10.5px] uppercase tracking-wide text-slate-500">
              <th className="px-1 py-1 text-left">Section</th>
              {KOL.map((c) => (
                <th
                  key={c.k}
                  className={`px-1 py-1 text-right ${c.act ? "bg-brand-50" : ""}`}
                >
                  {c.l}
                </th>
              ))}
              <th className="px-1 py-1 text-left">Catatan</th>
            </tr>
          </thead>
          <tbody>
            {isian.map((r, i) => (
              <tr key={r.k} className={berubah[i] ? "bg-amber-50" : ""}>
                <td className="whitespace-nowrap px-1 py-0.5 font-semibold text-slate-700">
                  {r.nama}
                </td>
                {KOL.map((c) => (
                  <td key={c.k} className="px-1 py-0.5">
                    <input
                      inputMode="decimal"
                      aria-label={`${r.nama} ${c.l}`}
                      className={inp}
                      disabled={busy || (c.pcs && r.modul)}
                      title={
                        c.pcs && r.modul
                          ? "Otomatis dari input harian section"
                          : undefined
                      }
                      placeholder={r.otomatis[c.k] ?? ""}
                      value={data[i][c.k] ?? ""}
                      onChange={(e) =>
                        set(i, c.k, e.target.value.replace(/[^\d.,]/g, ""))
                      }
                    />
                  </td>
                ))}
                <td className="px-1 py-0.5">
                  <input
                    className="w-48 rounded-md border border-slate-200 px-1.5 py-1 text-xs"
                    disabled={busy}
                    maxLength={300}
                    value={data[i].catatan ?? ""}
                    onChange={(e) => set(i, "catatan", e.target.value)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={simpan}
          disabled={busy || !n}
          title={!n ? "Belum ada yang diubah" : undefined}
          className="rounded-lg bg-brand-700 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
        >
          {busy ? "Menyimpan…" : `Simpan${n ? ` (${n})` : ""}`}
        </button>
        {pesan && (
          <span
            className={`text-xs ${pesan.ok ? "text-emerald-700" : "text-rose-700"}`}
          >
            {pesan.t}
          </span>
        )}
      </div>
    </div>
  );
}
