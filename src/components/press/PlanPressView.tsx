import PlanManual from "@/components/press/PlanManual";
import UploadPlan from "@/components/press/UploadPlan";
import { namaBulan, Panel, Pill } from "@/components/press/ui";
import { formatDateTimeId } from "@/lib/dates";
import type { dataPlan } from "@/lib/press/data";

/** Isi halaman Plan Press (grid MC × tanggal + riwayat + upload), dipakai modul PPIC (edit) dan Press (lihat). */
export default function PlanPressView({ bulan, d, canEdit, api, upload = true }: { bulan: string; d: Awaited<ReturnType<typeof dataPlan>> | null; canEdit: boolean; api?: string; upload?: boolean }) {
  const uploads = d?.uploads ?? [];
  const exec = uploads.at(-1);
  return (
    <>
        {d && <PlanManual key={`${bulan}-${uploads.length}`} bulan={bulan} jam={d.jam} mesin={d.mesin} cells={d.cells} revisiBerlaku={exec?.revisi ?? null} readOnly={!canEdit} api={api} />}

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
          {canEdit && d && upload && (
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
    </>
  );
}
