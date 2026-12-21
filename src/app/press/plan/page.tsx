import AppShell from "@/components/AppShell";
import PlanManual from "@/components/press/PlanManual";
import UploadPlan from "@/components/press/UploadPlan";
import { geserBulan, namaBulan, Panel, Pill, PressHeader, Stepper } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { formatDateTimeId, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { dataPlan } from "@/lib/press/data";

export const metadata = { title: "Press: Plan PPIC · PPCIMS" };
export const dynamic = "force-dynamic";

export default async function PressPlanPage({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  const canEdit = session.role === "ppic" || session.role === "admin";
  const d = supaReady() ? await dataPlan(bulan) : null;
  const uploads = d?.uploads ?? [];
  const exec = uploads.at(-1);
  return (
    <AppShell session={session} active="press-plan">
      <div className="mx-auto max-w-[1600px] px-4 pb-6 pt-6 lg:px-8">
        <PressHeader
          active="plan"
          canInput={session.role === "leader" || session.role === "admin"}
          title="Plan PPIC"
          sub={canEdit ? "Ketik qty per mesin per tanggal, atau pakai Isi cepat. Simpan pertama = Original Plan; simpan berikutnya = revisi (wajib alasan). Plan lama tetap tersimpan." : "Plan produksi Press dari PPIC (hanya lihat)."}
        >
          <Stepper label={namaBulan(bulan)} prev={`/press/plan?bulan=${geserBulan(bulan, -1)}`} next={`/press/plan?bulan=${geserBulan(bulan, 1)}`} />
          {exec ? <Pill tone="brand">Berlaku: {exec.revisi === 0 ? "Original Plan" : `revisi ${exec.revisi}`}</Pill> : <Pill tone="amber">Belum ada plan</Pill>}
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-3 w-3 rounded bg-purple-100 ring-1 ring-purple-300" /> melebihi kapasitas
          </span>
        </PressHeader>

        {d && <PlanManual key={`${bulan}-${uploads.length}`} bulan={bulan} jam={d.jam} mesin={d.mesin} cells={d.cells} revisiBerlaku={exec?.revisi ?? null} readOnly={!canEdit} />}

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Panel className="lg:col-span-7" title={`Riwayat plan ${namaBulan(bulan)}`} sub="Revisi terakhir = Execution Plan yang dipakai di Plan vs Actual">
            {uploads.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada plan untuk bulan ini.</p>
            ) : (
              <ol className="relative grid gap-4 border-l border-slate-200 pl-5">
                {[...uploads].reverse().map((u, i) => (
                  <li key={u.id} className="relative">
                    <span className={`absolute -left-[26px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${i === 0 ? "bg-brand-600" : "bg-slate-300"}`} />
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <b className="text-slate-900">{u.revisi === 0 ? "Original Plan" : `Revisi ${u.revisi}`}</b>
                      {i === 0 && <Pill tone="emerald">berlaku</Pill>}
                      <span className="text-xs text-slate-500">
                        {u.diunggah_oleh} · {formatDateTimeId(u.diunggah_pada)} · {u.nama_file ?? "-"}
                      </span>
                    </div>
                    {u.alasan && <div className="mt-0.5 text-sm text-slate-600">{u.alasan}</div>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          {canEdit && d && (
            <div className="lg:col-span-5">
              <details className="group rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70">
                <summary className="cursor-pointer list-none px-5 py-4 text-sm font-semibold text-slate-700">
                  <span className="mr-2 inline-block transition group-open:rotate-90">›</span>
                  Punya file Excel PPIC? Upload di sini (opsional)
                </summary>
                <div className="px-1 pb-1">
                  <UploadPlan />
                </div>
              </details>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
