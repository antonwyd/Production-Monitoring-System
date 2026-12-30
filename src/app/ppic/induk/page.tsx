import Link from "next/link";
import AppShell from "@/components/AppShell";
import DownloadMenu from "@/components/report/DownloadMenu";
import PlanInduk from "@/components/ppic/PlanInduk";
import { geserBulan, namaBulan, Pill, Stepper } from "@/components/press/ui";
import { AksesPlan, PpicHeader } from "@/components/ppic/ui";
import { requirePageRole } from "@/lib/auth";
import { formatDateTimeId, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { lihatMolding, lihatPress } from "@/lib/features";
import { bacaInduk, dataInduk, type Turunan } from "@/lib/planIndukData";
import { TOLERANSI } from "@/lib/planInduk";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "PPIC: Plan Induk" };
export const dynamic = "force-dynamic";

const n0 = (n: number) => Math.round(n).toLocaleString("id-ID");

export default async function PlanIndukPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const canEdit = bolehEditPlan(session.role);
  const prevBulan = geserBulan(bulan, -1);
  const [d, prev] = supaReady()
    ? await Promise.all([
        dataInduk(bulan),
        bacaInduk(prevBulan).catch(() => []),
      ])
    : [null, []];
  const sembunyi = new Set([
    ...(lihatPress(session.role) ? [] : ["press"]),
    ...(lihatMolding(session.role) ? [] : ["molding"]),
  ]);
  const turunan = (d?.turunan ?? []).map((t) =>
    sembunyi.has(t.section) ? { ...t, href: null } : t,
  );
  const cek = turunan.filter(
    (t) => t.mode !== "kapasitas" && t.turunan != null && t.induk > 0,
  );
  const cocok = cek.filter(
    (t) => Math.abs(t.turunan! - t.induk) <= TOLERANSI,
  ).length;
  return (
    <AppShell session={session} active="ppic-induk">
      <div className="w-full px-4 pb-6 pt-6 lg:px-6">
        <PpicHeader
          actions={
            <>
              {d && d.sel.length > 0 && (
                <DownloadMenu
                  secondary
                  links={[
                    {
                      label: "Excel",
                      hint: "Ringkasan per section + plan induk per part",
                      href: `/api/ppic/unduh/plan-induk.xlsx?bulan=${bulan}`,
                    },
                    {
                      label: "PDF",
                      hint: "Siap cetak / kirim (A4 landscape)",
                      href: `/api/ppic/unduh/plan-induk.pdf?bulan=${bulan}`,
                    },
                  ]}
                />
              )}
              <Stepper
                label={namaBulan(bulan)}
                prev={`/ppic/induk?bulan=${geserBulan(bulan, -1)}`}
                next={`/ppic/induk?bulan=${geserBulan(bulan, 1)}`}
              />
            </>
          }
          active="induk"
          bulan={bulan}
          title="Plan Induk"
          sub="Plan Production PT TKI (FR/PPC/02), patokan plan semua section."
        >
          {d?.info ? (
            <Pill tone="brand">
              Diubah {d.info.diubah_oleh} ·{" "}
              {formatDateTimeId(d.info.diubah_pada)}
            </Pill>
          ) : (
            <Pill tone="amber">Belum diisi</Pill>
          )}
        </PpicHeader>
        <AksesPlan canEdit={canEdit} />
        {!d ? (
          <div className="card p-6">Database produksi belum disambungkan.</div>
        ) : (
          <>
            {d.sel.length > 0 && (
              <section className="mb-5">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 px-1">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Cek turunan vs plan induk
                  </h2>
                  <span className="text-xs text-slate-500">
                    {cocok} dari {cek.length} section cocok · Press & Molding:
                    kapasitas sebulan
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
                  {turunan.map((t) => (
                    <KartuCek key={t.section} t={t} />
                  ))}
                </div>
              </section>
            )}
            <PlanInduk
              key={`${bulan}-${d.info?.diubah_pada ?? ""}`}
              bulan={bulan}
              sel={d.sel}
              info={d.info}
              canEdit={canEdit}
              prev={d.sel.length ? [] : prev}
              namaPrev={namaBulan(prevBulan)}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}

function KartuCek({ t }: { t: Turunan }) {
  const tanpa = t.turunan == null;
  const kosong = !tanpa && t.turunan === 0 && t.induk > 0;
  const selisih = tanpa ? 0 : Math.round(t.turunan!) - Math.round(t.induk);
  const kap = t.mode === "kapasitas";
  const ok =
    !tanpa &&
    !kosong &&
    (kap ? t.turunan! >= t.induk : Math.abs(selisih) <= TOLERANSI);
  const tone =
    tanpa || t.induk === 0
      ? "slate"
      : ok
        ? "emerald"
        : kosong
          ? "rose"
          : "amber";
  const ring = {
    slate: "ring-slate-200/70",
    emerald: "ring-emerald-200",
    rose: "ring-rose-200",
    amber: "ring-amber-300",
  }[tone];
  const chip = {
    slate: "bg-slate-100 text-slate-500",
    emerald: "bg-emerald-50 text-emerald-700",
    rose: "bg-rose-50 text-rose-700",
    amber: "bg-amber-50 text-amber-800",
  }[tone];
  const label = kap
    ? kosong
      ? "Kapasitas belum diisi"
      : t.induk === 0
        ? "Plan induk 0"
        : ok
          ? "Kapasitas cukup"
          : `Kurang ${n0(-selisih)}`
    : tanpa
      ? "Belum ada modul"
      : t.induk === 0
        ? "Plan induk 0"
        : ok
          ? "Cocok"
          : kosong
            ? "Turunan belum diisi"
            : `Selisih ${selisih > 0 ? "+" : ""}${n0(selisih)}`;
  const partBeda = t.part.filter((p) => Math.abs(p.selisih) > TOLERANSI);
  const body = (
    <div
      className={`h-full rounded-2xl bg-white p-4 shadow-sm ring-1 transition ${ring} ${t.href ? "hover:shadow-md" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="font-semibold text-slate-900">{t.nama}</div>
        <span
          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${chip}`}
        >
          {label}
        </span>
      </div>
      <dl className="mt-2 grid gap-0.5 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Plan induk</dt>
          <dd className="font-semibold tabular-nums text-slate-900">
            {n0(t.induk)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">{t.label}</dt>
          <dd className="tabular-nums text-slate-700">
            {tanpa ? "-" : n0(t.turunan!)}
          </dd>
        </div>
        {t.rincian.map((r) => (
          <div
            key={r.l}
            className="flex justify-between gap-2 pl-2 text-[11px] text-slate-500"
          >
            <dt>{r.l}</dt>
            <dd className="tabular-nums">
              {r.induk ? `${n0(r.induk)} → ` : ""}
              {r.turunan == null ? "belum" : n0(r.turunan)}
            </dd>
          </div>
        ))}
      </dl>
      {partBeda.length > 0 && (
        <div className="mt-2 border-t border-dashed border-slate-200 pt-2">
          <div className="mb-1 text-[11px] font-semibold text-amber-800">
            Type yang beda ({partBeda.length})
          </div>
          <ul className="grid gap-0.5 text-[11px]">
            {partBeda.slice(0, 5).map((p) => (
              <li key={p.kunci} className="flex justify-between gap-2">
                <span className="truncate text-slate-600">{p.label}</span>
                <span className="whitespace-nowrap tabular-nums text-slate-500">
                  {n0(p.induk)} →{" "}
                  <b className={p.selisih ? "text-amber-800" : ""}>
                    {n0(p.turunan)}
                  </b>
                </span>
              </li>
            ))}
            {partBeda.length > 5 && (
              <li className="text-slate-400">
                +{partBeda.length - 5} type lain
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
  return t.href ? (
    <Link href={t.href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}
