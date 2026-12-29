import Link from "next/link";
import AppShell from "@/components/AppShell";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { PpicHeader } from "@/components/ppic/ui";
import { requirePageRole } from "@/lib/auth";
import { formatDateTimeId, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan as planPress } from "@/lib/press/data";
import { dataPlan as planBarel } from "@/lib/barel/data";
import { dataPlan as planMolding } from "@/lib/molding/data";
import { bolehEditPlan } from "@/lib/ppic";
import { lihatMolding, lihatPress } from "@/lib/features";
import { readPlans } from "@/lib/sheets/plan";
import { SECTIONS } from "@/lib/monthly";
import { bacaInduk } from "@/lib/planIndukData";
import { SECTION_INDUK, totalInduk } from "@/lib/planInduk";

export const metadata = { title: "PPIC: Ringkasan Plan" };
export const dynamic = "force-dynamic";

const n0 = (n: number) => Math.round(n).toLocaleString("id-ID");

type Status = "ok" | "belum" | "segera";
type Kartu = { k: string; nama: string; href: string | null; status: Status; utama?: string; rincian: { l: string; v: string }[]; catatan?: string };

async function kartuPress(bulan: string): Promise<Kartu> {
  const d = await planPress(bulan).catch(() => null);
  const exec = d?.uploads.at(-1);
  if (!d || !exec) return { k: "press", nama: "Press", href: `/ppic/press?bulan=${bulan}`, status: "belum", rincian: [], catatan: "Plan bulan ini belum diinput." };
  const total = d.cells.reduce((s, c) => s + (Number(c.qty) || 0), 0);
  const mc = new Set(d.cells.filter((c) => Number(c.qty) > 0).map((c) => c.mesin_id)).size;
  return {
    k: "press",
    nama: "Press",
    href: `/ppic/press?bulan=${bulan}`,
    status: "ok",
    utama: `${n0(total)} pcs`,
    rincian: [
      { l: "Versi berlaku", v: exec.revisi === 0 ? "Plan Awal" : `Eksekusi rev ${exec.revisi}` },
      { l: "Mesin dengan plan", v: `${mc} dari ${d.mesin.length}` },
      { l: "Terakhir diubah", v: `${exec.diunggah_oleh} · ${formatDateTimeId(exec.diunggah_pada)}` },
    ],
  };
}

async function kartuBarel(bulan: string): Promise<Kartu> {
  const d = await planBarel(bulan).catch(() => null);
  if (!d || !d.setting.length) return { k: "barel", nama: "Barrel", href: `/ppic/barel?bulan=${bulan}`, status: "belum", rincian: [], catatan: "Plan bulan ini belum diinput." };
  const s = (line: string) => d.setting.find((x) => x.line === line);
  const k = s("kakei");
  const j = s("jiki");
  const hk = d.kal.filter((h) => h.kerja).length;
  return {
    k: "barel",
    nama: "Barrel",
    href: `/ppic/barel?bulan=${bulan}`,
    status: "ok",
    utama: `${n0((k?.plan_pcs ?? 0) + (j?.plan_pcs ?? 0))} pcs`,
    rincian: [
      { l: "Kakeishiki", v: k ? `${n0(k.plan_pcs)} pcs · ${n0(k.plan_mc_hari)} M/c/hari` : "belum" },
      { l: "Jiki", v: j ? `${n0(j.plan_pcs)} pcs · ${n0(j.plan_mc_hari)} M/c/hari` : "belum" },
      { l: "Hari kerja", v: `${hk} hari` },
    ],
  };
}

async function kartuQa(bulan: string): Promise<Kartu> {
  const p = await readPlans([bulan]).catch(() => []);
  const isi = SECTIONS.filter((s) => p.some((x) => x.section === s.key));
  const href = `/ppic/qa?bulan=${bulan}`;
  if (!isi.length) return { k: "qa", nama: "QA", href, status: "belum", rincian: [], catatan: "Plan bulan ini belum diinput." };
  const total = p.filter((x) => x.month === bulan).reduce((a, x) => a + x.production, 0);
  const belum = SECTIONS.filter((s) => !isi.includes(s)).map((s) => s.name);
  return {
    k: "qa",
    nama: "QA",
    href,
    status: belum.length ? "belum" : "ok",
    utama: `${n0(total)} pcs`,
    rincian: [
      { l: "Section dengan plan", v: `${isi.length} dari ${SECTIONS.length}` },
      ...(belum.length ? [{ l: "Belum", v: belum.join(", ") }] : []),
    ],
  };
}

async function kartuMolding(bulan: string): Promise<Kartu> {
  const d = await planMolding(bulan).catch(() => null);
  const exec = d?.uploads.at(-1);
  if (!d || !exec) return { k: "molding", nama: "Molding", href: `/ppic/molding?bulan=${bulan}`, status: "belum", rincian: [], catatan: "Plan bulan ini belum diinput." };
  const total = d.rows.reduce((s, r) => s + Object.values(r.harian).reduce((a, b) => a + b, 0), 0);
  const type = new Set(d.rows.map((r) => r.type)).size;
  return {
    k: "molding",
    nama: "Molding",
    href: `/ppic/molding?bulan=${bulan}`,
    status: "ok",
    utama: `${n0(total)} pcs`,
    rincian: [
      { l: "Versi berlaku", v: exec.revisi === 0 ? "Plan Awal" : `Eksekusi rev ${exec.revisi}` },
      { l: "Type dengan plan", v: `${type} type · ${d.rows.length} baris` },
      { l: "Terakhir diubah", v: `${exec.diunggah_oleh} · ${formatDateTimeId(exec.diunggah_pada)}` },
    ],
  };
}

const SEGERA = (k: string, nama: string): Kartu => ({ k, nama, href: null, status: "segera", rincian: [], catatan: "Tahap berikutnya: plan diinput PPIC di sini." });

export default async function PpicPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const depan = geserBulan(bulan, 1);
  const ready = supaReady();
  const adaPress = lihatPress(session.role);
  const adaMolding = lihatMolding(session.role);
  const [press, barel, molding, qa, pressDepan, barelDepan, moldingDepan, qaDepan] = ready
    ? await Promise.all([
        adaPress ? kartuPress(bulan) : null,
        kartuBarel(bulan),
        adaMolding ? kartuMolding(bulan) : null,
        kartuQa(bulan),
        adaPress ? kartuPress(depan) : null,
        kartuBarel(depan),
        adaMolding ? kartuMolding(depan) : null,
        kartuQa(depan),
      ])
    : [null, null, null, null, null, null, null, null];
  const kartu: Kartu[] = [press, barel, molding, qa]
    .filter((x): x is Kartu => !!x)
    .concat([...(adaPress ? [] : [SEGERA("press", "Press")]), ...(adaMolding ? [] : [SEGERA("molding", "Molding")]), SEGERA("washing", "Washing")]);
  const aktif = [press, barel, molding, qa].filter((x): x is Kartu => !!x);
  const siap = aktif.filter((x) => x.status === "ok").length;
  const belumDepan = [pressDepan, barelDepan, moldingDepan, qaDepan].filter((x): x is Kartu => !!x && x.status === "belum");
  const canEdit = bolehEditPlan(session.role);
  const induk = ready ? await bacaInduk(bulan).catch(() => []) : [];

  return (
    <AppShell session={session} active="ppic">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PpicHeader
          actions={<Stepper label={namaBulan(bulan)} prev={`/ppic?bulan=${geserBulan(bulan, -1)}`} next={`/ppic?bulan=${depan}`} />}
          active="ringkasan"
          bulan={bulan}
          title="Ringkasan Plan"
          sub="Semua plan produksi diinput di sini oleh PPIC. Section produksi melihat plan yang sama di modulnya masing-masing."
        ></PpicHeader>

        {!ready ? (
          <div className="card p-6">Database produksi belum disambungkan.</div>
        ) : (
          <>
            <section className="card anim-in mb-5 flex flex-wrap items-center gap-x-8 gap-y-3 p-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Plan {namaBulan(bulan)}</div>
                <div className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
                  {siap}
                  <span className="text-lg font-medium text-slate-400"> / {aktif.length} section siap</span>
                </div>
              </div>
              <div className="h-2 min-w-40 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="anim-bar h-full rounded-full bg-emerald-500" style={{ width: `${aktif.length ? (siap / aktif.length) * 100 : 0}%` }} />
              </div>
              <div className="text-sm text-slate-600">
                {belumDepan.length ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 font-medium text-amber-800 ring-1 ring-amber-200">
                    ● Plan {namaBulan(depan)} belum ada: {belumDepan.map((x) => x.nama).join(", ")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-800 ring-1 ring-emerald-200">✓ Plan {namaBulan(depan)} sudah siap</span>
                )}
              </div>
            </section>

            <Link href={`/ppic/induk?bulan=${bulan}`} className="card lift anim-in mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
              <div className="min-w-48">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Plan Induk · FR/PPC/02</div>
                <div className="mt-0.5 text-lg font-semibold text-slate-900">{induk.length ? "Patokan total per section" : "Belum diisi bulan ini"}</div>
              </div>
              {induk.length > 0 && (
                <div className="flex min-w-0 flex-1 flex-wrap gap-x-5 gap-y-1 text-sm">
                  {SECTION_INDUK.map((s) => (
                    <span key={s.k} className="whitespace-nowrap text-slate-500">
                      {s.nama} <b className="tabular-nums text-slate-800">{n0(totalInduk(induk, s.k))}</b>
                    </span>
                  ))}
                </div>
              )}
              <span className={`ml-auto rounded-lg px-3.5 py-2 text-sm font-semibold ${induk.length ? "bg-slate-100 text-slate-700" : canEdit ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700"}`}>
                {induk.length ? "Buka & cek turunan" : canEdit ? "Tempel dari Excel" : "Lihat"} →
              </span>
            </Link>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
              {kartu.map((c) => (
                <KartuPlan key={c.k} c={c} canEdit={canEdit} />
              ))}
            </div>

            <p className="mt-6 text-sm text-slate-500">
              Hak ubah plan: <b className="text-slate-700">PPIC</b> dan <b className="text-slate-700">admin</b> (cadangan). Leader, manager dan section lain hanya bisa melihat.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}

function KartuPlan({ c, canEdit }: { c: Kartu; canEdit: boolean }) {
  const chip = c.status === "ok" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : c.status === "belum" ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-slate-100 text-slate-500 ring-slate-200";
  const label = c.status === "ok" ? "Plan siap" : c.status === "belum" ? "Belum ada plan" : "Segera";
  return (
    <section className={`card lift anim-in flex flex-col p-5 ${c.status === "segera" ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Section</div>
          <h2 className="text-lg font-semibold text-slate-900">{c.nama}</h2>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${chip}`}>{label}</span>
      </div>
      {c.utama && (
        <div className="mt-3">
          <div className="text-xs text-slate-500">Total plan bulan ini</div>
          <div className="text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{c.utama}</div>
        </div>
      )}
      {c.rincian.length > 0 && (
        <dl className="mt-3 grid gap-1.5 text-sm">
          {c.rincian.map((r) => (
            <div key={r.l} className="flex justify-between gap-3 border-b border-dashed border-slate-100 pb-1.5 last:border-0">
              <dt className="text-slate-500">{r.l}</dt>
              <dd className="text-right font-medium tabular-nums text-slate-800">{r.v}</dd>
            </div>
          ))}
        </dl>
      )}
      {c.catatan && <p className="mt-3 text-sm text-slate-500">{c.catatan}</p>}
      <div className="mt-auto pt-4">
        {c.href ? (
          <Link
            href={c.href}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${c.status === "belum" && canEdit ? "bg-brand-600 text-white hover:bg-brand-700" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
          >
            {canEdit ? (c.status === "belum" ? "Input plan" : "Buka / ubah plan") : "Lihat plan"} →
          </Link>
        ) : (
          <span className="inline-flex rounded-lg bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-400">Belum tersedia</span>
        )}
      </div>
    </section>
  );
}
