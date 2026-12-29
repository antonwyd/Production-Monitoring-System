import PlanMolding from "@/components/molding/PlanMolding";
import { RiwayatPlan } from "@/components/press/PlanPressView";
import type { dataPlan } from "@/lib/molding/data";

/** Isi halaman Plan Molding (grid type × tanggal + riwayat), dipakai modul PPIC (edit) dan Molding (lihat). */
export default function PlanMoldingView({ bulan, d, canEdit, isAdmin = false }: { bulan: string; d: Awaited<ReturnType<typeof dataPlan>>; canEdit: boolean; isAdmin?: boolean }) {
  const exec = d.uploads.at(-1);
  return (
    <>
      <PlanMolding
        key={`${bulan}-${d.uploads.length}`}
        bulan={bulan}
        rows={d.rows}
        awalRows={d.awalRows}
        master={d.master}
        mcType={d.mcType}
        revisiBerlaku={exec?.revisi ?? null}
        today={d.today}
        terkunci={d.terkunci}
        readOnly={!canEdit}
        isAdmin={isAdmin}
      />
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <RiwayatPlan bulan={bulan} uploads={d.uploads} />
      </div>
    </>
  );
}
