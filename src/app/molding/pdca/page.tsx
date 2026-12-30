import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import PdcaFilter, { type FilterDef } from "@/components/press/PdcaFilter";
import PdcaTracker from "@/components/press/PdcaTracker";
import { MoldingHeader } from "@/components/molding/ui";
import { geserBulan, n1, namaBulan, nK } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { daftarMesin, dashboard } from "@/lib/molding/data";
import { daysOfMonth, KATEGORI_4M } from "@/lib/press/logic";
import { daftarMasalah } from "@/lib/press/pdca";
import { langkah, PRIORITAS, tahap, targetAkhir, terlambat, type Tahap } from "@/lib/press/pdca-logic";

export const metadata = { title: "Molding: Masalah & PDCA · PPCIMS" };
export const dynamic = "force-dynamic";

const TAHAPS: Tahap[] = ["Draft", "Analisa", "Plan", "Do", "Check", "Act", "Menunggu Close"];
type Q = { mc?: string; m4?: string; section?: string; pic?: string; status?: string; prio?: string; periode?: string };

export default async function MoldingPdcaPage({ searchParams }: { searchParams: Promise<Q> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = session.role === "leader" || session.role === "admin";
  if (!supaReady())
    return (
      <AppShell session={session} active="molding-pdca">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const periode = q.periode && /^\d{4}-\d{2}$/.test(q.periode) ? q.periode : "";
  const bulanLoss = periode || addDays(today, -1).slice(0, 7);
  const days = daysOfMonth(bulanLoss);
  const kemarin = addDays(today, -1);
  const sd = kemarin < days[0] ? days[0] : kemarin > days.at(-1)! ? days.at(-1)! : kemarin;
  const [semua, mesin, dash] = await Promise.all([daftarMasalah("molding"), daftarMesin(), dashboard(bulanLoss, sd)]);
  const kode = new Map(mesin.map((m) => [m.id, m.kode]));

  const rows = semua.map((m) => {
    const t = tahap(m, m.tindakan);
    const target = targetAkhir(m, m.tindakan);
    const over = terlambat({ ...m, target_selesai: target }, today, m.tindakan);
    return { m, t, target, over, closed: m.status === "close", l: langkah(m, m.tindakan) };
  });

  const open = rows.filter((r) => !r.closed);
  const overdue = rows.filter((r) => r.over);
  const closeBulan = rows.filter((r) => r.closed && r.m.ditutup_pada?.slice(0, 7) === today.slice(0, 7));

  const list = rows
    .filter((r) => !q.mc || String(r.m.mesin_id ?? "") === q.mc)
    .filter((r) => !q.m4 || r.m.kategori_4m === q.m4)
    .filter((r) => !q.section || r.m.proses === q.section)
    .filter((r) => !q.pic || (r.m.pic ?? "") === q.pic || r.m.tindakan.some((t) => t.pic === q.pic))
    .filter((r) => !q.prio || r.m.prioritas === q.prio)
    .filter((r) => !periode || r.m.tanggal_mulai.startsWith(periode))
    .filter((r) => {
      const s = q.status ?? "";
      if (!s) return true;
      if (s === "open") return !r.closed;
      if (s === "overdue") return r.over;
      if (s === "closed") return r.closed;
      return r.t === s;
    })
    .sort(
      (a, b) =>
        Number(a.closed) - Number(b.closed) ||
        Number(b.over) - Number(a.over) ||
        PRIORITAS.indexOf(a.m.prioritas) - PRIORITAS.indexOf(b.m.prioritas) ||
        (a.target ?? "9").localeCompare(b.target ?? "9") ||
        b.m.id - a.m.id,
    );

  // MC loss di bulan itu yang belum punya PDCA (masalah yang mulai di bulan itu untuk MC tsb).
  const jam = Number(dash.proses.jam_normal) || 8;
  const adaPdca = new Set(semua.filter((m) => m.tanggal_mulai.startsWith(bulanLoss) && m.mesin_id).map((m) => m.mesin_id));
  const perlu = dash.rows
    .filter((r) => r.status === "loss" && !adaPdca.has(r.mesin.id))
    .map((r) => {
      const lossHari = r.hari.filter((h) => h.status === "loss" && h.actual != null);
      const H = new Map(r.hari.map((h) => [h.tanggal, { jam_jalan: h.jam }]));
      const down = lossHari.reduce((a, h) => {
        const j = H.get(h.tanggal)?.jam_jalan;
        return a + (j == null ? 0 : Math.max(0, Number(r.mesin.jam_plan_hari ?? jam) - Number(j)));
      }, 0);
      return { r, loss: lossHari.reduce((a, h) => a + (h.plan - h.actual!), 0), down, frek: lossHari.length };
    })
    // MC yang hanya "kurang" karena hari ini belum diinput tidak dihitung loss.
    .filter((x) => x.loss > 0)
    .sort((a, b) => b.loss - a.loss);

  const typeOf = new Map(dash.rows.map((r) => [r.mesin.id, r.type ?? r.mesin.type_utama ?? ""]));
  const durasi = closeBulan.filter((r) => r.m.ditutup_pada).map((r) => (Date.parse(r.m.ditutup_pada!.slice(0, 10)) - Date.parse(r.m.tanggal_mulai)) / 864e5);
  const rataTutup = durasi.length ? durasi.reduce((a, b) => a + b, 0) / durasi.length : null;
  const pics = [...new Set(semua.flatMap((m) => [m.pic, ...m.tindakan.map((t) => t.pic)]).filter((x): x is string => !!x))].sort();
  const bulanOpt = [...new Set([...semua.map((m) => m.tanggal_mulai.slice(0, 7)), today.slice(0, 7), geserBulan(today.slice(0, 7), -1)])].sort().reverse();
  const defs: FilterDef[] = [
    { key: "status", label: "Status", opts: [{ v: "", l: "Semua" }, { v: "open", l: "Open" }, { v: "overdue", l: "Overdue" }, { v: "closed", l: "Closed" }, ...TAHAPS.map((t) => ({ v: t, l: `Tahap ${t}` }))] },
    { key: "prio", label: "Prioritas", opts: [{ v: "", l: "Semua" }, ...PRIORITAS.map((p) => ({ v: p, l: p }))] },
    { key: "mc", label: "MC", opts: [{ v: "", l: "Semua MC" }, ...mesin.map((m) => ({ v: String(m.id), l: m.kode }))] },
    { key: "m4", label: "Kategori 4M", opts: [{ v: "", l: "Semua" }, ...KATEGORI_4M.map((k) => ({ v: k, l: k }))] },
    {
      key: "section",
      label: "Section",
      opts: [
        { v: "", l: "Semua" },
        { v: "molding", l: "Molding" },
      ],
    },
    { key: "pic", label: "PIC", opts: [{ v: "", l: "Semua PIC" }, ...pics.map((p) => ({ v: p, l: p }))] },
    { key: "periode", label: "Periode", opts: [{ v: "", l: "Semua bulan" }, ...bulanOpt.map((b) => ({ v: b, l: namaBulan(b) }))] },
  ];

  return (
    <AppShell session={session} active="molding-pdca">
      <div className="w-full px-4 pb-16 pt-6 lg:px-6">
        <MoldingHeader
          actions={
            canEdit && (
              <a href="/molding/pdca/baru" className="btn-primary h-10 px-4 text-sm">
                + Masalah baru
              </a>
            )
          }
          active="pdca"
          canInput={canEdit}
          title="Masalah & PDCA"
          sub="Masalah penyebab loss / downtime dianalisa dengan 5 Why sampai root cause, lalu diperbaiki dengan Plan–Do–Check–Act sampai Closed."
        ></MoldingHeader>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Kartu
            t="PDCA open"
            badge={overdue.length ? { l: `${overdue.length} overdue`, c: "bg-rose-50 text-rose-700 ring-rose-200" } : open.length ? { l: "Prioritas", c: "bg-amber-50 text-amber-800 ring-amber-200" } : undefined}
            v={open.length}
            unit="kasus aktif"
            c={overdue.length ? "text-rose-600" : open.length ? "text-amber-700" : "text-slate-900"}
            s={open.length ? `${[...new Set(open.map((r) => (r.m.mesin_id ? kode.get(r.m.mesin_id) : "Umum")))].slice(0, 4).join(", ")} perlu tindakan korektif` : "Tidak ada kasus aktif"}
          />
          <Kartu
            t="MC loss tanpa PDCA"
            v={perlu.length}
            unit="mesin"
            c={perlu.length ? "text-orange-600" : "text-slate-900"}
            s={perlu.length ? `${namaBulan(bulanLoss)} · total loss ${nK(perlu.reduce((a, x) => a + x.loss, 0))} pcs` : `${namaBulan(bulanLoss)} · semua sudah punya PDCA`}
          />
          <Kartu
            t="Closed bulan ini"
            badge={rows.length ? { l: `${n1((rows.filter((r) => r.closed).length / rows.length) * 100)}% selesai`, c: "bg-emerald-50 text-emerald-700 ring-emerald-200" } : undefined}
            v={closeBulan.length}
            unit="kasus ditutup"
            c="text-emerald-700"
            s={rataTutup != null ? `Rata-rata penyelesaian ${n1(rataTutup)} hari` : namaBulan(today.slice(0, 7))}
          />
        </div>

        <PdcaTracker
          rows={list.map(({ m, t, target, over, closed, l }) => ({
            id: m.id,
            mc: m.mesin_id ? (kode.get(m.mesin_id) ?? "-") : "Umum",
            type: m.mesin_id ? (typeOf.get(m.mesin_id) ?? "") : "",
            m4: m.kategori_4m ?? "-",
            judul: m.judul,
            akar: m.akar_masalah ?? null,
            loss: m.dampak_pcs ?? null,
            pic: m.pic ?? null,
            target,
            over,
            closed,
            tahap: t,
            siklus: m.siklus,
            prio: m.prioritas,
            l,
          }))}
          perlu={perlu.map(({ r, loss, down, frek }) => ({ id: r.mesin.id, mc: r.mesin.kode, type: r.type ?? "", loss, down, frek }))}
          bulan={namaBulan(bulanLoss)}
          bulanKey={bulanLoss}
          base="/molding"
          canEdit={canEdit}
          filterAktif={defs.filter((d) => d.key !== "status" && q[d.key as keyof Q]).length}
          filterLain={
            <Suspense>
              <PdcaFilter defs={defs.filter((d) => d.key !== "status")} />
            </Suspense>
          }
        />
      </div>
    </AppShell>
  );
}

function Kartu({ t, v, unit, s, c, badge }: { t: string; v: number; unit: string; s: string; c: string; badge?: { l: string; c: string } }) {
  return (
    <article className="flex flex-col justify-between gap-2 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
      <header className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t}</span>
        {badge && <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${badge.c}`}>{badge.l}</span>}
      </header>
      <div className="flex items-baseline gap-1.5">
        <span className={`text-3xl font-semibold tabular-nums ${c}`}>{v}</span>
        <span className="text-sm text-slate-500">{unit}</span>
      </div>
      <span className="line-clamp-1 text-sm text-slate-500">{s}</span>
    </article>
  );
}
