import AppShell from "@/components/AppShell";
import PlanManual from "@/components/press/PlanManual";
import UploadPlan from "@/components/press/UploadPlan";
import { PressTabs } from "@/components/press/ui";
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
  const canUpload = session.role === "ppic" || session.role === "admin";
  const d = supaReady() ? await dataPlan(bulan) : null;
  const uploads = d?.uploads ?? [];
  return (
    <AppShell session={session} active="press-plan">
      <div className="mx-auto max-w-[1600px] p-4 lg:p-6">
        <h1 className="mb-1 text-xl font-semibold">Press · Plan PPIC</h1>
        <p className="mb-3 text-sm text-slate-500">PPIC mengisi plan langsung di sistem. Original Plan dan semua revisi (Execution Plan) tersimpan; plan lama tidak pernah ditimpa.</p>
        <PressTabs active="plan" canInput={session.role === "leader" || session.role === "admin"} />
        <form className="mb-3 flex items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            Bulan
            <input type="month" name="bulan" defaultValue={bulan} className="rounded-lg border px-2 py-1.5" />
          </label>
          <button className="rounded-lg bg-slate-800 px-3 py-2 font-semibold text-white">Tampilkan</button>
        </form>
        {canUpload && d && <PlanManual key={`${bulan}-${uploads.length}`} bulan={bulan} jam={d.jam} mesin={d.mesin} cells={d.cells} revisiBerlaku={uploads.at(-1)?.revisi ?? null} />}
        {canUpload && d && (
          <details className="mb-5">
            <summary className="cursor-pointer text-sm text-slate-500">Atau upload dari file Excel PPIC</summary>
            <div className="mt-2">
              <UploadPlan />
            </div>
          </details>
        )}
        <h2 className="mb-2 font-semibold">Riwayat plan {bulan}</h2>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="p-2">Revisi</th>
                <th className="p-2">Jenis</th>
                <th className="p-2">Alasan</th>
                <th className="p-2">Sumber</th>
                <th className="p-2">Oleh</th>
                <th className="p-2">Waktu</th>
              </tr>
            </thead>
            <tbody>
              {uploads.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-slate-500">
                    Belum ada plan untuk {bulan}.
                  </td>
                </tr>
              )}
              {[...uploads].reverse().map((u, i) => (
                <tr key={u.id} className="border-t">
                  <td className="p-2 font-semibold">{u.revisi}</td>
                  <td className="p-2">
                    {u.revisi === 0 ? "Original Plan" : "Revisi"}
                    {i === 0 && <span className="ml-2 rounded-full bg-emerald-100 px-2 text-xs text-emerald-800">berlaku</span>}
                  </td>
                  <td className="p-2">{u.alasan ?? "-"}</td>
                  <td className="p-2 text-xs">{u.nama_file ?? "-"}</td>
                  <td className="p-2">{u.diunggah_oleh}</td>
                  <td className="p-2 text-xs">{formatDateTimeId(u.diunggah_pada)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
