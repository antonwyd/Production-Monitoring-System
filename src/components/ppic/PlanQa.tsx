"use client";
import { useMemo, useState } from "react";
import {
  ALASAN_EKSEKUSI,
  batasPlanAwal,
  gabungAlasan,
  labelTanggal,
  pecahAlasan,
} from "@/lib/planLapis";
import { fmtDigits, n0, parseId } from "@/components/press/ui";

type Sec = { key: string; name: string; unit: string; categories: string };
type Plan = {
  month: string;
  section: string;
  production: number;
  workDays: number[];
  hoursNormal: number;
  units: number;
  productivity: number;
  note: string;
  by: string;
  updated: string;
};
type Eks = {
  tanggal: string;
  section: string;
  plan_pcs: number;
  alasan: string;
};
type Sel = { pcs: string; kat: string; cat: string };

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const daysOf = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  const n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return Array.from(
    { length: n },
    (_, i) => `${m}-${String(i + 1).padStart(2, "0")}`,
  );
};
const show = (v: number | undefined) =>
  v ? v.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "";
const dec = (x: string) => x.replace(/[^\d,]/g, "");
const num = (s: string) => parseId(s) ?? 0;

/**
 * PPIC > Plan QA: per section Plan Awal (tab Sheet "Plan Bulanan", ikut ke Production Report & Excel)
 * dan Eksekusi Plan per hari (wajib alasan).
 */
export default function PlanQa({
  bulan,
  sections,
  plans,
  prev,
  eksekusi,
  defaultDays,
  normalMin,
  today,
  terkunci,
  canEdit,
  isAdmin,
  awal: awalSection,
}: {
  bulan: string;
  sections: Sec[];
  plans: Plan[];
  prev: Plan[];
  eksekusi: Eks[];
  defaultDays: number[];
  normalMin: number;
  today: string;
  terkunci: boolean;
  canEdit: boolean;
  isAdmin: boolean;
  awal?: string;
}) {
  const [aktif, setAktif] = useState(
    sections.some((s) => s.key === awalSection)
      ? awalSection!
      : sections[0].key,
  );
  const days = useMemo(() => daysOf(bulan), [bulan]);
  const planOf = (k: string) => plans.find((p) => p.section === k) ?? null;
  const eksOf = (k: string) => eksekusi.filter((e) => e.section === k);
  const harianAwal = (p: Plan | null, d: string) =>
    p && p.workDays.length && p.workDays.includes(Number(d.slice(8)))
      ? p.production / p.workDays.length
      : 0;
  const totalEks = (k: string) => {
    const p = planOf(k);
    const m = new Map(eksOf(k).map((e) => [e.tanggal, e.plan_pcs]));
    return days.reduce((a, d) => a + (m.get(d) ?? harianAwal(p, d)), 0);
  };
  const sec = sections.find((s) => s.key === aktif)!;
  const siap = sections.filter((s) => planOf(s.key)).length;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5 [&>*]:min-w-0">
      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className={`rounded-2xl p-4 shadow-sm ring-1 ${terkunci ? "bg-amber-50 ring-amber-200" : "bg-sky-50 ring-sky-200"}`}
        >
          <div
            className={`text-[11px] font-bold uppercase tracking-wider ${terkunci ? "text-amber-700" : "text-sky-700"}`}
          >
            Plan Awal
          </div>
          <div className="mt-1 text-lg font-bold text-slate-900">
            {terkunci ? "Terkunci" : "Masih terbuka"}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            {terkunci
              ? `Sejak ${labelTanggal(batasPlanAwal(bulan))}.`
              : `Bisa diubah sampai ${labelTanggal(batasPlanAwal(bulan))}.`}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Section dengan plan
          </div>
          <div
            className={`mt-1 text-2xl font-bold tabular-nums ${siap < sections.length ? "text-amber-700" : "text-emerald-700"}`}
          >
            {siap}{" "}
            <span className="text-sm font-semibold text-slate-400">
              / {sections.length}
            </span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {siap < sections.length
              ? "masih ada section tanpa plan"
              : "semua section sudah ada plan"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {sections.map((s) => {
          const p = planOf(s.key);
          const ubah = eksOf(s.key).length;
          const on = s.key === aktif;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setAktif(s.key)}
              className={`min-w-0 rounded-2xl px-3 py-3 text-left ring-1 transition ${on ? "bg-slate-900 text-white shadow-lg ring-slate-900" : "bg-white text-slate-800 shadow-sm ring-slate-200 hover:ring-slate-400"}`}
            >
              <div className="text-sm font-bold">{s.name}</div>
              <div
                className={`mt-0.5 text-xs tabular-nums ${on ? "text-slate-300" : "text-slate-500"}`}
              >
                {p ? `${n0(p.production)} pcs` : "belum ada plan"}
              </div>
              <div className="mt-1.5 flex gap-1">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${p ? (on ? "bg-emerald-400/20 text-emerald-200" : "bg-emerald-50 text-emerald-700") : on ? "bg-rose-400/20 text-rose-200" : "bg-rose-50 text-rose-700"}`}
                >
                  {p ? "Plan Awal ✓" : "Belum"}
                </span>
                {ubah > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${on ? "bg-amber-400/20 text-amber-200" : "bg-amber-50 text-amber-700"}`}
                  >
                    {ubah} hari diubah
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <SectionAwal
        key={`awal-${aktif}`}
        bulan={bulan}
        sec={sec}
        current={planOf(aktif)}
        previous={prev.find((p) => p.section === aktif) ?? null}
        defaultDays={defaultDays}
        normalMin={normalMin}
        canEdit={canEdit}
        kunci={terkunci && !isAdmin && !!planOf(aktif)}
        totalEks={totalEks(aktif)}
      />
      {planOf(aktif) ? (
        <SectionEksekusi
          key={`eks-${aktif}`}
          bulan={bulan}
          sec={sec}
          plan={planOf(aktif)!}
          eksekusi={eksOf(aktif)}
          days={days}
          today={today}
          canEdit={canEdit}
          isAdmin={isAdmin}
        />
      ) : (
        <div className="rounded-2xl bg-white p-5 text-sm text-slate-500 shadow-sm ring-1 ring-slate-200/70">
          Eksekusi Plan per hari muncul setelah Plan Awal {sec.name} disimpan.
        </div>
      )}
    </div>
  );
}

function SectionAwal({
  bulan,
  sec,
  current,
  previous,
  defaultDays,
  normalMin,
  canEdit,
  kunci,
  totalEks,
}: {
  bulan: string;
  sec: Sec;
  current: Plan | null;
  previous: Plan | null;
  defaultDays: number[];
  normalMin: number;
  canEdit: boolean;
  kunci: boolean;
  totalEks: number;
}) {
  const base = current ?? previous;
  const init = useMemo(
    () => ({
      production: current ? fmtDigits(String(current.production)) : "",
      units: show(base?.units),
      productivity: show(base?.productivity),
      hours: show(current?.hoursNormal),
      note: current?.note ?? "",
      work: (current?.workDays.length ? current.workDays : defaultDays).join(
        ",",
      ),
    }),
    [current, base, defaultDays],
  );
  const [f, setF] = useState(init);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const work = useMemo(
    () => new Set(f.work.split(",").filter(Boolean).map(Number)),
    [f.work],
  );
  const n = work.size;
  const prod = num(f.production);
  const hoursDefault = Math.round(((n * normalMin) / 60) * 10) / 10;
  const hoursNormal = num(f.hours) || hoursDefault;
  const required =
    num(f.productivity) > 0 && num(f.units) > 0
      ? prod / (num(f.productivity) * num(f.units))
      : null;
  const ot =
    required == null ? null : Math.round((required - hoursNormal) * 10) / 10;
  const berubah = JSON.stringify(f) !== JSON.stringify(init);
  const dis = !canEdit;
  const disK = !canEdit || kunci;
  const first = new Date(`${bulan}-01T00:00:00Z`).getUTCDay();
  const nDays = daysOf(bulan).length;
  const toggle = (d: number) =>
    setF((x) => {
      const s = new Set(x.work.split(",").filter(Boolean).map(Number));
      if (s.has(d)) s.delete(d);
      else s.add(d);
      return { ...x, work: [...s].sort((a, b) => a - b).join(",") };
    });

  async function simpan() {
    setMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ppic/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: bulan,
          section: sec.key,
          production: prod,
          units: num(f.units),
          productivity: num(f.productivity),
          hoursNormal: num(f.hours),
          workDays: [...work],
          note: f.note,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({ ok: true, t: "Plan Awal tersimpan." });
      setTimeout(() => location.reload(), 800);
    } catch (e) {
      setMsg({
        ok: false,
        t: e instanceof Error ? e.message : "Gagal menyimpan.",
      });
    } finally {
      setBusy(false);
    }
  }

  const inp =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-right tabular-nums outline-none transition focus:border-brand-600 focus:ring-4 focus:ring-brand-100 disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-500";
  const lbl = "mb-1 block text-xs font-semibold text-slate-500";
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <span className="h-5 w-1.5 rounded-full bg-brand-600" />
            Plan Awal · {sec.name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {sec.categories}
            {current
              ? ` · terakhir diisi ${current.by} ${current.updated}`
              : previous
                ? " · belum diisi, member & productivity diambil dari bulan lalu"
                : " · belum diisi"}
          </p>
        </div>
        {kunci && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            🔒 Plan & hari kerja terkunci
          </span>
        )}
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="col-span-2">
            <span className={lbl}>Plan produksi (pcs / bulan)</span>
            <input
              className={`${inp} text-lg font-bold`}
              inputMode="numeric"
              disabled={disK}
              value={f.production}
              onChange={(e) =>
                setF({ ...f, production: fmtDigits(e.target.value) })
              }
              placeholder="mis. 31.778.200"
            />
          </label>
          <label>
            <span className={lbl}>{sec.unit}</span>
            <input
              className={inp}
              inputMode="numeric"
              disabled={dis}
              value={f.units}
              onChange={(e) => setF({ ...f, units: dec(e.target.value) })}
            />
          </label>
          <label>
            <span className={lbl}>Productivity (pcs/jam)</span>
            <input
              className={inp}
              inputMode="decimal"
              disabled={dis}
              value={f.productivity}
              onChange={(e) =>
                setF({ ...f, productivity: dec(e.target.value) })
              }
            />
          </label>
          <label className="col-span-2">
            <span className={lbl}>
              Time Normal (jam / {sec.unit.toLowerCase()})
            </span>
            <input
              className={inp}
              inputMode="decimal"
              disabled={dis}
              value={f.hours}
              onChange={(e) => setF({ ...f, hours: dec(e.target.value) })}
              placeholder={`otomatis ${show(hoursDefault)}`}
            />
          </label>
          <label className="col-span-2">
            <span className={lbl}>Catatan (tampil di Notes laporan)</span>
            <input
              className={`${inp} text-left`}
              disabled={dis}
              value={f.note}
              onChange={(e) => setF({ ...f, note: e.target.value })}
              placeholder="opsional"
            />
          </label>
          <dl className="col-span-2 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm sm:col-span-4 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-500">Plan harian</dt>
              <dd className="font-bold tabular-nums">
                {n ? n0(prod / n) : "-"} pcs
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Hari kerja</dt>
              <dd className="font-bold tabular-nums">{n} hari</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Time Required</dt>
              <dd className="font-bold tabular-nums">
                {required == null
                  ? "-"
                  : `${show(Math.round(required * 10) / 10)} jam`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Need OT</dt>
              <dd
                className={`font-bold tabular-nums ${ot != null && ot > 0 ? "text-rose-700" : ""}`}
              >
                {ot == null ? "-" : `${show(ot) || "0"} jam`}
              </dd>
            </div>
          </dl>
          {current && Math.round(totalEks) !== current.production && (
            <div className="col-span-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 sm:col-span-4">
              Setelah Eksekusi Plan:{" "}
              <b className="tabular-nums">{n0(totalEks)}</b> pcs (
              {totalEks - current.production > 0 ? "+" : ""}
              {n0(totalEks - current.production)} dari Plan Awal).
            </div>
          )}
        </div>
        <div>
          <span className={lbl}>Hari kerja · klik untuk libur / masuk</span>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {HARI.map((h) => (
              <span key={h} className="py-1 font-semibold text-slate-400">
                {h}
              </span>
            ))}
            {Array.from({ length: first }, (_, i) => (
              <span key={`x${i}`} />
            ))}
            {Array.from({ length: nDays }, (_, i) => i + 1).map((d) => (
              <button
                key={d}
                type="button"
                disabled={disK}
                onClick={() => toggle(d)}
                aria-pressed={work.has(d)}
                className={`h-9 rounded-lg text-sm font-semibold ring-1 transition disabled:cursor-default ${work.has(d) ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-rose-600 ring-slate-200"} ${disK ? "opacity-70" : "hover:ring-slate-400"}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={simpan}
            disabled={busy || !berubah || !prod || !n}
            className="btn-primary disabled:opacity-40"
          >
            {busy
              ? "Menyimpan..."
              : current
                ? "Simpan Plan Awal"
                : "Simpan Plan Awal (baru)"}
          </button>
          {msg ? (
            <span
              className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}
            >
              {msg.t}
            </span>
          ) : (
            <span className="text-xs text-slate-400">
              {kunci
                ? "Member, productivity, time normal dan catatan masih bisa diubah."
                : "Tersimpan ke laporan QA (Production Report & Excel bulanan)."}
            </span>
          )}
        </div>
      )}
    </section>
  );
}

function SectionEksekusi({
  bulan,
  sec,
  plan,
  eksekusi,
  days,
  today,
  canEdit,
  isAdmin,
}: {
  bulan: string;
  sec: Sec;
  plan: Plan;
  eksekusi: Eks[];
  days: string[];
  today: string;
  canEdit: boolean;
  isAdmin: boolean;
}) {
  const init = useMemo(() => {
    const m: Record<string, Sel> = {};
    for (const e of eksekusi) {
      const a = pecahAlasan(e.alasan);
      m[e.tanggal] = {
        pcs: fmtDigits(String(e.plan_pcs)),
        kat: a.k ?? "Lainnya",
        cat: a.k ? a.catatan : e.alasan,
      };
    }
    return m;
  }, [eksekusi]);
  const [val, setVal] = useState(init);
  const [semua, setSemua] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const awal = (d: string) =>
    plan.workDays.includes(Number(d.slice(8)))
      ? plan.production / plan.workDays.length
      : 0;
  const sama = (x: number, y: number) => Math.round(x) === Math.round(y);
  const nilai = (d: string) => {
    const v = val[d];
    return v && v.pcs.trim() !== "" ? num(v.pcs) : awal(d);
  };
  const kunci = (d: string) => !canEdit || (!isAdmin && d <= today);
  const ubah = (d: string, p: Partial<Sel>) =>
    setVal((x) => ({
      ...x,
      [d]: { ...(x[d] ?? { pcs: "", kat: "", cat: "" }), ...p },
    }));
  const kembali = (d: string) =>
    setVal((x) => {
      const y = { ...x };
      delete y[d];
      return y;
    });
  const key = (v?: Sel) =>
    v && v.pcs.trim() !== ""
      ? JSON.stringify([num(v.pcs), v.kat, v.cat.trim()])
      : "";
  const berubahKeys = [
    ...new Set([...Object.keys(init), ...Object.keys(val)]),
  ].filter((d) => key(init[d]) !== key(val[d]));
  const totA = days.reduce((a, d) => a + awal(d), 0);
  const totE = days.reduce((a, d) => a + nilai(d), 0);
  const hariUbah = days.filter((d) => !sama(nilai(d), awal(d))).length;
  const tampil = days.filter((d) => semua || awal(d) > 0 || nilai(d) > 0);
  const besok = days.find((d) => !kunci(d));

  async function simpan() {
    setMsg(null);
    const items = berubahKeys.map((d) => {
      const v = val[d];
      const p = v && v.pcs.trim() !== "" ? num(v.pcs) : null;
      const pcs = p == null || sama(p, awal(d)) ? null : p;
      return {
        tanggal: d,
        plan_pcs: pcs,
        alasan: pcs == null ? null : gabungAlasan(v.kat, v.cat),
      };
    });
    const tanpa = items.find((i) => i.plan_pcs != null && !val[i.tanggal]?.kat);
    if (tanpa)
      return setMsg({
        ok: false,
        t: `Tanggal ${Number(tanpa.tanggal.slice(8))}: pilih alasan perubahan.`,
      });
    setBusy(true);
    try {
      const res = await fetch("/api/ppic/qa/eksekusi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bulan, section: sec.key, items }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Gagal menyimpan.");
      setMsg({
        ok: true,
        t: `Eksekusi Plan tersimpan (${items.length} perubahan).`,
      });
      setTimeout(() => location.reload(), 800);
    } catch (e) {
      setMsg({
        ok: false,
        t: e instanceof Error ? e.message : "Gagal menyimpan.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <span className="h-5 w-1.5 rounded-full bg-amber-500" />
            Eksekusi Plan harian · {sec.name}
          </h2>
          <p className="mt-0.5 max-w-3xl text-sm text-slate-500">
            Kalau plan suatu hari berubah, isi angka baru dan alasannya. Kosong
            = ikut Plan Awal. Tanggal yang sudah lewat dan hari ini terkunci.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <input
            type="checkbox"
            checked={semua}
            onChange={(e) => setSemua(e.target.checked)}
            className="rounded border-slate-300 text-brand-600 focus:ring-brand-600"
          />
          Tampilkan hari libur
        </label>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kartu l="Plan Awal sebulan" v={`${n0(totA)}`} s="pcs" />
        <Kartu
          l="Eksekusi sebulan"
          v={`${n0(totE)}`}
          s="pcs"
          tone={sama(totE, totA) ? undefined : totE < totA ? "amber" : "sky"}
          sub={
            sama(totE, totA)
              ? "sama dengan Plan Awal"
              : `${totE - totA > 0 ? "+" : ""}${n0(totE - totA)} pcs`
          }
        />
        <Kartu
          l="Hari diubah"
          v={`${hariUbah}`}
          s="hari"
          tone={hariUbah ? "amber" : undefined}
        />
        <Kartu
          l="Bisa diubah"
          v={
            !canEdit
              ? "Lihat saja"
              : isAdmin
                ? "Semua"
                : besok
                  ? labelTanggal(besok)
                  : "-"
          }
          s=""
          sub={
            !canEdit
              ? "hanya PPIC"
              : isAdmin
                ? "admin boleh koreksi"
                : "mulai tanggal ini"
          }
        />
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="border-b border-slate-200 py-2.5 pl-4 pr-2">
                  Tanggal
                </th>
                <th className="border-b border-slate-200 px-2 py-2.5 text-right">
                  Plan Awal
                </th>
                <th className="border-b border-slate-200 px-2 py-2.5">
                  Eksekusi (pcs)
                </th>
                <th className="border-b border-slate-200 px-2 py-2.5">
                  Alasan perubahan
                </th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((d) => {
                const k = kunci(d);
                const w = dow(d);
                const a = awal(d);
                const nv = nilai(d);
                const beda = !sama(nv, a);
                const v = val[d];
                return (
                  <tr
                    key={d}
                    className={
                      beda ? "bg-amber-50/60" : k ? "bg-slate-50/70" : ""
                    }
                  >
                    <td className="whitespace-nowrap border-b border-slate-100 py-2 pl-4 pr-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-8 text-[11px] font-semibold uppercase ${w === 0 ? "text-rose-500" : w === 6 ? "text-slate-400" : "text-slate-500"}`}
                        >
                          {HARI[w]}
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${k ? "text-slate-400" : "text-slate-900"}`}
                        >
                          {Number(d.slice(8))}
                        </span>
                        {a === 0 && (
                          <span className="rounded bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-500">
                            libur
                          </span>
                        )}
                        {k && canEdit && (
                          <span className="text-xs text-slate-300">🔒</span>
                        )}
                      </div>
                    </td>
                    <td className="border-b border-slate-100 px-2 py-2 text-right tabular-nums text-slate-500">
                      {n0(a)}
                    </td>
                    <td className="border-b border-slate-100 px-2 py-1.5">
                      {k ? (
                        <span
                          className={`tabular-nums ${beda ? "font-bold text-amber-800" : "text-slate-500"}`}
                        >
                          {n0(nv)}
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            inputMode="numeric"
                            value={v?.pcs ?? ""}
                            placeholder={n0(a)}
                            onChange={(e) =>
                              ubah(d, { pcs: fmtDigits(e.target.value) })
                            }
                            aria-label={`Eksekusi tanggal ${Number(d.slice(8))}`}
                            className={`w-36 rounded-lg border px-2.5 py-1.5 text-right tabular-nums outline-none transition focus:border-brand-600 focus:ring-4 focus:ring-brand-100 ${beda ? "border-amber-300 bg-amber-50 font-bold text-amber-900" : "border-slate-200 bg-white text-slate-800 placeholder:text-slate-300"}`}
                          />
                          {beda && (
                            <span className="whitespace-nowrap text-xs tabular-nums text-amber-700">
                              {nv - a > 0 ? "+" : ""}
                              {n0(nv - a)}
                              <button
                                type="button"
                                title="Kembali ke Plan Awal"
                                onClick={() => kembali(d)}
                                className="ml-1.5 rounded px-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              >
                                ↺
                              </button>
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="border-b border-slate-100 px-2 py-1.5">
                      {!beda ? (
                        <span className="text-xs text-slate-300">-</span>
                      ) : k ? (
                        <span className="text-xs text-slate-600">
                          {v?.kat && (
                            <b className="mr-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">
                              {v.kat}
                            </b>
                          )}
                          {v?.cat}
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ALASAN_EKSEKUSI.map((x) => (
                            <button
                              key={x.k}
                              type="button"
                              title={x.ket}
                              onClick={() =>
                                ubah(d, { kat: v?.kat === x.k ? "" : x.k })
                              }
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 transition ${v?.kat === x.k ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-400"}`}
                            >
                              {x.k}
                            </button>
                          ))}
                          <input
                            value={v?.cat ?? ""}
                            onChange={(e) => ubah(d, { cat: e.target.value })}
                            placeholder="catatan"
                            className="min-w-[140px] flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {canEdit && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-xl">
          <div className="leading-tight">
            <div className="font-semibold">
              {berubahKeys.length
                ? `${berubahKeys.length} perubahan belum disimpan`
                : "Tidak ada perubahan"}
            </div>
            <div className="text-xs text-slate-400">
              Setiap hari yang diubah wajib punya alasan.
            </div>
          </div>
          {msg && (
            <span className={msg.ok ? "text-emerald-300" : "text-rose-300"}>
              {msg.t}
            </span>
          )}
          <button
            disabled={busy || !berubahKeys.length}
            onClick={simpan}
            className="ml-auto rounded-xl bg-brand-600 px-5 py-2 font-semibold hover:bg-brand-700 disabled:opacity-40"
          >
            {busy ? "Menyimpan..." : "Simpan Eksekusi Plan"}
          </button>
        </div>
      )}
    </section>
  );
}

function Kartu({
  l,
  v,
  s,
  sub,
  tone,
}: {
  l: string;
  v: string;
  s: string;
  sub?: string;
  tone?: "amber" | "sky";
}) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {l}
      </div>
      <div
        className={`mt-1 text-2xl font-bold tabular-nums ${tone === "amber" ? "text-amber-700" : tone === "sky" ? "text-sky-700" : "text-slate-900"}`}
      >
        {v}{" "}
        {s && <span className="text-sm font-semibold text-slate-400">{s}</span>}
      </div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}
