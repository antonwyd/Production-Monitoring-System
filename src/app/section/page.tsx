import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { QA_HOME_BY_ROLE, requirePageRole } from "@/lib/auth";
import { supaReady } from "@/lib/db/supa";
import { dashboard } from "@/lib/barel/data";
import { pdcaStatus } from "@/lib/barel/logic";
import { addDays, todayJakarta } from "@/lib/dates";

/** Ringkasan kecil Barrel untuk kartu section; gagal = kartu tanpa angka. */
async function infoBarel() {
  try {
    const sd = addDays(todayJakarta(), -1);
    const d = await dashboard(sd.slice(0, 7), sd);
    const act = d.lines.kakei.r.act + d.lines.jiki.r.act;
    const plan = d.lines.kakei.r.execSd + d.lines.jiki.r.execSd;
    const hm = new Map(d.harian.map((h) => [`${h.tanggal}|${h.line}`, h]));
    const pdca = (["kakei", "jiki"] as const).flatMap((L) => d.lines[L].hari.filter((h) => h.status === "tidak").map((h) => pdcaStatus(hm.get(`${h.tanggal}|${L}`)))).filter((x) => x === "belum").length;
    const belum = d.lines.kakei.r.hariBelum + d.lines.jiki.r.hariBelum;
    return plan > 0 ? { ach: act / plan, pdca, belum } : null;
  } catch {
    return null;
  }
}

export const metadata = { title: "Pilih Section" };
export const dynamic = "force-dynamic";

type Info = { ach: number; pdca: number; belum: number } | null;
type Sec = { info?: Info; k: string; nama: string; ket: string; href?: string; status: "aktif" | "uji" | "segera"; warna: string; huruf: string; roles?: string[] };

export default async function SectionPage() {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  if (!supaReady()) redirect(QA_HOME_BY_ROLE[session.role]);
  const r = session.role;
  const barel = await infoBarel();
  const SEC: Sec[] = [
    { k: "qa", nama: "QA", ket: "Laporan produksi harian operator, validasi leader, NG, produktivitas, mesin PF.", href: QA_HOME_BY_ROLE[r] === "/press" ? "/hari-ini" : QA_HOME_BY_ROLE[r], status: "aktif", warna: "from-brand-600 to-brand-900", huruf: "QA", roles: ["leader", "manager", "admin"] },
    { k: "barel", nama: "Barrel", ket: "Input M/c harian Kakeishiki & Jiki, plan vs actual, jam kerja & lembur, PDCA hari tidak target.", href: "/barel", info: barel, status: "uji", warna: "from-sky-600 to-sky-800", huruf: "BR" },
    { k: "press", nama: "Press", ket: "Plan PPIC per MC, input hasil leader, plan vs actual, masalah & PDCA.", href: "/press", status: "uji", warna: "from-slate-700 to-slate-900", huruf: "PR" },
    { k: "molding", nama: "Molding", ket: "Plan per part, kapasitas CT × cavity, actual harian.", status: "segera", warna: "from-emerald-600 to-emerald-800", huruf: "MD" },
    { k: "lain", nama: "Section berikutnya", ket: "Kirim contoh laporan Excel section lain, nanti dibuatkan modulnya di sini.", status: "segera", warna: "from-slate-400 to-slate-500", huruf: "+" },
  ];
  const BADGE = { aktif: "bg-emerald-50 text-emerald-700 ring-emerald-200", uji: "bg-amber-50 text-amber-800 ring-amber-200", segera: "bg-slate-100 text-slate-500 ring-slate-200" };
  const LABEL = { aktif: "Berjalan", uji: "Uji coba", segera: "Segera" };
  return (
    <AppShell session={session} active="section">
      <div className="mx-auto max-w-[1100px] px-4 pb-10 pt-8 lg:px-8">
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">PT Takai Seiki Indonesia</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Pilih section</h1>
        <p className="mt-1 text-sm text-slate-500">Halo {session.name.split(" ")[0]}. Klik section untuk membuka laporan dan input masing-masing.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SEC.map((s) => {
            const boleh = !!s.href && (!s.roles || s.roles.includes(r));
            const isi = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className={`grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br text-base font-bold text-white shadow-sm ${s.warna}`}>{s.huruf}</div>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE[s.status]}`}>{LABEL[s.status]}</span>
                </div>
                <div className="mt-4 text-lg font-semibold text-slate-900">{s.nama}</div>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{s.ket}</p>
                {s.info && (
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div>
                      <div className={`text-lg font-semibold tabular-nums ${s.info.ach >= 1 ? "text-emerald-700" : s.info.ach >= 0.9 ? "text-amber-700" : "text-rose-700"}`}>{(s.info.ach * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</div>
                      <div className="text-[11px] text-slate-500">Achv bulan ini</div>
                    </div>
                    <div>
                      <div className={`text-lg font-semibold ${s.info.belum ? "text-amber-700" : "text-slate-900"}`}>{s.info.belum}</div>
                      <div className="text-[11px] text-slate-500">Hari belum input</div>
                    </div>
                    <div>
                      <div className={`text-lg font-semibold ${s.info.pdca ? "text-rose-700" : "text-slate-900"}`}>{s.info.pdca}</div>
                      <div className="text-[11px] text-slate-500">PDCA belum diisi</div>
                    </div>
                  </div>
                )}
                {boleh && <div className="mt-4 text-sm font-semibold text-brand-600">Buka {s.nama} ›</div>}
              </>
            );
            return boleh ? (
              <a key={s.k} href={s.href} className="card group block p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                {isi}
              </a>
            ) : (
              <div key={s.k} className="card block p-5 opacity-60">
                {isi}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
