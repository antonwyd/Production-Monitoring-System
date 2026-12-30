import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import { BarelHeader } from "@/components/barel/ui";
import PdcaFilter, { type FilterDef } from "@/components/press/PdcaFilter";
import PdcaTracker, { type PerluRow } from "@/components/press/PdcaTracker";
import { geserBulan, n0, n1, namaBulan } from "@/components/press/ui";
import { requirePageRole } from "@/lib/auth";
import { dashboard } from "@/lib/barel/data";
import { LINE_LABEL, LINES, masalahHari, tidakStatus, type Line } from "@/lib/barel/logic";
import { addDays, todayJakarta } from "@/lib/dates";
import { supaReady } from "@/lib/db/supa";
import { KATEGORI_4M } from "@/lib/press/logic";
import { daftarMasalah } from "@/lib/press/pdca";
import { langkah, PRIORITAS, tahap, targetAkhir, terlambat, type Tahap } from "@/lib/press/pdca-logic";

export const metadata = { title: "Barrel: Masalah & PDCA" };
export const dynamic = "force-dynamic";

const TAHAPS: Tahap[] = ["Draft", "Analisa", "Plan", "Do", "Check", "Act", "Menunggu Close"];
type Q = { line?: string; m4?: string; pic?: string; status?: string; prio?: string; periode?: string };
const tglPendek = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Daftar Masalah & PDCA Barrel: tampilan sama dengan Press dan Molding (kartu, tab Kasus / Belum ada PDCA, filter). */
export default async function BarelPdcaPage({ searchParams }: { searchParams: Promise<Q> }) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = session.role === "leader" || session.role === "admin";
  if (!supaReady())
    return (
      <AppShell session={session} active="barel-pdca">
        <div className="p-6">Database produksi belum disambungkan.</div>
      </AppShell>
    );
  const q = await searchParams;
  const today = todayJakarta();
  const periode = q.periode && /^\d{4}-\d{2}$/.test(q.periode) ? q.periode : "";
  const bulanLoss = periode || addDays(today, -1).slice(0, 7);
  const [semua, d] = await Promise.all([daftarMasalah("barel"), dashboard(bulanLoss, today)]);

  const rows = semua.map((m) => {
    const target = targetAkhir(m, m.tindakan);
    return { m, t: tahap(m, m.tindakan), target, over: terlambat({ ...m, target_selesai: target }, today, m.tindakan), closed: m.status === "close", l: langkah(m, m.tindakan) };
  });
  const open = rows.filter((r) => !r.closed);
  const overdue = rows.filter((r) => r.over);
  const closeBulan = rows.filter((r) => r.closed && r.m.ditutup_pada?.slice(0, 7) === today.slice(0, 7));

  const list = rows
    .filter((r) => !q.line || r.m.line === q.line)
    .filter((r) => !q.m4 || r.m.kategori_4m === q.m4)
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

  // Hari tidak target yang belum ada PDCA (masalah) atau belum diisi sebabnya (Other job / Masalah).
  const hm = new Map(d.harian.map((h) => [`${h.tanggal}|${h.line}`, h]));
  const tidak = LINES.flatMap((L) =>
    d.lines[L].hari.filter((h) => h.status === "tidak").map((h) => ({ L, h, x: hm.get(`${h.tanggal}|${L}`), s: tidakStatus(hm.get(`${h.tanggal}|${L}`), masalahHari(h.tanggal, L, d.masalah)) })),
  ).sort((a, b) => b.h.tanggal.localeCompare(a.h.tanggal));
  const perluPdca = tidak.filter((t) => t.s === "belum");
  const perluSebab = tidak.filter((t) => t.s === "sebab");
  const perlu: PerluRow[] = [...perluPdca, ...perluSebab].map(({ L, h, x, s }, i) => ({
    id: i + 1,
    mc: LINE_LABEL[L as Line],
    type: `${tglPendek(h.tanggal)} · ${n0(h.mcReg)} dari ${n0(h.execMc)} M/c${s === "belum" && x?.masalah ? ` · ${x.masalah}` : s === "sebab" ? " · sebab belum diisi" : ""}`,
    loss: Math.max(0, Math.round(h.execPcs - h.act)),
    down: h.mnLoss / 60,
    frek: 1,
    href: s === "belum" ? `/barel/pdca/baru?line=${L}&tanggal=${h.tanggal}` : `/barel/input?tanggal=${h.tanggal}&line=${L}#sebab`,
    aksi: s === "belum" ? "Buat PDCA" : "Isi sebab",
  }));

  const lostL = { kakei: d.lines.kakei.r.mnLoss, jiki: d.lines.jiki.r.mnLoss };
  const durasi = closeBulan.filter((r) => r.m.ditutup_pada).map((r) => (Date.parse(r.m.ditutup_pada!.slice(0, 10)) - Date.parse(r.m.tanggal_mulai)) / 864e5);
  const rataTutup = durasi.length ? durasi.reduce((a, b) => a + b, 0) / durasi.length : null;
  const pics = [...new Set(semua.flatMap((m) => [m.pic, ...m.tindakan.map((t) => t.pic)]).filter((x): x is string => !!x))].sort();
  const bulanOpt = [...new Set([...semua.map((m) => m.tanggal_mulai.slice(0, 7)), today.slice(0, 7), geserBulan(today.slice(0, 7), -1)])].sort().reverse();
  const defs: FilterDef[] = [
    { key: "status", label: "Status", opts: [{ v: "", l: "Semua" }, { v: "open", l: "Open" }, { v: "overdue", l: "Overdue" }, { v: "closed", l: "Closed" }, ...TAHAPS.map((t) => ({ v: t, l: `Tahap ${t}` }))] },
    { key: "prio", label: "Prioritas", opts: [{ v: "", l: "Semua" }, ...PRIORITAS.map((p) => ({ v: p, l: p }))] },
    { key: "line", label: "Line", opts: [{ v: "", l: "Semua line" }, ...LINES.map((L) => ({ v: L, l: LINE_LABEL[L] }))] },
    { key: "m4", label: "Kategori 4M", opts: [{ v: "", l: "Semua" }, ...KATEGORI_4M.map((k) => ({ v: k, l: k }))] },
    { key: "pic", label: "PIC", opts: [{ v: "", l: "Semua PIC" }, ...pics.map((p) => ({ v: p, l: p }))] },
    { key: "periode", label: "Periode", opts: [{ v: "", l: "Semua bulan" }, ...bulanOpt.map((b) => ({ v: b, l: namaBulan(b) }))] },
  ];

  return (
    <AppShell session={session} active="barel-pdca">
      <div className="w-full px-4 pb-16 pt-6 lg:px-6">
        <BarelHeader
          actions={
            canEdit && (
              <a href="/barel/pdca/baru" className="btn-primary h-10 px-4 text-sm">
                + Masalah baru
              </a>
            )
          }
          active="pdca"
          canInput={canEdit}
          canPlan={canEdit || session.role === "ppic"}
          title="Masalah & PDCA"
          sub="Hari tidak target karena masalah dianalisa dengan 5 Why sampai root cause, lalu diperbaiki dengan Plan–Do–Check–Act sampai Closed."
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Kartu
            t="PDCA open"
            badge={overdue.length ? { l: `${overdue.length} overdue`, c: "bg-rose-50 text-rose-700 ring-rose-200" } : open.length ? { l: "Prioritas", c: "bg-amber-50 text-amber-800 ring-amber-200" } : undefined}
            v={open.length}
            unit="kasus aktif"
            c={overdue.length ? "text-rose-600" : open.length ? "text-amber-700" : "text-slate-900"}
            s={open.length ? `${[...new Set(open.map((r) => (r.m.line ? LINE_LABEL[r.m.line as Line] : "Umum")))].join(", ")} perlu tindakan korektif` : "Tidak ada kasus aktif"}
          />
          <Kartu
            t="Hari tidak target tanpa PDCA"
            v={perluPdca.length}
            unit="hari"
            c={perluPdca.length ? "text-orange-600" : "text-slate-900"}
            s={`${namaBulan(bulanLoss)} · lost time Kakeishiki ${n0(lostL.kakei)} · Jiki ${n0(lostL.jiki)} mnt${perluSebab.length ? ` · ${perluSebab.length} hari sebab belum diisi` : ""}`}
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
          base="/barel"
          label={{ mesin: "Line / tanggal", perlu: "hari tidak target", ket: `Hari tidak target pada ${namaBulan(bulanLoss)} yang belum punya PDCA atau belum diisi sebabnya (Other job / Masalah).` }}
          rows={list.map(({ m, t, target, over, closed, l }) => ({
            id: m.id,
            mc: m.line ? LINE_LABEL[m.line as Line] : "Umum",
            type: m.tanggal_akhir && m.tanggal_akhir !== m.tanggal_mulai ? `${tglPendek(m.tanggal_mulai)} – ${tglPendek(m.tanggal_akhir)}` : tglPendek(m.tanggal_mulai),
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
          perlu={perlu}
          bulan={namaBulan(bulanLoss)}
          bulanKey={bulanLoss}
          canEdit={canEdit}
          filterAktif={defs.filter((x) => x.key !== "status" && q[x.key as keyof Q]).length}
          filterLain={
            <Suspense>
              <PdcaFilter defs={defs.filter((x) => x.key !== "status")} />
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
