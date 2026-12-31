import AppShell from "@/components/AppShell";
import { geserBulan, namaBulan, Stepper } from "@/components/press/ui";
import { PpicHeader } from "@/components/ppic/ui";
import ReportToolbar from "@/components/ppic/ReportToolbar";
import { requirePageRole } from "@/lib/auth";
import { todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { KELOMPOK } from "@/lib/planInduk";
import { bacaInduk } from "@/lib/planIndukData";
import {
  namaSection,
  polaRouting,
  routingDariInduk,
  sectionDipakai,
} from "@/lib/ppic/routing";

export const metadata = { title: "PPIC: Routing per Part" };
export const dynamic = "force-dynamic";

const n0 = (v: number | undefined) =>
  v == null ? "" : Math.round(v).toLocaleString("id-ID");

export default async function RoutingPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const q = (await searchParams).bulan;
  const bulan = q && /^\d{4}-\d{2}$/.test(q) ? q : todayJakarta().slice(0, 7);
  let err: string | null = supaReady()
    ? null
    : "Database produksi belum disambungkan.";
  const sel = err
    ? []
    : await bacaInduk(bulan).catch((e: Error) => {
        err = e.message;
        return [];
      });
  const rows = routingDariInduk(sel);
  const S = sectionDipakai(rows);
  const pola = polaRouting(rows);
  return (
    <AppShell session={session} active="ppic-routing">
      <div className="w-full px-4 pb-10 pt-6 lg:px-8 print:p-0">
        <style>{`@media print{@page{size:A4 landscape;margin:10mm}}`}</style>
        <div className="no-print">
          <PpicHeader
            active="routing"
            bulan={bulan}
            title="Routing per Part"
            sub="Proses yang direncanakan untuk tiap part bulan ini, dibaca dari Monthly Production Plan. Part hanya dihitung di section yang punya qty."
            actions={
              <Stepper
                label={namaBulan(bulan)}
                prev={`/ppic/routing?bulan=${geserBulan(bulan, -1)}`}
                next={`/ppic/routing?bulan=${geserBulan(bulan, 1)}`}
              />
            }
          />
          <div className="mb-4">
            <ReportToolbar
              disabled={
                rows.length ? undefined : "Monthly Production Plan bulan ini belum diisi"
              }
              files={[
                {
                  label: "CSV",
                  href: `/api/ppic/unduh/routing.csv?bulan=${bulan}`,
                  ikon: "csv",
                },
              ]}
            />
          </div>
        </div>

        {err ? (
          <p className="rounded-xl bg-white p-10 text-center text-slate-500 ring-1 ring-slate-200">
            Data tidak terbaca: {err}
          </p>
        ) : !rows.length ? (
          <div className="rounded-xl bg-white p-10 text-center ring-1 ring-slate-200">
            <div className="font-semibold text-slate-800">
              Monthly Production Plan {namaBulan(bulan)} belum ada baris part.
            </div>
            <a
              href={`/ppic/induk?bulan=${bulan}`}
              className="mt-2 inline-block text-sm font-medium text-brand-700 hover:underline"
            >
              Isi Monthly Production Plan →
            </a>
          </div>
        ) : (
          <div className="grid gap-6">
            <section className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Pola routing ({pola.length})
              </h2>
              <p className="mb-3 text-xs text-slate-500">
                {rows.length} part di Monthly Production Plan {namaBulan(bulan)}. Urutan
                section mengikuti kolom Monthly Production Plan.
              </p>
              <ul className="grid gap-2 md:grid-cols-2">
                {pola.map((p) => (
                  <li
                    key={p.route.join(">")}
                    className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200"
                  >
                    <div className="flex flex-wrap items-center gap-1 text-sm font-semibold text-slate-800">
                      {p.route.map((s, i) => (
                        <span key={s} className="flex items-center gap-1">
                          {i > 0 && <span className="text-slate-400">→</span>}
                          <span className="rounded-md bg-white px-1.5 py-0.5 ring-1 ring-slate-200">
                            {namaSection(s)}
                          </span>
                        </span>
                      ))}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      <b className="text-slate-700">{p.parts.length} part</b>:{" "}
                      {p.parts.slice(0, 8).join(", ")}
                      {p.parts.length > 8 ? `, +${p.parts.length - 8}` : ""}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full min-w-[900px] text-sm print:min-w-0 print:text-[9px]">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Part</th>
                      {S.map((s) => (
                        <th key={s} className="px-3 py-2.5 text-right">
                          {namaSection(s)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  {KELOMPOK.filter((k) =>
                    rows.some((r) => r.kelompok === k.k),
                  ).map((k) => (
                    <tbody key={k.k} className="divide-y divide-slate-100">
                      <tr className="bg-slate-50/60">
                        <td
                          colSpan={S.length + 1}
                          className="px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-700"
                        >
                          {k.nama}
                        </td>
                      </tr>
                      {rows
                        .filter((r) => r.kelompok === k.k)
                        .map((r) => (
                          <tr key={r.kunci}>
                            <td className="whitespace-nowrap px-4 py-2 font-mono font-semibold text-slate-900">
                              {r.part}
                            </td>
                            {S.map((s) => {
                              const d = r.d[s];
                              const rinci =
                                d &&
                                Object.keys(d).filter((x) => x !== "-").length >
                                  1
                                  ? Object.entries(d)
                                      .map(([x, v]) => `${x} ${n0(v)}`)
                                      .join(" · ")
                                  : null;
                              return (
                                <td
                                  key={s}
                                  className={`px-3 py-2 text-right tabular-nums ${r.qty[s] ? "text-slate-800" : "bg-slate-50/50"}`}
                                  title={rinci ?? undefined}
                                >
                                  {r.qty[s] ? (
                                    n0(r.qty[s])
                                  ) : (
                                    <span className="text-slate-300">–</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                    </tbody>
                  ))}
                </table>
              </div>
              <p className="border-t border-slate-100 px-4 py-2 text-xs italic text-slate-500">
                “–” = tidak ada qty di Monthly Production Plan bulan ini untuk section itu.
                Bisa karena part memang tidak lewat proses itu, atau karena
                bulan ini memakai stok, jadi ini routing plan bulan ini, bukan
                master routing permanen. D1 dan D2 dijumlah. Arahkan kursor ke
                angka untuk melihat rinciannya.
              </p>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
